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

const TRAILER_ANCHORS = [
  "avoid:",
  "verify:",
  "검증:",
  "domain suggestions:",
  "competitor swap test:",
];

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
 * - SHOT/CLIP은 머리줄 없이 필드만 깔끔하게 복사, TASK/OPTION/TRACK은 제목 포함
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

export interface ParsedBlockNotes {
  cleanBody: string;
  editNotes: string[];
  generalNotes: string[];
}

/**
 * 블록 본문에서 순수 프롬프트 줄과 사람용 EDIT:/NOTE: 메모를 시각적으로 분리
 */
export function extractBlockNotes(block: SplitBlock): ParsedBlockNotes {
  const cleanLines: string[] = [];
  const editNotes: string[] = [];
  const generalNotes: string[] = [];

  for (const line of block.body.split(/\r?\n/)) {
    const trimmed = line.trim();
    const upper = trimmed.toUpperCase();
    if (upper.startsWith("EDIT:")) {
      editNotes.push(trimmed.replace(/^edit:\s*/i, "").trim());
    } else if (upper.startsWith("NOTE:")) {
      generalNotes.push(trimmed.replace(/^note:\s*/i, "").trim());
    } else {
      cleanLines.push(line);
    }
  }

  return {
    cleanBody: cleanLines.join("\n").trim(),
    editNotes,
    generalNotes,
  };
}

export interface TrackParts {
  style: string | null;
  lyrics: string | null;
}

/**
 * 음악(TRACK) 블록에서 Suno/Udio Custom 모드용 Style 태그와 Lyrics(가사)를 각각 추출
 */
export function extractTrackParts(block: SplitBlock): TrackParts {
  if (block.kind !== "TRACK") {
    return { style: null, lyrics: null };
  }

  const { cleanBody } = extractBlockNotes(block);
  const lines = cleanBody.split(/\r?\n/);

  const styleChunks: string[] = [];
  const lyricsLines: string[] = [];
  let mode: "none" | "style" | "lyrics" = "none";

  const styleHeaderRe =
    /^(?:\*\*|[-*]\s*)?(?:style(?:\s+of\s+music)?(?:\s*\([^)]*\))?|suno\s+style|udio\s+prompt|sound\s+prompt|genre\s*&\s*style)\s*(?:\*\*)?\s*:\s*(.*)$/i;
  const lyricsHeaderRe =
    /^(?:\*\*|[-*]\s*)?(?:lyrics|가사|tagged\s+lyrics|custom\s+lyrics)(?:\s*\([^)]*\))?\s*(?:\*\*)?\s*:\s*(.*)$/i;
  const otherMetaHeaderRe =
    /^(?:\*\*|[-*]\s*)?(?:title|곡\s*제목|tempo|bpm|key|mood|vocal|duration|structure|variation|cover)\s*(?:\*\*)?\s*:/i;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    const styleMatch = trimmed.match(styleHeaderRe);
    if (styleMatch) {
      mode = "style";
      if (styleMatch[1].trim()) {
        styleChunks.push(styleMatch[1].trim());
      }
      continue;
    }

    const lyricsMatch = trimmed.match(lyricsHeaderRe);
    if (lyricsMatch) {
      mode = "lyrics";
      if (lyricsMatch[1].trim()) {
        lyricsLines.push(lyricsMatch[1].trim());
      }
      continue;
    }

    // [Intro], [Verse 1], [Chorus], [Instrumental] 등 구조 태그가 나오면 가사 영역 시작
    if (
      mode !== "lyrics" &&
      /^\[(intro|verse|pre-chorus|chorus|hook|bridge|outro|drop|instrumental|interlude|solo|break)\b[^\]]*\]/i.test(
        trimmed
      )
    ) {
      mode = "lyrics";
      lyricsLines.push(rawLine);
      continue;
    }

    if (mode === "style") {
      if (!trimmed || otherMetaHeaderRe.test(trimmed)) {
        mode = "none";
      } else {
        styleChunks.push(trimmed);
      }
      continue;
    }

    if (mode === "lyrics") {
      lyricsLines.push(rawLine);
    }
  }

  const style = styleChunks.join(" ").trim() || null;
  const lyrics = lyricsLines.join("\n").trim() || null;
  return { style, lyrics };
}

function formatSrtTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")},000`;
}

function guessDurationSeconds(title: string, cleanBody: string): number {
  const titleSec = title.match(/(\d+)\s*(?:s|sec|초)\b/i);
  if (titleSec) {
    const n = Number(titleSec[1]);
    if (n >= 1 && n <= 120) return n;
  }
  const bodySec = cleanBody.match(/duration\s*:\s*(\d+)\s*(?:s|sec|초)?/i);
  if (bodySec) {
    const n = Number(bodySec[1]);
    if (n >= 1 && n <= 120) return n;
  }
  return 5;
}

export interface EditCueSheet {
  count: number;
  markdown: string;
  srt: string;
}

/**
 * 전체 블록에서 EDIT: 자막/편집 지시만 추출하여 편집용 마크다운 큐시트 및 .srt 초안 생성
 */
export function extractEditCueSheet(blocks: SplitBlock[]): EditCueSheet {
  const mdLines: string[] = [
    "# 🎬 영상 편집 · 자막 큐시트 (EDIT 메모 추출본)",
    "",
    "| 구간 (컷) | 예상 길이 | 편집 · 자막 지시 (`EDIT:`) | 참고 메모 (`NOTE:`) |",
    "|---|---:|---|---|",
  ];
  const srtBlocks: string[] = [];

  let cueIndex = 0;
  let cursorSec = 0;

  for (const block of blocks) {
    const { cleanBody, editNotes, generalNotes } = extractBlockNotes(block);
    const dur = guessDurationSeconds(block.title, cleanBody);
    const startSec = cursorSec;
    const endSec = cursorSec + dur;
    cursorSec = endSec;

    if (editNotes.length === 0 && generalNotes.length === 0) {
      continue;
    }

    const editText = editNotes.length > 0 ? editNotes.join(" / ") : "-";
    const noteText = generalNotes.length > 0 ? generalNotes.join(" / ") : "-";
    mdLines.push(
      `| **${block.title}** | ${dur}초 (${startSec}s~${endSec}s) | ${editText.replace(/\|/g, "\\|")} | ${noteText.replace(/\|/g, "\\|")} |`
    );

    if (editNotes.length > 0) {
      cueIndex += 1;
      const quoted = editNotes
        .map((n) => {
          const m = n.match(/"([^"]+)"|'([^']+)'/);
          return m ? (m[1] ?? m[2]) : n;
        })
        .join("\n");
      srtBlocks.push(
        `${cueIndex}\n${formatSrtTime(startSec)} --> ${formatSrtTime(endSec)}\n${quoted}`
      );
    }
  }

  return {
    count: cueIndex,
    markdown: mdLines.join("\n") + "\n",
    srt: srtBlocks.join("\n\n") + (srtBlocks.length > 0 ? "\n" : ""),
  };
}

// 하위호환 별칭
export const splitTasks = splitBlocks;
export const taskPrompt = blockCleanPrompt;
