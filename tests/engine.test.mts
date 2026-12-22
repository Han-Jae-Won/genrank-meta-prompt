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
import { blockCleanPrompt, splitBlocks } from "../src/lib/task-splitter.ts";
import { loadSuiteBundleFromDisk } from "../src/lib/templates-loader.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = path.resolve(__dirname, "..", "templates");
const SUITE = loadSuiteBundleFromDisk(TEMPLATES_DIR);

test("7개 전체 카테고리(통합·숏폼·뮤직비디오·음악·슬로건·네이밍·App/Web)가 미치환 자리표시자 없이 렌더링된다", () => {
  assert.equal(SUITE.catalog.packs.length, 7);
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

test("통합 분할기(splitBlocks)가 SHOT, TRACK, OPTION, TASK를 모두 파싱하고 EDIT/NOTE 줄을 제외 복사한다", () => {
  const sample = `결과 목록:
\`\`\`
### TRACK 1 — 테마송
Style of Music (Suno): synth-pop, 120 BPM
NOTE: Custom 모드로 넣으세요.
\`\`\`
\`\`\`
### SHOT 1 — 오프닝 컷
Shot: close-up
Avoid: morphing
EDIT: 자막 추가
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
});

test("인텔리전스 도움말 진단(diagnoseContext) 및 키워드 검색(searchHelpKb)이 정상 작동한다", () => {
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
