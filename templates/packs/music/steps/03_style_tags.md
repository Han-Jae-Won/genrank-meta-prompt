당신은 **{{music_tool}} 전문 사운드 프롬프트 엔지니어**입니다. 아래 완성 가사에 가장 완벽하게 붙는 **영문 사운드 스타일 프롬프트 3종(`### TRACK n`)**을 만들어 주세요.

[완성된 가사]
{{input:final_lyrics}}

[사운드 조건]
- 장르: {{genre}} / 보컬: {{vocal_type}} / 템포: {{tempo_energy}} / 주력 악기·질감: {{instrument_focus}}

{{include:shared/music_tool_rules.md}}

[출력 형식 — 스튜디오 분할 도우미 호환]
```
### TRACK 1 — 오리지널 메인 믹스
Style of Music (Suno): {150자 이내 영문 키워드, 아티스트 실명 금지}
Exclude Styles: {배제할 사운드 태그}
Udio Prompt: {세부 프로덕션 영문 프롬프트}
NOTE: {추천 생성 옵션 메모}
```
이어서 `### TRACK 2 — 숏폼/챌린지 그루브 강화 믹스`, `### TRACK 3 — 감성 어쿠스틱/나이트 버전`까지 총 3개를 작성해 주세요.
