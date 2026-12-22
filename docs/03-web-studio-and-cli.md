# 3단계: Next.js 웹 스튜디오 · Python 데스크톱 GUI · 인텔리전스 도움말 가이드

## 1. 두 가지 GUI 앱이 완전히 같은 데이터를 공유합니다

| 항목 | Next.js 웹 스튜디오 (`src/`) | Python 데스크톱 앱 (`desktop/`) |
|---|---|---|
| 실행 명령 | `npm run dev` (`http://localhost:3000`) | `desktop\run_windows.bat` 또는 `python desktop/app.py` |
| 템플릿 원본 | `templates/packs.json` & `templates/packs/*` | 동일 (`templates/` 직접 참조) |
| 인텔리전스 도움말 | `templates/help_kb.json` + `src/lib/intelligence-help.ts` | 동일 (`templates/help_kb.json` + `desktop/core.py`) |
| 작업 파일 호환 | 브라우저 `localStorage` 자동저장 + `.json` 내보내기/불러오기 | `~/.genrank_creative_studio/autosave.json` + 동일 `.json` 호환 |

## 2. 초보자용 3클릭 워크플로
1. **카테고리 선택**: 상단 바에서 `🌟 통합 올인원`, `📱 숏폼`, `🎬 뮤직비디오`, `🎵 음악`, `💬 슬로건`, `🏷️ 네이밍`, `💻 App·Web` 중 하나를 클릭합니다.
2. **예시 프리셋 클릭 (또는 한 줄 입력)**: `[✨ 쉬운 3클릭 모드]`에서는 꼭 필요한 3개 입력칸만 보입니다. 프리셋 칩을 누르거나 만들고 싶은 내용을 한 줄 적습니다.
3. **프롬프트 복사 & 붙여넣기**: `[프롬프트 복사하기]`를 누르고 좌측 **인텔리전스 스마트 코치**가 안내하는 순서대로 Claude/ChatGPT → Suno/Veo/Kling 등에 붙여넣습니다.

## 3. 테스트 및 검증 명령
```powershell
npm run examples                         # 7개 카테고리 전체 기본 예시(examples/defaults/*) 재생성
npm test                                 # TypeScript 멀티 팩·분할기·도움말 단위 테스트
npm run typecheck                        # TypeScript 엄격 타입 검사
npm run build                            # Next.js 프로덕션 정적 빌드 검증
python tests/test_python_suite.py        # Python↔TS 결과 100% 일치 패리티 및 PySide6 GUI 오프스크린 테스트
```
