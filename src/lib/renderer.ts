import type {
  Manifest,
  MultiPackSuiteBundle,
  PackSessionState,
  SessionData,
  StepSpec,
  TemplateBundle,
  UnifiedSessionData,
  VariableSpec,
} from "./manifest-types.ts";

const PLACEHOLDER_REGEX = /\{\{\s*([a-zA-Z_]+:)?([^{}\s]+)\s*\}\}/g;
export const SESSION_VERSION = 2;

export class RenderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RenderError";
  }
}

export function defaultValues(manifest: Manifest): Record<string, string> {
  const out: Record<string, string> = {};
  for (const v of manifest.variables) {
    out[v.id] = v.default !== undefined ? String(v.default) : "";
  }
  return out;
}

export function allPromptSteps(manifest: Manifest): StepSpec[] {
  const ordered = [...manifest.steps].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return [manifest.oneshot, manifest.master, ...ordered];
}

export function findStep(manifest: Manifest, stepId: string): StepSpec {
  const found = allPromptSteps(manifest).find((s) => s.id === stepId);
  if (!found) {
    throw new RenderError(`없는 단계입니다: ${stepId}`);
  }
  return found;
}

function resolveVariableText(
  variable: VariableSpec,
  rawValue: string | number | undefined
): string {
  const valueStr = rawValue !== undefined ? String(rawValue) : "";

  if (variable.type === "select") {
    const opt = (variable.options ?? []).find(
      (o) => String(o.value) === valueStr
    );
    if (!opt) {
      throw new RenderError(`'${variable.id}'에 없는 옵션입니다: ${valueStr}`);
    }
    return opt.prompt;
  }

  if (variable.type === "number") {
    const trimmed = valueStr.trim();
    if (!/^-?\d+$/.test(trimmed)) {
      throw new RenderError(`'${variable.id}' 값이 숫자가 아닙니다: ${valueStr}`);
    }
    const num = Number(trimmed);
    if (
      (variable.min !== undefined && num < variable.min) ||
      (variable.max !== undefined && num > variable.max)
    ) {
      throw new RenderError(
        `'${variable.id}' 값은 ${variable.min}~${variable.max} 사이여야 합니다: ${num}`
      );
    }
    return String(num);
  }

  const text = valueStr.trim();
  return text.length > 0 ? text : (variable.empty_prompt ?? "");
}

function readTemplateFile(bundle: TemplateBundle, relPath: string): string {
  const normalized = relPath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (bundle.files[normalized] !== undefined) {
    return bundle.files[normalized];
  }
  if (
    normalized.startsWith("shared/") &&
    bundle.sharedFiles &&
    bundle.sharedFiles[normalized.slice("shared/".length)] !== undefined
  ) {
    return bundle.sharedFiles[normalized.slice("shared/".length)];
  }
  if (bundle.sharedFiles && bundle.sharedFiles[normalized] !== undefined) {
    return bundle.sharedFiles[normalized];
  }
  throw new RenderError(`템플릿 파일을 찾을 수 없습니다: ${normalized}`);
}

export function renderPrompt(
  bundle: TemplateBundle,
  stepId: string,
  values?: Record<string, string | number>,
  inputs?: Record<string, string>
): string {
  const { manifest } = bundle;
  const step = findStep(manifest, stepId);

  const merged: Record<string, string | number> = {
    ...defaultValues(manifest),
    ...(values ?? {}),
  };
  const safeInputs = inputs ?? {};

  const variableMap = new Map<string, VariableSpec>(
    manifest.variables.map((v) => [v.id, v])
  );
  const stepInputMap = new Map((step.inputs ?? []).map((inp) => [inp.id, inp]));

  function replaceAllPlaceholders(source: string, depth: number): string {
    return source.replace(
      PLACEHOLDER_REGEX,
      (_full, rawKind: string | undefined, key: string) => {
        const kind = (rawKind ?? "").replace(/:$/, "");

        if (kind === "include") {
          if (depth > 5) {
            throw new RenderError("include가 너무 깊게 중첩되었습니다.");
          }
          const included = readTemplateFile(bundle, key).trim();
          return replaceAllPlaceholders(included, depth + 1);
        }

        if (kind === "input") {
          const spec = stepInputMap.get(key);
          if (!spec) {
            throw new RenderError(`manifest에 정의되지 않은 입력입니다: ${key}`);
          }
          const userText = String(safeInputs[key] ?? "").trim();
          if (userText.length > 0) {
            return userText;
          }
          if (spec.optional) {
            return spec.empty_prompt ?? "(없음)";
          }
          return `[여기에 '${spec.label}' 내용을 붙여넣으세요]`;
        }

        if (kind.length > 0) {
          throw new RenderError(`알 수 없는 자리표시자 종류입니다: ${kind}`);
        }

        const variable = variableMap.get(key);
        if (!variable) {
          throw new RenderError(`manifest에 정의되지 않은 변수입니다: ${key}`);
        }
        return resolveVariableText(variable, merged[key]);
      }
    );
  }

  const template = readTemplateFile(bundle, step.file);
  return replaceAllPlaceholders(template, 0).trim() + "\n";
}

export function createDefaultPackState(manifest: Manifest): PackSessionState {
  return {
    values: defaultValues(manifest),
    inputs: {},
    blocks_output: "",
    done_blocks: [],
  };
}

