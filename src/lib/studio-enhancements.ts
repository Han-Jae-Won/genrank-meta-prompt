import type {
  Manifest,
  MultiPackSuiteBundle,
  PackPreset,
  SplitBlock,
  UnifiedSessionData,
} from "./manifest-types.ts";
import { createDefaultUnifiedSession, defaultValues } from "./renderer.ts";
import { extractBlockNotes, extractTrackParts, splitBlocks } from "./task-splitter.ts";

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
  "naming:avoid_elements":
    "예: '빛/온(On)' 느낌 포함 희망, '-토피아 / -랩 / 스마트-' 같은 흔한 접미사는 제외",
  "app_web:target_persona":
    "예: 예약 전화를 자주 놓치는 1인 미용실 사장님이 시술 사이에 휴대폰으로 확인하는 상황",
  "app_web:idea":
    "예: 지출을 3초 안에 적고 이번 달에 얼마나 더 쓸 수 있는지 보여 주는 가계부 앱 (비워 두면 AI가 아이디어 3개를 비교해 추천)",
  "genrank_contest:target_persona":
    "예: 배달앱 광고비 효율이 떨어져 고민 중인 창업 2년 차 동네 디저트 카페 사장님이 월요일 오전에 여는 상황",
  "genrank_contest:idea":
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
};

/**
 * 현재 카테고리에서 선택된 2차 생성 도구(Suno/Udio/Veo/Kling/Runway) 바로가기 목록 추출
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

/** 공유 링크를 새 작업방에 열어 받는 사람의 기존 작업을 보존한다. */
export function openShareTokenInNewSlot(
  token: string,
  store: WorkspaceStore,
  suite: MultiPackSuiteBundle
): { store: WorkspaceStore; packId: string } {
  const { session, packId } = applyShareTokenToSession(
    token,
    createDefaultUnifiedSession(suite),
    suite
  );
  const packName =
    suite.catalog.packs.find((p) => p.id === packId)?.name ?? packId;
  const now = Date.now();
  const slot: WorkspaceSlot = {
    id: `slot_shared_${now}`,
    name: `공유받은 ${packName}`,
    updatedAt: now,
    session,
  };
  return {
    store: { ...store, activeSlotId: slot.id, slots: [...store.slots, slot] },
    packId,
  };
}

/** 예전에 저장한 프리셋에서 지금은 없는 항목과 선택지를 걸러낸다. */
export function sanitizePresetValues(
  manifest: Manifest,
  values: Record<string, string>
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(values).filter(([id, value]) => {
      const spec = manifest.variables.find((v) => v.id === id);
      if (!spec) return false;
      return (
        spec.type !== "select" ||
        (spec.options ?? []).some((o) => o.value === value)
      );
    })
  );
}

export interface MusicToMvBridgeResult {
  mvValues: Record<string, string>;
  hasTrackOrLyrics: boolean;
  summary: string;
}

function findOptionLabel(
  manifest: Manifest,
  varId: string,
  val: string | undefined
): string {
  const spec = manifest.variables.find((v) => v.id === varId);
  const opt = spec?.options?.find((o) => o.value === val);
  return opt ? opt.label : (val ?? "");
}

/**
 * 🎵 음악 카테고리(설정값 + 완성 가사 / TRACK 블록) → 🎬 뮤직비디오 카테고리 원클릭 변환 브릿지
 * - 장르·보컬 구성·곡 길이에 맞춰 MV의 음악 연동 모드(립싱크 vs 연주곡), 비주얼 스타일, 연출 구조, 카메라 호흡, 화면비를 지능적으로 매핑합니다.
 */
