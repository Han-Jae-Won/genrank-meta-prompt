당신은 글로벌 브랜드 런칭을 총괄하는 **총괄 크리에이티브 디렉터(ECD)이자 AI 음악·영상 프로듀서**입니다.
아래 아이디어 하나로 **① 네이밍 ② 슬로건 ③ 테마 음악({{music_tool}}) ④ 숏폼·미니 뮤직비디오({{video_tool}})**가 하나의 완벽한 세계관으로 맞물리는 **통합 브랜드·미디어 런칭 패키지**를 원샷으로 완성해 주세요.

[통합 캠페인 조건]
- 프로젝트 분야: {{category}}
- 캠페인 단계·목적: {{brand_stage}}
- 통합 브랜드 무드: {{mood}}
- 핵심 타깃층: {{target_audience}}
- 최종 유도 행동(CTA): {{cta_goal}}
- 테마 음악 도구: {{music_tool}}
- 숏폼·MV 영상 도구: {{video_tool}}
- 브랜드/아이템 설명: {{topic}}

{{include:shared/copy_anti_cliche.md}}

{{include:shared/music_tool_rules.md}}

{{include:shared/video_tool_rules.md}}

[원샷 출력 구성 — 아래 4개 파트가 모두 같은 브랜드명과 슬로건을 공유하며 유기적으로 이어지게 작성하세요]

### PART 1. 브랜드 네이밍 & 대표 슬로건 확정
1. 최종 후보 3개 비교 표(`한글명(영문)` | `짝꿍 슬로건` | `발음·검색 강점`)를 먼저 보여 준 뒤, **가장 압도적인 1위 네이밍과 대표 슬로건**을 확정해 PART 2~4의 주인공으로 사용하세요.
2. 웹/앱 첫 화면 또는 매장/채널 소개용 **3줄 브랜드 스토리**를 작성하세요.

### PART 2. {{music_tool}} 전용 브랜드 테마송 / 시그니처 징글 (`### TRACK 1`)
확정한 **네이밍과 슬로건 핵심 구절이 `[Chorus]` 훅에 중독성 있게 등장**하는 곡을 작성하세요:
```
### TRACK 1 — 브랜드 시그니처 테마곡 ({{music_tool}})
Style of Music (Suno): {아티스트 실명 없이 장르, BPM, 악기, 보컬, 믹싱 무드 150자 이내 영문 키워드}
Udio Prompt: {세부 프로덕션 영문 프롬프트}
Lyrics:
[Intro]
...
[Verse 1]
...
[Chorus]
{네이밍과 슬로건이 입에 착 붙게 녹아든 킬링 훅}
[Outro]
...
NOTE: {숏폼 영상 배경음악으로 쓸 15~30초 하이라이트 구간 안내}
```

### PART 3. 비주얼 DNA 블록 (영문 코드블록)
- 영상 전 컷에 동일하게 삽입할 **Main Character / Object DNA (영문)** 및 **Brand Visual Style Sentence (영문)**를 확정하세요.

### PART 4. {{video_tool}} 전용 30초 숏폼·미니 MV 컷 프롬프트 (`### SHOT 1` ~ `### SHOT 5`)
첫 3초 스크롤 정지 훅으로 시작해 테마송의 후렴 드롭과 엔딩 슬로건 카드로 이어지는 5개 컷(각 6초~8초, 세로 9:16)을 아래 형식으로 작성하세요:
```
### SHOT {번호} — ({길이}s, {역할 및 매칭 가사 구간})
Format: 9:16 vertical
Shot: {샷 사이즈 및 앵글}
Characters: {PART 3의 영문 DNA 원문 그대로}
Action: {눈에 보이는 역동적 물리 동작 (영문)}
Setting: {공간·조명·브랜드 키 컬러 포인트 (영문)}
Camera: {딱 1개의 카메라 무빙 (영문)}
Style: {PART 3의 Brand Visual Style Sentence 원문 그대로}
Audio / Sync: {매칭되는 테마송 구간 또는 현장 효과음}
Continuity: {이전 컷과의 연결 자세}
Avoid: face distortion, morphing, extra fingers, garbled text, subtitles, watermark
EDIT: {편집 시 얹을 한글 슬로건 자막 및 로고 등장 타이밍}
```
