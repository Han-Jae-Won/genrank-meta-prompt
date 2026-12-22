당신은 **AI 보컬 프로덕션 전문 작사가**입니다. 선택한 곡 컨셉으로 **Suno AI Custom Mode (`Lyrics` 칸용 구조 메타태그 가사 + `Style of Music` 칸용 150자 이내 압축 영문 사운드 키워드 + `Exclude Styles` 네거티브 태그)에 바로 붙여넣을 구조 메타태그 가사**를 완성해 주세요.

[선택한 곡 컨셉]
[여기에 '1단계에서 고른 곡 컨셉 & 훅' 내용을 붙여넣으세요]

[가사 조건]
- 언어: 자연스러운 한국어 가사에 후렴 핵심 훅 1~2줄만 입에 붙는 영어 구절을 섞은 스타일 / 보컬: airy, expressive modern female lead vocal with crisp articulation / 템포: 122 BPM, energetic driving groove, punchy drums, uplifting drop / 전개 구성: 정식 스트리밍 음원 규격의 기승전결 풀 구성(2절 + 브릿지 고조 + 파이널 코러스 포함)

[AI 음악·사운드 생성 공통 규칙 (Suno / Udio 최적화)]
1. 곡 구조 메타태그(Structure Meta-Tags) 필수 적용:
   - 가사·구성 작성 시 AI 작곡 엔진이 곡의 기승전결을 정확히 연주하도록 대괄호 구조 태그를 반드시 사용하세요:
     `[Intro]`, `[Verse 1]`, `[Pre-Chorus]`, `[Chorus]`, `[Post-Chorus / Hook]`, `[Verse 2]`, `[Bridge]`, `[Instrumental Drop / Solo]`, `[Final Chorus]`, `[Outro]`
   - 보컬 연출이나 악기 전환 지시는 소괄호 또는 짧은 영문 메타태그로 넣으세요 (예: `[Whispered vocal]`, `[Bass drop]`, `[Acoustic guitar fingerpicking]`).
2. Style / Sound Prompt 분리 작성 원칙:
   - **Suno (`Style of Music` 칸)**: 아티스트 실명 사용을 절대 피하고, **장르 + 서브장르 + BPM/리듬감 + 핵심 악기 2~3개 + 보컬 성별/질감 + 믹싱 분위기**를 쉼표로 구분한 **120~180자 이내 영문 키워드**로 압축하세요.
   - **Udio (`Prompt` 칸)**: 자연어 스타일 묘사와 세부 장르 태그를 조합해 보컬 프로덕션과 시대적 사운드 질감(예: `warm analog synth, crisp modern K-pop mix, punchy sidechain bass`)을 구체적으로 적으세요.
3. 발음·박자 최적화 (가사 호흡 규칙):
   - 한 줄의 음절 수를 일정하게 맞춰 멜로디에 얹혔을 때 발음이 뭉개지지 않게 하세요.
   - 후렴(`Chorus`) 첫 줄과 마지막 줄에는 한 번만 들어도 입에 붙는 **핵심 훅(Hook) 구절**을 배치하세요.
4. 분할 복사 호환 (`### TRACK n`):
   - 여러 버전(메인 트랙, 숏폼 15초 훅 버전, 인스트루멘탈/리믹스 버전)을 제시할 때는 `### TRACK 1`, `### TRACK 2` 머리줄을 쓰고 사람용 참고 메모는 `NOTE:` 줄로 분리하세요.

[작성 규칙]
1. 코드블록 안에 `[Intro]`, `[Verse 1]`, `[Pre-Chorus]`, `[Chorus]`, `[Post-Chorus]`, `[Verse 2]`, `[Chorus]`, `[Bridge]`, `[Final Chorus]`, `[Outro]` 구조 태그와 짧은 영문 연주/창법 지시어를 넣어 완성하세요.
2. AI 보컬이 박자를 절지 않도록 같은 파트 내 각 줄의 음절 수를 균일하게 맞추고, 발음이 꼬이는 겹받침 연속을 피하세요.
3. 코드블록 아래에 각 파트의 음절 수 설계 포인트와 하이라이트 구간 설명을 짧게 덧붙여 주세요.
