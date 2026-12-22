# 2단계: 원샷 및 단계별 프롬프트 체계

## 두 가지 작업 방식 지원

1. **⚡ 빠르게 한 번에 (원샷 / 올인원)**
   - **원샷 완성 프롬프트 (`templates/oneshot.md`)**: Claude Code / Antigravity / Cursor 같은 코딩 에이전트나 고성능 LLM에 한 번 붙여넣어 기획 검증 → 서버 API 캐싱·보안 아키텍처 → 모바일 반응형 UI → README → 시연 영상·홍보글까지 일괄 생성합니다.
   - **대화형 올인원 프롬프트 (`templates/master_interactive.md`)**: 프롬프트 하나만 붙여넣으면 AI가 0단계부터 6단계까지 한 단계씩 멈추며 사용자의 선택과 피드백을 받아 끝까지 완주합니다.
2. **🪜 꼼꼼하게 단계별로 (`templates/steps/00~06`)**
   - 각 단계에서 AI가 준 답을 검토·수정한 뒤 다음 단계 입력칸에 붙여넣어 완성도를 극대화합니다.

| 단계 | 템플릿 파일 | 핵심 달성 목표 (연관 배점) | 이전 단계 입력 |
|---|---|---|---|
| **원샷** | `oneshot.md` | 기획~코드~README~확산 원샷 일괄 생성 (100점 전체) | 없음 |
| **올인원** | `master_interactive.md` | 0~6단계 대화형 순차 진행 (100점 전체) | 없음 |
| **0. 클리셰 감사** | `steps/00_landscape_audit.md` | 타 참가작 흔한 유형 배제 & 블루오션 빈자리 5개 발굴 (독창성 25) | 없음 |
| **1. 기획안 3종** | `steps/01_concept_pitch.md` | 서로 다른 기획안 3개 도출 & 100점 루브릭 냉정 채점 (전체) | 0단계 리포트 (선택) |
| **2. 사용자·데이터 명세** | `steps/02_user_and_data_spec.md` | README 첫 문장, 첫 화면 3초 카피, 다차원 데이터 수식 확정 (문제 15 + 데이터 20) | 선택한 기획안 |
| **3. 아키텍처·UX** | `steps/03_architecture_ux.md` | 서버 키 은닉, TTL 캐싱, 4대 오류/빈 상태 폴백, 360px 모바일 UX (완성도 20) | 2단계 명세서 |
| **4. 구현 태스크** | `steps/04_build_tasks.md` | 코딩 에이전트 투입용 `### TASK n` 모듈별 프롬프트 생성 (완성도 20) | 3단계 설계서 |
| **5. 심사위원 감사** | `steps/05_rubric_audit.md` | 제출 전 감점 위험 냉정 적발 & 즉시 수정 패치 도출 (100점 방어) | 현재 구현 요약 |
| **6. README·확산** | `steps/06_readme_and_viral.md` | README 전문, 60~90초 시연 영상 대본, 공개 소개글 3종 (문제 15 + 확산 20) | 완성 서비스 요약 |

## 단일 원본(`templates/`) 및 자리표시자 규칙

- `{{변수ID}}`: `manifest.json`의 `variables`에 정의된 값(`select`는 선택된 옵션의 `prompt` 문구, `number`는 범위 검증된 숫자, `text`는 사용자 입력 또는 비었을 때 `empty_prompt`)
- `{{input:입력ID}}`: 이전 단계 결과. 비어 있을 때 선택(`optional: true`) 입력은 `empty_prompt`, 필수 입력은 `[여기에 '…' 내용을 붙여넣으세요]` 안내 문구로 치환
- `{{include:경로}}`: `templates/` 기준 공통 규칙 파일(`partials/*.md`) 재귀 삽입

새 도메인이나 비틀기 전략을 추가하려면 `templates/manifest.json`만 수정하면 Next.js 웹 스튜디오와 CLI 렌더러에 동시에 반영됩니다.
