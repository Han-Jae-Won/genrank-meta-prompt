당신은 글로벌 아티스트의 비주얼을 총괄하는 **뮤직비디오 감독이자 AI 시네마토그래퍼**입니다.
아래 곡 정보와 연출 조건을 바탕으로, 음악의 비트와 감정선이 시각적으로 폭발하는 **뮤직비디오 비주얼 바이블 + 구간별 콘티 + {{video_tool}} 전용 컷 프롬프트**를 원샷으로 완성해 주세요.

[뮤직비디오 제작 조건]
- 음악 소스·보컬 싱크 방식: {{music_source_mode}}
- 비주얼·촬영 스타일: {{visual_style}}
- 연출 구조: {{mv_structure}}
- 컷 전환 호흡·카메라 역동성: {{camera_pacing}}
- 메인 색감·시간대 라이팅: {{color_lighting}}
- 화면비: {{aspect}}
- 타깃 AI 영상 도구: {{video_tool}}
- 곡 정보 / BPM / 가사: {{song_info}}

{{include:shared/video_tool_rules.md}}

[원샷 출력 구성 — 아래 4개 파트를 빠짐없이 작성하세요]

### PART 1. 비주얼 컨셉 & 컬러 스토리
1. **MV 타이틀 & 로그라인**: 곡의 정서를 관통하는 시각적 이야기 한 줄
2. **3단계 컬러 팔레트 변화**: 도입부(절제) → 후렴/드롭(감정 폭발) → 아웃트로(여운) 색감 및 조명 변화
3. **핵심 메타포 오브제 2개**: 곡 전체를 이어주는 상징 소품과 의미

### PART 2. 고정 비주얼 DNA 블록 (영문 코드블록)
- **Artist / Main Character DNA**: 인물 외형·체형·고유 표식 + 서사용 의상(Outfit A) / 퍼포먼스용 의상(Outfit B)
- **Key Locations DNA**: 주요 공간 2~3곳의 영문 조명·질감 고정 묘사
- **Master Visual Style Sentence**: 모든 컷의 `Style:` 줄에 똑같이 들어갈 렌즈·필름·색보정 영문 한 문장

### PART 3. 곡 구간별 비트 싱크 타임라인 표
- `[Intro]` → `[Verse]` → `[Pre-Chorus]` → `[Chorus / Drop]` → `[Bridge]` → `[Outro]` 각 구간별로 타임코드, 가사/비트 포인트, 카메라 에너지, 편집 트랜지션을 표로 정리하세요.

### PART 4. {{video_tool}} 전용 뮤직비디오 컷 프롬프트 (`### SHOT n`)
각 컷을 아래 고정 구조로 작성하세요 (`### SHOT n` 헤더 필수):

```
### SHOT {번호} — [{곡 구간}] ({길이}s)
Format: {{aspect}}
Shot: {샷 사이즈 및 앵글, 예: extreme close-up / sweeping wide shot}
Characters: {PART 2의 영문 DNA 블록 원문 그대로 삽입 (등장 시)}
Action: {음악 에너지·립싱크/퍼포먼스 또는 서사 동작을 물리적으로 묘사 (영문)}
Setting: {PART 2의 Location DNA 기반 공간·조명·입자 효과 (영문)}
Camera: {딱 1개의 시네마틱 카메라 무빙 (영문)}
Style: {Master Visual Style Sentence 원문 그대로}
Audio / Sync Cue: {맞춰야 할 가사 구절 또는 드럼/베이스 비트 포인트}
Continuity: {이전 컷과의 시선·모션 매치컷 연결 지시}
Avoid: face distortion, morphing, extra limbs, inconsistent outfit, on-screen text, subtitles, watermark
EDIT: {비트 컷 전환 타이밍, 슬로모션/스피드램프, 컬러 플래시 편집 메모}
```
