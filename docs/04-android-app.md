# 4단계: Android 앱 (Kotlin + Jetpack Compose)

Next.js 웹 스튜디오 및 Python 데스크톱 앱과 완전히 동일한 8대 카테고리(`templates/`)와 인텔리전스 도움말(`help_kb.json`)을 스마트폰에서 사용합니다.

## 설치 방법
1. 프로젝트 루트의 `creative-prompt-studio-1.0.apk` (또는 `android/app/build/outputs/apk/release/app-release.apk`) 파일을 안드로이드 휴대폰으로 옮깁니다.
2. 파일을 탭하고 **"출처를 알 수 없는 앱 설치"**를 허용한 뒤 설치합니다.
   - 개인 즉시 설치용으로 디버그 서명이 적용되어 있어 Google Play 프로텍트 안내가 뜨면 **[무시하고 설치]**를 누르면 됩니다.

## 모바일 화면 구성
- **상단 바**: 8대 통합 카테고리(`🌟 통합 올인원` · `📱 숏폼` · `🎬 뮤직비디오` · `🎵 음악` · `💬 슬로건` · `🏷️ 네이밍` · `💻 App·Web` · `🏆 GenRank 공모전`) 가로 스크롤 탭, `[✨ 쉬운 모드 / ⚙️ 상세 모드]` 스위치, 메뉴(`⋮` — 전 카테고리 주제 공유, Web·PC 호환 `.json` 작업 내보내기, 새 작업)
- **조건 설정 탭**: 원터치 예시 프리셋 칩 + 쉬운 모드 핵심 항목 입력
- **프롬프트 탭**: 원샷 / 올인원 / 단계별 프롬프트 조립, 클립보드 원터치 붙여넣기(`📋`), **🧠 스마트 코치 배너(준비도 % + 지금 할 일)**, `[프롬프트 복사]` 및 `[공유]`(Claude / ChatGPT 앱으로 바로 전송)
- **분할 도우미 탭**: `SHOT` · `TRACK` · `OPTION` · `TASK` 자동 분할 및 `[복사하고 다음 항목 →]` (`EDIT:` / `NOTE:` 메모 제외 복사)
- **도움말 탭**: 실시간 키워드 검색 및 선택 도구별(Suno, Udio, Veo, Kling, Runway) 붙여넣기 플레이북

## 빌드 명령
```powershell
cd D:\prj\genrank-meta-prompt\android
.\gradlew.bat -p engine test
.\gradlew.bat assembleRelease
```
