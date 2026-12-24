/**
 * 통합 크리에이티브 & App·Web 메타 프롬프트 CLI 렌더러
 *
 * 사용 예:
 *   npm run render -- --pack shortform oneshot --set duration=30s
 *   npm run render -- --pack music oneshot --set genre=citypop_rnb
 *   npm run render -- --all --out examples/defaults
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  allPromptSteps,
  RenderError,
  renderPrompt,
} from "../src/lib/renderer.ts";
import { loadSuiteBundleFromDisk } from "../src/lib/templates-loader.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const TEMPLATES_DIR = path.join(REPO_ROOT, "templates");

function parseKeyValuePairs(pairs: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const pair of pairs) {
    const eqIdx = pair.indexOf("=");
    if (eqIdx < 0) {
      throw new RenderError(`'키=값' 형식이어야 합니다: ${pair}`);
    }
    out[pair.slice(0, eqIdx).trim()] = pair.slice(eqIdx + 1);
  }
  return out;
}

export function runCli(argv: string[]): number {
  let packId: string | undefined;
  let stepId: string | undefined;
  let renderAll = false;
  let outDir: string | undefined;
  const setPairs: string[] = [];
  const inputPairs: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--pack" || arg === "-p") {
      const next = argv[++i];
      if (!next) throw new RenderError("--pack 뒤에 카테고리 ID가 필요합니다.");
      packId = next;
    } else if (arg === "--set") {
      const next = argv[++i];
      if (!next) throw new RenderError("--set 뒤에 '변수=값'이 필요합니다.");
      setPairs.push(next);
    } else if (arg === "--input") {
      const next = argv[++i];
      if (!next) throw new RenderError("--input 뒤에 '입력ID=파일경로'가 필요합니다.");
      inputPairs.push(next);
    } else if (arg === "--all") {
      renderAll = true;
    } else if (arg === "--out") {
      const next = argv[++i];
      if (!next) throw new RenderError("--out 뒤에 저장 폴더 경로가 필요합니다.");
      outDir = next;
    } else if (arg === "-h" || arg === "--help") {
      console.log(
        [
          "사용법: npm run render -- [--pack 팩ID] [단계ID] [--set 변수=값] [--input 입력ID=파일경로] [--all] [--out 폴더]",
          "팩ID: brand_campaign(기본), shortform, music_video, music, slogan, naming, app_web, genrank_contest",
        ].join("\n")
      );
      return 0;
    } else if (!arg.startsWith("-") && !stepId) {
      stepId = arg;
    } else {
      throw new RenderError(`알 수 없는 인자입니다: ${arg}`);
    }
  }

  const suite = loadSuiteBundleFromDisk(TEMPLATES_DIR);
  const values = parseKeyValuePairs(setPairs);
  const inputPaths = parseKeyValuePairs(inputPairs);
  const inputs: Record<string, string> = {};
  for (const [k, p] of Object.entries(inputPaths)) {
    inputs[k] = fs.readFileSync(path.resolve(process.cwd(), p), "utf-8");
  }

  if (renderAll) {
    const targetPacks = packId
      ? [packId]
      : suite.catalog.packs.map((p) => p.id);
    const resolvedOut = outDir ? path.resolve(REPO_ROOT, outDir) : undefined;
    let totalCount = 0;

    for (const pid of targetPacks) {
      const bundle = suite.packs[pid];
      if (!bundle) throw new RenderError(`존재하지 않는 팩입니다: ${pid}`);
      const steps = allPromptSteps(bundle.manifest);
      for (const st of steps) {
        const rendered = renderPrompt(bundle, st.id, values, inputs);
        totalCount++;
        if (resolvedOut) {
          const dir = path.join(resolvedOut, pid);
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(path.join(dir, `${st.id}.md`), rendered, "utf-8");
        } else {
          process.stdout.write(`===== [${pid}] ${st.id} =====\n${rendered}\n`);
        }
      }
    }
    if (resolvedOut) {
      console.log(`${totalCount}개 기본 프롬프트 생성 완료 → ${resolvedOut}`);
    }
    return 0;
  }

  const targetPackId = packId ?? suite.catalog.default_pack;
  const bundle = suite.packs[targetPackId];
  if (!bundle) {
    throw new RenderError(`존재하지 않는 팩입니다: ${targetPackId}`);
  }
  if (!stepId) {
    throw new RenderError("단계 아이디(예: oneshot, master)를 주거나 --all 옵션을 사용하세요.");
  }

  process.stdout.write(renderPrompt(bundle, stepId, values, inputs));
  return 0;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    process.exitCode = runCli(process.argv.slice(2));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`오류: ${msg}`);
    process.exitCode = 1;
  }
}
