export interface RubricAxisStatus {
  id: string;
  title: string;
  points: number;
  gradeLabel: string;
  ready: boolean;
  summary: string;
  tip: string;
}

export function evaluateRubricCoverage(values: Record<string, string>): {
  totalPoints: number;
  axes: RubricAxisStatus[];
} {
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

  return {
    totalPoints: axes.reduce((acc, cur) => acc + cur.points, 0),
    axes,
  };
}
