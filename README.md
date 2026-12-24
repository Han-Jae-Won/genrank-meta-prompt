# 통합 크리에이티브 & App·Web 메타 프롬프트 스튜디오

**숏폼 · 뮤직비디오 · 음악(Suno/Udio) · 슬로건 · 네이밍 · 통합 브랜드 캠페인 · App/Web** 제작을 하나로 통합한 **크로스플랫폼 메타 프롬프트 생성기**입니다.  
API 키 없이 **Next.js 웹 스튜디오**, **Python 데스크톱 GUI (PySide6)**, **Android 앱**, **CLI** 환경에서 동일한 `templates/`와 `.json` 작업 세션을 공유합니다.

---

## 1. 지원하는 8대 통합 제작 카테고리

| 카테고리 | 타깃 생성 도구 | 핵심 생성 결과물 |
|---|---|---|
| **🌟 통합 올인원** (`brand_campaign`) | Claude/ChatGPT → Suno/Udio + Veo/Kling/Runway | 아이디어 한 줄로 **네이밍 → 대표 슬로건 → 테마송(`TRACK`) → 30초 숏폼/MV(`SHOT`)** 일괄 제작 |
| **📱 숏폼·영상** (`shortform`) | Claude/ChatGPT → Veo / Kling / Runway | 세로 숏폼(9:16)부터 가로 시네마·공모전 필름(16:9·2.39:1)까지 첫 3초 훅, 고정 DNA, 위화감 0% 컷 프롬프트 |
| **🎬 뮤직비디오** (`music_video`) | Claude/ChatGPT → Veo / Kling / Runway | 아티스트·공간 영문 DNA 고정, 곡 구간별(Intro~Chorus) 비트 싱크 타임라인, 시네마틱 컷 프롬프트 |
| **🎵 음악·작곡** (`music`) | Claude/ChatGPT → Suno AI / Udio | `[Intro][Verse][Chorus]` 구조 메타태그 가사 + 아티스트 실명 배제 150자 영문 Style 태그 3버전 |
| **💬 슬로건·카피** (`slogan`) | Claude / ChatGPT | '혁신·최고' 등 진부한 AI 추상어 원천 금지, 5대 카피 공식 15선 + 경쟁사 로고 치환 검증 + 매체별 카피 키트 |
| **🏷️ 네이밍** (`naming`) | Claude / ChatGPT | 4대 조어 전략 16선 + 전화 발음·검색 고유성·도메인·상표 식별력 5중 검증 TOP 3 + 브랜드 스토리 |
| **💻 App·Web** (`app_web`) | Claude Code / Antigravity / Cursor / ChatGPT | 아이디어 한 줄로 어떤 웹사이트·앱이든 기획~설계~구현~배포 안내 (문제 25·사용성 25·완성도 20·보안 15·차별성 15 점검) |
| **🏆 GenRank 공모전** (`genrank_contest`) | Claude Code / Antigravity / Cursor / ChatGPT | GenRank.com 데이터를 쓰는 공모전 출품작 전용. 심사 루브릭(독창성 25·데이터 20·확산 20·완성도 20·사용자 15) 기반 기획~구현~확산 키트 |

---

## 2. 핵심 편의 기능 & 워크플로 UX

- **🏆 전 탭 범용 100점 품질 진단(기술30·창의30·작품40) & 공모전 출품 부스터**: 모든 카테고리 공통 규칙에 **① 기술성(AI 활용 적절성·구현 자연스러움/모핑 방지) ② 창의성(참신한 해석·독창적 표현) ③ 작품성(완성도·메시지 전달력·소재 고유 매력도)** 기준이 내장되어 있으며, 어떤 탭에서든 **`[범용 공모전·심사 100점 부스터]`** 를 켜고 자유 주제·매력 포인트·맞춤 배점표를 적으면 심사 방어 수칙과 **출품 신청서(기획의도·AI 기술 노트)** 가 자동 결합됩니다.
- **🪄 초보자 4단계 안내 마법사 & 🧭 실시간 신호등 다음 단계 도우미**: 입문자를 위한 4단계 마법사, 클릭형 한장 그림 도식, 그리고 화면 상단에서 진행률을 추적하며 다음 버튼을 바로 띄워주는 실시간 신호등 내비게이터를 제공합니다.
- **✨ 쉬운 3클릭 모드 & 활성 프리셋 · 내 프리셋 저장**: 핵심 3항목과 추천 프리셋만 보여 주어 클릭 3번으로 전문가급 프롬프트를 완성하며, 자주 쓰는 설정은 **`[+ 내 프리셋 저장]`** 으로 등록해 원클릭 재사용할 수 있습니다.
- **📁 다중 작업 슬롯 & 🔗 URL 설정 공유 링크**: 브라우저 내에서 여러 캠페인/아이디어를 슬롯별로 분리·복제하여 비교 작업할 수 있고, **`[설정 링크 공유]`** 버튼으로 현재 카테고리·옵션을 URL 링크 하나로 팀원에게 공유할 수 있습니다.
- **👁️ 구조화 하이라이트 뷰어 & ✏️ 직접 다듬기 · 토큰 계산**: 긴 프롬프트의 섹션 구조를 정리해 보여주고 내가 입력한 조건이 반영된 위치를 실시간 하이라이트하며, 예상 토큰 수 표시 및 잠금 해제 직접 수정(원본 복원 지원)을 제공합니다.
- **🚀 복사 + 타깃 AI 원클릭 런처**: 프롬프트 복사와 동시에 Claude / ChatGPT / Gemini 새 탭을 바로 열거나, 분할 도우미에서 Suno / Udio / Google Flow(Veo) / Kling / Runway 생성 창으로 즉시 연결합니다.
- **🧩 고도화된 블록 분할 도우미 (`SHOT` / `TRACK` / `OPTION` / `TASK`)**:
  - **Suno/Udio 칸별 개별 복사**: `TRACK` 블록 선택 시 **`[🎵 Style 태그만 복사]`** 와 **`[🎤 가사(Lyrics)만 복사]`** 버튼을 분리 제공합니다.
  - **`EDIT:` / `NOTE:` 시각 카드 분리 & 자막 추출**: 클립보드 복사 시 자동 제외되는 편집/자막 지시를 별도 카드로 분리 표시하고, **`[🎬 자막 큐시트(.md)]`** 및 **`[💬 .srt 자막]`** 파일로 즉시 내려받을 수 있습니다.
- **⌨️ 단축키 · ☀️/🌙 라이트/다크 테마 · 📱 모바일 플로팅 복사 바**: `Ctrl/Cmd + Enter`(즉시 복사), `Ctrl/Cmd + K`(도움말 검색), 분할 도우미 `↑/↓/Enter` 연속 복사, 라이트/다크 모드 전환, 모바일 하단 고정 액션 바를 지원합니다.

---

## 3. 바로 실행하기 (웹 배포 URL & 로컬 실행)

### 🌐 라이브 웹 스튜디오
- **프로덕션 URL**: https://genrank-meta-prompt.vercel.app

### 방법 A — Next.js 웹 스튜디오
```powershell
npm install
npm run dev
# 브라우저에서 http://localhost:3000 접속
```

### 방법 B — Python 데스크톱 실행 (`PySide6`)
```powershell
pip install -r requirements.txt
python desktop/app.py
```

### 방법 C — 명령줄(CLI) 렌더링 및 검증
```powershell
npm run render -- --pack brand_campaign oneshot
npm run render -- --pack music oneshot --set genre=citypop_rnb
npm test
npm run typecheck
npm run build
```
