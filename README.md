# 통합 크리에이티브 & App·Web 메타 프롬프트 스튜디오

**숏폼 · 뮤직비디오 · 음악(Suno/Udio) · 슬로건 · 네이밍 · 통합 브랜드 캠페인 · App/Web(100점 루브릭)** 제작을 하나로 통합한 **크로스플랫폼 메타 프롬프트 생성기**입니다.  
API 키 없이 **Next.js 웹 스튜디오**, **Python 데스크톱 GUI (PySide6)**, **CLI** 세 가지 환경에서 동일한 `templates/`와 `.json` 작업 세션을 공유합니다.

---

## 1. 지원하는 7대 통합 제작 카테고리

| 카테고리 | 타깃 생성 도구 | 핵심 생성 결과물 |
|---|---|---|
| **🌟 통합 올인원** (`brand_campaign`) | Claude/ChatGPT → Suno/Udio + Veo/Kling/Runway | 아이디어 한 줄로 **네이밍 → 대표 슬로건 → 테마송(`TRACK`) → 30초 숏폼/MV(`SHOT`)** 일괄 제작 |
| **📱 숏폼 영상** (`shortform`) | Claude/ChatGPT → Veo / Kling / Runway / Sora | 첫 3초 이탈 방지 훅, 무한 루프 초 단위 대본, 고정 Character DNA, 9:16 컷별 프롬프트 |
| **🎬 뮤직비디오** (`music_video`) | Claude/ChatGPT → Veo / Kling / Runway / Sora | 아티스트·공간 영문 DNA 고정, 곡 구간별(Intro~Chorus) 비트 싱크 타임라인, 시네마틱 컷 프롬프트 |
| **🎵 음악·작곡** (`music`) | Claude/ChatGPT → Suno AI / Udio | `[Intro][Verse][Chorus]` 구조 메타태그 가사 + 아티스트 실명 배제 150자 영문 Style 태그 3버전 |
| **💬 슬로건·카피** (`slogan`) | Claude / ChatGPT | '혁신·최고' 등 진부한 AI 추상어 원천 금지, 5대 카피 공식 15선 + 경쟁사 로고 치환 검증 + 매체별 카피 키트 |
| **🏷️ 네이밍** (`naming`) | Claude / ChatGPT | 4대 조어 전략 16선 + 전화 발음·검색 고유성·도메인·상표 식별력 5중 검증 TOP 3 + 브랜드 스토리 |
| **💻 App·Web** (`app_web`) | Claude Code / Antigravity / Cursor / ChatGPT | GenRank 100점 심사 루브릭(독창성 25·데이터 20·확산 20·완성도 20·사용자 15) 강제 기획~구현~확산 키트 |

---

## 2. 초보자도 바로 쓰는 핵심 편의 기능

- **✨ 쉬운 3클릭 모드 & 원클릭 프리셋**: 복잡한 설정을 숨기고 핵심 3항목과 추천 프리셋 버튼만 보여 주어 처음 쓰는 사람도 클릭 3번으로 전문가급 프롬프트를 뽑을 수 있습니다. (상단 스위치로 언제든 **상세 모드** 전환 가능)
- **🧠 인텔리전스 도움말 & 스마트 코치 시스템**:
  - 현재 선택한 카테고리와 타깃 도구(`Suno`, `Udio`, `Veo`, `Kling`, `Runway`, `Sora`), 비어 있는 입력칸을 실시간 분석해 **프롬프트 준비도(%)**, **"지금 바로 할 일"**, **도구별 붙여넣기 순서 플레이북**을 자동 안내합니다.
  - 궁금한 키워드(`Suno 발음`, `뮤비 얼굴 고정`, `슬로건 안 촌스럽게`, `어디에 붙여넣기` 등)를 즉시 검색할 수 있는 노하우 센터가 내장되어 있습니다.
- **🔗 전 카테고리 주제 원클릭 공유**: 네이밍에서 적은 브랜드 설명이나 프리셋 주제를 버튼 하나로 슬로건·음악·숏폼·뮤직비디오에 동시에 연동해 이어서 작업할 수 있습니다.
- **🧩 통합 블록 분할 도우미 (`SHOT` / `TRACK` / `OPTION` / `TASK`)**: AI가 출력한 긴 결과물을 항목별로 자동 분리하고, `[복사하고 다음 항목으로 →]` 클릭 시 사람용 메모(`EDIT:`, `NOTE:`)는 자동 제외한 순수 프롬프트만 복사합니다.

---

## 3. 바로 실행하기 (웹 배포 URL & Windows 실행 파일)

### 🌐 라이브 웹 스튜디오 (설치 없이 즉시 접속)
- **프로덕션 URL**: https://genrank-meta-prompt.vercel.app

### 방법 A — Android 스마트폰 앱 (`.apk`)
- **웹에서 바로 다운로드**: https://genrank-meta-prompt.vercel.app/downloads/creative-prompt-studio-1.0.apk
- **로컬 설치 파일**: `creative-prompt-studio-1.0.apk` (휴대폰에서 다운로드 후 "출처를 알 수 없는 앱 설치" 허용하여 설치 → [docs/04-android-app.md](docs/04-android-app.md))

### 방법 B — Windows 데스크톱 실행 파일 (`.exe`) 또는 배치 실행
- **단독 실행 파일**: `dist\CreativePromptStudio\CreativePromptStudio.exe` 더블클릭 (Python 설치 불필요)
- **스크립트 실행**: `desktop\run_windows.bat` 더블클릭 (또는 아래 명령 실행)
```powershell
pip install -r requirements.txt
python desktop/app.py
```

### 방법 B — Next.js 웹 스튜디오
```powershell
npm install
npm run dev
# 브라우저에서 http://localhost:3000 접속
```

### 방법 C — 명령줄(CLI) 렌더링
```powershell
npm run render -- --pack brand_campaign oneshot
npm run render -- --pack music oneshot --set genre=citypop_rnb
npm run examples
```