export function buildMusicToMvBridge(
  suite: MultiPackSuiteBundle,
  session: UnifiedSessionData,
  specificTrack?: SplitBlock
): MusicToMvBridgeResult {
  const musicManifest = suite.packs.music.manifest;
  const mvManifest = suite.packs.music_video.manifest;

  const musicState = session.pack_states.music;
  const mvCurrentValues = {
    ...defaultValues(mvManifest),
    ...(session.pack_states.music_video?.values ?? {}),
  };

  const mVals = musicState?.values ?? defaultValues(musicManifest);
  const genre = mVals.genre || "kpop_dance";
  const vocal = mVals.vocal_type || "female_trendy";
  const tempo = mVals.tempo_energy || "upbeat_fast";
  const structure = mVals.song_structure || "full_standard";
  const instrument = mVals.instrument_focus || "auto_balanced";
  const lyricLang = mVals.lyric_lang || "ko_en_mix";
  const theme = (mVals.theme ?? "").trim();

  // 완성된 TRACK 블록 또는 2단계 완성 가사 탐색
  const musicTracks = splitBlocks(musicState?.blocks_output ?? "").filter(
    (b) => b.kind === "TRACK"
  );
  const campaignTracks = splitBlocks(
    session.pack_states.brand_campaign?.blocks_output ?? ""
  ).filter((b) => b.kind === "TRACK");

  const chosenTrack =
    specificTrack ?? musicTracks[0] ?? campaignTracks[0] ?? undefined;
  const stepLyrics = (
    musicState?.inputs?.final_lyrics ||
    musicState?.inputs?.song_package ||
    ""
  ).trim();

  const isInstrumental =
    vocal === "instrumental" || lyricLang === "instrumental";
  const hasTrackOrLyrics = Boolean(chosenTrack || stepLyrics);

  // 1) 연동 음악 소스 · 립싱크 방식 자동 매핑
  let musicSourceMode = "vocal_lipsync_focus";
  if (isInstrumental) {
    musicSourceMode = "instrumental_visual_film";
  } else if (hasTrackOrLyrics) {
    musicSourceMode = "from_suno_udio_song";
  }

  // 2) 장르별 최적 비주얼 스타일 자동 매핑
  const genreToVisual: Record<string, string> = {
    kpop_dance: "neon_cinematic",
    citypop_rnb: "neon_cinematic",
    indie_pop: "dreamy_analog",
    rock_band: lyricLang === "ja_anime" ? "anime_painterly" : "dreamy_analog",
    hiphop_trap: "fashion_editorial",
    edm_house: "cyberpunk_scifi",
    ballad_ost: "k_drama_melodrama",
    acoustic_folk: "dreamy_analog",
    lofi_jazz: "anime_painterly",
    cinematic_orchestra: "dark_fantasy_gothic",
    trot_retro: "y2k_camcorder",
  };
  const visualStyle = genreToVisual[genre] ?? mvCurrentValues.visual_style;

  // 3) 보컬 구성·곡 길이에 따른 연출 구조 자동 매핑
  let mvStructure = "narrative_perf";
  if (vocal === "kpop_girlgroup" || vocal === "kpop_boygroup") {
    mvStructure = "performance_choreo";
  } else if (isInstrumental || genre === "lofi_jazz") {
    mvStructure = "seamless_loop_canvas";
  } else if (
    structure === "hook_first_short" ||
    structure === "jingle_15_30"
  ) {
    mvStructure = "hook_highlight";
  } else if (genre === "ballad_ost") {
    mvStructure = "dramatized_story";
  } else if (genre === "rock_band") {
    mvStructure = "roadmovie_travel";
  }

  // 4) 템포에 따른 카메라 호흡 & 화면비 매핑
  let cameraPacing = "beat_dynamic";
  if (tempo === "upbeat_fast" || tempo === "hyper_sprint") {
    cameraPacing = "fast_rhythmic";
  } else if (tempo === "chill_warm") {
    cameraPacing = "slow_lingering";
  }

  const aspect =
    structure === "hook_first_short" || structure === "jingle_15_30"
      ? "9:16"
      : mvCurrentValues.aspect || "16:9";

  // 5) 곡 정보 + 사운드 스타일 + 완성 가사를 song_info로 조립
  const lines: string[] = ["[🎵 음악 탭 연동 곡 프로파일]"];
  lines.push(
    `- 장르: ${findOptionLabel(musicManifest, "genre", genre)} / 보컬: ${findOptionLabel(musicManifest, "vocal_type", vocal)}`
  );
  lines.push(
    `- 템포·에너지: ${findOptionLabel(musicManifest, "tempo_energy", tempo)} / 구성: ${findOptionLabel(musicManifest, "song_structure", structure)}`
  );
  if (instrument !== "auto_balanced") {
    lines.push(
      `- 주력 악기·사운드: ${findOptionLabel(musicManifest, "instrument_focus", instrument)}`
    );
  }
  if (theme) {
    lines.push(`- 곡 주제·스토리: ${theme}`);
  }

  if (chosenTrack) {
    const parts = extractTrackParts(chosenTrack);
    const notes = extractBlockNotes(chosenTrack);
    lines.push("");
    lines.push(`[완성 트랙 정보 — ${chosenTrack.title}]`);
    if (parts.style) {
      lines.push(`- Sound / Style Tags: ${parts.style}`);
    }
    if (parts.lyrics) {
      lines.push("- 확정 가사 (구간별 비트·립싱크 기준):");
      lines.push(parts.lyrics);
    } else {
      lines.push(notes.cleanBody);
    }
  } else if (stepLyrics) {
    lines.push("");
    lines.push("[확정 가사 (구간별 비트·립싱크 기준)]");
    lines.push(stepLyrics);
  }

  const nextValues: Record<string, string> = {
    ...mvCurrentValues,
    music_source_mode: musicSourceMode,
    visual_style: visualStyle,
    mv_structure: mvStructure,
    camera_pacing: cameraPacing,
    aspect,
    song_info: lines.join("\n"),
  };

  const summary = chosenTrack
    ? `'${chosenTrack.title}' 가사·사운드와 음악 설정을 뮤직비디오에 연동했습니다!`
    : hasTrackOrLyrics
      ? "완성된 가사와 음악 설정을 뮤직비디오에 1:1 비트 싱크로 연동했습니다!"
      : "음악 탭의 장르·보컬·템포·주제를 뮤직비디오 연출 조건에 자동 매칭했습니다!";

  return {
    mvValues: nextValues,
    hasTrackOrLyrics,
    summary,
  };
}