export function createDefaultUnifiedSession(
  suite: MultiPackSuiteBundle
): UnifiedSessionData {
  const packStates: Record<string, PackSessionState> = {};
  for (const [packId, bundle] of Object.entries(suite.packs)) {
    packStates[packId] = createDefaultPackState(bundle.manifest);
  }
  return {
    version: SESSION_VERSION,
    active_pack: suite.catalog.default_pack,
    easy_mode: true,
    pack_states: packStates,
  };
}

export function serializeUnifiedSession(session: UnifiedSessionData): string {
  return JSON.stringify(session, null, 2);
}

export function parseUnifiedSessionJson(
  text: string,
  suite: MultiPackSuiteBundle
): UnifiedSessionData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("유효한 JSON 작업 파일이 아닙니다.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("작업 파일 형식이 올바르지 않습니다.");
  }

  const obj = parsed as Record<string, unknown>;
  const base = createDefaultUnifiedSession(suite);

  // v1 단일 팩 작업 파일 호환 처리
  if ("values" in obj && !("pack_states" in obj)) {
    const legacy = parseSessionJson(text, suite.packs.app_web?.manifest);
    if (base.pack_states.app_web) {
      base.active_pack = "app_web";
      base.pack_states.app_web = {
        values: legacy.values,
        inputs: legacy.inputs,
        blocks_output: legacy.tasks_output,
        done_blocks: legacy.done_tasks ?? [],
      };
    }
    return base;
  }

  if (!obj.pack_states || typeof obj.pack_states !== "object") {
    throw new Error("작업 파일에 'pack_states' 항목이 없습니다.");
  }

  if (
    typeof obj.active_pack === "string" &&
    suite.packs[obj.active_pack] !== undefined
  ) {
    base.active_pack = obj.active_pack;
  }
  if (typeof obj.easy_mode === "boolean") {
    base.easy_mode = obj.easy_mode;
  }

  const rawStates = obj.pack_states as Record<string, unknown>;
  for (const [packId, bundle] of Object.entries(suite.packs)) {
    const rawPack = rawStates[packId];
    if (!rawPack || typeof rawPack !== "object" || Array.isArray(rawPack)) {
      continue;
    }
    const pObj = rawPack as Record<string, unknown>;
    const cleanValues = defaultValues(bundle.manifest);
    if (pObj.values && typeof pObj.values === "object") {
      for (const [k, v] of Object.entries(
        pObj.values as Record<string, unknown>
      )) {
        const strVal = v !== null && v !== undefined ? String(v) : "";
        const spec = bundle.manifest.variables.find((item) => item.id === k);
        if (!spec) continue;
        if (
          spec.type === "select" &&
          !(spec.options ?? []).some((opt) => opt.value === strVal)
        ) {
          continue;
        }
        cleanValues[k] = strVal;
      }
    }

    const cleanInputs: Record<string, string> = {};
    if (pObj.inputs && typeof pObj.inputs === "object") {
      for (const [k, v] of Object.entries(
        pObj.inputs as Record<string, unknown>
      )) {
        cleanInputs[k] = v !== null && v !== undefined ? String(v) : "";
      }
    }

    base.pack_states[packId] = {
      values: cleanValues,
      inputs: cleanInputs,
      blocks_output:
        typeof pObj.blocks_output === "string" ? pObj.blocks_output : "",
      done_blocks: Array.isArray(pObj.done_blocks)
        ? pObj.done_blocks.filter((n): n is number => typeof n === "number")
        : [],
    };
  }

  return base;
}

// v1 단일 팩 호환 함수 유지
export function createDefaultSession(manifest: Manifest): SessionData {
  return {
    version: 1,
    values: defaultValues(manifest),
    inputs: {},
    tasks_output: "",
    done_tasks: [],
  };
}

export function serializeSession(session: SessionData): string {
  return JSON.stringify(session, null, 2);
}

export function parseSessionJson(
  text: string,
  manifest?: Manifest
): SessionData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("유효한 JSON 작업 파일이 아닙니다.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("작업 파일 형식이 올바르지 않습니다.");
  }
  const obj = parsed as Record<string, unknown>;
  if (!obj.values || typeof obj.values !== "object" || Array.isArray(obj.values)) {
    throw new Error("작업 파일에 'values' 항목이 없습니다.");
  }
  const rawValues = obj.values as Record<string, unknown>;
  const normalizedValues: Record<string, string> = manifest
    ? defaultValues(manifest)
    : {};
  for (const [k, v] of Object.entries(rawValues)) {
    const strVal = v !== null && v !== undefined ? String(v) : "";
    if (manifest) {
      const spec = manifest.variables.find((item) => item.id === k);
      if (!spec) continue;
      if (
        spec.type === "select" &&
        !(spec.options ?? []).some((opt) => opt.value === strVal)
      ) {
        continue;
      }
    }
    normalizedValues[k] = strVal;
  }
  const normalizedInputs: Record<string, string> = {};
  if (obj.inputs && typeof obj.inputs === "object" && !Array.isArray(obj.inputs)) {
    for (const [k, v] of Object.entries(obj.inputs as Record<string, unknown>)) {
      normalizedInputs[k] = v !== null && v !== undefined ? String(v) : "";
    }
  }
  return {
    version: 1,
    values: normalizedValues,
    inputs: normalizedInputs,
    tasks_output: typeof obj.tasks_output === "string" ? obj.tasks_output : "",
    done_tasks: Array.isArray(obj.done_tasks)
      ? obj.done_tasks.filter((n): n is number => typeof n === "number")
      : [],
  };
}
