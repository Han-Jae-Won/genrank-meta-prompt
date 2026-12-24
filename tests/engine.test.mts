import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { diagnoseContext, searchHelpKb } from "../src/lib/intelligence-help.ts";
import {
  allPromptSteps,
  createDefaultUnifiedSession,
  parseUnifiedSessionJson,
  RenderError,
  renderPrompt,
  serializeUnifiedSession,
} from "../src/lib/renderer.ts";
import {
  evaluateRubricCoverage,
  evaluateUniversalQualityRubric,
} from "../src/lib/rubric-checker.ts";
import {
  appendUniversalContestBooster,
  applyShareTokenToSession,
  buildMusicToMvBridge,
  buildVideoToMusicOstBridge,
  collectUserHighlightTerms,
  computeBeginnerJourney,
  createDefaultContestBooster,
  encodeShareState,
  estimateTokenCount,
  getActiveGeneratorLaunchers,
  getVariablePlaceholder,
  createInitialWorkspaceStore,
  isPresetActive,
  openShareTokenInNewSlot,
  sanitizePresetValues,
} from "../src/lib/studio-enhancements.ts";
import {
  blockCleanPrompt,
  extractBlockNotes,
  extractEditCueSheet,
  extractTrackParts,
  splitBlocks,
} from "../src/lib/task-splitter.ts";
import { loadSuiteBundleFromDisk } from "../src/lib/templates-loader.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = path.resolve(__dirname, "..", "templates");
const SUITE = loadSuiteBundleFromDisk(TEMPLATES_DIR);

test("8개 전체 카테고리(통합·숏폼/영상·뮤직비디오·음악·슬로건·네이밍·App/Web·GenRank 공모전)가 미치환 자리표시자 없이 렌더링된다", () => {
  assert.equal(SUITE.catalog.packs.length, 8);
  for (const packMeta of SUITE.catalog.packs) {
    const bundle = SUITE.packs[packMeta.id];
    assert.ok(bundle, `${packMeta.id} 번들 누락`);
    const steps = allPromptSteps(bundle.manifest);
    assert.ok(steps.length >= 6, `${packMeta.id} 단계 수 부족`);

    for (const step of steps) {
      const rendered = renderPrompt(bundle, step.id);
      assert.equal(
        rendered.includes("{{"),
        false,
        `[${packMeta.id}/${step.id}] '{{' 잔존`
      );
      assert.equal(
        rendered.includes("}}"),
        false,
        `[${packMeta.id}/${step.id}] '}}' 잔존`
      );
      assert.ok(rendered.length > 150);
    }
  }
});

test("모든 카테고리의 모든 select 옵션과 프리셋이 오류 없이 렌더링된다", () => {
  for (const packMeta of SUITE.catalog.packs) {
    const bundle = SUITE.packs[packMeta.id];
    const steps = allPromptSteps(bundle.manifest);

    // 프리셋 검증
    assert.ok(packMeta.presets.length >= 3, `${packMeta.id} 프리셋 부족`);
    for (const preset of packMeta.presets) {
      const text = renderPrompt(bundle, "oneshot", preset.values);
      assert.equal(text.includes("{{"), false);
    }

    // 모든 select 옵션 검증
    for (const variable of bundle.manifest.variables) {
      for (const opt of variable.options ?? []) {
        const text = renderPrompt(bundle, steps[0].id, {
          [variable.id]: opt.value,
        });
        assert.equal(text.includes("{{"), false);
      }
    }
  }
});

test("모든 템플릿 파일의 {{input:...}} 및 {{변수}}가 각 팩의 manifest.json과 정확히 일치한다", () => {
  for (const [packId, bundle] of Object.entries(SUITE.packs)) {
    const varIds = new Set(bundle.manifest.variables.map((v) => v.id));
    for (const step of allPromptSteps(bundle.manifest)) {
      const raw = bundle.files[step.file];
      assert.ok(raw, `[${packId}] 파일 누락: ${step.file}`);

      const declaredInputs = new Set((step.inputs ?? []).map((i) => i.id));
      const usedInputs = new Set(
        [...raw.matchAll(/\{\{input:([^}\s]+)\}\}/g)].map((m) => m[1])
      );
      assert.deepEqual(
        usedInputs,
        declaredInputs,
        `[${packId}/${step.id}] input 불일치`
      );

      const usedVars = [...raw.matchAll(/\{\{([a-z_]+)\}\}/g)].map((m) => m[1]);
      for (const vName of usedVars) {
        assert.ok(
          varIds.has(vName),
          `[${packId}/${step.id}] 미정의 변수: ${vName}`
        );
      }
    }
  }
});