export const DEFAULT_CONTEST_CRITERIA = `1. 기술성 (30점): AI 활용의 적절성, 구현의 자연스러움 (왜곡·모핑·이질감 억제 및 AI만의 강점 활용)
2. 창의성 (30점): 주제 해석의 참신성, 표현의 독창성 (뻔한 홍보·나열 클리셰 탈피)
3. 작품성 (40점): 전체 완성도, 메시지 전달력, 주제·장소·계절·소재 고유의 표현 매력도`;

export interface UniversalContestBooster {
  enabled: boolean;
  subjectAppeal: string;
  coreMessage: string;
  customCriteria: string;
  includeSubmissionPitch: boolean;
}

export function createDefaultContestBooster(): UniversalContestBooster {
  return {
    enabled: false,
    subjectAppeal: "",
    coreMessage: "",
    customCriteria: DEFAULT_CONTEST_CRITERIA,
    includeSubmissionPitch: true,
  };
}

/**
 * 어떤 카테고리(숏폼·뮤직비디오·음악·통합·슬로건·네이밍·App/Web) 프롬프트에든
 * 범용 심사·공모전 100점 고득점 지시문과 출품 신청서 패키지를 동적으로 결합합니다.
 */
export function appendUniversalContestBooster(
  basePrompt: string,
  booster?: UniversalContestBooster
): string {
  if (!booster || !booster.enabled) {
    return basePrompt;
  }

  const criteria =
    booster.customCriteria.trim() || DEFAULT_CONTEST_CRITERIA;
  const appeal = booster.subjectAppeal.trim();
  const message = booster.coreMessage.trim();

  const lines: string[] = [
    basePrompt.trimEnd(),
    "",
    "---",
    "",
    "[🏆 심사 · 공모전 100점 고득점 특별 지시 (범용 품질 부스터 적용)]",
    "위 기본 출력 구성을 수행할 때 아래 **심사 평가 기준과 고유 매력·메시지 조건**을 최우선으로 관통시켜 최고 득점 수준의 결과물로 완성하세요.",
    "",
    "1. **적용할 심사 · 평가 배점 기준**:",
    ...criteria.split(/\r?\n/).map((l) => `   ${l}`),
  ];

  if (appeal) {
    lines.push(
      `2. **집중 부각할 소재·장소·계절 고유 매력 시그니처**: ${appeal}`,
      "   - 어디에나 있는 평범한 배경·일반론처럼 보이지 않도록, 위 소재만의 고유한 시각·청각·질감·분위기 디테일(Signature DNA)을 구체적으로 살려 매력도를 극대화하세요."
    );
  } else {
    lines.push(
      "2. **소재·공간 고유 매력 극대화**: 막연하고 흔한 표현을 피하고, 다룰 주제·장소·계절·브랜드만의 대체 불가능한 고유 디테일과 매력을 생생하게 살리세요."
    );
  }

  if (message) {
    lines.push(
      `3. **작품 전체를 관통할 핵심 한 줄 메시지**: "${message}"`,
      "   - 도입의 호기심부터 클라이맥스와 마지막 엔딩 여운까지 이 메시지가 억지 설명 없이도 깊은 울림으로 전달되게 설계하세요."
    );
  } else {
    lines.push(
      "3. **선명한 메시지 전달력**: 결과물이 끝난 뒤 심사위원·시청자의 마음에 오래 남을 단 한 줄의 핵심 메시지와 여운을 분명하게 심어 주세요."
    );
  }

  lines.push(
    "4. **구현의 자연스러움 & AI 활용 당위성 방어**: AI 특유의 어색함(영상 모핑·손/얼굴 왜곡·자막 깨짐, 음악 발음 뭉개짐, 카피 번역투/추상어)을 원천 배제하는 안전한 구도와 물리 묘사를 택하고, 왜 이 작업에 AI를 활용했는지 납득되는 독창적 연출을 결합하세요."
  );

  if (booster.includeSubmissionPitch) {
    lines.push(
      "",
      "[추가 필수 출력 — 출품 신청서 & 심사위원 설득 패키지]",
      "기본 출력 파트의 맨 마지막에 아래 3가지를 추가로 작성해 주세요:",
      "- **① 심사 기준별 만점 자가 검증표**: 위 심사 배점 항목별로 이 작품이 어떻게 고득점 포인트를 충족하고 감점 요인을 방어했는지 요약 표 제시",
      "- **② 출품 신청서용 작품 소개 및 기획 의도 (300~500자)**: 창의적 해석과 작품성(메시지·소재 매력도)을 심사위원에게 설득력 있게 어필하는 공식 출품 원고",
      "- **③ AI 기술 활용 및 자연스러움 구현 노트 (200~300자)**: AI 활용의 적절성, 일관성(DNA) 유지 기법, 어색함/왜곡 제어 과정을 설명하는 기술 노트"
    );
  }

  return lines.join("\n") + "\n";
}

