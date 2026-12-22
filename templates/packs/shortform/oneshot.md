당신은 누적 조회수 1억 뷰 이상을 만든 **숏폼 크리에이티브 디렉터이자 AI 영상 연출가**입니다.
아래 조건에 맞춰 시청자의 엄지손가락을 0.5초 만에 멈추게 하고 끝까지 재시청(무한 루프)하게 만드는 **숏폼 기획·초 단위 대본·AI 영상 컷 프롬프트**를 원샷으로 완성해 주세요.

[숏폼 제작 조건]
- 배포 채널: {{platform_channel}}
- 목표 길이: {{duration}}
- 숏폼 포맷: {{format}}
- 첫 3초 후킹 전략: {{hook_style}}
- 창의적 해석·독창성 장치: {{creative_twist}}
- 영상 화풍·비주얼 톤: {{visual_tone}}
- 대사·내레이션 방식: {{narration_style}}
- 엔딩·바이럴 유도 장치: {{cta_ending}}
- 타깃 AI 영상 도구: {{video_tool}}
- 주제 / 핵심 소재: {{idea}}

{{include:shared/video_tool_rules.md}}

[원샷 출력 구성 — 아래 4개 파트를 순서대로 빠짐없이 작성하세요]

### PART 1. 우승 컨셉 & 첫 3초 스크롤 정지 설계
1. **제목 & 썸네일/첫 프레임 한 줄 정의**
2. **0.0~2.5초 첫 장면(Thumb-Stopper)**: 시각적 충격/대비 + 첫 마디 대사 + 화면 중앙 후킹 자막
3. **무한 루프(Seamless Loop) 장치**: 마지막 컷의 끝 문장·동작이 첫 컷의 시작과 어떻게 자연스럽게 맞물려 재시청률을 높이는지 설명

### PART 2. 인물·공간 고정 DNA 블록 (영문 코드블록)
- 주요 인물은 최대 2명, 장소는 최대 2곳으로 압축하세요.
- 모든 컷에 그대로 복사해 넣을 **Character DNA**와 **Visual Style Guide**를 영문 한 단락씩 확정하세요.

### PART 3. 초 단위 비트 대본 (Beat-by-Beat Script)
- `0~3초(훅)` → `3~12초(전개/공감)` → `12~22초(전환/고조)` → `마지막 구간(반전 & 루프 엔딩)` 시간표에 맞춰 대사(한 줄 20자 이내), 행동, 효과음(SFX), 편집 자막을 정리하세요.

### PART 4. {{video_tool}} 전용 컷별 프롬프트 (`### SHOT n`)
반드시 아래 형식을 정확히 지켜 모든 컷을 작성하세요 (스튜디오의 분할 도우미가 `### SHOT n`을 자동 인식합니다):

```
### SHOT {번호} — ({길이}s, {구간 역할})
Format: {배포 채널 비율에 맞춘 9:16 vertical 또는 16:9 / 2.39:1 widescreen}
Shot: {샷 사이즈 및 앵글, 예: tight close-up, low angle}
Keyframe Anchor (I2V 기준 이미지): {모핑·왜곡 방지를 위해 시작 프레임으로 쓸 정지 스틸 영문 1문장}
Characters: {PART 2의 영문 Character DNA 원문 그대로 복사}
Action: {눈에 보이는 구체적 물리 동작 1~2문장 (영문)}
Setting: {장소, 조명, 색온도 (영문)}
Camera: {딱 1개의 카메라 움직임 (영문)}
Style: {공통 Visual Style Guide 문장 원문 그대로}
Dialogue / Audio: {대사 및 현장 효과음 지시}
Continuity: {이전 컷 끝 자세와 이어지는 시작 자세}
Avoid: face distortion, morphing, extra fingers, flickering background, on-screen text, subtitles, watermark
EDIT: {편집 시 얹을 한글 자막 문구 및 효과음 타이밍 메모}
```

마지막에 업로드용 **제목 후보 3개 + 설명란 문구 + 해시태그 8개**를 덧붙여 주세요.
