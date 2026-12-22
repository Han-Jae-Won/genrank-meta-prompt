import type {
  Manifest,
  MultiPackSuiteBundle,
  PackPreset,
  UnifiedSessionData,
} from "./manifest-types.ts";
import { createDefaultUnifiedSession, defaultValues } from "./renderer.ts";

/**
 * 한·영 혼합 마크다운 프롬프트 예상 토큰 수 계산
 * - 한글 음절: 평균 약 0.75 토큰/자
 * - 영문/숫자/기호: 평균 약 0.27 토큰/자
 */
export function estimateTokenCount(text: string): number {
  if (!text) return 0;
  let koreanChars = 0;
  let otherChars = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0x3131 && code <= 0x318e)
    ) {
      koreanChars += 1;
    } else {
      otherChars += 1;
    }
  }
  return Math.max(1, Math.round(koreanChars * 0.75 + otherChars * 0.27));
}

export interface SharePayload {
  p: string; // active_pack
  e: 0 | 1; // easy_mode
  v: Record<string, string>; // non-default values for active_pack
}

function toBase64UrlUtf8(json: string): string {
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64UrlUtf8(b64url: string): string {
  const padded =
    b64url.replace(/-/g, "+").replace(/_/g, "/") +
    "===".slice((b64url.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * 현재 카테고리 및 변경된 옵션 값만 압축하여 URL 공유 토큰 생성
 */
export function encodeShareState(
  session: UnifiedSessionData,
  suite: MultiPackSuiteBundle
): string {
  const packId = suite.packs[session.active_pack]
    ? session.active_pack
    : suite.catalog.default_pack;
  const manifest = suite.packs[packId].manifest;
  const defaults = defaultValues(manifest);
  const current = session.pack_states[packId]?.values ?? {};

  const diff: Record<string, string> = {};
  for (const [k, val] of Object.entries(current)) {
    if (val !== undefined && val !== defaults[k]) {
      diff[k] = val;
    }
  }

  const payload: SharePayload = {
    p: packId,
    e: session.easy_mode ? 1 : 0,
    v: diff,
  };
  return toBase64UrlUtf8(JSON.stringify(payload));
}

/**
 * URL 공유 토큰(?share=...)을 현재 통합 세션에 안전하게 병합
 */
export function applyShareTokenToSession(
  token: string,
  baseSession: UnifiedSessionData,
  suite: MultiPackSuiteBundle
): { session: UnifiedSessionData; packId: string } {
  const decoded = JSON.parse(fromBase64UrlUtf8(token.trim())) as Partial<SharePayload>;
  if (!decoded || typeof decoded !== "object" || typeof decoded.p !== "string") {
    throw new Error("유효하지 않은 공유 링크입니다.");
  }
  const bundle = suite.packs[decoded.p];
  if (!bundle) {
    throw new Error(`알 수 없는 카테고리입니다: ${decoded.p}`);
  }

  const cleanValues = defaultValues(bundle.manifest);
  if (decoded.v && typeof decoded.v === "object") {
    for (const [k, rawVal] of Object.entries(decoded.v)) {
      const strVal = rawVal !== null && rawVal !== undefined ? String(rawVal) : "";
      const spec = bundle.manifest.variables.find((item) => item.id === k);
      if (!spec) continue;
      if (
        spec.type === "select" &&
        !(spec.options ?? []).some((opt) => opt.value === strVal)
      ) {
        continue;
      }
      cleanValues[k] = strVal;
    }
  }

  const nextSession: UnifiedSessionData = {
    ...baseSession,
    active_pack: decoded.p,
    easy_mode: decoded.e === undefined ? baseSession.easy_mode : decoded.e === 1,
    pack_states: {
      ...baseSession.pack_states,
      [decoded.p]: {
        ...(baseSession.pack_states[decoded.p] ?? {
          values: cleanValues,
          inputs: {},
          blocks_output: "",
          done_blocks: [],
        }),
        values: cleanValues,
      },
    },
  };

  return { session: nextSession, packId: decoded.p };
}

/**
 * 카테고리·변수 맥락에 맞는 구체적 입력 예시 placeholder 반환
 */
const PACK_VARIABLE_PLACEHOLDERS: Record<string, string> = {
  "brand_campaign:topic":
    "예: 새벽 6시에 갓 구운 소금빵과 콜드브루를 파는 역세권 테이크아웃 카페 런칭 (비워 두면 AI가 추천 아이템 자동 설계)",
  "shortform:idea":
    "예: 퇴사 메일을 전사 전체 발송으로 잘못 보냈는데 오히려 스카우트 제안을 받은 사회초년생 30초 반전극",
  "music_video:song_info":
    "예: 새벽 2시 비 갠 서울 강변북로를 달리며 지난 사랑을 털어내는 경쾌하고 아련한 시티팝 (115 BPM)",
  "music:theme":
    "예: 금요일 저녁 퇴근벨이 울리는 순간 시작되는 해방감과 밤산책, 후렴에 'Friday Night Light' 포함",
  "slogan:brand_context":
    "예: 건강검진 결과표 사진 한 장으로 나에게 꼭 필요한 영양제 딱 2알만 골라주는 맞춤 구독 서비스",
  "naming:concept_desc":
    "예: 동네 이웃끼리 1시간 단위로 공구·캠핑장비·육아용품을 빌려 쓰는 초근접 생활 대여 앱",
  "app_web:target_persona":
    "예: 배달앱 광고비 효율이 떨어져 고민 중인 창업 2년 차 동네 디저트 카페 사장님이 월요일 오전에 여는 상황",
  "app_web:idea":
    "예: 내 월간 구독 결제 내역을 넣으면 AI 모델별 추천 편향 영수증으로 변환해 숨은 대체재를 찾아주는 웹앱",
};

export function getVariablePlaceholder(
  packId: string,
  variableId: string
): string {
  return (
    PACK_VARIABLE_PLACEHOLDERS[`${packId}:${variableId}`] ??
    "핵심 상황 한 줄만 적어도 충분합니다! 비워 두면 AI가 최적의 주제를 자동 제안합니다."
  );
}

/**
 * 현재 변수 값들이 특정 프리셋의 모든 설정값과 일치하는지 판별 (활성 프리셋 배지 표시용)
 */
export function isPresetActive(
  preset: PackPreset,
  currentValues: Record<string, string>
): boolean {
  const entries = Object.entries(preset.values);
  if (entries.length === 0) return false;
  return entries.every(([k, val]) => (currentValues[k] ?? "") === val);
}

export interface AiLauncherTarget {
  id: string;
  label: string;
  url: string;
  stage: "llm" | "generator";
}

export const PRIMARY_LLM_LAUNCHERS: AiLauncherTarget[] = [
  {
    id: "claude",
    label: "Claude 열기",
    url: "https://claude.ai/new",
    stage: "llm",
  },
  {
    id: "chatgpt",
    label: "ChatGPT 열기",
    url: "https://chatgpt.com/",
    stage: "llm",
  },
  {
    id: "gemini",
    label: "Gemini 열기",
    url: "https://gemini.google.com/app",
    stage: "llm",
  },
];

const GENERATOR_URLS: Record<string, AiLauncherTarget> = {
  suno: {
    id: "suno",
    label: "Suno Create 열기",
    url: "https://suno.com/create",
    stage: "generator",
  },
  udio: {
    id: "udio",
    label: "Udio Create 열기",
    url: "https://www.udio.com/create",
    stage: "generator",
  },
  veo: {
    id: "veo",
    label: "Google Flow(Veo) 열기",
    url: "https://labs.google/fx/ko/tools/flow",
    stage: "generator",
  },
  kling: {
    id: "kling",
    label: "Kling AI 열기",
    url: "https://app.klingai.com/",
    stage: "generator",
  },
  runway: {
    id: "runway",
    label: "Runway 열기",
    url: "https://app.runwayml.com/",
    stage: "generator",
  },
  sora: {
    id: "sora",
    label: "OpenAI Sora 열기",
    url: "https://sora.chatgpt.com/",
    stage: "generator",
  },
};

/**
 * 현재 카테고리에서 선택된 2차 생성 도구(Suno/Udio/Veo/Kling/Runway/Sora) 바로가기 목록 추출
 */
export function getActiveGeneratorLaunchers(
  values: Record<string, string>
): AiLauncherTarget[] {
  const result: AiLauncherTarget[] = [];
  const seen = new Set<string>();

  const musicTool = values.music_tool;
  if (musicTool === "both") {
    for (const k of ["suno", "udio"]) {
      seen.add(k);
      result.push(GENERATOR_URLS[k]);
    }
  } else if (musicTool && GENERATOR_URLS[musicTool] && !seen.has(musicTool)) {
    seen.add(musicTool);
    result.push(GENERATOR_URLS[musicTool]);
  }

  const videoTool = values.video_tool;
  if (videoTool && GENERATOR_URLS[videoTool] && !seen.has(videoTool)) {
    seen.add(videoTool);
    result.push(GENERATOR_URLS[videoTool]);
  }

  return result;
}

/**
 * 구조화된 프롬프트 뷰어에서 하이라이트할 사용자 입력 구문 추출
 */
export function collectUserHighlightTerms(
  manifest: Manifest,
  values: Record<string, string>
): string[] {
  const terms: string[] = [];
  for (const v of manifest.variables) {
    const raw = (values[v.id] ?? "").trim();
    if (!raw) continue;
    if (v.type === "text" && raw.length >= 2) {
      terms.push(raw);
    } else if (v.type === "select") {
      const opt = (v.options ?? []).find((o) => o.value === raw);
      if (opt && opt.prompt.trim().length >= 4) {
        terms.push(opt.prompt.trim());
      }
    }
  }
  // 긴 구문부터 매칭되도록 길이 내림차순 정렬 및 중복 제거
  return [...new Set(terms)].sort((a, b) => b.length - a.length);
}

export interface WorkspaceSlot {
  id: string;
  name: string;
  updatedAt: number;
  session: UnifiedSessionData;
}

export interface WorkspaceStore {
  version: 1;
  activeSlotId: string;
  slots: WorkspaceSlot[];
  customPresets: Record<string, PackPreset[]>;
}

export function createInitialWorkspaceStore(
  suite: MultiPackSuiteBundle,
  initialSession?: UnifiedSessionData
): WorkspaceStore {
  const firstId = "slot_1";
  return {
    version: 1,
    activeSlotId: firstId,
    slots: [
      {
        id: firstId,
        name: "프로젝트 1",
        updatedAt: Date.now(),
        session: initialSession ?? createDefaultUnifiedSession(suite),
      },
    ],
    customPresets: {},
  };
}
