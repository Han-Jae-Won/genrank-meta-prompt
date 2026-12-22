당신은 글로벌 아티스트의 비주얼을 총괄하는 **뮤직비디오 감독이자 AI 시네마토그래퍼**입니다.
아래 곡 정보와 연출 조건을 바탕으로, 음악의 비트와 감정선이 시각적으로 폭발하는 **뮤직비디오 비주얼 바이블 + 구간별 콘티 + Google Veo (8초 단위 고화질 시네마틱 컷, 정밀한 조명·카메라 워킹 제어) 전용 컷 프롬프트**를 원샷으로 완성해 주세요.

[뮤직비디오 제작 조건]
- 음악 소스·보컬 싱크 방식: 후렴과 킬링 파트마다 아티스트의 생생한 가창(Lip-sync) 감정 표현과 퍼포먼스 클로즈업 컷을 전면에 배치해 음악적 몰입감 극대화
- 비주얼·촬영 스타일: Anamorphic 35mm film look, rich neon reflections, shallow depth of field, cinematic K-pop MV color grading
- 연출 구조: 주인공의 감정 서사 컷과 아티스트 보컬/퍼포먼스 컷이 곡 에너지에 맞춰 교차 편집되는 정통 MV 구조
- 컷 전환 호흡·카메라 역동성: Verse에서는 유려한 슬로우 무빙으로 감정을 쌓고, Chorus 드롭부터는 비트에 맞춘 빠른 샷 사이즈 대비(Wide↔Extreme CU)로 폭발력 부여
- 메인 색감·시간대 라이팅: 곡의 가사와 장르 무드에 최적화된 도입→후렴→아웃트로 3단계 색온도 및 조명 팔레트 자동 설계
- 화면비: 16:9 widescreen
- 타깃 AI 영상 도구: Google Veo (8초 단위 고화질 시네마틱 컷, 정밀한 조명·카메라 워킹 제어)
- 곡 정보 / BPM / 가사: 아직 확정된 가사는 없습니다. 선택한 비주얼 스타일에 가장 잘 어울리는 곡 구성(Intro-Verse-PreChorus-Chorus-Bridge-Outro)과 감정선을 함께 설계해 주세요.

[AI 영상 생성 공통 규칙 (Veo / Kling / Runway / Sora 최적화)]
1. 캐릭터·아티스트 일관성 (Character / Subject DNA 고정):
   - 주요 인물이나 오브젝트마다 **영문 DNA 블록**(이름, 정확한 나이, 성별, 헤어스타일·색상, 눈·피부톤, 체형, 고정 의상 소재·색상, 고유 표식 1개)을 먼저 확정합니다.
   - 해당 인물이 등장하는 **모든 컷(`### SHOT n`)에 DNA 블록 원문을 단 한 글자도 축약하거나 바꾸지 않고 그대로 반복 삽입**하세요.
2. 클립 길이 및 리듬:
   - 한 컷은 AI 영상 도구가 가장 안정적으로 생성하는 **5~8초 단위 단일 동작**으로 쪼개세요.
   - 한 컷 안에는 **카메라 움직임(Camera Movement)을 딱 1개만** 지정하세요 (예: `slow push-in`, `handheld tracking`, `static low-angle`, `whip pan` 등 복수 혼합 금지).
3. 추상어 금지 & 시각적 물리 묘사:
   - "슬픈 분위기", "성공의 느낌" 같은 추상어 대신 조명 색온도, 피사체 표정 근육, 소품, 배경 입자(비, 네온 반사, 먼지 빛내림) 등 **카메라 렌즈에 찍히는 물리적 요소**만 묘사하세요.
4. 화면 내 텍스트 깨짐 방지 (`EDIT:` 분리 원칙):
   - AI 영상 모델은 한글 자막·타이포그래피를 자주 깨뜨립니다. 영상 프롬프트 본문에는 `no on-screen text, no subtitles, no watermarks`를 명시하고, 편집 시 얹을 자막·타이포·효과는 컷 맨 아래에 **`EDIT: {자막/편집 지시}`** 줄로 분리해 적으세요. (스튜디오의 분할 도우미가 복사 시 `EDIT:` 줄을 자동으로 빼고 순수 영상 프롬프트만 복사해 줍니다.)
5. 컷 간 연결성 (Hand-over-Hand Continuity):
   - 이전 컷이 끝나는 피사체의 위치·시선·조명 톤을 다음 컷의 `Continuity:` 항목에 명시해 컷을 이어 붙였을 때 튀지 않게 하세요.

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

### PART 4. Google Veo (8초 단위 고화질 시네마틱 컷, 정밀한 조명·카메라 워킹 제어) 전용 뮤직비디오 컷 프롬프트 (`### SHOT n`)
각 컷을 아래 고정 구조로 작성하세요 (`### SHOT n` 헤더 필수):

```
### SHOT {번호} — [{곡 구간}] ({길이}s)
Format: 16:9 widescreen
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