test("통합 분할기(splitBlocks)가 SHOT, TRACK, OPTION, TASK를 파싱하고 Style/Lyrics 분리 및 .srt 큐시트를 생성한다", () => {
  const sample = `결과 목록:
\`\`\`
### TRACK 1 — 테마송
Style of Music (Suno): upbeat synth-pop, 122 BPM, airy female vocal
Lyrics:
[Intro]
[Verse 1]
새벽 공기 위로 퍼지는 향기
[Chorus]
한 입에 깨어나는 아침!
NOTE: Custom 모드로 넣으세요.
\`\`\`
\`\`\`
### SHOT 1 — (6s) 오프닝 컷
Shot: close-up
Avoid: morphing
EDIT: 화면 중앙 자막 "새벽 6시, 줄 서서 먹는 한 입" 삽입
\`\`\`
### OPTION 2 — 브랜드명
Tagline: 한 줄 슬로건
Domain Suggestions: example.com
NOTE: 상표 확인

| 요약 | 표 |
`;
  const blocks = splitBlocks(sample);
  assert.equal(blocks.length, 3);
  assert.deepEqual(
    blocks.map((b) => b.kind),
    ["TRACK", "SHOT", "OPTION"]
  );
  assert.equal(blockCleanPrompt(blocks[0]).includes("NOTE:"), false);
  assert.equal(blockCleanPrompt(blocks[1]).includes("EDIT:"), false);
  assert.equal(blockCleanPrompt(blocks[1]).startsWith("###"), false);
  assert.equal(blocks[2].body.includes("| 요약 |"), false);

  // TRACK의 Style / Lyrics 개별 추출 검증
  const trackParts = extractTrackParts(blocks[0]);
  assert.equal(
    trackParts.style,
    "upbeat synth-pop, 122 BPM, airy female vocal"
  );
  assert.ok(trackParts.lyrics?.includes("[Verse 1]"));
  assert.ok(trackParts.lyrics?.includes("한 입에 깨어나는 아침!"));
  assert.equal(trackParts.lyrics?.includes("NOTE:"), false);

  // EDIT / NOTE 시각 분리 검증
  const shotNotes = extractBlockNotes(blocks[1]);
  assert.equal(shotNotes.editNotes.length, 1);
  assert.ok(shotNotes.editNotes[0].includes("새벽 6시"));

  // 자막 큐시트(.md / .srt) 추출 검증
  const cueSheet = extractEditCueSheet(blocks);
  assert.equal(cueSheet.count, 1);
  assert.ok(cueSheet.markdown.includes("SHOT 1"));
  assert.ok(cueSheet.srt.includes("00:00:05,000 --> 00:00:11,000"));
  assert.ok(cueSheet.srt.includes("새벽 6시, 줄 서서 먹는 한 입"));
});

