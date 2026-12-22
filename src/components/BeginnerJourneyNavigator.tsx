"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Compass,
  Copy,
  ExternalLink,
  Film,
  Mic,
  Music,
  RotateCcw,
  Share2,
  Sparkles,
  Subtitles,
  Wand2,
} from "lucide-react";
import type { PackPreset, SplitBlock } from "@/lib/manifest-types";
import {
  type AiLauncherTarget,
  type BeginnerJourneyStatus,
  PRIMARY_LLM_LAUNCHERS,
} from "@/lib/studio-enhancements";

export interface BeginnerJourneyNavigatorProps {
  packId: string;
  packShortName: string;
  journey: BeginnerJourneyStatus;
  firstPreset?: PackPreset;
  currentBlock?: SplitBlock;
  safeBlockIdx: number;
  totalBlocks: number;
  trackStyleAvailable: boolean;
  trackLyricsAvailable: boolean;
  trackStyleCopied: boolean;
  trackLyricsCopied: boolean;
  srtCueCount: number;
  generatorLaunchers: AiLauncherTarget[];
  isLight: boolean;
  onApplyFirstPreset: () => void;
  onSkipTopicToStage2: () => void;
  onJumpToStage: (stageNum: number) => void;
  onCopyPrompt: () => Promise<void>;
  onCopyAndLaunchAi: (label: string, url: string) => Promise<void>;
  onPasteAiResponseToSplitter: () => Promise<void>;
  onLoadSplitterSample: () => void;
  onCopyCurrentBlockNext: () => Promise<void>;
  onCopyTrackPart: (part: "style" | "lyrics") => Promise<void>;
  onBridgeMusicToMv: (track?: SplitBlock) => void;
  onCarryTopicToPack: (targetPackId: string) => void;
  onDownloadSrt: () => void;
  onResetCurrentPack: () => void;
  onOpenWizard: () => void;
  onOpenPostCopyGuide: () => void;
}

