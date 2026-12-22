import type {
  HelpFaqItem,
  HelpKnowledgeBase,
  Manifest,
  PackMeta,
  StepSpec,
  ToolPlaybook,
} from "./manifest-types.ts";

export interface CoachTip {
  level: "ready" | "info" | "warn";
  title: string;
  detail: string;
}

export interface IntelligenceDiagnosis {
  readinessScore: number;
  readinessLabel: string;
  nextActionTitle: string;
  nextActionDetail: string;
  activePlaybooks: ToolPlaybook[];
  smartTips: CoachTip[];
  primaryTextVarId: string | null;
}

const PRIMARY_IDEA_KEYS = [
  "topic",
  "idea",
  "song_info",
  "theme",
  "brand_context",
  "concept_desc",
];

export function findPrimaryTextVarId(manifest: Manifest): string | null {
  for (const key of PRIMARY_IDEA_KEYS) {
    if (manifest.variables.some((v) => v.id === key)) {
      return key;
    }
  }
  const anyText = manifest.variables.find((v) => v.type === "text");
  return anyText ? anyText.id : null;
}

export function diagnoseContext(params: {
  packMeta: PackMeta;
  manifest: Manifest;
  activeStep: StepSpec;
  values: Record<string, string>;
  inputs: Record<string, string>;
  helpKb: HelpKnowledgeBase;
  easyMode: boolean;
  isSplitterTab?: boolean;
  splitCount?: number;
}): IntelligenceDiagnosis {
  const {
    packMeta,
    manifest,
    activeStep,
    values,
    inputs,
    helpKb,
    easyMode,
    isSplitterTab,
    splitCount = 0,
  } = params;

  const primaryTextVarId = findPrimaryTextVarId(manifest);
  const ideaFilled = primaryTextVarId
    ? Boolean((values[primaryTextVarId] ?? "").trim())
    : true;

  const requiredInputs = (activeStep.inputs ?? []).filter((i) => !i.optional);
  const missingInputs = requiredInputs.filter(
    (i) => !(inputs[i.id] ?? "").trim()
  );

  // 준비도 점수 계산 (기본 65점 + 아이디어 구체화 20점 + 필수 입력 충족 15점)
  let score = 65;
  if (ideaFilled) score += 20;
  if (missingInputs.length === 0) {
    score += 15;
  } else {
    score -= Math.min(35, missingInputs.length * 25);
  }
  score = Math.max(25, Math.min(100, score));

  const readinessLabel =
    score >= 95
      ? "최적 완성 (바로 복사 가능)"
      : score >= 75
        ? "준비 완료 (내 설명 한 줄 추가 시 품질 ↑)"
        : "이전 단계 결과 붙여넣기 필요";

  // 지금 해야 할 행동 (Next Best Action)
  let nextActionTitle = "지금 [프롬프트 복사]를 눌러 Claude 또는 ChatGPT에 붙여넣으세요!";
  let nextActionDetail = packMeta.pasteGuide;

  if (isSplitterTab) {
    if (splitCount === 0) {
      nextActionTitle = "Claude/ChatGPT가 출력한 전체 응답을 아래 입력칸에 붙여넣으세요";
      nextActionDetail =
        "`### SHOT 1`, `### TRACK 1`, `### OPTION 1`, `### TASK 1` 머리줄을 자동 인식해 하나씩 복사할 수 있게 쪼개 줍니다.";
    } else {
      nextActionTitle = `[복사하고 다음 항목으로] (또는 Enter)를 눌러 순서대로 붙여넣으세요 (총 ${splitCount}개 감지됨)`;
      nextActionDetail =
        "`EDIT:`/`NOTE:` 메모는 자동 제외되며, 음악 `TRACK`은 Style/가사 개별 복사, 영상 `EDIT:`는 상단 `.srt` 자막 추출을 지원합니다.";
    }
  } else if (missingInputs.length > 0) {
    nextActionTitle = `먼저 '${missingInputs[0].label}' 입력칸에 이전 단계 AI 답변을 붙여넣으세요`;
    nextActionDetail =
      "이전 단계를 건너뛰고 한 번에 뽑고 싶다면 상단에서 [⚡ 원샷 프롬프트] 탭으로 전환하면 입력 없이 바로 생성됩니다.";
  } else if (!ideaFilled && easyMode) {
    nextActionTitle =
      "추천 프리셋 버튼을 하나 고르거나, 만들고 싶은 내용을 한 줄 적어 보세요";
    nextActionDetail =
      "비워 두고 바로 복사해도 AI가 추천 주제로 만들어 주지만, 핵심 상황 한 줄만 적으면 결과물이 훨씬 내 것처럼 나옵니다.";
  }

  // 현재 선택된 타깃 생성 AI 도구의 맞춤 플레이북 자동 추출
  const activePlaybooks: ToolPlaybook[] = [];
  const toolKeys = ["music_tool", "video_tool", "ai_tool"];
  const seen = new Set<string>();
  for (const tk of toolKeys) {
    const selected = values[tk];
    if (!selected) continue;
    if (selected === "both") {
      for (const k of ["suno", "udio"]) {
        if (helpKb.tool_playbooks[k] && !seen.has(k)) {
          seen.add(k);
          activePlaybooks.push(helpKb.tool_playbooks[k]);
        }
      }
    } else if (helpKb.tool_playbooks[selected] && !seen.has(selected)) {
      seen.add(selected);
      activePlaybooks.push(helpKb.tool_playbooks[selected]);
    }
  }

  // 상황별 스마트 팁 생성
  const smartTips: CoachTip[] = [];
  if (!ideaFilled && primaryTextVarId) {
    const varSpec = manifest.variables.find((v) => v.id === primaryTextVarId);
    smartTips.push({
      level: "info",
      title: `'${varSpec?.label ?? "주제"}' 칸에 구체적 상황 1줄을 추천해요`,
      detail:
        "상단 [추천 프리셋]을 클릭해 예시 문장이 어떻게 들어가는지 참고하면 가장 쉽습니다.",
    });
  } else {
    smartTips.push({
      level: "ready",
      title: "맞춤 주제와 클리셰 방지 규칙이 모두 결합되었습니다",
      detail:
        "식상한 추상어 배제 및 타깃 도구 최적화 포맷이 프롬프트 본문에 자동 적용되어 있습니다.",
    });
  }

  if (packMeta.id === "music_video" || packMeta.id === "shortform") {
    smartTips.push({
      level: "info",
      title: "얼굴·화풍 고정(Character DNA) 및 자막 깨짐 방지 작동 중",
      detail:
        "영문 DNA 블록이 모든 SHOT에 반복되며, 한글 자막은 `EDIT:` 메모로 분리되어 영상 속 글자 깨짐을 막습니다.",
    });
  } else if (packMeta.id === "music") {
    smartTips.push({
      level: "info",
      title: "가사 구조 태그([Verse]/[Chorus])와 영문 Style 태그가 분리 출력됩니다",
      detail:
        "아티스트 실명 없이 장르·BPM·악기·보컬 질감 키워드만 압축해 저작권 필터와 음질 열화를 방지합니다.",
    });
  } else if (packMeta.id === "naming" || packMeta.id === "slogan") {
    smartTips.push({
      level: "info",
      title: "전화 발음 테스트 & 경쟁사 로고 치환 검증이 포함되어 있습니다",
      detail:
        "마음에 드는 이름이 나오면 [주제를 다른 카테고리로 복사] 기능으로 음악·숏폼 제작까지 바로 이어 가세요!",
    });
  }

  return {
    readinessScore: score,
    readinessLabel,
    nextActionTitle,
    nextActionDetail,
    activePlaybooks,
    smartTips,
    primaryTextVarId,
  };
}

export function searchHelpKb(
  helpKb: HelpKnowledgeBase,
  query: string
): HelpFaqItem[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return helpKb.faq;
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = helpKb.faq
    .map((item) => {
      const hayTitle = item.title.toLowerCase();
      const hayAnswer = item.answer.toLowerCase();
      const hayKeywords = item.keywords.map((k) => k.toLowerCase());

      let score = 0;
      for (const tok of tokens) {
        if (hayKeywords.some((k) => k.includes(tok) || tok.includes(k))) {
          score += 5;
        }
        if (hayTitle.includes(tok)) {
          score += 4;
        }
        if (hayAnswer.includes(tok)) {
          score += 2;
        }
      }
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((s) => s.item);
}