test("URL 공유 링크 인코딩/디코딩, 토큰 계산, 프리셋 활성 판별, 하이라이트 추출이 정상 동작한다", () => {
  const base = createDefaultUnifiedSession(SUITE);
  base.active_pack = "music";
  base.easy_mode = false;
  base.pack_states.music.values.genre = "citypop_rnb";
  base.pack_states.music.values.theme = "비 오는 서울 야경 드라이브";

  const token = encodeShareState(base, SUITE);
  assert.ok(token.length > 10);

  const fresh = createDefaultUnifiedSession(SUITE);
  const { session: restored, packId } = applyShareTokenToSession(
    token,
    fresh,
    SUITE
  );
  assert.equal(packId, "music");
  assert.equal(restored.easy_mode, false);
  assert.equal(restored.pack_states.music.values.genre, "citypop_rnb");
  assert.equal(
    restored.pack_states.music.values.theme,
    "비 오는 서울 야경 드라이브"
  );

  // 토큰 약산 및 하이라이트 구문 추출
  const tokens = estimateTokenCount("안녕하세요 Hello World 프롬프트 테스트");
  assert.ok(tokens > 5);

  const highlights = collectUserHighlightTerms(
    SUITE.packs.music.manifest,
    restored.pack_states.music.values
  );
  assert.ok(highlights.includes("비 오는 서울 야경 드라이브"));

  // 프리셋 활성 판별 및 2차 생성 도구 런처
  const firstPreset = SUITE.catalog.packs[0].presets[0];
  const mergedVals = {
    ...base.pack_states.brand_campaign.values,
    ...firstPreset.values,
  };
  assert.equal(isPresetActive(firstPreset, mergedVals), true);

  const gens = getActiveGeneratorLaunchers({
    music_tool: "both",
    video_tool: "veo",
  });
  assert.deepEqual(
    gens.map((g) => g.id),
    ["suno", "udio", "veo"]
  );
  assert.ok(getVariablePlaceholder("music", "theme").includes("금요일"));
});

test("인텔리전스 도움말 진단(diagnoseContext) 및 갱신된 키워드 검색(searchHelpKb)이 정상 작동한다", () => {
  const musicMeta = SUITE.catalog.packs.find((p) => p.id === "music")!;
  const musicBundle = SUITE.packs.music;

  const diag = diagnoseContext({
    packMeta: musicMeta,
    manifest: musicBundle.manifest,
    activeStep: musicBundle.manifest.oneshot,
    values: { music_tool: "suno", theme: "금요일 밤 드라이브" },
    inputs: {},
    helpKb: SUITE.helpKb,
    easyMode: true,
  });

  assert.equal(diag.readinessScore, 100);
  assert.ok(diag.activePlaybooks.some((pb) => pb.name.includes("Suno")));

  const sunoHits = searchHelpKb(SUITE.helpKb, "Suno 발음 가사");
  assert.ok(sunoHits.length >= 1);
  assert.equal(sunoHits[0].id, "suno_tips");

  const faceHits = searchHelpKb(SUITE.helpKb, "뮤비 얼굴 고정");
  assert.ok(faceHits.length >= 1);
  assert.equal(faceHits[0].id, "face_consistency");

  // 신규 추가된 도움말 FAQ 검색 검증
  const srtHits = searchHelpKb(SUITE.helpKb, "자막 srt 큐시트");
  assert.ok(srtHits.length >= 1);
  assert.equal(srtHits[0].id, "subtitle_cuesheet_srt");

  const slotHits = searchHelpKb(SUITE.helpKb, "슬롯 공유 링크 프리셋");
  assert.ok(slotHits.length >= 1);
  assert.equal(slotHits[0].id, "workspace_slots_presets");

  const shortcutHits = searchHelpKb(SUITE.helpKb, "단축키 라이트 다크 테마");
  assert.ok(shortcutHits.length >= 1);
  assert.equal(shortcutHits[0].id, "shortcuts_and_theme");

  const wizardHits = searchHelpKb(SUITE.helpKb, "마법사 한장 그림 도식");
  assert.ok(wizardHits.length >= 1);
  assert.equal(wizardHits[0].id, "beginner_wizard_diagram");

  const bridgeHits = searchHelpKb(SUITE.helpKb, "노래로 립싱크 비트싱크 연동");
  assert.ok(bridgeHits.length >= 1);
  assert.equal(bridgeHits[0].id, "music_to_mv_bridge");
});

