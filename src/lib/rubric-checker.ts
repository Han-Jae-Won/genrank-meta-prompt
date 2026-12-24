export interface RubricAxisStatus {
  id: string;
  title: string;
  points: number;
  gradeLabel: string;
  ready: boolean;
  summary: string;
  tip: string;
}

export interface RubricChecklistItem {
  id: string;
  category: string;
  text: string;
}

export interface RubricEvaluationResult {
  rubricTitle: string;
  totalPoints: number;
  axes: RubricAxisStatus[];
  checklist: RubricChecklistItem[];
}

export function evaluateRubricCoverage(
  values: Record<string, string>
): RubricEvaluationResult {
  const fusion = values.fusion_angle || "auto";
  const domain = values.domain || "auto";
  const dataCombo = values.data_combo || "all_four";
  const viral = values.viral_hook || "share_card_url";
  const deploy = values.deploy_strategy || "vercel_resilient";
  const persona = (values.target_persona || "").trim();
  const idea = (values.idea || "").trim();

  const axes: RubricAxisStatus[] = [
    {
      id: "originality",
      title: "독창성",
      points: 25,
      gradeLabel: "상 (20~25점) 가드 활성",
      ready: true,
      summary:
        fusion === "auto"
          ? "클리셰(순위표·진단·챗봇) 금지 + 이종 포맷 결합 자동 강제"
          : `지정 결합 공식(${fusion}) + 타 참가작 중복 회피 적용`,
      tip:
        domain === "auto" && !idea
          ? "특정 생활/업무 도메인이나 나만의 소재를 한 줄 추가하면 타 참가작과 겹칠 확률이 더욱 낮아집니다."
          : "순위 재시각화가 아닌 새로운 산출물·쓰임새 전환 규칙이 프롬프트에 반영되었습니다.",
    },
    {
      id: "data_usage",
      title: "데이터 활용",
      points: 20,
      gradeLabel:
        dataCombo === "all_four" ? "4대 축 전체 결합" : "다차원(2축+) 결합",
      ready: true,
      summary:
        "실제 API 호출 + 다차원 교차 연산 + 측정 주 & '출처: GenRank.com' 화면 명시 강제",
      tip: "배포 후 화면 숫자가 해당 측정 주 API 응답과 정확히 일치하는지 5단계 감사 프롬프트로 꼭 교차 확인하세요.",
    },
    {
      id: "viral",
      title: "확산",
      points: 20,
      gradeLabel: "제품 내 바이럴 + 홍보 키트",
      ready: true,
      summary: `내장 공유 루프(${viral}) + 시연 영상 콘티·공개 소개글(GenRank.com/API 언급) 포함`,
      tip: "배포 직후 6단계(또는 원샷 PART 6)에서 생성된 시연 영상 대본과 소개글을 공개 게시해 실제 조회·스타를 모으세요.",
    },
    {
      id: "completeness",
      title: "완성도",
      points: 20,
      gradeLabel: "모바일·보안·폴백 완비",
      ready: Boolean(deploy),
      summary:
        "무설명 E2E 흐름 + 360px 모바일 대응 + 빈 결과/지연/오류 폴백 + TTL 캐싱 & API 키 서버 은닉",
      tip: "Git 저장소와 브라우저 번들에 GENRANK_API_KEY가 절대 포함되지 않도록 서버 전용 환경변수 규칙이 강제됩니다.",
    },
    {
      id: "problem_user",
      title: "문제와 사용자",
      points: 15,
      gradeLabel: persona ? "구체적 사용자 지정됨" : "AI 구체화 위임 중",
      ready: true,
      summary: persona
        ? `타깃 지정: "${persona.slice(0, 42)}${persona.length > 42 ? "…" : ""}"`
        : "README 첫 문단 1문장 공식 & 첫 화면 3초 인지 헤드라인 강제 ('마케터/누구나' 금지)",
      tip: persona
        ? "지정한 사용자와 여는 상황이 README 첫 문단과 첫 화면 헤드라인에 그대로 반영됩니다."
        : "직접 겪은 구체적 인물과 순간(예: '배달앱 광고비를 고민하는 동네 카페 사장님이...')을 적으면 설득력이 배가됩니다.",
    },
  ];

  const checklist: RubricChecklistItem[] = [
    {
      id: "app_chk_1",
      category: "완성도 20점",
      text: "브라우저 번들과 Git 저장소에 GENRANK_API_KEY가 노출되지 않고 서버 캐시가 작동하나요?",
    },
    {
      id: "app_chk_2",
      category: "데이터 20점",
      text: "결과 화면과 공유 카드에 측정 주(Week)와 '출처: GenRank.com'이 명확히 표시되나요?",
    },
    {
      id: "app_chk_3",
      category: "문제 15점",
      text: "README 첫 문장이 구체적 사용자와 여는 상황을 정확히 짚고 있나요?",
    },
  ];

  return {
    rubricTitle: "GenRank 공모전 100점 점검표",
    totalPoints: axes.reduce((acc, cur) => acc + cur.points, 0),
    axes,
    checklist,
  };
}