export default function BeginnerJourneyNavigator({
  packId,
  packShortName,
  journey,
  firstPreset,
  currentBlock,
  safeBlockIdx,
  totalBlocks,
  trackStyleAvailable,
  trackLyricsAvailable,
  trackStyleCopied,
  trackLyricsCopied,
  srtCueCount,
  generatorLaunchers,
  isLight,
  onApplyFirstPreset,
  onSkipTopicToStage2,
  onJumpToStage,
  onCopyPrompt,
  onCopyAndLaunchAi,
  onPasteAiResponseToSplitter,
  onLoadSplitterSample,
  onCopyCurrentBlockNext,
  onCopyTrackPart,
  onBridgeMusicToMv,
  onCarryTopicToPack,
  onDownloadSrt,
  onResetCurrentPack,
  onOpenWizard,
  onOpenPostCopyGuide,
}: BeginnerJourneyNavigatorProps) {
  const [minimized, setMinimized] = useState(false);

  return (
    <section
      aria-label="생초보 실시간 진행 상태 및 다음 단계 도우미"
      className={`rounded-2xl border-2 p-3.5 sm:p-4 transition-all ${
        journey.isAllComplete
          ? isLight
            ? "border-emerald-400 bg-gradient-to-r from-emerald-50 via-white to-teal-50 shadow-sm"
            : "border-emerald-400/60 bg-gradient-to-r from-emerald-950/40 via-[#0d1425] to-teal-950/30 shadow-xl"
          : isLight
            ? "border-indigo-300 bg-gradient-to-r from-indigo-50/80 via-white to-amber-50/60 shadow-sm"
            : "border-indigo-500/50 bg-gradient-to-r from-indigo-950/40 via-[#0d1425] to-amber-950/20 shadow-xl"
      }`}
    >
      {/* 상단 바: 제목 + 현재 진행률 % + 전체화면 마법사 전환 + 접기/펼치기 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-black ${
              journey.isAllComplete
                ? "bg-emerald-500 text-slate-950"
                : "bg-amber-400 text-slate-950"
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>
              {journey.isAllComplete
                ? "100% 완주!"
                : `진행 중 (${journey.currentStage}/${journey.totalStages}단계)`}
            </span>
          </span>

          <span
            className={`text-xs sm:text-sm font-extrabold ${
              isLight ? "text-slate-900" : "text-white"
            }`}
          >
            [{packShortName}] 다음 단계 도우미
          </span>

          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              isLight
                ? "bg-indigo-100 text-indigo-800"
                : "bg-indigo-500/20 text-indigo-200"
            }`}
          >
            완성도 {journey.progressPercent}%
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenWizard}
            title="복잡한 화면을 숨기고 큰 카드 하나씩만 보여주는 초보자 마법사로 전환"
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
              isLight
                ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                : "border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">집중 마법사 뷰로 보기</span>
          </button>

          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold ${
              isLight
                ? "border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
                : "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <span>{minimized ? "도우미 펼치기" : "접기"}</span>
            {minimized ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* 실시간 완주 진행률 게이지 바 */}
      <div
        className={`mt-2.5 w-full h-2 rounded-full overflow-hidden ${
          isLight ? "bg-slate-200" : "bg-slate-800"
        }`}
      >
        <div
          className="h-full bg-gradient-to-r from-indigo-500 via-emerald-400 to-amber-400 transition-all duration-500"
          style={{ width: `${journey.progressPercent}%` }}
        />
      </div>

      {/* 신호등 단계 트래커 (완료 ✓ / 지금 여기 👉 / 다음 대기) */}
      <div
        className={`mt-2.5 grid gap-1.5 ${
          journey.totalStages === 4
            ? "grid-cols-2 sm:grid-cols-4"
            : "grid-cols-3"
        }`}
      >
        {journey.stages.map((st) => {
          const isCurrent = st.status === "current";
          const isDone = st.status === "done";
          return (
            <button
              key={st.stepNum}
              type="button"
              onClick={() => onJumpToStage(st.stepNum)}
              className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition flex items-center justify-between gap-1.5 ${
                isCurrent
                  ? isLight
                    ? "border-indigo-600 bg-indigo-600 text-white shadow-sm ring-2 ring-amber-400/60"
                    : "border-emerald-400 bg-emerald-500/20 text-white shadow-sm ring-1 ring-emerald-400/60"
                  : isDone
                    ? isLight
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      : "border-emerald-500/30 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/50"
                    : isLight
                      ? "border-slate-200 bg-slate-100/80 text-slate-400 hover:text-slate-700"
                      : "border-slate-800 bg-slate-900/50 text-slate-500 hover:text-slate-300"
              }`}
            >
              <span className="truncate">{st.shortLabel}</span>
              {isDone ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              ) : isCurrent ? (
                <span className="shrink-0 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                  지금!
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* 접히지 않았을 때: 지금 바로 눌러야 할 원터치 행동 박스 */}
      {!minimized && (
        <div
          className={`mt-3 rounded-xl border p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
            isLight
              ? "border-slate-200 bg-white"
              : "border-slate-800 bg-slate-950/85"
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <span
                className={`text-xs font-black ${
                  isLight ? "text-emerald-700" : "text-emerald-300"
                }`}
              >
                👉 지금 할 일
              </span>
            </div>
            <p
              className={`text-xs sm:text-sm font-extrabold leading-snug ${
                isLight ? "text-slate-900" : "text-white"
              }`}
            >
              {journey.headline}
            </p>
            <p
              className={`text-[11px] sm:text-xs leading-relaxed ${
                isLight ? "text-slate-600" : "text-slate-400"
              }`}
            >
              {journey.subGuide}
            </p>
          </div>

          {/* 현재 단계에 딱 맞는 원클릭 실행 버튼들 (생초보가 화면에서 버튼 찾을 필요 없음!) */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* [1단계] 주제 고르기 버튼군 */}
            {journey.currentStage === 1 && !journey.isAllComplete && (
              <>
                {packId === "music_video" && (
                  <button
                    type="button"
                    onClick={() => onBridgeMusicToMv()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-fuchsia-600 px-3.5 py-2 text-xs font-black text-white shadow-md hover:bg-fuchsia-500 transition"
                  >
                    <Music className="h-3.5 w-3.5" />
                    <span>🎵 음악 탭 노래 불러오기</span>
                  </button>
                )}
                {firstPreset && (
                  <button
                    type="button"
                    onClick={onApplyFirstPreset}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 shadow-md hover:bg-emerald-400 transition"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>추천 예시 바로 채우기 →</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSkipTopicToStage2}
                  className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    isLight
                      ? "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                  }`}
                >
                  <span>AI에게 주제 맡기고 2단계로 →</span>
                </button>
              </>
            )}

            {/* [2단계] 프롬프트 복사 + AI 열기 버튼군 */}
            {journey.currentStage === 2 && !journey.isAllComplete && (
              <>
                {PRIMARY_LLM_LAUNCHERS.slice(0, 2).map((ai) => (
                  <button
                    key={ai.id}
                    type="button"
                    onClick={() => onCopyAndLaunchAi(ai.label, ai.url)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 shadow-md hover:bg-emerald-400 transition"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>복사 + {ai.label}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onCopyPrompt}
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    isLight
                      ? "border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100"
                      : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                  }`}
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>복사만 하기</span>
                </button>
              </>
            )}

            {/* [3단계 - 분할 필요 카테고리] AI 답변 클립보드에서 바로 꽂기 */}
            {journey.currentStage === 3 &&
              journey.needsSplitterStage &&
              !journey.isAllComplete && (
                <>
                  <button
                    type="button"
                    onClick={onPasteAiResponseToSplitter}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 shadow-md hover:bg-emerald-400 transition"
                  >
                    <ClipboardPaste className="h-4 w-4" />
                    <span>복사해 온 AI 답변 바로 꽂고 자르기! →</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenPostCopyGuide}
                    className={`inline-flex min-h-[42px] items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      isLight
                        ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                        : "border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                    }`}
                  >
                    <span>어떻게 쓰는지 그림 다시 보기</span>
                  </button>
                  <button
                    type="button"
                    onClick={onLoadSplitterSample}
                    className={`inline-flex min-h-[42px] items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      isLight
                        ? "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                    }`}
                  >
                    <span>연습 샘플로 체험</span>
                  </button>
                </>
              )}

            {/* [3단계 - 슬로건/네이밍 완주!] 타 카테고리로 확장 */}
            {journey.currentStage === 3 && !journey.needsSplitterStage && (
              <>
                <button
                  type="button"
                  onClick={() => onCarryTopicToPack("music")}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-500 transition"
                >
                  <Music className="h-3.5 w-3.5" />
                  <span>이 주제로 노래도 만들기 →</span>
                </button>
                <button
                  type="button"
                  onClick={() => onCarryTopicToPack("brand_campaign")}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400 transition"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>노래+홍보영상 올인원 확장 →</span>
                </button>
              </>
            )}

            {/* [4단계 진행 중] TRACK(Style/가사 순서대로 복사) vs 일반 블록(다음 조각 복사) */}
            {journey.currentStage === 4 &&
              journey.needsSplitterStage &&
              !journey.isAllComplete && (
                <>
                  {currentBlock?.kind === "TRACK" &&
                  (trackStyleAvailable || trackLyricsAvailable) ? (
                    <>
                      {trackStyleAvailable && (
                        <button
                          type="button"
                          onClick={() => onCopyTrackPart("style")}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition ${
                            trackStyleCopied
                              ? isLight
                                ? "border border-emerald-400 bg-emerald-50 text-emerald-800"
                                : "border border-emerald-400/50 bg-emerald-950/40 text-emerald-300"
                              : "bg-indigo-600 text-white shadow-md hover:bg-indigo-500"
                          }`}
                        >
                          {trackStyleCopied ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Music className="h-3.5 w-3.5" />
                          )}
                          <span>
                            ① 노래 분위기(Style) 복사{" "}
                            {trackStyleCopied ? "완료" : ""}
                          </span>
                        </button>
                      )}
                      {trackLyricsAvailable && (
                        <button
                          type="button"
                          onClick={() => onCopyTrackPart("lyrics")}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition ${
                            trackLyricsCopied
                              ? isLight
                                ? "border border-emerald-400 bg-emerald-50 text-emerald-800"
                                : "border border-emerald-400/50 bg-emerald-950/40 text-emerald-300"
                              : "bg-fuchsia-600 text-white shadow-md hover:bg-fuchsia-500"
                          }`}
                        >
                          {trackLyricsCopied ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Mic className="h-3.5 w-3.5" />
                          )}
                          <span>
                            ② 가사 복사 {trackLyricsCopied ? "완료" : ""}
                          </span>
                        </button>
                      )}
                      {generatorLaunchers.slice(0, 1).map((gen) => (
                        <a
                          key={gen.id}
                          href={gen.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold ${
                            isLight
                              ? "border-indigo-300 bg-indigo-50 text-indigo-800"
                              : "border-indigo-400/40 bg-indigo-500/15 text-indigo-200"
                          }`}
                        >
                          <span>{gen.label}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}
                      <button
                        type="button"
                        onClick={() => onBridgeMusicToMv(currentBlock)}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400 transition"
                      >
                        <Film className="h-3.5 w-3.5" />
                        <span>이 노래로 뮤직비디오 만들기 →</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={onCopyCurrentBlockNext}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 shadow-md hover:bg-emerald-400 transition"
                      >
                        <Check className="h-4 w-4" />
                        <span>
                          {currentBlock
                            ? `${safeBlockIdx + 1}번 장면 복사 후 다음 (${safeBlockIdx + 1}/${totalBlocks})`
                            : "장면 복사하고 다음으로"}
                        </span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      {generatorLaunchers.slice(0, 1).map((gen) => (
                        <a
                          key={gen.id}
                          href={gen.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold ${
                            isLight
                              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                              : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                          }`}
                        >
                          <span>{gen.label}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}
                    </>
                  )}
                </>
              )}

            {/* [4단계 100% 완주 축하 버튼군] */}
            {journey.needsSplitterStage && journey.isAllComplete && (
              <>
                {(packId === "music" || currentBlock?.kind === "TRACK") && (
                  <button
                    type="button"
                    onClick={() => onBridgeMusicToMv(currentBlock)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 px-4 py-2 text-xs sm:text-sm font-black text-white shadow-md hover:from-fuchsia-500 hover:to-indigo-500 transition"
                  >
                    <Film className="h-4 w-4" />
                    <span>🎬 방금 만든 이 노래로 뮤직비디오 만들기 →</span>
                  </button>
                )}
                {srtCueCount > 0 && (
                  <button
                    type="button"
                    onClick={onDownloadSrt}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold ${
                      isLight
                        ? "border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100"
                        : "border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                    }`}
                  >
                    <Subtitles className="h-3.5 w-3.5" />
                    <span>.srt 자막 파일 받기</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onResetCurrentPack}
                  className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
                    isLight
                      ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                      : "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>새로 만들기</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
