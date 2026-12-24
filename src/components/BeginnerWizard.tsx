"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  ExternalLink,
  LayoutGrid,
  Map as MapIcon,
  Mic,
  Music,
  RotateCcw,
  Share2,
  Sparkles,
  Subtitles,
  Trophy,
  Wand2,
  X,
} from "lucide-react";
import { findPrimaryTextVarId } from "@/lib/intelligence-help";
import type {
  Manifest,
  PackMeta,
  PackPreset,
  SplitBlock,
  VariableSpec,
} from "@/lib/manifest-types";
import {
  getActiveGeneratorLaunchers,
  getVariablePlaceholder,
  isPresetActive,
  PRIMARY_LLM_LAUNCHERS,
  type UniversalContestBooster,
} from "@/lib/studio-enhancements";
import {
  extractBlockNotes,
  extractEditCueSheet,
  extractTrackParts,
} from "@/lib/task-splitter";

/**
 * 🗺️ 초보자용 한장 그림 도식화 컴포넌트 (마법사 상단 & 도움말 모달 공용)
 * - 3클릭 흐름도 + 화면 배치 지도 + 무엇을 만들지 길찾기 지도 + 노래·영상 분할 도식
 */
export function BeginnerVisualDiagram({
  packs,
  activePackId,
  isLight,
  onSelectPack,
  onStartWizard,
}: {
  packs: PackMeta[];
  activePackId: string;
  isLight: boolean;
  onSelectPack?: (packId: string) => void;
  onStartWizard?: () => void;
}) {
  const cardCls = isLight
    ? "rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
    : "rounded-2xl border border-slate-800 bg-slate-950/80 p-4";

  const stepBoxCls = isLight
    ? "rounded-xl border-2 border-indigo-200 bg-indigo-50/70 p-3 text-center flex-1"
    : "rounded-xl border border-indigo-500/30 bg-indigo-950/30 p-3 text-center flex-1";

  const routeGroups = [
    {
      need: "💬 이름 · 광고 문구만 필요해요",
      packIds: ["naming", "slogan"],
      flow: "ChatGPT · Claude 답변 그대로 쓰면 바로 끝!",
      accent: isLight
        ? "border-amber-300 bg-amber-50 text-amber-950"
        : "border-amber-400/30 bg-amber-950/20 text-amber-100",
    },
    {
      need: "🎵 노래 · 배경음악 · 로고송",
      packIds: ["music"],
      flow: "답변을 [분할 도우미]에 넣어 Style·가사 따로 복사 → Suno!",
      accent: isLight
        ? "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-950"
        : "border-fuchsia-400/30 bg-fuchsia-950/20 text-fuchsia-100",
    },
    {
      need: "🎬 쇼츠 · 릴스 · 뮤직비디오 영상",
      packIds: ["shortform", "music_video"],
      flow: "답변을 [분할 도우미]에 넣어 컷별 복사 → Veo · Kling!",
      accent: isLight
        ? "border-sky-300 bg-sky-50 text-sky-950"
        : "border-sky-400/30 bg-sky-950/20 text-sky-100",
    },
    {
      need: "🌟 귀찮아요! 이름+노래+영상 한 번에!",
      packIds: ["brand_campaign"],
      flow: "아이디어 1줄로 네이밍·슬로건·테마곡·영상 5컷 동시 완성!",
      accent: isLight
        ? "border-emerald-300 bg-emerald-50 text-emerald-950"
        : "border-emerald-400/30 bg-emerald-950/20 text-emerald-100",
    },
    {
      need: "💻 웹사이트 · 앱 서비스 만들기",
      packIds: ["app_web", "genrank_contest"],
      flow: "원하는 앱을 한 줄로 적으면 Claude Code · Cursor가 코딩까지!",
      accent: isLight
        ? "border-indigo-300 bg-indigo-50 text-indigo-950"
        : "border-indigo-400/30 bg-indigo-950/20 text-indigo-100",
    },
  ];

  return (
    <div className="space-y-4">
      {/* 1. 전체 사용법 3클릭 도식 */}
      <div className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3
            className={`text-sm font-extrabold flex items-center gap-1.5 ${
              isLight ? "text-slate-900" : "text-white"
            }`}
          >
            <span>1️⃣ 전체 사용법 — 딱 3번만 클릭하세요!</span>
          </h3>
          {onStartWizard && (
            <button
              type="button"
              onClick={onStartWizard}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-black text-slate-950 hover:bg-emerald-400 transition"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>마법사로 지금 바로 시작하기</span>
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className={stepBoxCls}>
            <div className="text-base font-black text-indigo-500">STEP 1</div>
            <div className="text-xs font-bold mt-0.5">만들 종류 고르기</div>
            <div
              className={`text-[11px] mt-1 ${
                isLight ? "text-slate-600" : "text-slate-400"
              }`}
            >
              숏폼 · 음악 · 슬로건 · 네이밍 중 택 1
            </div>
          </div>

          <div className="text-center text-indigo-400 font-black text-lg">
            <span className="hidden sm:inline">➜</span>
            <span className="sm:hidden">⬇</span>
          </div>

          <div className={stepBoxCls}>
            <div className="text-base font-black text-emerald-500">STEP 2</div>
            <div className="text-xs font-bold mt-0.5">예시 버튼 콕!</div>
            <div
              className={`text-[11px] mt-1 ${
                isLight ? "text-slate-600" : "text-slate-400"
              }`}
            >
              프리셋 클릭 또는 내 주제 1줄 적기
            </div>
          </div>

          <div className="text-center text-emerald-400 font-black text-lg">
            <span className="hidden sm:inline">➜</span>
            <span className="sm:hidden">⬇</span>
          </div>

          <div
            className={`rounded-xl border-2 p-3 text-center flex-1 ${
              isLight
                ? "border-emerald-400 bg-emerald-50"
                : "border-emerald-400/50 bg-emerald-950/30"
            }`}
          >
            <div className="text-base font-black text-emerald-500">STEP 3</div>
            <div className="text-xs font-bold mt-0.5">복사 + AI 열기!</div>
            <div
              className={`text-[11px] mt-1 ${
                isLight ? "text-slate-600" : "text-slate-300"
              }`}
            >
              열린 ChatGPT · Claude에 Ctrl+V 하면 끝!
            </div>
          </div>
        </div>
      </div>

      {/* 2. 무엇을 만들지 길찾기 지도 (클릭 시 해당 카테고리로 즉시 이동) */}
      <div className={cardCls}>
        <h3
          className={`text-sm font-extrabold mb-2.5 ${
            isLight ? "text-slate-900" : "text-white"
          }`}
        >
          2️⃣ 무엇을 만들고 싶으신가요? (카드를 누르면 바로 선택됩니다)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {routeGroups.map((grp) => (
            <div
              key={grp.need}
              className={`rounded-xl border p-3 space-y-2 ${grp.accent}`}
            >
              <div className="text-xs font-extrabold">{grp.need}</div>
              <div className="flex flex-wrap gap-1.5">
                {grp.packIds.map((pid) => {
                  const meta = packs.find((p) => p.id === pid);
                  if (!meta) return null;
                  const isCurrent = pid === activePackId;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => onSelectPack?.(pid)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                        isCurrent
                          ? "border-indigo-500 bg-indigo-600 text-white shadow-xs"
                          : isLight
                            ? "border-slate-300 bg-white text-slate-800 hover:border-indigo-500"
                            : "border-slate-700 bg-slate-900 text-white hover:border-indigo-400"
                      }`}
                    >
                      <span>{meta.shortName}</span>
                      {isCurrent && <Check className="h-3 w-3" />}
                    </button>
                  );
                })}
              </div>
              <div className="text-[11px] opacity-85">👉 {grp.flow}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. 화면 배치 미니 지도 & 노래·영상 분할 도식 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className={cardCls}>
          <h3
            className={`text-sm font-extrabold mb-2 ${
              isLight ? "text-slate-900" : "text-white"
            }`}
          >
            3️⃣ 스튜디오 화면 배치 지도
          </h3>
          <div
            className={`rounded-xl border p-2.5 space-y-2 text-[11px] ${
              isLight
                ? "border-slate-300 bg-slate-50 text-slate-800"
                : "border-slate-800 bg-slate-900/70 text-slate-200"
            }`}
          >
            <div
              className={`rounded-lg border p-2 font-bold text-center ${
                isLight
                  ? "border-indigo-200 bg-indigo-50 text-indigo-900"
                  : "border-indigo-500/30 bg-indigo-950/30 text-indigo-200"
              }`}
            >
              [맨 위] ① 만들 종류 8개 탭 &amp; ✨ 원클릭 예시 프리셋
            </div>
            <div className="grid grid-cols-5 gap-2">
              <div
                className={`col-span-2 rounded-lg border p-2.5 space-y-1 ${
                  isLight
                    ? "border-slate-200 bg-white"
                    : "border-slate-700 bg-slate-950"
                }`}
              >
                <div className="font-extrabold">[왼쪽] ② 조건 3칸</div>
                <div className="opacity-80">• 내 주제 1줄 입력</div>
                <div className="opacity-80">• 💡 코치가 할 일 안내</div>
              </div>
              <div
                className={`col-span-3 rounded-lg border p-2.5 space-y-1 ${
                  isLight
                    ? "border-emerald-300 bg-emerald-50/70"
                    : "border-emerald-500/30 bg-emerald-950/20"
                }`}
              >
                <div className="font-extrabold">[오른쪽] ③ 결과 &amp; 복사</div>
                <div className="opacity-90">• 🟩 [프롬프트 복사하기]</div>
                <div className="opacity-90">• 🚀 [Claude/ChatGPT 열기]</div>
                <div className="opacity-90">• 🧩 [분할 도우미] 탭</div>
              </div>
            </div>
          </div>
        </div>

        <div className={cardCls}>
          <h3
            className={`text-sm font-extrabold mb-2 ${
              isLight ? "text-slate-900" : "text-white"
            }`}
          >
            4️⃣ 노래 · 영상 만들 때만 쓰는 [🧩 분할 도우미]
          </h3>
          <div className="space-y-2 text-xs">
            <div
              className={`rounded-lg border px-3 py-2 ${
                isLight
                  ? "border-slate-200 bg-slate-50"
                  : "border-slate-800 bg-slate-900"
              }`}
            >
              <strong>① 1차 AI:</strong> 스튜디오 프롬프트를 <strong>ChatGPT / Claude</strong>에 넣어 대본·가사를 받습니다.
            </div>
            <div
              className={`rounded-lg border px-3 py-2 ${
                isLight
                  ? "border-slate-200 bg-slate-50"
                  : "border-slate-800 bg-slate-900"
              }`}
            >
              <strong>② 쪼개기:</strong> 받은 답변 전체를 <strong>[🧩 분할 도우미]</strong>에 붙여넣으면 컷별로 자동 분리됩니다.
            </div>
            <div
              className={`rounded-lg border px-3 py-2 ${
                isLight
                  ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                  : "border-emerald-500/30 bg-emerald-950/25 text-emerald-100"
              }`}
            >
              <strong>③ 2차 AI:</strong> 노래는 <strong>[Style 복사] / [가사 복사]</strong>로 <strong>Suno</strong>에, 영상은 <strong>[복사 후 다음 컷 →]</strong>으로 <strong>Veo·Kling</strong>에 넣으면 완성!
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const WIZARD_BEGINNER_DESCRIPTIONS: Record<
  string,
  { badge: string; easyTitle: string; easySub: string; needsSecondStage: boolean }
> = {
  brand_campaign: {
    badge: "올인원 인기 1위",
    easyTitle: "이름 + 광고문구 + 노래 + 홍보영상 한 번에!",
    easySub: "아이디어 한 줄만 적으면 브랜드 이름부터 테마송, 30초 영상 5컷까지 다 만들어 줍니다.",
    needsSecondStage: true,
  },
  shortform: {
    badge: "숏폼 & 공모전 영상",
    easyTitle: "쇼츠 · 릴스 · AI 단편/공모전 영상",
    easySub: "세로 숏폼부터 가로 16:9 시네마 필름까지, 첫 3초 후킹 대본과 위화감 없는 영상 컷을 짜 줍니다.",
    needsSecondStage: true,
  },
  music_video: {
    badge: "얼굴 고정 MV",
    easyTitle: "내 노래에 맞춘 AI 뮤직비디오",
    easySub: "주인공 얼굴이 바뀌지 않게 고정하고 곡 하이라이트에 맞춘 영상 컷을 짜 줍니다.",
    needsSecondStage: true,
  },
  music: {
    badge: "Suno · Udio 작곡",
    easyTitle: "노래 · 매장 배경음악 · 로고송 만들기",
    easySub: "발음이 안 깨지는 가사와 Suno/Udio 전용 영문 스타일 태그를 만들어 줍니다.",
    needsSecondStage: true,
  },
  slogan: {
    badge: "바로 완성",
    easyTitle: "귀에 꽂히는 한 줄 슬로건 · 광고 카피",
    easySub: "식상한 AI 말투를 빼고 손님 지갑을 여는 강렬한 홍보 문구를 뽑아 줍니다.",
    needsSecondStage: false,
  },
  naming: {
    badge: "바로 완성",
    easyTitle: "센스 있는 브랜드 · 쇼핑몰 · 앱 · 채널 이름",
    easySub: "부르기 쉽고 검색할 때 안 겹치는 이름 후보와 스토리를 뽑아 줍니다.",
    needsSecondStage: false,
  },
  app_web: {
    badge: "코딩 AI 연동",
    easyTitle: "웹사이트 · 모바일 앱 서비스 기획 & 제작",
    easySub: "예약 페이지, 가계부, 홈페이지 등 무엇이든 한 줄만 적으면 기획부터 코드 구현 지시문까지 만들어 줍니다.",
    needsSecondStage: true,
  },
  genrank_contest: {
    badge: "공모전 전용",
    easyTitle: "GenRank 공모전 출품작 만들기",
    easySub: "GenRank.com 데이터를 쓰는 앱을 공모전 심사 기준에 맞춰 기획하고 구현합니다.",
    needsSecondStage: true,
  },
};

export interface BeginnerWizardProps {
  packs: PackMeta[];
  activePackId: string;
  activePackMeta: PackMeta;
  activeManifest: Manifest;
  values: Record<string, string>;
  easyVariables: VariableSpec[];
  promptText: string;
  splitterText: string;
  parsedBlocks: SplitBlock[];
  selectedBlockIdx: number;
  doneSet: Set<number>;
  sampleSplitterText: string;
  isLight: boolean;
  onSelectPack: (packId: string) => void;
  onApplyPreset: (preset: PackPreset) => void;
  onChangeVariable: (varId: string, val: string) => void;
  onCopyPrompt: () => Promise<void>;
  onCopyAndLaunchAi: (label: string, url: string) => Promise<void>;
  onSyncTopicAcrossPacks: () => void;
  onSetSplitterText: (text: string) => void;
  onSelectBlockIdx: (idx: number) => void;
  onCopyCurrentBlock: (advance: boolean) => Promise<void>;
  onCopyTrackPart: (part: "style" | "lyrics") => Promise<void>;
  trackStyleCopied?: boolean;
  trackLyricsCopied?: boolean;
  contestBooster?: UniversalContestBooster;
  onChangeContestBooster?: (patch: Partial<UniversalContestBooster>) => void;
  onBridgeMusicToMv: (specificTrack?: SplitBlock) => void;
  onOpenPostCopyGuide?: () => void;
  onDownloadFile: (content: string, filename: string, mime?: string) => void;
  onExitWizard: () => void;
  showToast: (msg: string) => void;
}

/**
 * 🪄 초보자용 4단계 인터랙티브 마법사
 * 한 화면에 딱 한 가지 질문만 큰 카드로 보여 주어 누구나 헤매지 않고 끝까지 완주하게 돕습니다.
 */
export default function BeginnerWizard({
  packs,
  activePackId,
  activePackMeta,
  activeManifest,
  values,
  easyVariables,
  promptText,
  splitterText,
  parsedBlocks,
  selectedBlockIdx,
  doneSet,
  sampleSplitterText,
  isLight,
  onSelectPack,
  onApplyPreset,
  onChangeVariable,
  onCopyPrompt,
  onCopyAndLaunchAi,
  onSyncTopicAcrossPacks,
  onSetSplitterText,
  onSelectBlockIdx,
  onCopyCurrentBlock,
  onCopyTrackPart,
  trackStyleCopied = false,
  trackLyricsCopied = false,
  contestBooster,
  onChangeContestBooster,
  onBridgeMusicToMv,
  onOpenPostCopyGuide,
  onDownloadFile,
  onExitWizard,
  showToast,
}: BeginnerWizardProps) {
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [showDiagram, setShowDiagram] = useState<boolean>(false);
  const [showRawPreview, setShowRawPreview] = useState<boolean>(false);
  const [promptCopiedOnce, setPromptCopiedOnce] = useState<boolean>(false);

  const packInfo = WIZARD_BEGINNER_DESCRIPTIONS[activePackId] ?? {
    badge: "추천",
    easyTitle: activePackMeta.name,
    easySub: activePackMeta.tagline,
    needsSecondStage: true,
  };

  const primaryTextVarId = findPrimaryTextVarId(activeManifest);
  const primaryVarSpec = activeManifest.variables.find(
    (v) => v.id === primaryTextVarId
  );
  const otherEasyVars = easyVariables.filter((v) => v.id !== primaryTextVarId);

  const safeBlockIdx = Math.min(
    selectedBlockIdx,
    Math.max(0, parsedBlocks.length - 1)
  );
  const currentBlock = parsedBlocks[safeBlockIdx];
  const currentBlockNotes = currentBlock
    ? extractBlockNotes(currentBlock)
    : null;
  const currentTrackParts = currentBlock
    ? extractTrackParts(currentBlock)
    : { style: null, lyrics: null };
  const editCueSheet = extractEditCueSheet(parsedBlocks);
  const generatorLaunchers = getActiveGeneratorLaunchers(values);

  const surfaceCls = isLight
    ? "rounded-3xl border border-slate-200 bg-white shadow-md"
    : "rounded-3xl border border-slate-800 bg-[#0d1425] shadow-2xl";

  const wizardStepsMeta = [
    { num: 1 as const, label: "① 무엇을 만들까요?" },
    { num: 2 as const, label: "② 예시·주제 고르기" },
    { num: 3 as const, label: "③ AI에 주문서 넣기" },
    { num: 4 as const, label: "④ 노래·영상 재료 꺼내기" },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* 마법사 상단 도식 진행 바 + 한장 그림 가이드 토글 */}
      <section className={`${surfaceCls} p-4 sm:p-5 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 font-black">
              <Wand2 className="h-4 w-4" />
            </span>
            <div>
              <h2
                className={`text-sm sm:text-base font-extrabold ${
                  isLight ? "text-slate-900" : "text-white"
                }`}
              >
                초보자 안내 마법사
              </h2>
              <p
                className={`hidden sm:block text-xs ${
                  isLight ? "text-slate-500" : "text-slate-400"
                }`}
              >
                복잡한 메뉴 없이 순서대로 클릭만 하면 끝까지 완성됩니다
              </p>
            </div>
          </div>

          {/* 휴대폰에서는 같은 기능이 상단 메뉴에 있어 숨김 */}
          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDiagram((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                showDiagram
                  ? "border-amber-400 bg-amber-500 text-slate-950"
                  : isLight
                    ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                    : "border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>{showDiagram ? "한장 그림 닫기" : "한장 그림으로 보기"}</span>
            </button>

            <button
              type="button"
              onClick={onExitWizard}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                isLight
                  ? "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  : "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>스튜디오 전체 화면</span>
            </button>
          </div>
        </div>

        {/* 마법사 실시간 진행률 게이지 바 & 지금 할 일 한 줄 내비게이션 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className={isLight ? "text-emerald-700" : "text-emerald-300"}>
              {wizardStep === 1 && "👉 지금 할 일: 아래에서 만들고 싶은 카드 1개를 눌러 주세요!"}
              {wizardStep === 2 && "👉 지금 할 일: 추천 예시를 누르거나 내 주제를 한 줄 적고 [다음]을 누르세요!"}
              {wizardStep === 3 &&
                (promptCopiedOnce
                  ? "✅ 복사 완료! 열린 AI 창에 붙여넣고(Ctrl+V) 답변이 나오면 [다음 4단계]를 누르세요!"
                  : "👉 지금 할 일: 아래 초록색 [복사 + AI 열기] 버튼을 눌러 붙여넣으세요!")}
              {wizardStep === 4 &&
                (parsedBlocks.length === 0
                  ? "👉 지금 할 일: AI가 만들어 준 답변 전체를 복사해서 아래에 붙여넣으세요!"
                  : doneSet.size >= parsedBlocks.length
                    ? "🎊 100% 모든 조각 복사를 완료했어요!"
                    : `👉 지금 할 일: 조각을 하나씩 복사해 넣으세요 (완료 ${doneSet.size}/${parsedBlocks.length})`)}
            </span>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                isLight
                  ? "bg-indigo-100 text-indigo-800"
                  : "bg-indigo-500/20 text-indigo-200"
              }`}
            >
              진행률{" "}
              {wizardStep === 1
                ? "20%"
                : wizardStep === 2
                  ? "45%"
                  : wizardStep === 3
                    ? promptCopiedOnce
                      ? "70%"
                      : "60%"
                    : parsedBlocks.length > 0 &&
                        doneSet.size >= parsedBlocks.length
                      ? "100%"
                      : "85%"}
            </span>
          </div>
          <div
            className={`hidden sm:block w-full h-2.5 rounded-full overflow-hidden ${
              isLight ? "bg-slate-200" : "bg-slate-800"
            }`}
          >
            <div
              className="h-full bg-gradient-to-r from-indigo-500 via-emerald-400 to-amber-400 transition-all duration-500"
              style={{
                width:
                  wizardStep === 1
                    ? "20%"
                    : wizardStep === 2
                      ? "45%"
                      : wizardStep === 3
                        ? promptCopiedOnce
                          ? "70%"
                          : "60%"
                        : parsedBlocks.length > 0 &&
                            doneSet.size >= parsedBlocks.length
                          ? "100%"
                          : "85%",
              }}
            />
          </div>
        </div>

        {/* 4단계 시각 스테퍼 도식 */}
        <div className="grid grid-cols-4 gap-2 sm:pt-1">
          {wizardStepsMeta.map((st) => {
            const isActive = wizardStep === st.num;
            const isDone = wizardStep > st.num;
            return (
              <button
                key={st.num}
                type="button"
                onClick={() => setWizardStep(st.num)}
                aria-current={isActive ? "step" : undefined}
                className={`rounded-xl border px-3 py-2.5 min-h-[44px] sm:min-h-0 text-xs font-bold text-left transition flex items-center justify-center sm:justify-between gap-1 ${
                  isActive
                    ? "border-emerald-400 bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20"
                    : isDone
                      ? isLight
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                        : "border-emerald-500/30 bg-emerald-950/30 text-emerald-200"
                      : isLight
                        ? "border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100"
                        : "border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200"
                }`}
              >
                <span className="sm:hidden" aria-hidden="true">
                  {st.label.slice(0, 1)}
                </span>
                <span className="sr-only sm:not-sr-only">{st.label}</span>
                {isDone && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* 접이식 한장 그림 도식 */}
        {showDiagram && (
          <div className="pt-2">
            <BeginnerVisualDiagram
              packs={packs}
              activePackId={activePackId}
              isLight={isLight}
              onSelectPack={(pid) => {
                onSelectPack(pid);
                setShowDiagram(false);
                setWizardStep(2);
              }}
            />
          </div>
        )}
      </section>

      {/* ==================== STEP 1: 무엇을 만들까요? ==================== */}
      {wizardStep === 1 && (
        <section className={`${surfaceCls} p-4 sm:p-7 space-y-3 sm:space-y-5`}>
          <div className="space-y-1">
            <span className="hidden sm:inline-block rounded-full bg-indigo-500/20 px-3 py-0.5 text-xs font-bold text-indigo-400">
              1단계 / 4단계
            </span>
            <h3
              className={`text-lg sm:text-xl font-black ${
                isLight ? "text-slate-900" : "text-white"
              }`}
            >
              오늘 무엇을 만들고 싶으신가요?
            </h3>
            <p
              className={`text-xs sm:text-sm ${
                isLight ? "text-slate-600" : "text-slate-300"
              }`}
            >
              아래 큰 카드 중에서 원하는 결과물 하나만 클릭하세요!
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {packs.map((pack) => {
              const desc = WIZARD_BEGINNER_DESCRIPTIONS[pack.id];
              const selected = pack.id === activePackId;
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => {
                    onSelectPack(pack.id);
                    setWizardStep(2);
                  }}
                  className={`group rounded-2xl border-2 p-4 text-left transition flex flex-col justify-between gap-2 ${
                    selected
                      ? isLight
                        ? "border-indigo-600 bg-indigo-50/80 shadow-sm"
                        : "border-indigo-400 bg-indigo-500/15 shadow-lg shadow-indigo-500/10"
                      : isLight
                        ? "border-slate-200 bg-slate-50/70 hover:border-indigo-400 hover:bg-white"
                        : "border-slate-800 bg-slate-900/70 hover:border-indigo-400/70 hover:bg-slate-900"
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-extrabold flex items-center gap-1.5">
                        <span className="text-xl">{pack.icon}</span>
                        <span>{pack.shortName.replace(/^[^\s]+\s*/, "")}</span>
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isLight
                            ? "bg-indigo-100 text-indigo-800"
                            : "bg-indigo-500/20 text-indigo-200"
                        }`}
                      >
                        {desc?.badge ?? "추천"}
                      </span>
                    </div>
                    <div
                      className={`text-xs sm:text-sm font-bold ${
                        isLight ? "text-slate-900" : "text-white"
                      }`}
                    >
                      {desc?.easyTitle ?? pack.name}
                    </div>
                    <p
                      className={`text-xs leading-relaxed ${
                        isLight ? "text-slate-600" : "text-slate-400"
                      }`}
                    >
                      {desc?.easySub ?? pack.tagline}
                    </p>
                  </div>

                  <div
                    className={`pt-1 text-xs font-bold flex items-center gap-1 ${
                      isLight ? "text-indigo-600" : "text-indigo-300"
                    }`}
                  >
                    <span>이걸로 시작하기</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ==================== STEP 2: 예시 버튼 또는 1줄 입력 ==================== */}
      {wizardStep === 2 && (
        <section className={`${surfaceCls} p-5 sm:p-7 space-y-6`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <span className="inline-block rounded-full bg-emerald-500/20 px-3 py-0.5 text-xs font-bold text-emerald-400">
                2단계 / 4단계 · {activePackMeta.shortName}
              </span>
              <h3
                className={`text-lg sm:text-xl font-black ${
                  isLight ? "text-slate-900" : "text-white"
                }`}
              >
                어떤 내용으로 만들까요?
              </h3>
              <p
                className={`text-xs sm:text-sm ${
                  isLight ? "text-slate-600" : "text-slate-300"
                }`}
              >
                <strong>예시 카드 하나를 콕 누르거나</strong>, 아래 칸에 만들고 싶은 내용을 한 줄만 적어 주세요!
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWizardStep(1)}
              className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                isLight
                  ? "border-slate-300 bg-slate-50 text-slate-700"
                  : "border-slate-700 bg-slate-900 text-slate-300"
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>종류 다시 고르기</span>
            </button>
          </div>

          {/* 추천 예시 프리셋 큰 카드 */}
          <div className="space-y-2">
            <div
              className={`text-xs font-extrabold flex items-center gap-1.5 ${
                isLight ? "text-emerald-700" : "text-emerald-300"
              }`}
            >
              <Sparkles className="h-4 w-4" />
              <span>방법 A. 클릭 한 번 추천 예시 고르기 (처음이라면 추천!)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {activePackMeta.presets.map((preset) => {
                const active = isPresetActive(preset, values);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyPreset(preset)}
                    className={`rounded-2xl border-2 p-3.5 text-left transition flex flex-col justify-between gap-2 ${
                      active
                        ? isLight
                          ? "border-emerald-600 bg-emerald-50"
                          : "border-emerald-400 bg-emerald-500/20"
                        : isLight
                          ? "border-slate-200 bg-slate-50 hover:border-emerald-400"
                          : "border-slate-800 bg-slate-900/70 hover:border-emerald-400/60"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs sm:text-sm font-bold">
                          {preset.label}
                        </span>
                        {active && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <p
                        className={`mt-1 text-[11px] leading-relaxed ${
                          isLight ? "text-slate-600" : "text-slate-400"
                        }`}
                      >
                        {preset.desc}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-bold ${
                        active
                          ? "text-emerald-400"
                          : isLight
                            ? "text-indigo-600"
                            : "text-indigo-300"
                      }`}
                    >
                      {active ? "✓ 현재 적용됨" : "이 예시 채우기 →"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 내 아이디어 한 줄 적기 */}
          {primaryVarSpec && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="wizard-topic"
                  className={`text-xs sm:text-sm font-extrabold ${
                    isLight ? "text-slate-900" : "text-white"
                  }`}
                >
                  ✍️ 방법 B. 내 주제 한 줄 적기 — {primaryVarSpec.label}
                </label>
                {(values[primaryVarSpec.id] ?? "").trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => onChangeVariable(primaryVarSpec.id, "")}
                    className="inline-flex items-center gap-0.5 text-xs text-slate-400 hover:text-rose-400"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>지우기</span>
                  </button>
                )}
              </div>
              <textarea id="wizard-topic"
                rows={3}
                value={values[primaryVarSpec.id] ?? ""}
                onChange={(e) =>
                  onChangeVariable(primaryVarSpec.id, e.target.value)
                }
                placeholder={getVariablePlaceholder(
                  activePackId,
                  primaryVarSpec.id
                )}
                className={`w-full rounded-2xl border-2 p-3.5 text-sm focus:border-emerald-500 focus:outline-none ${
                  isLight
                    ? "border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400"
                    : "border-slate-700 bg-slate-950 text-white placeholder:text-slate-500"
                }`}
              />
              <p
                className={`text-[11px] ${
                  isLight ? "text-slate-500" : "text-slate-400"
                }`}
              >
                💡 아직 아이디어가 없다면 비워 두셔도 괜찮습니다! AI가 가장 반응 좋은 주제를 알아서 제안합니다.
              </p>
            </div>
          )}

          {/* 꼭 필요한 분위기/옵션 2개만 심플하게 표시 */}
          {otherEasyVars.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {otherEasyVars.map((v) => (
                <div key={v.id} className="space-y-1">
                  <label htmlFor={`wizard-${v.id}`}
                    className={`block text-xs font-bold ${
                      isLight ? "text-slate-700" : "text-slate-200"
                    }`}
                  >
                    {v.label}
                  </label>
                  <select id={`wizard-${v.id}`}
                    value={values[v.id] ?? ""}
                    onChange={(e) => onChangeVariable(v.id, e.target.value)}
                    className={`w-full min-h-[44px] rounded-xl border px-3 py-2 text-xs sm:text-sm font-medium focus:border-indigo-500 focus:outline-none ${
                      isLight
                        ? "border-slate-300 bg-slate-50 text-slate-900"
                        : "border-slate-700 bg-slate-950 text-white"
                    }`}
                  >
                    {(v.options ?? []).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          {/* 마법사 내 범용 공모전 · 심사 100점 부스터 (기술30 · 창의30 · 작품40) */}
          {contestBooster && onChangeContestBooster && (
            <div
              className={`rounded-2xl border-2 p-4 space-y-3 transition ${
                contestBooster.enabled
                  ? isLight
                    ? "border-emerald-400 bg-emerald-50/60"
                    : "border-emerald-400/50 bg-emerald-950/20"
                  : isLight
                    ? "border-slate-200 bg-slate-50"
                    : "border-slate-800 bg-slate-900/50"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
                  <Trophy className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>
                    🏆 공모전 출품용인가요? (기술성30 · 창의성30 · 작품성40 고득점 모드)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onChangeContestBooster({ enabled: !contestBooster.enabled })
                  }
                  className={`rounded-full px-3.5 py-1 text-xs font-black transition ${
                    contestBooster.enabled
                      ? "bg-emerald-500 text-slate-950"
                      : isLight
                        ? "border border-slate-300 bg-white text-slate-700"
                        : "border border-slate-700 bg-slate-950 text-slate-300"
                  }`}
                >
                  {contestBooster.enabled ? "ON 켜짐" : "OFF 켜기"}
                </button>
              </div>

              {contestBooster.enabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <label htmlFor="wizard-booster-appeal" className="block text-xs font-bold">
                      ✨ 꼭 살리고 싶은 장소·계절·소재 매력 (선택)
                    </label>
                    <input id="wizard-booster-appeal"
                      type="text"
                      value={contestBooster.subjectAppeal}
                      onChange={(e) =>
                        onChangeContestBooster({
                          subjectAppeal: e.target.value,
                        })
                      }
                      placeholder="예: 겨울 섬의 설경·물안개·모닥불 / 봄 벚꽃 골목..."
                      className={`w-full rounded-xl border px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none ${
                        isLight
                          ? "border-slate-300 bg-white text-slate-900"
                          : "border-slate-700 bg-slate-950 text-white"
                      }`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="wizard-booster-message" className="block text-xs font-bold">
                      💬 전하고 싶은 한 줄 메시지 (선택)
                    </label>
                    <input id="wizard-booster-message"
                      type="text"
                      value={contestBooster.coreMessage}
                      onChange={(e) =>
                        onChangeContestBooster({
                          coreMessage: e.target.value,
                        })
                      }
                      placeholder="예: 추운 계절일수록 사람의 온기가 더 선명해진다"
                      className={`w-full rounded-xl border px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none ${
                        isLight
                          ? "border-slate-300 bg-white text-slate-900"
                          : "border-slate-700 bg-slate-950 text-white"
                      }`}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setWizardStep(1)}
              className={`inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold ${
                isLight
                  ? "border-slate-300 bg-white text-slate-700"
                  : "border-slate-700 bg-slate-900 text-slate-200"
              }`}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>이전</span>
            </button>

            <button
              type="button"
              onClick={() => setWizardStep(3)}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-emerald-500 px-6 py-3 text-sm sm:text-base font-black text-slate-950 shadow-lg shadow-emerald-500/25 hover:bg-emerald-400 transition"
            >
              <span>다음: AI 주문서 완성하기</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </section>
      )}

      {/* ==================== STEP 3: 복사 & AI 실행 ==================== */}
      {wizardStep === 3 && (
        <section className={`${surfaceCls} p-5 sm:p-7 space-y-6`}>
          <div className="space-y-1">
            <span className="inline-block rounded-full bg-emerald-500/20 px-3 py-0.5 text-xs font-bold text-emerald-400">
              3단계 / 4단계 · AI 주문서 완성!
            </span>
            <h3
              className={`text-lg sm:text-xl font-black ${
                isLight ? "text-slate-900" : "text-white"
              }`}
            >
              🎉 AI 작가님에게 줄 주문서가 완성되었어요!
            </h3>
            <p
              className={`text-xs sm:text-sm ${
                isLight ? "text-slate-600" : "text-slate-300"
              }`}
            >
              아래 초록 버튼 하나만 누르면 <strong>주문서가 자동 복사되고 AI 사이트가 열립니다.</strong> 열린 창에 붙여넣기(<kbd className="rounded border px-1.5 py-0.5 font-mono text-xs">Ctrl+V</kbd>)만 하세요!
            </p>
          </div>

          {/* 초보자용 큰 원클릭 실행 버튼들 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PRIMARY_LLM_LAUNCHERS.map((ai) => (
              <button
                key={ai.id}
                type="button"
                onClick={async () => {
                  await onCopyAndLaunchAi(ai.label, ai.url);
                  setPromptCopiedOnce(true);
                }}
                className="min-h-[60px] rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-black text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 transition flex items-center justify-center gap-2"
              >
                <Copy className="h-4 w-4 shrink-0" />
                <span>복사 + {ai.label}</span>
                <ExternalLink className="h-4 w-4 shrink-0" />
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={async () => {
                await onCopyPrompt();
                setPromptCopiedOnce(true);
              }}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-xs sm:text-sm font-bold transition ${
                promptCopiedOnce
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                  : isLight
                    ? "border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
              }`}
            >
              {promptCopiedOnce ? (
                <Check className="h-4 w-4 text-emerald-400" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>
                {promptCopiedOnce
                  ? "주문서 복사 완료! (다시 복사하기)"
                  : "새 창 열지 않고 주문서만 복사하기"}
              </span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {onOpenPostCopyGuide && (
                <button
                  type="button"
                  onClick={onOpenPostCopyGuide}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                    isLight
                      ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                      : "border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                  }`}
                >
                  <span>🎬 복사한 뒤 어떻게 쓰나요? (그림 보기)</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowRawPreview((v) => !v)}
                className={`inline-flex items-center gap-1 text-xs font-semibold ${
                  isLight
                    ? "text-slate-500 hover:text-slate-800"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <span>
                  주문서 원문 보기 ({promptText.length.toLocaleString()}자)
                </span>
                {showRawPreview ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {showRawPreview && (
            <pre
              className={`max-h-[260px] overflow-y-auto whitespace-pre-wrap rounded-2xl border p-4 font-mono text-xs leading-relaxed ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-800"
                  : "border-slate-800 bg-slate-950 text-slate-200"
              }`}
            >
              {promptText}
            </pre>
          )}

          {/* 다음 행동 분기 안내 카드 */}
          {packInfo.needsSecondStage ? (
            <div
              className={`rounded-2xl border-2 p-4 sm:p-5 space-y-3 ${
                isLight
                  ? "border-indigo-300 bg-indigo-50/70"
                  : "border-indigo-400/40 bg-indigo-950/25"
              }`}
            >
              <div className="text-sm font-extrabold">
                👉 ChatGPT / Claude가 대본이나 가사를 만들어 주었나요?
              </div>
              <p
                className={`text-xs leading-relaxed ${
                  isLight ? "text-slate-700" : "text-slate-300"
                }`}
              >
                AI가 만들어 준 답변 전체를 복사해서 <strong>마지막 4단계(쪼개기)</strong>에 넣으면, 노래(Suno)나 영상(Veo·Kling) 도구에 바로 넣을 수 있게 한 조각씩 예쁘게 나눠 드립니다!
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(4)}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs sm:text-sm font-black text-white shadow-md hover:bg-indigo-500 transition"
                >
                  <span>다음 4단계: AI 답변 넣어 노래·영상 뽑기</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                {activePackId === "music" && (
                  <button
                    type="button"
                    onClick={() => {
                      onBridgeMusicToMv();
                      setWizardStep(3);
                    }}
                    className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-xs sm:text-sm font-black transition ${
                      isLight
                        ? "border-fuchsia-400 bg-fuchsia-50 text-fuchsia-900 hover:bg-fuchsia-100"
                        : "border-fuchsia-400/50 bg-fuchsia-500/15 text-fuchsia-100 hover:bg-fuchsia-500/25"
                    }`}
                  >
                    <span>🎬 이 음악 설정으로 뮤직비디오도 바로 만들기 →</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              className={`rounded-2xl border-2 p-4 sm:p-5 space-y-3 ${
                isLight
                  ? "border-emerald-300 bg-emerald-50/70"
                  : "border-emerald-400/40 bg-emerald-950/25"
              }`}
            >
              <div className="text-sm font-extrabold">
                🎊 완성입니다! ChatGPT / Claude가 뽑아준 이름·슬로건 중 마음에 드는 것을 골라 쓰세요!
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSyncTopicAcrossPacks();
                    onSelectPack("brand_campaign");
                    setWizardStep(3);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-500"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>이 주제로 테마송·홍보영상도 이어서 만들기 →</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWizardStep(4)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold ${
                    isLight
                      ? "border-slate-300 bg-white text-slate-700"
                      : "border-slate-700 bg-slate-900 text-slate-200"
                  }`}
                >
                  <span>후보 카드로 하나씩 쪼개 보기 (선택)</span>
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setWizardStep(2)}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold ${
                isLight
                  ? "border-slate-300 bg-white text-slate-700"
                  : "border-slate-700 bg-slate-900 text-slate-200"
              }`}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>2단계(주제 수정)로 돌아가기</span>
            </button>
          </div>
        </section>
      )}

      {/* ==================== STEP 4: 노래·영상 조각별 복사 & 완성 ==================== */}
      {wizardStep === 4 && (
        <section className={`${surfaceCls} p-5 sm:p-7 space-y-5`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <span className="inline-block rounded-full bg-indigo-500/20 px-3 py-0.5 text-xs font-bold text-indigo-400">
                4단계 / 4단계 · 노래·영상 재료 쪼개기
              </span>
              <h3
                className={`text-lg sm:text-xl font-black ${
                  isLight ? "text-slate-900" : "text-white"
                }`}
              >
                AI가 만들어 준 답변을 여기에 붙여넣으세요!
              </h3>
              <p
                className={`text-xs sm:text-sm ${
                  isLight ? "text-slate-600" : "text-slate-300"
                }`}
              >
                복잡한 설명과 메모는 알아서 빼고, <strong>Suno(노래)</strong>나 <strong>Veo·Kling(영상)</strong>에 넣을 알맹이만 하나씩 꺼내 드립니다.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const clip = await navigator.clipboard.readText();
                    if (clip.trim()) {
                      onSetSplitterText(clip);
                      showToast("클립보드 내용을 붙여넣고 항목을 분리했습니다!");
                    } else {
                      showToast("클립보드가 비어 있습니다.");
                    }
                  } catch {
                    showToast("아래 입력칸을 클릭하고 Ctrl+V로 붙여넣어 주세요.");
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-500"
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                <span>클립보드 바로 붙여넣기</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSetSplitterText(sampleSplitterText);
                  showToast("연습용 노래+영상 샘플을 넣었습니다!");
                }}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  isLight
                    ? "border-slate-300 bg-slate-50 text-slate-700"
                    : "border-slate-700 bg-slate-900 text-slate-200"
                }`}
              >
                샘플로 연습하기
              </button>
            </div>
          </div>

          <textarea
            rows={4}
            value={splitterText}
            onChange={(e) => onSetSplitterText(e.target.value)}
            aria-label="AI 답변 붙여넣기"
            placeholder="방금 ChatGPT / Claude가 출력한 전체 답변을 여기에 붙여넣으세요 (Ctrl+V)"
            className={`w-full rounded-2xl border-2 p-3.5 font-mono text-xs focus:border-indigo-500 focus:outline-none ${
              isLight
                ? "border-slate-300 bg-slate-50 text-slate-900"
                : "border-slate-700 bg-slate-950 text-slate-200"
            }`}
          />

          {parsedBlocks.length === 0 ? (
            <div
              className={`rounded-2xl border border-dashed p-8 text-center text-xs space-y-2 ${
                isLight
                  ? "border-slate-300 bg-slate-50 text-slate-500"
                  : "border-slate-700 bg-slate-900/40 text-slate-400"
              }`}
            >
              <div className="text-sm font-bold">
                아직 붙여넣은 AI 답변이 없어요
              </div>
              <div>
                위 칸에 답변을 붙여넣거나 <strong>[샘플로 연습하기]</strong> 버튼을 눌러 어떻게 작동하는지 체험해 보세요!
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* 항목 번호 알약 버튼 */}
              <div className="flex flex-wrap items-center gap-1.5">
                {parsedBlocks.map((b, idx) => {
                  const active = idx === safeBlockIdx;
                  const done = doneSet.has(idx);
                  return (
                    <button
                      key={`${b.kind}-${b.number}-${idx}`}
                      type="button"
                      onClick={() => onSelectBlockIdx(idx)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? "border-indigo-400 bg-indigo-600 text-white"
                          : done
                            ? isLight
                              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                              : "border-emerald-500/30 bg-emerald-950/30 text-emerald-300"
                            : isLight
                              ? "border-slate-200 bg-slate-50 text-slate-700"
                              : "border-slate-800 bg-slate-900 text-slate-300"
                      }`}
                    >
                      {done && <Check className="h-3.5 w-3.5" />}
                      <span>
                        {idx + 1}. {b.kind} {b.number}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 현재 선택된 블록 쉬운 카드 */}
              {currentBlock && currentBlockNotes && (
                <div
                  className={`rounded-2xl border-2 p-4 sm:p-5 space-y-4 ${
                    isLight
                      ? "border-indigo-200 bg-slate-50"
                      : "border-indigo-500/30 bg-slate-950/80"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm sm:text-base font-extrabold">
                      {currentBlock.title}
                    </h4>
                    <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-400">
                      {safeBlockIdx + 1} / {parsedBlocks.length}번째 조각
                    </span>
                  </div>

                  {/* TRACK(노래)일 때 초보자 맞춤 2버튼 안내 */}
                  {currentBlock.kind === "TRACK" &&
                  (currentTrackParts.style || currentTrackParts.lyrics) ? (
                    <div
                      className={`rounded-xl border p-4 space-y-3 ${
                        isLight
                          ? "border-fuchsia-200 bg-white"
                          : "border-fuchsia-500/30 bg-fuchsia-950/15"
                      }`}
                    >
                      <div className="text-xs sm:text-sm font-extrabold">
                        🎵 Suno에서 노래 뽑는 순서 (Custom 모드 켜기):
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {currentTrackParts.style && (
                          <button
                            type="button"
                            onClick={() => onCopyTrackPart("style")}
                            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-black transition ${
                              trackStyleCopied
                                ? "border-2 border-emerald-400 bg-emerald-500/20 text-emerald-300"
                                : "bg-indigo-600 text-white hover:bg-indigo-500"
                            }`}
                          >
                            {trackStyleCopied ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              <Music className="h-4 w-4" />
                            )}
                            <span>
                              ① 노래 분위기(Style 칸) 복사
                              {trackStyleCopied ? " (완료!)" : ""}
                            </span>
                          </button>
                        )}
                        {currentTrackParts.lyrics && (
                          <button
                            type="button"
                            onClick={() => onCopyTrackPart("lyrics")}
                            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-black transition ${
                              trackLyricsCopied
                                ? "border-2 border-emerald-400 bg-emerald-500/20 text-emerald-300"
                                : "bg-fuchsia-600 text-white hover:bg-fuchsia-500"
                            }`}
                          >
                            {trackLyricsCopied ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              <Mic className="h-4 w-4" />
                            )}
                            <span>
                              ② 가사(Lyrics 칸) 복사
                              {trackLyricsCopied ? " (완료!)" : ""}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onBridgeMusicToMv(currentBlock);
                            setWizardStep(3);
                          }}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 hover:bg-emerald-400"
                        >
                          <span>🎬 ③ 이 노래(가사+사운드)로 뮤직비디오 만들기 →</span>
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <pre
                    className={`max-h-[220px] overflow-y-auto whitespace-pre-wrap rounded-xl border p-3.5 font-mono text-xs leading-relaxed ${
                      isLight
                        ? "border-slate-200 bg-white text-slate-900"
                        : "border-slate-800 bg-[#070b14] text-slate-200"
                    }`}
                  >
                    {currentBlockNotes.cleanBody}
                  </pre>

                  {currentBlockNotes.editNotes.length > 0 && (
                    <div
                      className={`rounded-xl border p-3 text-xs space-y-1 ${
                        isLight
                          ? "border-amber-300 bg-amber-50 text-amber-950"
                          : "border-amber-400/30 bg-amber-950/25 text-amber-100"
                      }`}
                    >
                      <div className="font-bold">
                        🎬 나중에 영상 편집할 때 넣을 자막 (복사할 땐 자동으로 빠져요):
                      </div>
                      {currentBlockNotes.editNotes.map((n, i) => (
                        <div key={i}>• {n}</div>
                      ))}
                    </div>
                  )}

                  {/* 큰 복사 + 2차 생성 도구 열기 */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {generatorLaunchers.map((gen) => (
                        <a
                          key={gen.id}
                          href={gen.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold ${
                            isLight
                              ? "border-indigo-300 bg-white text-indigo-700 hover:bg-indigo-50"
                              : "border-indigo-400/40 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25"
                          }`}
                        >
                          <span>{gen.label}</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ))}
                      {editCueSheet.count > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onDownloadFile(
                              editCueSheet.srt,
                              `${activePackId}_subtitles.srt`,
                              "text/plain;charset=utf-8"
                            );
                            showToast("캡컷·프리미어용 .srt 자막 파일을 저장했습니다!");
                          }}
                          className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold ${
                            isLight
                              ? "border-amber-300 bg-amber-50 text-amber-900"
                              : "border-amber-400/40 bg-amber-500/15 text-amber-200"
                          }`}
                        >
                          <Subtitles className="h-3.5 w-3.5" />
                          <span>.srt 자막 파일 받기</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onCopyCurrentBlock(true)}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-black text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 transition"
                    >
                      <Check className="h-4 w-4" />
                      <span>이 조각 복사하고 다음으로 →</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => setWizardStep(3)}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold ${
                isLight
                  ? "border-slate-300 bg-white text-slate-700"
                  : "border-slate-700 bg-slate-900 text-slate-200"
              }`}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>3단계로 돌아가기</span>
            </button>

            <button
              type="button"
              onClick={() => setWizardStep(1)}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold ${
                isLight
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-indigo-400/40 bg-indigo-500/15 text-indigo-200"
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>처음부터 다른 것도 만들기</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