test("음악 → 뮤직비디오 원클릭 연동 브릿지(buildMusicToMvBridge)가 보컬/장르/가사/TRACK을 정확히 매핑한다", () => {
  const session = createDefaultUnifiedSession(SUITE);

  // 1) 걸그룹 + 숏폼 0초 훅 구성 → 군무 퍼포먼스 + 하이라이트/9:16 매핑 검증
  session.pack_states.music.values.genre = "kpop_dance";
  session.pack_states.music.values.vocal_type = "kpop_girlgroup";
  session.pack_states.music.values.song_structure = "hook_first_short";
  session.pack_states.music.values.theme = "여름밤 루프탑 파티";

  const girlGroupBridge = buildMusicToMvBridge(SUITE, session);
  assert.equal(girlGroupBridge.mvValues.mv_structure, "performance_choreo");
  assert.equal(girlGroupBridge.mvValues.aspect, "9:16");
  assert.equal(
    girlGroupBridge.mvValues.music_source_mode,
    "vocal_lipsync_focus"
  );
  assert.ok(girlGroupBridge.mvValues.song_info.includes("여름밤 루프탑 파티"));

  // 2) 연주곡(Instrumental) → 립싱크 제외 무대사 필름 + 무한 루프 매핑 검증
  session.pack_states.music.values.vocal_type = "instrumental";
  session.pack_states.music.values.genre = "lofi_jazz";
  session.pack_states.music.values.song_structure = "full_standard";
  const instBridge = buildMusicToMvBridge(SUITE, session);
  assert.equal(
    instBridge.mvValues.music_source_mode,
    "instrumental_visual_film"
  );
  assert.equal(instBridge.mvValues.mv_structure, "seamless_loop_canvas");

  // 3) 분할된 TRACK 블록 직접 전달 → 1:1 완성곡 싱크 + 가사/Style 본문 포함 검증
  session.pack_states.music.values.vocal_type = "female_husky_soul";
  session.pack_states.music.values.lyric_lang = "ko_en_mix";
  const sampleBlocks = splitBlocks(`
### TRACK 1 — 시티팝 메인
Style of Music (Suno): city pop, 115 BPM, smoky female vocal
Lyrics:
[Verse 1]
강변북로 불빛 아래
[Chorus]
Midnight Seoul Drive!
NOTE: Custom 모드 사용
`);
  const trackBridge = buildMusicToMvBridge(SUITE, session, sampleBlocks[0]);
  assert.equal(trackBridge.hasTrackOrLyrics, true);
  assert.equal(trackBridge.mvValues.music_source_mode, "from_suno_udio_song");
  assert.ok(trackBridge.mvValues.song_info.includes("Midnight Seoul Drive!"));
  assert.ok(trackBridge.mvValues.song_info.includes("city pop, 115 BPM"));
});

test("생초보 진행 상태 및 다음 단계 도우미(computeBeginnerJourney)가 1~4단계 및 TRACK 순서, 100% 완주를 정확히 안내한다", () => {
  // 1) 음악 4단계 여정: 주제 전(1단계) → 주제 완료(2단계) → 프롬프트 복사(3단계) → 분할 후 Style/가사 복사(4단계) → 완료(100%)
  const s1 = computeBeginnerJourney({
    packId: "music",
    hasTopicReady: false,
    hasCopiedPrompt: false,
    parsedBlockCount: 0,
    doneBlockCount: 0,
  });
  assert.equal(s1.currentStage, 1);
  assert.equal(s1.totalStages, 4);

  const s2 = computeBeginnerJourney({
    packId: "music",
    hasTopicReady: true,
    hasCopiedPrompt: false,
    parsedBlockCount: 0,
    doneBlockCount: 0,
  });
  assert.equal(s2.currentStage, 2);

  const s3 = computeBeginnerJourney({
    packId: "music",
    hasTopicReady: true,
    hasCopiedPrompt: true,
    parsedBlockCount: 0,
    doneBlockCount: 0,
  });
  assert.equal(s3.currentStage, 3);

  const s4Style = computeBeginnerJourney({
    packId: "music",
    hasTopicReady: true,
    hasCopiedPrompt: true,
    parsedBlockCount: 1,
    doneBlockCount: 0,
    currentBlockKind: "TRACK",
    trackStyleCopied: false,
    trackLyricsCopied: false,
    hasLyricsInCurrentTrack: true,
  });
  assert.equal(s4Style.currentStage, 4);
  assert.ok(s4Style.headline.includes("Style"));

  const s4Lyrics = computeBeginnerJourney({
    packId: "music",
    hasTopicReady: true,
    hasCopiedPrompt: true,
    parsedBlockCount: 1,
    doneBlockCount: 0,
    currentBlockKind: "TRACK",
    trackStyleCopied: true,
    trackLyricsCopied: false,
    hasLyricsInCurrentTrack: true,
  });
  assert.ok(s4Lyrics.headline.includes("가사"));

  const s4Done = computeBeginnerJourney({
    packId: "music",
    hasTopicReady: true,
    hasCopiedPrompt: true,
    parsedBlockCount: 1,
    doneBlockCount: 1,
    currentBlockKind: "TRACK",
  });
  assert.equal(s4Done.isAllComplete, true);
  assert.equal(s4Done.progressPercent, 100);

  // 2) 슬로건 3단계 여정: 복사 즉시 3단계(100% 완성) 도달 검증
  const sloganDone = computeBeginnerJourney({
    packId: "slogan",
    hasTopicReady: true,
    hasCopiedPrompt: true,
    parsedBlockCount: 0,
    doneBlockCount: 0,
  });
  assert.equal(sloganDone.totalStages, 3);
  assert.equal(sloganDone.currentStage, 3);
  assert.equal(sloganDone.isAllComplete, true);
});