/** 💻 App·Web 범용 완성도 점검 (주문서의 quality_100.md 기준과 동일한 배점) */
export function evaluateAppWebQuality(
  values: Record<string, string>
): RubricEvaluationResult {
  const idea = (values.idea || "").trim();
  const persona = (values.target_persona || "").trim();
  const usesServerData =
    values.data_source === "cloud_db" || values.data_source === "external_api";

  const axes: RubricAxisStatus[] = [
    {
      id: "problem_user",
      title: "문제와 사용자",
      points: 25,
      gradeLabel: idea ? "만들 것 정해짐" : "AI가 아이디어 추천",
      ready: Boolean(idea),
      summary: "누가 어떤 순간에 왜 쓰는지 정하고, 그 문제를 직접 푸는 기능부터 만듭니다.",
      tip: persona
        ? "적어 주신 사용자와 상황이 첫 화면과 기능 순서에 반영됩니다."
        : "누가 언제 쓰는지 한 줄 적으면 필요한 기능이 더 정확해집니다. (상세 모드)",
    },
    {
      id: "usability",
      title: "사용성",
      points: 25,
      gradeLabel: "휴대폰 · 접근성 규칙 포함",
      ready: true,
      summary: "설명 없이 끝까지 쓸 수 있는 흐름과 360px 휴대폰 화면, 이름표와 키보드 조작을 요구합니다.",
      tip: "완성된 화면을 처음 보는 사람에게 건네고 막히는 곳이 있는지 확인해 보세요.",
    },
    {
      id: "completeness",
      title: "완성도",
      points: 20,
      gradeLabel: "빈 화면 · 오류 처리 포함",
      ready: true,
      summary: "첫 사용, 불러오는 중, 오류, 잘못된 입력까지 모두 처리하도록 요구합니다.",
      tip: "인터넷을 끊거나 빈칸으로 제출해도 안내가 나오는지 확인하세요.",
    },
    {
      id: "data_security",
      title: "데이터와 보안",
      points: 15,
      gradeLabel: usesServerData ? "서버 보안 확인 필요" : "최소 수집 규칙 포함",
      ready: true,
      summary: "필요한 정보만 받고 비밀 키는 서버에만 두며, 가짜 정보는 예시라고 표시합니다.",
      tip: usesServerData
        ? "공개하기 전에 API 키 노출 여부와 다른 사용자의 데이터 접근 차단을 확인하세요."
        : "저장할 필요가 없는 정보는 받지 않는 것이 가장 안전합니다.",
    },
    {
      id: "difference",
      title: "차별성",
      points: 15,
      gradeLabel:
        (values.differentiator || "auto") === "auto"
          ? "AI가 차별점 추천"
          : "차별화 방향 선택됨",
      ready: true,
      summary: "비슷한 서비스 대신 쓸 이유를 하나 이상 분명하게 만듭니다.",
      tip: "기능을 늘리기보다 한 가지를 더 쉽고 빠르게 만드는 편이 효과적입니다.",
    },
  ];

  return {
    rubricTitle: "App·Web 완성도 점검표",
    totalPoints: axes.reduce((acc, cur) => acc + cur.points, 0),
    axes,
    checklist: [
      {
        id: "web_chk_1",
        category: "사용성 25점",
        text: "처음 온 사람이 설명 없이 휴대폰에서 핵심 기능을 끝까지 쓸 수 있나요?",
      },
      {
        id: "web_chk_2",
        category: "완성도 20점",
        text: "빈 화면, 오류, 새로고침 상황에서도 멈추거나 내용이 사라지지 않나요?",
      },
      {
        id: "web_chk_3",
        category: "보안 15점",
        text: "비밀 키나 다른 사람의 데이터가 브라우저와 저장소에 노출되지 않나요?",
      },
    ],
  };
}

