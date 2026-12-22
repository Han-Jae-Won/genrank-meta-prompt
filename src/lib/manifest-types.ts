export interface SelectOption {
  value: string;
  label: string;
  prompt: string;
}

export type VariableType = "select" | "number" | "text";

export interface VariableSpec {
  id: string;
  label: string;
  type: VariableType;
  default?: string | number;
  options?: SelectOption[];
  min?: number;
  max?: number;
  multiline?: boolean;
  empty_prompt?: string;
}

export interface StepInputSpec {
  id: string;
  label: string;
  optional?: boolean;
  empty_prompt?: string;
}

export interface StepSpec {
  id: string;
  order?: number;
  title: string;
  badge?: string;
  target?: string;
  file: string;
  description: string;
  inputs?: StepInputSpec[];
}

export interface Manifest {
  version: number;
  name: string;
  placeholder_syntax?: string;
  variables: VariableSpec[];
  oneshot: StepSpec;
  master: StepSpec;
  steps: StepSpec[];
}

export interface TemplateBundle {
  manifest: Manifest;
  /** 해당 팩 폴더 기준 상대 경로 -> 마크다운 본문 */
  files: Record<string, string>;
  /** templates/shared/ 기준 공통 파셜 (shared/xxx.md 키로도 접근 가능) */
  sharedFiles?: Record<string, string>;
}

export interface PackPreset {
  id: string;
  label: string;
  desc: string;
  values: Record<string, string>;
}

export interface PackMeta {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  tagline: string;
  pasteGuide: string;
  easyVariables: string[];
  splitterLabel: string;
  presets: PackPreset[];
}

export interface PacksCatalog {
  version: number;
  default_pack: string;
  packs: PackMeta[];
}

export interface ToolPlaybook {
  name: string;
  badge: string;
  steps: string[];
}

export interface HelpFaqItem {
  id: string;
  title: string;
  keywords: string[];
  answer: string;
}

export interface HelpKnowledgeBase {
  version: number;
  quick_questions: string[];
  tool_playbooks: Record<string, ToolPlaybook>;
  faq: HelpFaqItem[];
}

export interface MultiPackSuiteBundle {
  catalog: PacksCatalog;
  packs: Record<string, TemplateBundle>;
  sharedFiles: Record<string, string>;
  helpKb: HelpKnowledgeBase;
}

export interface PackSessionState {
  values: Record<string, string>;
  inputs: Record<string, string>;
  blocks_output: string;
  done_blocks: number[];
}

export interface UnifiedSessionData {
  version: number;
  active_pack: string;
  easy_mode: boolean;
  pack_states: Record<string, PackSessionState>;
}

/** 단일 팩 하위호환 세션 타입 */
export interface SessionData {
  version: number;
  values: Record<string, string>;
  inputs: Record<string, string>;
  tasks_output: string;
  done_tasks?: number[];
}

export interface SplitBlock {
  kind: string;
  number: number;
  title: string;
  body: string;
}

export type BuildTask = SplitBlock;