test("전 카테고리 범용 100점 품질 진단기(기술성30·창의성30·작품성40) 및 범용 공모전 부스터·OST 연동이 정상 동작한다", () => {
  const session = createDefaultUnifiedSession(SUITE);
  session.pack_states.shortform.values.platform_channel = "cinema_contest_16_9";
  session.pack_states.shortform.values.creative_twist = "perspective_flip";
  session.pack_states.shortform.values.idea = "겨울 섬 가로수길에서 발견한 작은 온기";

  const booster = createDefaultContestBooster();
  booster.enabled = true;
  booster.subjectAppeal = "새벽 물안개와 눈 덮인 가로수길, 밤 모닥불의 온도 대비";
  booster.coreMessage = "차가운 계절일수록 사람의 온기가 더 선명해진다";

  // 1) 영상/음악/카피 전 카테고리 범용 30+30+40 = 100점 진단 검증
  const videoRubric = evaluateUniversalQualityRubric({
    packId: "shortform",
    values: session.pack_states.shortform.values,
    boosterEnabled: true,
    subjectAppeal: booster.subjectAppeal,
    coreMessage: booster.coreMessage,
  });
  assert.equal(videoRubric.totalPoints, 100);
  assert.deepEqual(
    videoRubric.axes.map((a) => a.points),
    [30, 30, 40]
  );
  assert.ok(videoRubric.checklist.length >= 5);

  const musicRubric = evaluateUniversalQualityRubric({
    packId: "music",
    values: session.pack_states.music.values,
  });
  assert.equal(musicRubric.totalPoints, 100);
  assert.deepEqual(
    musicRubric.axes.map((a) => a.points),
    [30, 30, 40]
  );

  // 2) 범용 공모전 부스터 동적 프롬프트 결합 검증 (OFF일 땐 원본 그대로, ON일 땐 심사기준+출품서 결합)
  const basePrompt = renderPrompt(
    SUITE.packs.shortform,
    "oneshot",
    session.pack_states.shortform.values
  );
  assert.equal(
    appendUniversalContestBooster(basePrompt, { ...booster, enabled: false }),
    basePrompt
  );
  const boostedPrompt = appendUniversalContestBooster(basePrompt, booster);
  assert.ok(boostedPrompt.includes("기술성 (30점)"));
  assert.ok(boostedPrompt.includes("창의성 (30점)"));
  assert.ok(boostedPrompt.includes("작품성 (40점)"));
  assert.ok(boostedPrompt.includes(booster.subjectAppeal));
  assert.ok(boostedPrompt.includes(booster.coreMessage));
  assert.ok(boostedPrompt.includes("출품 신청서"));

  // 3) 범용 영상 → 음악 탭 시네마틱 OST 연동 브릿지 검증
  const ostVals = buildVideoToMusicOstBridge(
    SUITE,
    session,
    "shortform",
    booster
  );
  assert.equal(ostVals.song_structure, "mv_cinematic_arc");
  assert.ok(ostVals.theme.includes("새벽 물안개"));

  // 4) 도움말 키워드 검색 검증
  const contestHits = searchHelpKb(
    SUITE.helpKb,
    "공모전 기술성 창의성 작품성 부스터"
  );
  assert.ok(contestHits.length >= 1);
  assert.equal(contestHits[0].id, "universal_contest_quality_100");
});

