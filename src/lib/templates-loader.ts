import fs from "node:fs";
import path from "node:path";
import type {
  HelpKnowledgeBase,
  Manifest,
  MultiPackSuiteBundle,
  PacksCatalog,
  TemplateBundle,
} from "./manifest-types.ts";

function collectMarkdownFiles(
  baseDir: string,
  currentDir: string,
  acc: Record<string, string>
): void {
  if (!fs.existsSync(currentDir)) return;
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      collectMarkdownFiles(baseDir, fullPath, acc);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      const relPath = path.relative(baseDir, fullPath).replace(/\\/g, "/");
      acc[relPath] = fs.readFileSync(fullPath, "utf-8");
    }
  }
}

export function loadSuiteBundleFromDisk(
  templatesRoot: string = path.join(process.cwd(), "templates")
): MultiPackSuiteBundle {
  const catalog = JSON.parse(
    fs.readFileSync(path.join(templatesRoot, "packs.json"), "utf-8")
  ) as PacksCatalog;

  const helpKb = JSON.parse(
    fs.readFileSync(path.join(templatesRoot, "help_kb.json"), "utf-8")
  ) as HelpKnowledgeBase;

  const sharedFiles: Record<string, string> = {};
  collectMarkdownFiles(
    path.join(templatesRoot, "shared"),
    path.join(templatesRoot, "shared"),
    sharedFiles
  );

  const packs: Record<string, TemplateBundle> = {};
  for (const packMeta of catalog.packs) {
    const packDir = path.join(templatesRoot, "packs", packMeta.id);
    const manifest = JSON.parse(
      fs.readFileSync(path.join(packDir, "manifest.json"), "utf-8")
    ) as Manifest;
    const files: Record<string, string> = {};
    collectMarkdownFiles(packDir, packDir, files);
    packs[packMeta.id] = {
      manifest,
      files,
      sharedFiles,
    };
  }

  return {
    catalog,
    packs,
    sharedFiles,
    helpKb,
  };
}

/** 특정 팩 하나만 단독 번들로 로드 (하위호환) */
export function loadTemplateBundleFromDisk(
  templatesRoot: string = path.join(process.cwd(), "templates"),
  packId: string = "brand_campaign"
): TemplateBundle {
  const suite = loadSuiteBundleFromDisk(templatesRoot);
  const found = suite.packs[packId];
  if (!found) {
    throw new Error(`존재하지 않는 팩입니다: ${packId}`);
  }
  return found;
}
