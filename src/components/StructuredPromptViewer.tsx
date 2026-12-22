"use client";

import React, { useMemo } from "react";

interface StructuredPromptViewerProps {
  text: string;
  highlightTerms: string[];
  isLight: boolean;
  flashKey: number;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlightLineSegments(
  line: string,
  regex: RegExp | null,
  isLight: boolean
): React.ReactNode {
  if (!regex || !line) return line;
  const parts = line.split(regex);
  if (parts.length <= 1) return line;

  return parts.map((part, idx) => {
    // split with capturing group puts matched segments at odd indices
    if (idx % 2 === 1) {
      return (
        <mark
          key={idx}
          title="내가 선택·입력한 조건이 반영된 구간"
          className={
            isLight
              ? "rounded px-1 py-0.5 bg-emerald-100 text-emerald-900 ring-1 ring-emerald-400/60 font-semibold"
              : "rounded px-1 py-0.5 bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40 font-semibold"
          }
        >
          {part}
        </mark>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function StructuredPromptViewer({
  text,
  highlightTerms,
  isLight,
  flashKey,
}: StructuredPromptViewerProps) {
  const highlightRegex = useMemo(() => {
    const valid = highlightTerms
      .map((t) => t.trim())
      .filter((t) => t.length >= 2)
      .slice(0, 16);
    if (valid.length === 0) return null;
    return new RegExp(`(${valid.map(escapeRegExp).join("|")})`, "gi");
  }, [highlightTerms]);

  const lines = useMemo(() => text.split(/\r?\n/), [text]);

  const renderedBlocks = useMemo(() => {
    const nodes: React.ReactNode[] = [];
    let inFence = false;
    let fenceLines: string[] = [];
    let fenceStartIdx = 0;

    const flushFence = (endIdx: number) => {
      const content = fenceLines.join("\n");
      nodes.push(
        <pre
          key={`fence-${fenceStartIdx}-${endIdx}`}
          className={`my-2 overflow-x-auto whitespace-pre-wrap rounded-xl border p-3 font-mono text-xs leading-relaxed ${
            isLight
              ? "border-slate-300 bg-slate-100 text-slate-800"
              : "border-slate-800 bg-slate-950/90 text-indigo-100"
          }`}
        >
          {highlightLineSegments(content, highlightRegex, isLight)}
        </pre>
      );
      fenceLines = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (trimmed.startsWith("```")) {
        if (!inFence) {
          inFence = true;
          fenceStartIdx = i;
          fenceLines = [];
        } else {
          inFence = false;
          flushFence(i);
        }
        continue;
      }

      if (inFence) {
        fenceLines.push(line);
        continue;
      }

      if (!trimmed) {
        nodes.push(<div key={`sp-${i}`} className="h-2" />);
        continue;
      }

      // 구분선
      if (/^---+$/.test(trimmed)) {
        nodes.push(
          <hr
            key={`hr-${i}`}
            className={
              isLight ? "my-3 border-slate-200" : "my-3 border-slate-800"
            }
          />
        );
        continue;
      }

      // H1 제목
      if (trimmed.startsWith("# ")) {
        nodes.push(
          <div
            key={`h1-${i}`}
            className={`mt-2 mb-1.5 rounded-lg border-l-4 px-3 py-2 text-sm sm:text-base font-extrabold ${
              isLight
                ? "border-indigo-600 bg-indigo-50 text-indigo-950"
                : "border-indigo-400 bg-indigo-500/10 text-white"
            }`}
          >
            {highlightLineSegments(trimmed.slice(2), highlightRegex, isLight)}
          </div>
        );
        continue;
      }

      // H2 섹션
      if (trimmed.startsWith("## ")) {
        nodes.push(
          <div
            key={`h2-${i}`}
            className={`mt-3 mb-1 flex items-center gap-2 border-b pb-1 text-xs sm:text-sm font-bold ${
              isLight
                ? "border-slate-200 text-indigo-700"
                : "border-slate-800 text-indigo-300"
            }`}
          >
            <span>§</span>
            <span>
              {highlightLineSegments(trimmed.slice(3), highlightRegex, isLight)}
            </span>
          </div>
        );
        continue;
      }

      // H3 또는 블록 헤더 (SHOT / TRACK / OPTION / TASK)
      if (trimmed.startsWith("### ")) {
        const headingBody = trimmed.slice(4);
        const isBlockTag = /^(SHOT|TRACK|OPTION|TASK|CLIP|PROMPT)\s*\d+/i.test(
          headingBody
        );
        nodes.push(
          <div
            key={`h3-${i}`}
            className={`mt-2.5 mb-1 flex items-center gap-2 text-xs sm:text-[13px] font-bold ${
              isBlockTag
                ? isLight
                  ? "text-emerald-700"
                  : "text-emerald-300"
                : isLight
                  ? "text-slate-900"
                  : "text-amber-200"
            }`}
          >
            {isBlockTag && (
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-black ${
                  isLight
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-emerald-500/20 text-emerald-200"
                }`}
              >
                BLOCK
              </span>
            )}
            <span>
              {highlightLineSegments(headingBody, highlightRegex, isLight)}
            </span>
          </div>
        );
        continue;
      }

      // 불릿 / 번호 목록
      if (/^([-*•]|\d+[.)])\s+/.test(trimmed)) {
        nodes.push(
          <div
            key={`li-${i}`}
            className={`pl-2.5 py-0.5 text-xs sm:text-[13px] leading-relaxed ${
              isLight ? "text-slate-700" : "text-slate-200"
            }`}
          >
            {highlightLineSegments(line, highlightRegex, isLight)}
          </div>
        );
        continue;
      }

      // 미입력 필수 input 안내 자리표시자 강조
      if (trimmed.includes("[여기에 '") && trimmed.includes("붙여넣으세요]")) {
        nodes.push(
          <div
            key={`warn-${i}`}
            className={`my-1 rounded-lg border px-3 py-2 text-xs font-bold ${
              isLight
                ? "border-amber-400 bg-amber-50 text-amber-900"
                : "border-amber-400/40 bg-amber-500/15 text-amber-200"
            }`}
          >
            ⚠️ {line}
          </div>
        );
        continue;
      }

      nodes.push(
        <div
          key={`p-${i}`}
          className={`py-0.5 text-xs sm:text-[13px] leading-relaxed ${
            isLight ? "text-slate-800" : "text-slate-100"
          }`}
        >
          {highlightLineSegments(line, highlightRegex, isLight)}
        </div>
      );
    }

    if (inFence && fenceLines.length > 0) {
      flushFence(lines.length);
    }

    return nodes;
  }, [lines, highlightRegex, isLight]);

  return (
    <div
      key={flashKey}
      className={`prompt-updated-flash min-h-[380px] max-h-[620px] overflow-y-auto flex-1 w-full rounded-xl border p-4 font-sans ${
        isLight
          ? "border-slate-300 bg-slate-50/90 text-slate-900"
          : "border-slate-800 bg-[#070b14] text-slate-100"
      }`}
    >
      {renderedBlocks}
    </div>
  );
}