test("통합 세션(v2) 직렬화/역직렬화 및 하위호환(v1) 파싱이 작동한다", () => {
  const session = createDefaultUnifiedSession(SUITE);
  session.active_pack = "shortform";
  session.easy_mode = false;
  session.pack_states.shortform.values.idea = "30초 반전 커피 쇼츠";

  const raw = serializeUnifiedSession(session);
  const loaded = parseUnifiedSessionJson(raw, SUITE);
  assert.deepEqual(loaded, session);

  // v1 레거시 호환
  const legacyV1 = JSON.stringify({
    version: 1,
    values: { domain: "local_store" },
    inputs: { chosen_concept: "동네 매장" },
    tasks_output: "### TASK 1\nGoal: A",
  });
  const migrated = parseUnifiedSessionJson(legacyV1, SUITE);
  assert.equal(migrated.active_pack, "app_web");
  assert.equal(migrated.pack_states.app_web.values.domain, "local_store");
});

test("잘못된 단계나 옵션 입력 시 RenderError가 발생한다", () => {
  assert.throws(
    () => renderPrompt(SUITE.packs.music, "no_such_step"),
    RenderError
  );
  assert.throws(
    () => renderPrompt(SUITE.packs.slogan, "oneshot", { tone: "invalid_tone" }),
    RenderError
  );
});

test("App·Web 주문서는 범용이고 GenRank 규칙은 공모전 카테고리에만 들어간다", () => {
  const app = SUITE.packs.app_web;
  for (const step of allPromptSteps(app.manifest)) {
    const text = renderPrompt(app, step.id, { idea: "가계부 앱" });
    assert.doesNotMatch(text, /genrank|심사위원|공모전/i, `app_web/${step.id}`);
  }
  for (const variable of app.manifest.variables) {
    for (const opt of variable.options ?? []) {
      assert.doesNotMatch(`${opt.label} ${opt.prompt}`, /genrank|심사위원|공모전/i);
    }
  }
  assert.ok(renderPrompt(app, "oneshot", { idea: "가계부 앱" }).includes("가계부 앱"));
  assert.match(renderPrompt(SUITE.packs.genrank_contest, "oneshot"), /GENRANK_API_KEY/);

  const generic = evaluateUniversalQualityRubric({ packId: "app_web", values: {} });
  assert.equal(generic.totalPoints, 100);
  assert.doesNotMatch(JSON.stringify(generic), /genrank/i);
  const contest = evaluateUniversalQualityRubric({
    packId: "genrank_contest",
    values: {},
  });
  assert.equal(contest.totalPoints, 100);
  assert.match(JSON.stringify(contest), /GENRANK_API_KEY/);
});

test("공유 링크는 새 작업방에 열리고 기존 작업을 바꾸지 않는다", () => {
  const mine = createDefaultUnifiedSession(SUITE);
  mine.pack_states.music.values.theme = "내 작업";
  const store = createInitialWorkspaceStore(SUITE, mine);
  const theirs = createDefaultUnifiedSession(SUITE);
  theirs.active_pack = "music";
  theirs.pack_states.music.values.theme = "공유받은 주제";

  const opened = openShareTokenInNewSlot(
    encodeShareState(theirs, SUITE),
    store,
    SUITE
  );
  assert.equal(opened.store.slots.length, 2);
  assert.deepEqual(opened.store.slots[0], store.slots[0]);
  const active = opened.store.slots.find(
    (s) => s.id === opened.store.activeSlotId
  )!;
  assert.equal(active.session.pack_states.music.values.theme, "공유받은 주제");
});

test("종료된 Sora는 선택지에 없고, Sora를 담은 예전 프리셋도 오류를 내지 않는다", () => {
  assert.doesNotMatch(JSON.stringify([SUITE.catalog, SUITE.packs, SUITE.helpKb]), /sora/i);
  const values = sanitizePresetValues(SUITE.packs.shortform.manifest, {
    video_tool: "sora",
    idea: "예전 아이디어",
  });
  assert.deepEqual(values, { idea: "예전 아이디어" });
});
