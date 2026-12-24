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
  let nextActionTitle = "지금 [AI 주문서 복사하기]를 눌러 ChatGPT나 Claude에 붙여넣으세요!";
  let nextActionDetail = packMeta.pasteGuide;

  if (isSplitterTab) {
    if (splitCount === 0) {
      nextActionTitle = "ChatGPT나 Claude에게서 받은 답변 전체를 아래 칸에 붙여넣으세요";
      nextActionDetail =
        "복잡한 답변에서 불필요한 설명은 빼고, 노래·장면별로 클릭 한 번에 복사할 수 있게 자동으로 조각내 드립니다.";
    } else {
      nextActionTitle = `[이 조각 복사하고 다음으로 →] (또는 Enter)를 눌러 순서대로 쓰세요 (총 ${splitCount}개 조각)`;
      nextActionDetail =
        "사람만 읽는 편집 메모는 복사할 때 알아서 빠지며, 노래는 '노래 분위기(Style)'와 '가사(Lyrics)'를 따로 복사할 수 있습니다.";
    }
  } else if (missingInputs.length > 0) {
    nextActionTitle = `먼저 '${missingInputs[0].label}' 입력칸에 이전 단계 AI 답변을 붙여넣으세요`;
    nextActionDetail =
      "복잡하게 단계를 나누지 않고 한 번에 뽑고 싶다면 위에서 [⚡ 한 번에 다 만들기] 탭을 누르세요.";
  } else if (!ideaFilled && easyMode) {
    nextActionTitle =
      "위의 [클릭 한 번 예시 샘플] 버튼을 하나 누르거나, 만들고 싶은 내용을 한 줄 적어 보세요";
    nextActionDetail =
      "비워 두고 바로 복사해도 AI가 알아서 만들어 주지만, 원하는 분위기 한 줄만 적으면 훨씬 내 마음에 쏙 들게 나옵니다.";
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
      title: `'${varSpec?.label ?? "주제"}' 칸에 원하는 상황을 1줄 적어 보세요`,
      detail:
        "위쪽 [클릭 한 번 예시 샘플] 버튼을 눌러 예시 문장이 어떻게 들어가는지 구경하면 가장 쉽습니다.",
    });
  } else {
    smartTips.push({
      level: "ready",
      title: "내 주제와 '뻔한 기계 말투 금지 규칙'이 주문서에 잘 담겼습니다",
      detail:
        "어려운 영어 설정이나 전문가용 지시문은 주문서 안에 이미 자동으로 들어가 있으니 안심하고 복사하세요.",
    });
  }

  if (packMeta.id === "music_video" || packMeta.id === "shortform") {
    smartTips.push({
      level: "info",
      title: "장면이 바뀌어도 주인공 얼굴 유지 & 영상 속 글자 깨짐 방지 적용됨",
      detail:
        "인물 외형 묘사가 모든 장면에 똑같이 들어가며, 한글 자막은 따로 분리해 영상 화면의 글자가 외계어처럼 깨지는 현상을 막아 줍니다.",
    });
  } else if (packMeta.id === "music") {
    smartTips.push({
      level: "info",
      title: "노랫말(가사)과 노래 분위기 설정(영어)이 깔끔하게 나뉘어 나옵니다",
      detail:
        "가수 실명 대신 장르·빠르기·악기·목소리 느낌만 정확히 적어 저작권 오류 없이 깨끗한 음질로 작곡됩니다.",
    });
  } else if (packMeta.id === "naming" || packMeta.id === "slogan") {
    smartTips.push({
      level: "info",
      title: "입으로 부르기 편한지 & 남들과 안 겹치는지 자동 점검합니다",
      detail:
        "마음에 드는 이름·문구가 나오면 [이 주제를 모든 탭 전체에 동기화] 버튼으로 노래·영상 만들기까지 바로 이어 가세요!",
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