/**
 * 🏆 전 카테고리 범용 100점 품질 & 공모전 심사 방어 진단기
 * 1. 기술성 (30점): AI 활용의 적절성, 구현의 자연스러움
 * 2. 창의성 (30점): 주제 해석의 참신성, 표현의 독창성
 * 3. 작품성 (40점): 완성도, 메시지 전달력, 주제·소재·공간 표현 매력도
 */
export function evaluateUniversalQualityRubric(params: {
  packId: string;
  values: Record<string, string>;
  boosterEnabled?: boolean;
  subjectAppeal?: string;
  coreMessage?: string;
}): RubricEvaluationResult {
  const {
    packId,
    values,
    boosterEnabled = false,
    subjectAppeal = "",
    coreMessage = "",
  } = params;

  if (packId === "genrank_contest" && !boosterEnabled) {
    return evaluateRubricCoverage(values);
  }
  if (packId === "app_web" && !boosterEnabled) {
    return evaluateAppWebQuality(values);
  }

  const isVideoPack =
    packId === "shortform" ||
    packId === "music_video" ||
    packId === "brand_campaign";
  const isMusicPack = packId === "music";

  const rawTopic = (
    values.topic ||
    values.idea ||
    values.song_info ||
    values.theme ||
    values.brand_context ||
    values.concept_desc ||
    ""
  ).trim();

  const appealTrimmed = subjectAppeal.trim();
  const msgTrimmed = coreMessage.trim();

  // 1. 기술성 (30점)
  const techSummary = isVideoPack
    ? "AI 활용 적절성(분위기·질감·소리 조화) + 화면 자연스러움(한 장면에 한 동작만·손/얼굴이 어색하게 일렁이는 현상 및 글자 깨짐 방지)"
    : isMusicPack
      ? "AI 작곡 활용 적절성(도입·후렴 구분·강약 조절) + 목소리 자연스러움(글자 수 호흡 맞춤·한국어 발음 뭉개짐 및 기계음 방지)"
      : "AI 문장 활용 적절성(여러 각도 아이디어 도출) + 말투 자연스러움(어색한 번역투·기계 말투 제거 및 소리 내어 읽을 때 또렷함 검증)";

  const techTip = isVideoPack
    ? "만들어진 짧은 영상의 끝 1초쯤에 손이나 배경이 살짝 어색해지면, 자연스러운 앞부분 4~5초만 잘라 이어 붙이면 진짜 영화처럼 매끄러워집니다."
    : isMusicPack
      ? "한국어 받침이 엉키지 않는 가사 규칙이 주문서에 들어 있습니다. Suno에서 Custom 스위치를 켜고 노래 분위기(Style)와 가사(Lyrics)를 따로 넣어 주세요."
      : "입으로 소리 내어 읽었을 때 발음이 꼬이지 않는 후보를 고르면 훨씬 자연스럽습니다.";

  // 2. 창의성 (30점)
  const creativeSummary = isVideoPack
    ? "주제 해석의 참신성(뻔한 홍보·풍경 나열 금지) + 표현의 독창성(색다른 시선·분위기 대비·첫 3초 눈길 사로잡기)"
    : isMusicPack
      ? "주제 해석의 참신성(뻔한 사랑 노래 가사 탈피·눈에 그려지는 장면 묘사) + 멜로디 독창성(첫 5초 귀를 잡는 도입부 & 후렴 반전)"
      : "주제 해석의 참신성('혁신·최고' 같은 뻔한 단어 금지) + 표현의 독창성(남들이 안 쓰는 색다른 비유·다른 가게 이름을 넣으면 말이 안 되는 고유함)";

  const creativeTip = boosterEnabled
    ? "공모전 부스터가 활성화되어 심사위원이 흔히 보는 평범한 출품작 유형을 먼저 배제하고 독창적 컨셉으로 차별화합니다."
    : "왼쪽 조건에서 시점 비틀기나 대비 구조를 선택하면 다른 사람들과 전혀 겹치지 않는 참신한 결과물이 나옵니다.";

  // 3. 작품성 (40점)
  const hasRichDetail = Boolean(appealTrimmed || msgTrimmed || rawTopic);
  const artistryGrade =
    appealTrimmed || msgTrimmed
      ? "고유 매력 + 핵심 메시지 지정됨"
      : rawTopic
        ? "주제 반영 · 세부 매력 보강 가능"
        : "AI 자동 설계 중";

  const artistrySummary =
    "완성도(15점: 기승전결 호흡·매끄러운 연결) + 메시지 전달력(10점: 선명한 여운) + 소재·공간 고유 매력도(15점: 일반 배경이 아닌 대상만의 시그니처 디테일)";

  const artistryTip =
    appealTrimmed || msgTrimmed
      ? `강조 매력/메시지("${(appealTrimmed || msgTrimmed).slice(0, 34)}…")가 전체 구성과 엔딩 여운에 집중 반영됩니다.`
      : "위 [🏆 공모전·심사 부스터]를 켜고 강조할 장소·계절·소재의 고유 매력 포인트와 핵심 메시지 한 줄을 적으면 40점 작품성 설득력이 대폭 올라갑니다!";

  const axes: RubricAxisStatus[] = [
    {
      id: "tech_30",
      title: "1. 기술성",
      points: 30,
      gradeLabel: "자연스러움·적절성 가드 활성",
      ready: true,
      summary: techSummary,
      tip: techTip,
    },
    {
      id: "creativity_30",
      title: "2. 창의성",
      points: 30,
      gradeLabel: boosterEnabled ? "공모전 차별화 강화 ON" : "뻔한 표현 방지 켜짐",
      ready: true,
      summary: creativeSummary,
      tip: creativeTip,
    },
    {
      id: "artistry_40",
      title: "3. 작품성 (최대 배점★)",
      points: 40,
      gradeLabel: artistryGrade,
      ready: hasRichDetail,
      summary: artistrySummary,
      tip: artistryTip,
    },
  ];

  const checklist: RubricChecklistItem[] = isVideoPack
    ? [
        {
          id: "u_chk_v1",
          category: "기술성 30점",
          text: "인물 손가락·얼굴 왜곡이나 배경이 어색하게 일렁이는(모핑) 프레임을 재생성 또는 컷 편집으로 덜어냈나요?",
        },
        {
          id: "u_chk_v2",
          category: "기술성 30점",
          text: "단순 정지 화면 줌인이 아니라 AI 활용의 이유(일관된 DNA, 시점/질감 연출, BGM·효과음 조화)가 자연스럽게 살아있나요?",
        },
        {
          id: "u_chk_v3",
          category: "창의성 30점",
          text: "평범한 홍보·풍경 나열이 아니라 첫 3~5초 안에 시선을 잡는 참신한 시점과 독창적 해석이 보이나요?",
        },
        {
          id: "u_chk_v4",
          category: "작품성 40점",
          text: "막연한 배경이 아니라 내가 표현하려는 장소·계절·대상만의 고유한 시각·청각 매력이 선명하게 느껴지나요?",
        },
        {
          id: "u_chk_v5",
          category: "작품성 40점",
          text: "마지막 장면이 끝났을 때 기승전결의 완성도와 함께 가슴에 남는 한 줄 메시지가 분명히 전달되나요?",
        },
      ]
    : isMusicPack
      ? [
          {
            id: "u_chk_m1",
            category: "기술성 30점",
            text: "한국어 가사 발음이 뭉개지거나 기계음 노이즈가 튀는 구간 없이 실제 음원처럼 자연스럽게 들리나요?",
          },
          {
            id: "u_chk_m2",
            category: "창의성 30점",
            text: "도입 5초 사운드와 후렴 첫 줄(Killing Hook)이 상투적이지 않고 한 번에 귀에 꽂히나요?",
          },
          {
            id: "u_chk_m3",
            category: "작품성 40점",
            text: "곡의 기승전결(Verse→Chorus→Bridge→Outro)과 주제·계절·공간의 분위기 매력이 끝까지 일관되게 전달되나요?",
          },
        ]
      : [
          {
            id: "u_chk_c1",
            category: "기술성 30점",
            text: "소리 내어 읽거나 전화로 말했을 때 번역투·어색함 없이 한 번에 자연스럽게 들리나요?",
          },
          {
            id: "u_chk_c2",
            category: "창의성 30점",
            text: "'혁신·최고·스마트' 같은 진부한 단어 없이 경쟁사 로고를 붙이면 성립하지 않는 독창적 표현인가요?",
          },
          {
            id: "u_chk_c3",
            category: "작품성 40점",
            text: "대상 고유의 매력과 핵심 메시지가 단 한 줄만 읽어도 머릿속에 선명한 장면으로 그려지나요?",
          },
        ];

  return {
    rubricTitle: boosterEnabled
      ? "공모전·심사 100점 맞춤 점검표 (ON)"
      : "100점 작품 완성도 점검표 (기술30·창의30·작품40)",
    totalPoints: 100,
    axes,
    checklist,
  };
}
