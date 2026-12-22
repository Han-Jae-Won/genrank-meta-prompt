import type { SplitBlock } from "./manifest-types.ts";

/**
 * 통합 블록 헤더 정규식:
 * - ### SHOT 1 (숏폼 · 뮤직비디오 영상 컷)
 * - ### TRACK 1 (Suno · Udio 음악 프롬프트)
 * - ### OPTION 1 (네이밍 · 슬로건 후보 카드)
 * - ### TASK 1 (App·Web 구현 태스크)
 */
const BLOCK_HEADER_REGEX =
  /^\s*#{0,4}\s*\**\s*(SHOT|TRACK|OPTION|TASK|CLIP|PROMPT)\s*(\d+)\b.*$/gim;

const TRAILER_ANCHORS = ["avoid:", "verify:", "검증:", "domain suggestions:", "competitor swap test:"];

function cutBlockTrailer(body: string): string {
  const lines = body.split(/\r?\n/);
  let anchorIndex = -1;

  for (let i = 0; i < lines.length; i++) {
    const lower = lines[i].trim().toLowerCase();
    if (
      TRAILER_ANCHORS.some((prefix) => lower.startsWith(prefix)) ||
      lower.startsWith("edit:") ||
      lower.startsWith("note:")
    ) {
      anchorIndex = i;
    }
  }

  if (anchorIndex < 0) {
    return body;
  }

  const keep = lines.slice(0, anchorIndex + 1);
  for (const extra of lines.slice(anchorIndex + 1)) {
    const trimmed = extra.trim();
    const upper = trimmed.toUpperCase();
    if (upper.startsWith("EDIT:") || upper.startsWith("NOTE:")) {
      keep.push(extra);
    } else if (trimmed.startsWith("-") && keep.length === anchorIndex + 1) {
      keep.push(extra);
    } else if (trimmed.length > 0) {
      break;
    }
  }
  return keep.join("\n").trim();
}

export function splitBlocks(text: string): SplitBlock[] {
  const matches = [...text.matchAll(BLOCK_HEADER_REGEX)];
  if (matches.length === 0) return [];

  return matches.map((match, idx) => {
    const headerStart = match.index ?? 0;
    const bodyStart = headerStart + match[0].length;
    const bodyEnd =
      idx + 1 < matches.length
        ? (matches[idx + 1].index ?? text.length)
        : text.length;

    const rawChunk = text.slice(bodyStart, bodyEnd);
    const cleanedLines = rawChunk
      .split(/\r?\n/)
      .filter((line) => !line.trim().startsWith("```"));

    let body = cleanedLines.join("\n").trim();
    if (idx === matches.length - 1) {
      body = cutBlockTrailer(body);
    }

    const title = match[0]
      .trim()
      .replace(/^[#*\s]+/, "")
      .replace(/[*\s]+$/, "");

    return {
      kind: match[1].toUpperCase(),
      number: Number(match[2]),
      title,
      body,
    };
  });
}

/**
 * 생성 AI(Veo/Kling/Suno/코딩 에이전트)에 붙여넣을 순수 본문 반환:
 * - 사람 확인용 `EDIT:` 및 `NOTE:` 줄은 자동으로 제외
 * - SHOT/TRACK은 머리줄 없이 필드만 깔끔하게 복사, TASK/OPTION은 제목 포함
 */
export function blockCleanPrompt(block: SplitBlock): string {
  const filteredBody = block.body
    .split(/\r?\n/)
    .filter((line) => {
      const upper = line.trim().toUpperCase();
      return !upper.startsWith("EDIT:") && !upper.startsWith("NOTE:");
    })
    .join("\n")
    .trim();

  if (block.kind === "SHOT" || block.kind === "CLIP") {
    return filteredBody;
  }
  return `### ${block.title}\n${filteredBody}`.trim();
}

// 하위호환 별칭
export const splitTasks = splitBlocks;
export const taskPrompt = blockCleanPrompt;