/**
 * 📱 숏폼·단편영상 / 🌟 통합 캠페인 → 🎵 맞춤 배경음악·시네마틱 OST 작곡 탭 연동
 */
export function buildVideoToMusicOstBridge(
  suite: MultiPackSuiteBundle,
  session: UnifiedSessionData,
  sourcePackId: string,
  booster?: UniversalContestBooster
): Record<string, string> {
  const musicManifest = suite.packs.music.manifest;
  const currentMusicVals = {
    ...defaultValues(musicManifest),
    ...(session.pack_states.music?.values ?? {}),
  };

  const sourceState = session.pack_states[sourcePackId];
  const rawIdea = (
    sourceState?.values?.idea ||
    sourceState?.values?.topic ||
    sourceState?.values?.song_info ||
    ""
  ).trim();
  const narration = sourceState?.values?.narration_style || "";

  const appeal = (booster?.subjectAppeal ?? "").trim();
  const msg = (booster?.coreMessage ?? "").trim();

  const themeParts = [rawIdea, appeal ? `분위기·공간 매력: ${appeal}` : "", msg ? `메시지: ${msg}` : ""].filter(Boolean);
  const combinedTheme =
    themeParts.join(" / ") ||
    "영상의 몰입도와 여운을 극대화하는 시네마틱 배경음악·사운드트랙";

  const isNoVoiceCinema = narration === "no_voice_asmr";

  return {
    ...currentMusicVals,
    music_tool: "suno",
    genre: isNoVoiceCinema ? "cinematic_orchestra" : "ballad_ost",
    vocal_type: "instrumental",
    tempo_energy: "dramatic_build",
    song_structure: "mv_cinematic_arc",
    instrument_focus: "orchestra_strings",
    lyric_lang: "instrumental",
    theme: combinedTheme,
  };
}

