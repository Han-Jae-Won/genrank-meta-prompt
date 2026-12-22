# 3단계: Next.js 웹 스튜디오 · Python 데스크톱 GUI · 인텔리전스 도움말 가이드

## 1. 크로스플랫폼 엔진이 완전히 같은 데이터를 공유합니다

| 항목 | Next.js 웹 스튜디오 (`src/`) | Python 데스크톱 앱 (`desktop/`) |
|---|---|---|
| 실행 명령 | `npm run dev` (`http://localhost:3000`) | `desktop\run_windows.bat` 또는 `python desktop/app.py` |
| 템플릿 원본 | `templates/packs.json` & `templates/packs/*` | 동일 (`templates/` 직접 참조) |
| 인텔리전스 도움말 | `templates/help_kb.json` + `src/lib/intelligence-help.ts` | 동일 (`templates/help_kb.json` + `desktop/core.py`) |
| 작업 파일 호환 | 다중 프로젝트 슬롯(`localStorage`) + URL 공유 링크(`?share=`) + `.json` 내보내기/불러오기 | `~/.genrank_creative_studio/autosave.json` + 동일 `.json` 호환 |

## 2. 초보자용 3클릭 워크플로 & 파워유저 단축 기능
1. **카테고리 & 작업 슬롯 선택**: 상단 바에서 7대 카테고리 중 하나를 고르고, 여러 아이디어를 비교할 때는 `[+ 새 슬롯]` 또는 `[복제]`를 활용합니다.
2. **예시 프리셋 클릭 · 내 프리셋 저장**: `[✨ 쉬운 3클릭]` 모드에서 추천 프리셋을 누르거나 한 줄 주제를 입력합니다. 마음에 드는 옵션 조합은 `[+ 내 프리셋 저장]`으로 보관하고 `[설정 링크 공유]`로 팀원에게 URL로 전달할 수 있습니다.
3. **구조화 하이라이트 확인 & 복사 후 AI 열기**: `[구조화 하이라이트 뷰]`에서 내 입력이 반영된 구간과 예상 토큰 수를 확인하고, `[프롬프트 복사하기]`(`Ctrl/Cmd + Enter`) 또는 `[Claude/ChatGPT/Gemini 열기]`를 클릭합니다.
4. **분할 도우미(`SHOT` / `TRACK` / `OPTION` / `TASK`)**:
   - 음악 `TRACK`: `[Style 태그만 복사]` / `[가사(Lyrics)만 복사]`로 Suno/Udio Custom 모드 두 칸에 각각 즉시 붙여넣습니다.
   - 영상 `SHOT`: `EDIT:` 자막 지시는 복사본에서 자동 제외되며, 상단 `[자막 큐시트(.md)]` / `[.srt 자막]` 버튼으로 캡컷·프리미어용 자막 초안을 추출합니다.
   - 키보드 단축키: `Ctrl/Cmd + K`(도움말 검색), `ESC`(닫기), 분할 탭 `↑/↓`(이동) 및 `Enter`(복사 후 다음 항목 이동).

## 3. 테스트 및 검증 명령
```powershell
npm run examples                         # 7개 카테고리 전체 기본 예시(examples/defaults/*) 재생성
npm test                                 # TypeScript 멀티 팩·분할기·도움말·공유링크 단위 테스트
npm run typecheck                        # TypeScript 엄격 타입 검사
npm run build                            # Next.js 프로덕션 정적 빌드 검증
python tests/test_python_suite.py        # Python↔TS 결과 100% 일치 패리티 및 PySide6 GUI 오프스크린 테스트
```