export interface JourneyStageItem {
  stepNum: number;
  shortLabel: string;
  status: "done" | "current" | "upcoming";
}

export interface BeginnerJourneyStatus {
  totalStages: 3 | 4;
  currentStage: 1 | 2 | 3 | 4;
  isAllComplete: boolean;
  progressPercent: number;
  needsSplitterStage: boolean;
  stages: JourneyStageItem[];
  headline: string;
  subGuide: string;
  mobileBadge: string;
}

/**
 * 생초보자 기준으로 현재 카테고리의 실제 작업 완주 단계(1단계~4단계 및 100% 완성)를 계산
 */
export function computeBeginnerJourney(params: {
  packId: string;
  hasTopicReady: boolean;
  hasCopiedPrompt: boolean;
  parsedBlockCount: number;
  doneBlockCount: number;
  currentBlockKind?: string;
  trackStyleCopied?: boolean;
  trackLyricsCopied?: boolean;
  hasLyricsInCurrentTrack?: boolean;
}): BeginnerJourneyStatus {
  const {
    packId,
    hasTopicReady,
    hasCopiedPrompt,
    parsedBlockCount,
    doneBlockCount,
    currentBlockKind,
    trackStyleCopied = false,
    trackLyricsCopied = false,
    hasLyricsInCurrentTrack = true,
  } = params;

  // 슬로건·네이밍은 1차 AI(ChatGPT/Claude) 답변만으로 바로 끝나므로 3단계 여정, 나머지는 2차 생성 도구까지 4단계 여정
  const needsSplitterStage = packId !== "slogan" && packId !== "naming";
  const totalStages: 3 | 4 = needsSplitterStage ? 4 : 3;

  if (!needsSplitterStage) {
    // 3단계 여정 (네이밍 · 슬로건)
    let currentStage: 1 | 2 | 3 = 1;
    let isAllComplete = false;
    let progressPercent = 15;
    let headline =
      "1단계: 먼저 만들고 싶은 주제를 고르거나 왼쪽 칸에 한 줄만 적어 보세요!";
    let subGuide =
      "무엇을 적을지 막막하다면 아래 [추천 예시 바로 채우기] 버튼 하나만 누르면 자동으로 채워집니다.";
    let mobileBadge = "1/3단계: 주제 고르기";

    if (hasTopicReady && !hasCopiedPrompt) {
      currentStage = 2;
      progressPercent = 55;
      headline =
        "2단계: AI 주문서가 완성됐어요! 아래 버튼을 눌러 ChatGPT나 Claude에 붙여넣으세요!";
      subGuide =
        "버튼을 누르면 주문서가 자동 복사되고 AI 창이 열립니다. 열린 창에서 붙여넣기(Ctrl+V)만 누르면 됩니다.";
      mobileBadge = "2/3단계: AI에 붙여넣기";
    } else if (hasCopiedPrompt) {
      currentStage = 3;
      isAllComplete = true;
      progressPercent = 100;
      headline =
        "3단계(완성!): 열린 ChatGPT/Claude 창에 붙여넣기(Ctrl+V) 해서 나온 이름·문구를 골라 쓰세요!";
      subGuide =
        "마음에 드는 이름이나 문구가 나왔다면, 아래 버튼으로 그 주제를 그대로 넘겨 노래나 홍보영상까지 이어서 만들 수 있습니다.";
      mobileBadge = "3/3단계: 완성!";
    }

    const stages: JourneyStageItem[] = [
      {
        stepNum: 1,
        shortLabel: "① 주제 고르기",
        status: currentStage > 1 ? "done" : "current",
      },
      {
        stepNum: 2,
        shortLabel: "② 복사해 AI 넣기",
        status:
          currentStage > 2
            ? "done"
            : currentStage === 2
              ? "current"
              : "upcoming",
      },
      {
        stepNum: 3,
        shortLabel: "③ 결과 골라 쓰기",
        status: isAllComplete
          ? "done"
          : currentStage === 3
            ? "current"
            : "upcoming",
      },
    ];

    return {
      totalStages,
      currentStage,
      isAllComplete,
      progressPercent,
      needsSplitterStage,
      stages,
      headline,
      subGuide,
      mobileBadge,
    };
  }

  // 4단계 여정 (음악 · 숏폼 · 뮤직비디오 · 통합 올인원 · App/Web)
  let currentStage: 1 | 2 | 3 | 4 = 1;
  let isAllComplete = false;
  let progressPercent = 12;
  let headline =
    "1단계: 무엇을 만들지 예시 버튼 하나를 누르거나, 왼쪽 칸에 주제를 한 줄 적어 보세요!";
  let subGuide =
    packId === "music_video"
      ? "이미 [음악 탭]에서 만든 노래가 있다면 아래 [음악 탭 노래 불러오기] 버튼 하나로 가사와 설정이 자동 세팅됩니다!"
      : "아이디어가 아직 없어도 괜찮아요! 추천 예시를 누르거나 [AI에게 주제 맡기고 넘어가기]를 누르세요.";
  let mobileBadge = "1/4단계: 주제 고르기";

  if (parsedBlockCount > 0) {
    if (doneBlockCount >= parsedBlockCount) {
      currentStage = 4;
      isAllComplete = true;
      progressPercent = 100;
      headline =
        packId === "music"
          ? "🎉 노래 만들기 100% 완료! 이제 방금 만든 이 노래로 뮤직비디오도 이어서 만들어 볼까요?"
          : `🎉 총 ${parsedBlockCount}개 조각 복사를 모두 마쳤어요! 생성된 결과물을 합치면 작품 완성입니다!`;
      subGuide =
        packId === "music"
          ? "아래 [이 노래로 뮤직비디오 이어서 만들기]를 누르면 방금 뽑은 가사와 분위기가 뮤직비디오 탭으로 자동 전달됩니다."
          : "편집용 한글 자막이 필요하다면 [.srt 자막 파일 다운로드]를 눌러 캡컷(CapCut)·프리미어에 바로 불러오세요.";
      mobileBadge = "4/4단계: 100% 완성!";
    } else {
      currentStage = 4;
      const ratio = doneBlockCount / Math.max(1, parsedBlockCount);
      progressPercent = Math.min(95, Math.round(72 + ratio * 25));
      mobileBadge = `4/4단계: 조각 복사 (${doneBlockCount}/${parsedBlockCount})`;

      if (currentBlockKind === "TRACK") {
        if (!trackStyleCopied) {
          headline =
            "4단계 (노래 만들기 ①): 먼저 [① 노래 분위기(Style) 복사]를 눌러 Suno 사이트의 'Style of Music' 칸에 붙여넣으세요!";
          subGuide =
            "노래 사이트 Suno(suno.com) 맨 위에서 [Custom] 스위치를 꼭 켜야 노래 분위기(Style) 칸과 가사(Lyrics) 칸 두 개가 나타납니다.";
        } else if (hasLyricsInCurrentTrack && !trackLyricsCopied) {
          headline =
            "4단계 (노래 만들기 ②): 잘하셨어요! 이제 [② 가사 복사]를 눌러 Suno의 'Lyrics(가사)' 칸에 붙여넣고 Create(만들기)를 누르세요!";
          subGuide =
            "가사까지 넣고 Create를 누르면 1분 뒤 진짜 노래가 나옵니다! 노래를 만든 뒤 바로 뮤직비디오 영상도 이어서 만들 수 있어요.";
        } else {
          headline =
            "4단계: 노래 분위기(Style)와 가사를 모두 복사했어요! Suno에서 노래를 만든 뒤 뮤직비디오로 넘어가 보세요!";
          subGuide =
            "아래 [이 노래로 뮤직비디오 만들기]를 누르면 방금 만든 가사 그대로 뮤직비디오 촬영 대본을 짜 줍니다.";
        }
      } else {
        headline = `4단계 (${doneBlockCount}/${parsedBlockCount}개 완료): 아래 [이 장면 복사하고 다음으로 →] 버튼을 눌러 제작 사이트에 하나씩 붙여넣으세요!`;
        subGuide =
          "사람만 보는 편집 메모는 알아서 빼고, 제작 사이트가 바로 알아듣는 알맹이만 깔끔하게 복사됩니다.";
      }
    }
  } else if (hasCopiedPrompt) {
    currentStage = 3;
    progressPercent = 55;
    headline =
      "3단계: 열린 ChatGPT/Claude 창에 붙여넣기(Ctrl+V) 하셨나요? AI가 글을 다 쓰면 통째로 복사해서 가져오세요!";
    subGuide =
      "ChatGPT 답변 맨 아래 작은 [복사 아이콘]을 누른 뒤, 아래 [복사해 온 AI 답변 바로 꽂고 자르기!] 버튼만 누르면 알아서 나눠 줍니다!";
    mobileBadge = "3/4단계: AI 답변 가져오기";
  } else if (hasTopicReady) {
    currentStage = 2;
    progressPercent = 32;
    headline =
      "2단계: AI에게 줄 주문서가 완성됐어요! 아래 초록 버튼을 눌러 ChatGPT 또는 Claude에 붙여넣으세요!";
    subGuide =
      "ChatGPT·Claude는 대본과 가사를 써주는 작가님이에요. 버튼 클릭 → 열린 창에서 붙여넣기(Ctrl+V) → 엔터만 치세요!";
    mobileBadge = "2/4단계: AI에 주문서 넣기";
  }

  const stages: JourneyStageItem[] = [
    {
      stepNum: 1,
      shortLabel: "① 주제 고르기",
      status: currentStage > 1 ? "done" : "current",
    },
    {
      stepNum: 2,
      shortLabel: "② 주문서 AI에 넣기",
      status:
        currentStage > 2 ? "done" : currentStage === 2 ? "current" : "upcoming",
    },
    {
      stepNum: 3,
      shortLabel: "③ AI 답변 가져오기",
      status:
        currentStage > 3 ? "done" : currentStage === 3 ? "current" : "upcoming",
    },
    {
      stepNum: 4,
      shortLabel:
        packId === "music"
          ? "④ 노래 만들기 (Suno)"
          : packId === "app_web" || packId === "genrank_contest"
            ? "④ 코드 만들기"
            : "④ 장면별 영상 만들기",
      status: isAllComplete
        ? "done"
        : currentStage === 4
          ? "current"
          : "upcoming",
    },
  ];

  return {
    totalStages,
    currentStage,
    isAllComplete,
    progressPercent,
    needsSplitterStage,
    stages,
    headline,
    subGuide,
    mobileBadge,
  };
}
