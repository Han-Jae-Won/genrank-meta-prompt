"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  FileJson,
  HelpCircle,
  Layers,
  Lightbulb,
  ListChecks,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Upload,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import {
  diagnoseContext,
  findPrimaryTextVarId,
  searchHelpKb,
} from "@/lib/intelligence-help";
import type {
  MultiPackSuiteBundle,
  PackPreset,
  SplitBlock,
  StepSpec,
  UnifiedSessionData,
  VariableSpec,
} from "@/lib/manifest-types";
import {
  createDefaultUnifiedSession,
  parseUnifiedSessionJson,
  renderPrompt,
  serializeUnifiedSession,
} from "@/lib/renderer";
import { evaluateRubricCoverage } from "@/lib/rubric-checker";
import { blockCleanPrompt, splitBlocks } from "@/lib/task-splitter";

const STORAGE_KEY = "integrated_creative_meta_prompt_v2";

type MainTab = "oneshot" | "steps" | "splitter";

const SAMPLE_SPLITTER_TEXT = `AI가 생성한 멀티 블록 예시입니다. (SHOT / TRACK / OPTION / TASK 모두 자동 인식)

\`\`\`
### TRACK 1 — 브랜드 시그니처 테마곡 (Suno)
Style of Music (Suno): upbeat modern K-pop synth-pop, 122 BPM, airy female vocal, crisp bassline, catchy hook
Lyrics:
[Intro]
[Verse 1]
새벽 공기 위로 퍼지는 고소한 향기
[Chorus]
한 입에 깨어나는 아침, 소금과 구름!
NOTE: Suno에서 Custom 모드를 켜고 Lyrics와 Style 칸에 각각 붙여넣으세요.
\`\`\`

\`\`\`
### SHOT 1 — (6s, 첫 3초 스크롤 정지 훅)
Format: 9:16 vertical
Shot: extreme close-up, eye level
Characters: [YUNA] Korean woman, 25 years old, short bobbed dark brown hair, bright brown eyes, cream linen apron over white shirt, small silver stud earrings.
Action: Golden flaky sea-salt bread cracks open in slow motion with warm steam rising toward the lens.
Setting: Sunlit minimalist wooden bakery counter at 7 AM, warm golden rim light.
Camera: slow push-in
Style: Commercial cinema 35mm lens, crisp morning sunlight, appetizing warm color grading.
Avoid: face distortion, morphing, extra fingers, garbled text, subtitles, watermark
EDIT: 화면 중앙 굵은 자막 "새벽 6시, 줄 서서 먹는 한 입" 삽입
\`\`\`
`;

export default function PromptStudio({
  suite,
}: {
  suite: MultiPackSuiteBundle;
}) {
  const { catalog, packs, helpKb } = suite;

  const [session, setSession] = useState<UnifiedSessionData>(() =>
    createDefaultUnifiedSession(suite)
  );
  const [hydrated, setHydrated] = useState(false);
  const [mainTab, setMainTab] = useState<MainTab>("oneshot");
  const [oneshotMode, setOneshotMode] = useState<"oneshot" | "master">(
    "oneshot"
  );
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [selectedBlockIdx, setSelectedBlockIdx] = useState<number>(0);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);
  const [helpQuery, setHelpQuery] = useState<string>("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 3400);
  };

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setSession(parseUnifiedSessionJson(saved, suite));
      }
    } catch {
      // 손상된 캐시 무시
    } finally {
      setHydrated(true);
    }
  }, [suite]);

  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          serializeUnifiedSession(session)
        );
      } catch {
        // 스토리지 초과 무시
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [session, hydrated]);

  const activePackId = packs[session.active_pack]
    ? session.active_pack
    : catalog.default_pack;
  const activePackMeta =
    catalog.packs.find((p) => p.id === activePackId) ?? catalog.packs[0];
  const activeBundle = packs[activePackId];
  const activeManifest = activeBundle.manifest;
  const packState = session.pack_states[activePackId];

  const orderedSteps = useMemo(
    () =>
      [...activeManifest.steps].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0)
      ),
    [activeManifest.steps]
  );

  const safeStepIndex = Math.min(stepIndex, Math.max(0, orderedSteps.length - 1));
  const activeStep: StepSpec =
    mainTab === "oneshot"
      ? oneshotMode === "oneshot"
        ? activeManifest.oneshot
        : activeManifest.master
      : orderedSteps[safeStepIndex];

  const renderedResult = useMemo(() => {
    try {
      const text = renderPrompt(
        activeBundle,
        activeStep.id,
        packState.values,
        packState.inputs
      );
      return { ok: true as const, text, error: "" };
    } catch (err) {
      return {
        ok: false as const,
        text: "",
        error: err instanceof Error ? err.message : "프롬프트 조립 오류",
      };
    }
  }, [activeBundle, activeStep.id, packState.values, packState.inputs]);

  const parsedBlocks: SplitBlock[] = useMemo(
    () => splitBlocks(packState.blocks_output),
    [packState.blocks_output]
  );

  const doneSet = useMemo(
    () => new Set(packState.done_blocks ?? []),
    [packState.done_blocks]
  );

  const coach = useMemo(
    () =>
      diagnoseContext({
        packMeta: activePackMeta,
        manifest: activeManifest,
        activeStep,
        values: packState.values,
        inputs: packState.inputs,
        helpKb,
        easyMode: session.easy_mode,
        isSplitterTab: mainTab === "splitter",
        splitCount: parsedBlocks.length,
      }),
    [
      activePackMeta,
      activeManifest,
      activeStep,
      packState.values,
      packState.inputs,
      helpKb,
      session.easy_mode,
      mainTab,
      parsedBlocks.length,
    ]
  );

  const filteredFaq = useMemo(
    () => searchHelpKb(helpKb, helpQuery),
    [helpKb, helpQuery]
  );

  const appWebRubric = useMemo(
    () =>
      activePackId === "app_web"
        ? evaluateRubricCoverage(packState.values)
        : null,
    [activePackId, packState.values]
  );

  const visibleVariables = useMemo(() => {
    if (!session.easy_mode) return activeManifest.variables;
    const easySet = new Set(activePackMeta.easyVariables);
    const filtered = activeManifest.variables.filter((v) => easySet.has(v.id));
    return filtered.length > 0 ? filtered : activeManifest.variables.slice(0, 3);
  }, [session.easy_mode, activeManifest.variables, activePackMeta.easyVariables]);

  const hiddenVarCount =
    activeManifest.variables.length - visibleVariables.length;

  const selectPack = (packId: string) => {
    setSession((prev) => ({ ...prev, active_pack: packId }));
    setStepIndex(0);
    setSelectedBlockIdx(0);
  };

  const toggleEasyMode = (easy: boolean) => {
    setSession((prev) => ({ ...prev, easy_mode: easy }));
    if (easy && mainTab === "steps") {
      setMainTab("oneshot");
    }
  };

  const setVariableValue = (varId: string, val: string) => {
    setSession((prev) => ({
      ...prev,
      pack_states: {
        ...prev.pack_states,
        [activePackId]: {
          ...prev.pack_states[activePackId],
          values: {
            ...prev.pack_states[activePackId].values,
            [varId]: val,
          },
        },
      },
    }));
  };

  const setInputValue = (inputId: string, text: string) => {
    setSession((prev) => ({
      ...prev,
      pack_states: {
        ...prev.pack_states,
        [activePackId]: {
          ...prev.pack_states[activePackId],
          inputs: {
            ...prev.pack_states[activePackId].inputs,
            [inputId]: text,
          },
        },
      },
    }));
  };

  const applyPreset = (preset: PackPreset) => {
    setSession((prev) => ({
      ...prev,
      pack_states: {
        ...prev.pack_states,
        [activePackId]: {
          ...prev.pack_states[activePackId],
          values: {
            ...prev.pack_states[activePackId].values,
            ...preset.values,
          },
        },
      },
    }));
    showToast(`'${preset.label}' 프리셋이 적용되었습니다! 우측 [프롬프트 복사]만 누르면 끝입니다.`);
  };

  const syncTopicAcrossAllPacks = () => {
    const primaryKey = findPrimaryTextVarId(activeManifest);
    const currentIdea = primaryKey
      ? (packState.values[primaryKey] ?? "").trim()
      : "";
    if (!currentIdea) {
      showToast("먼저 현재 카테고리의 주제/설명 칸에 내용을 한 줄 입력하거나 프리셋을 선택해 주세요.");
      return;
    }

    setSession((prev) => {
      const nextStates = { ...prev.pack_states };
      for (const [pid, bundle] of Object.entries(packs)) {
        const targetKey = findPrimaryTextVarId(bundle.manifest);
        if (!targetKey) continue;
        nextStates[pid] = {
          ...nextStates[pid],
          values: {
            ...nextStates[pid].values,
            [targetKey]: currentIdea,
          },
        };
      }
      return { ...prev, pack_states: nextStates };
    });
    showToast("현재 주제를 숏폼·뮤직비디오·음악·슬로건·네이밍 전 카테고리에 연동했습니다!");
  };

  const handleCopyPrompt = async () => {
    if (!renderedResult.ok) return;
    await navigator.clipboard.writeText(renderedResult.text);
    showToast(
      `✅ 복사 완료! ${activePackMeta.pasteGuide}`
    );
  };

  const handleSaveMarkdown = () => {
    if (!renderedResult.ok) return;
    const blob = new Blob([renderedResult.text], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activePackId}_${activeStep.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${activePackId}_${activeStep.id}.md 파일로 저장했습니다.`);
  };

  const handleExportSession = () => {
    const blob = new Blob([serializeUnifiedSession(session)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "creative-prompt-workspace.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("통합 작업 파일(.json)을 저장했습니다. (Python 데스크톱 앱과 호환)");
  };

  const handleImportSession = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const loaded = parseUnifiedSessionJson(
          String(reader.result ?? ""),
          suite
        );
        setSession(loaded);
        setStepIndex(0);
        setSelectedBlockIdx(0);
        showToast(`작업 파일을 불러왔습니다: ${file.name}`);
      } catch (err) {
        window.alert(
          err instanceof Error ? err.message : "작업 파일을 열 수 없습니다."
        );
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file, "utf-8");
  };

  const handleReset = () => {
    if (
      !window.confirm(
        "모든 카테고리의 입력 내용을 초기화하고 새 작업을 시작할까요?"
      )
    ) {
      return;
    }
    setSession(createDefaultUnifiedSession(suite));
    setStepIndex(0);
    setSelectedBlockIdx(0);
    showToast("새 작업으로 초기화했습니다.");
  };

  const setSplitterText = (text: string) => {
    setSession((prev) => ({
      ...prev,
      pack_states: {
        ...prev.pack_states,
        [activePackId]: {
          ...prev.pack_states[activePackId],
          blocks_output: text,
          done_blocks: [],
        },
      },
    }));
    setSelectedBlockIdx(0);
  };

  const toggleBlockDone = (idx: number) => {
    setSession((prev) => {
      const current = new Set(prev.pack_states[activePackId].done_blocks ?? []);
      if (current.has(idx)) current.delete(idx);
      else current.add(idx);
      return {
        ...prev,
        pack_states: {
          ...prev.pack_states,
          [activePackId]: {
            ...prev.pack_states[activePackId],
            done_blocks: [...current],
          },
        },
      };
    });
  };

  const copyCurrentBlock = async (advance: boolean) => {
    const block = parsedBlocks[selectedBlockIdx];
    if (!block) return;
    await navigator.clipboard.writeText(blockCleanPrompt(block));
    setSession((prev) => {
      const current = new Set(prev.pack_states[activePackId].done_blocks ?? []);
      current.add(selectedBlockIdx);
      return {
        ...prev,
        pack_states: {
          ...prev.pack_states,
          [activePackId]: {
            ...prev.pack_states[activePackId],
            done_blocks: [...current],
          },
        },
      };
    });

    if (advance && selectedBlockIdx + 1 < parsedBlocks.length) {
      setSelectedBlockIdx(selectedBlockIdx + 1);
      showToast(`${block.title} 복사 완료 → 다음 항목으로 이동했습니다.`);
    } else {
      showToast(`${block.title} 복사 완료! (EDIT/NOTE 메모 자동 제외됨)`);
    }
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col">
      {/* 상단 통합 헤더 */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#070b14]/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1560px] px-4 py-3 sm:px-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-fuchsia-500 to-amber-400 text-slate-950 font-black shadow-lg">
                AI
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base sm:text-lg font-bold text-white">
                    통합 크리에이티브 & App·Web 프롬프트 스튜디오
                  </h1>
                  <span className="rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-200">
                    숏폼 · MV · 음악 · 슬로건 · 네이밍 · App/Web
                  </span>
                </div>
                <p className="text-xs text-slate-400 hidden sm:block">
                  API 키 없이 클릭 3번으로 전문가급 원샷·단계별 프롬프트를 완성하세요. (Web & Python 데스크톱 앱 호환)
                </p>
              </div>
            </div>

            {/* 쉬운 모드 / 상세 모드 스위치 + 도움말 + 파일 메뉴 */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-1">
                <button
                  type="button"
                  onClick={() => toggleEasyMode(true)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold flex items-center gap-1 transition ${
                    session.easy_mode
                      ? "bg-emerald-500 text-slate-950"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>쉬운 3클릭 모드</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleEasyMode(false)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold flex items-center gap-1 transition ${
                    !session.easy_mode
                      ? "bg-indigo-600 text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Sliders className="h-3.5 w-3.5" />
                  <span>상세 모드</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 transition"
              >
                <HelpCircle className="h-4 w-4" />
                <span>인텔리전스 도움말</span>
              </button>

              <a
                href="/downloads/creative-prompt-studio-1.0.apk"
                download="creative-prompt-studio-1.0.apk"
                title="Android 스마트폰용 설치 파일(.apk) 다운로드"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 transition"
              >
                <Smartphone className="h-4 w-4" />
                <span>Android 앱(.apk)</span>
              </a>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 transition"
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">불러오기</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportSession}
                className="hidden"
              />
              <button
                type="button"
                onClick={handleExportSession}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 transition"
              >
                <FileJson className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">저장(.json)</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                title="새 작업으로 초기화"
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-950/30 px-2.5 py-1.5 text-xs text-rose-200 hover:bg-rose-900/40 transition"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* 1단계: 무엇을 만들까요? (7개 통합 카테고리 큰 탭) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {catalog.packs.map((p) => {
              const selected = p.id === activePackId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPack(p.id)}
                  className={`shrink-0 min-h-[42px] rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-bold transition flex items-center gap-1.5 ${
                    selected
                      ? "border-indigo-400 bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                      : "border-slate-800 bg-slate-900/90 text-slate-300 hover:border-slate-600 hover:text-white"
                  }`}
                >
                  <span>{p.shortName}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* 본문 */}
      <main className="mx-auto w-full max-w-[1560px] flex-1 px-4 py-4 sm:px-6 space-y-4">
        {/* 초보자 3클릭 안내 & 원클릭 프리셋 바 */}
        <section className="rounded-2xl border border-slate-800 bg-[#0d1425] p-4 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg">{activePackMeta.icon}</span>
                <h2 className="text-sm sm:text-base font-bold text-white">
                  {activePackMeta.name}
                </h2>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {activePackMeta.tagline}
              </p>
            </div>

            <button
              type="button"
              onClick={syncTopicAcrossAllPacks}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/20 transition"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>현재 주제를 모든 카테고리에 공유</span>
            </button>
          </div>

          {/* 추천 프리셋 칩 */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-emerald-300 flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5" /> 클릭 한 번 예시 프리셋:
            </span>
            {activePackMeta.presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                title={preset.desc}
                className="rounded-full border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-400 hover:bg-emerald-500/15 hover:text-white transition"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </section>

        {/* 메인 2단 레이아웃 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 좌측: 조건 입력 + 인텔리전스 스마트 코치 */}
          <aside className="lg:col-span-4 space-y-4">
            {/* 조건 폼 */}
            <section className="rounded-2xl border border-slate-800 bg-[#0d1425] p-4 shadow-xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-white">
                  {session.easy_mode
                    ? "✨ 핵심 조건 입력 (쉬운 모드)"
                    : "⚙️ 전체 세부 조건 설정"}
                </h3>
                {session.easy_mode && hiddenVarCount > 0 && (
                  <button
                    type="button"
                    onClick={() => toggleEasyMode(false)}
                    className="text-xs font-semibold text-indigo-300 hover:text-indigo-200"
                  >
                    + 세부 옵션 {hiddenVarCount}개 더 보기
                  </button>
                )}
              </div>

              <div className="space-y-3.5">
                {visibleVariables.map((variable) => (
                  <VariableField
                    key={variable.id}
                    variable={variable}
                    value={packState.values[variable.id] ?? ""}
                    easyMode={session.easy_mode}
                    onChange={(val) => setVariableValue(variable.id, val)}
                  />
                ))}
              </div>
            </section>

            {/* 🧠 인텔리전스 스마트 코치 카드 (항상 현재 상황 진단) */}
            <section className="rounded-2xl border border-amber-400/30 bg-gradient-to-b from-amber-950/20 to-[#0d1425] p-4 shadow-xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-amber-300" />
                  <h3 className="text-sm font-bold text-amber-100">
                    인텔리전스 스마트 코치
                  </h3>
                </div>
                <span className="rounded-full bg-amber-500/20 border border-amber-400/30 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                  준비도 {coach.readinessScore}%
                </span>
              </div>

              {/* 진행률 바 */}
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all duration-300"
                  style={{ width: `${coach.readinessScore}%` }}
                />
              </div>

              {/* 지금 할 일 안내 */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
                <div className="text-[11px] font-bold text-emerald-300">
                  👉 지금 바로 할 일
                </div>
                <p className="mt-1 text-xs font-bold text-white leading-snug">
                  {coach.nextActionTitle}
                </p>
                <p className="mt-1 text-[11px] text-slate-300 leading-relaxed">
                  {coach.nextActionDetail}
                </p>
              </div>

              {/* 선택된 생성 AI 도구 맞춤 붙여넣기 플레이북 */}
              {coach.activePlaybooks.map((pb) => (
                <div
                  key={pb.name}
                  className="rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-200">
                      🎯 {pb.name}
                    </span>
                    <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] text-indigo-200">
                      {pb.badge}
                    </span>
                  </div>
                  {pb.steps.map((st, idx) => (
                    <p
                      key={idx}
                      className="text-[11px] text-slate-300 leading-relaxed"
                    >
                      {st}
                    </p>
                  ))}
                </div>
              ))}

              {/* 상황별 팁 */}
              <div className="space-y-1.5">
                {coach.smartTips.map((tip, i) => (
                  <div
                    key={i}
                    className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5 text-[11px]"
                  >
                    <div className="font-semibold text-slate-100">
                      • {tip.title}
                    </div>
                    <div className="text-slate-400 mt-0.5">{tip.detail}</div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="w-full min-h-[38px] rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/20 transition flex items-center justify-center gap-1.5"
              >
                <Search className="h-3.5 w-3.5" />
                <span>궁금한 점 검색 · 전체 제작 노하우 보기</span>
              </button>
            </section>

            {/* App·Web 팩 선택 시 100점 루브릭 요약 표시 */}
            {appWebRubric && (
              <section className="rounded-2xl border border-slate-800 bg-[#0d1425] p-4 shadow-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4" /> 공모전 100점 루브릭 방어
                  </span>
                  <span className="text-xs font-bold text-white">
                    {appWebRubric.totalPoints}점 체계
                  </span>
                </div>
                {appWebRubric.axes.map((ax) => (
                  <div
                    key={ax.id}
                    className="rounded-lg border border-slate-800 bg-slate-900/60 p-2 text-[11px]"
                  >
                    <div className="flex justify-between font-bold text-slate-200">
                      <span>
                        {ax.title} ({ax.points}점)
                      </span>
                      <span className="text-indigo-300">{ax.gradeLabel}</span>
                    </div>
                    <div className="text-slate-400 mt-0.5">{ax.summary}</div>
                  </div>
                ))}
              </section>
            )}
          </aside>

          {/* 우측: 프롬프트 조립 & 분할 도우미 */}
          <section className="lg:col-span-8 flex flex-col gap-4">
            {/* 상단 모드 탭 */}
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-800 bg-[#0d1425] p-1.5">
              <button
                type="button"
                onClick={() => setMainTab("oneshot")}
                className={`min-h-[44px] rounded-xl px-3 py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                  mainTab === "oneshot"
                    ? "bg-indigo-600 text-white shadow-md"
                    : "text-slate-300 hover:bg-slate-800/70"
                }`}
              >
                <Zap className="h-4 w-4 shrink-0" />
                <span>원샷 프롬프트</span>
              </button>
              <button
                type="button"
                onClick={() => setMainTab("steps")}
                className={`min-h-[44px] rounded-xl px-3 py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                  mainTab === "steps"
                    ? "bg-indigo-600 text-white shadow-md"
                    : "text-slate-300 hover:bg-slate-800/70"
                }`}
              >
                <Layers className="h-4 w-4 shrink-0" />
                <span>단계별 ({orderedSteps.length}단계)</span>
              </button>
              <button
                type="button"
                onClick={() => setMainTab("splitter")}
                className={`min-h-[44px] rounded-xl px-3 py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                  mainTab === "splitter"
                    ? "bg-indigo-600 text-white shadow-md"
                    : "text-slate-300 hover:bg-slate-800/70"
                }`}
              >
                <ListChecks className="h-4 w-4 shrink-0" />
                <span>분할 도우미</span>
              </button>
            </div>

            {mainTab !== "splitter" ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0d1425] p-4 sm:p-5 shadow-xl flex-1 flex flex-col gap-4">
                {mainTab === "oneshot" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setOneshotMode("oneshot")}
                      className={`rounded-xl border p-3 text-left transition ${
                        oneshotMode === "oneshot"
                          ? "border-indigo-400 bg-indigo-500/15"
                          : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-indigo-300">
                          ⚡ 원샷 한 번에 완성 (가장 쉬움)
                        </span>
                        {oneshotMode === "oneshot" && (
                          <CheckCircle2 className="h-4 w-4 text-indigo-400" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-300">
                        프롬프트 한 번 붙여넣기로 기획부터 최종 가사·카피·영상 컷까지 일괄 출력합니다.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOneshotMode("master")}
                      className={`rounded-xl border p-3 text-left transition ${
                        oneshotMode === "master"
                          ? "border-emerald-400 bg-emerald-500/15"
                          : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-emerald-300">
                          🧭 AI와 대화하며 단계별 선택
                        </span>
                        {oneshotMode === "master" && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-300">
                        한 번만 붙여넣으면 AI가 매 단계 후보 3개를 보여 주고 내 선택을 기다립니다.
                      </p>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {orderedSteps.map((st, idx) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setStepIndex(idx)}
                        className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          idx === safeStepIndex
                            ? "border-indigo-400 bg-indigo-500/20 text-white"
                            : "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600"
                        }`}
                      >
                        {st.title}
                      </button>
                    ))}
                  </div>
                )}

                {/* 현재 프롬프트 요약 & 어디에 붙여넣는지 배너 */}
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5 space-y-1.5">
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    {activeStep.title}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {activeStep.description}
                  </p>
                  <div className="pt-1 text-xs font-semibold text-emerald-300">
                    📌 사용처: {activePackMeta.pasteGuide}
                  </div>
                </div>

                {/* 이전 단계 결과 붙여넣기 칸 */}
                {(activeStep.inputs ?? []).length > 0 && (
                  <div className="space-y-3 rounded-xl border border-indigo-500/30 bg-indigo-950/15 p-3.5">
                    <div className="text-xs font-bold text-indigo-200">
                      📥 이전 단계에서 AI가 준 답 붙여넣기
                    </div>
                    {(activeStep.inputs ?? []).map((inp) => (
                      <div key={inp.id} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-slate-200">
                            {inp.label}{" "}
                            {inp.optional ? (
                              <span className="text-slate-400 font-normal">
                                (선택)
                              </span>
                            ) : (
                              <span className="text-amber-300 font-normal">
                                (필수)
                              </span>
                            )}
                          </label>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const clip =
                                  await navigator.clipboard.readText();
                                if (clip) setInputValue(inp.id, clip);
                              } catch {
                                showToast("Ctrl+V로 직접 붙여넣어 주세요.");
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 hover:border-indigo-400"
                          >
                            <ClipboardPaste className="h-3.5 w-3.5" />
                            <span>클립보드 붙여넣기</span>
                          </button>
                        </div>
                        <textarea
                          rows={3}
                          value={packState.inputs[inp.id] ?? ""}
                          onChange={(e) =>
                            setInputValue(inp.id, e.target.value)
                          }
                          placeholder="이전 단계 AI 응답을 여기에 붙여넣으세요."
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs text-slate-100 focus:border-indigo-400 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {/* 상단 대형 복사 버튼 + 프롬프트 미리보기 */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-200">
                    완성된 프롬프트 ({renderedResult.text.length.toLocaleString()}자)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!renderedResult.ok}
                      onClick={handleSaveMarkdown}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                    >
                      <Download className="h-4 w-4" />
                      <span>.md 저장</span>
                    </button>
                    <button
                      type="button"
                      disabled={!renderedResult.ok}
                      onClick={handleCopyPrompt}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2 text-xs sm:text-sm font-black text-slate-950 shadow-lg shadow-emerald-500/25 hover:bg-emerald-400 transition"
                    >
                      <Copy className="h-4 w-4" />
                      <span>프롬프트 복사하기</span>
                    </button>
                  </div>
                </div>

                <textarea
                  readOnly
                  value={
                    renderedResult.ok
                      ? renderedResult.text
                      : `오류: ${renderedResult.error}`
                  }
                  className="min-h-[380px] flex-1 w-full rounded-xl border border-slate-800 bg-[#070b14] p-4 font-mono text-xs sm:text-[13px] leading-relaxed text-slate-100 focus:outline-none"
                />

                {mainTab === "steps" && (
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      disabled={safeStepIndex <= 0}
                      onClick={() =>
                        setStepIndex((i) => Math.max(0, i - 1))
                      }
                      className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 disabled:opacity-40"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>이전 단계</span>
                    </button>
                    <button
                      type="button"
                      disabled={safeStepIndex >= orderedSteps.length - 1}
                      onClick={() =>
                        setStepIndex((i) =>
                          Math.min(orderedSteps.length - 1, i + 1)
                        )
                      }
                      className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 disabled:opacity-40"
                    >
                      <span>다음 단계</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* 통합 분할 도우미 (SHOT / TRACK / OPTION / TASK 자동 인식) */
              <div className="rounded-2xl border border-slate-800 bg-[#0d1425] p-4 sm:p-5 shadow-xl flex-1 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-white">
                      🧩 {activePackMeta.splitterLabel}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Claude/ChatGPT가 만든 응답 전체를 붙여넣으면{" "}
                      <code className="text-indigo-300">SHOT</code>(영상 컷),{" "}
                      <code className="text-emerald-300">TRACK</code>(음악),{" "}
                      <code className="text-amber-300">OPTION</code>(카피/네이밍),{" "}
                      <code className="text-sky-300">TASK</code>(코딩) 단위로 자동 분리합니다.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSplitterText(SAMPLE_SPLITTER_TEXT);
                      showToast("음악 TRACK + 영상 SHOT 통합 샘플을 불러왔습니다.");
                    }}
                    className="rounded-xl border border-indigo-400/40 bg-indigo-500/10 px-3 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/20"
                  >
                    샘플 넣어 보기
                  </button>
                </div>

                <textarea
                  rows={5}
                  value={packState.blocks_output}
                  onChange={(e) => setSplitterText(e.target.value)}
                  placeholder="Claude/ChatGPT가 출력한 결과 전체를 여기에 붙여넣으세요. '### SHOT 1', '### TRACK 1', '### OPTION 1', '### TASK 1'을 모두 자동 인식합니다."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200 focus:border-indigo-400 focus:outline-none"
                />

                {parsedBlocks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-8 text-center text-xs text-slate-400">
                    분할할 결과물을 위 칸에 붙여넣거나 [샘플 넣어 보기]를 클릭해 보세요.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 flex-1">
                    <div className="md:col-span-5 rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-200">항목 목록</span>
                        <span className="text-emerald-300">
                          완료 {doneSet.size} / {parsedBlocks.length}
                        </span>
                      </div>
                      <div className="space-y-1.5 max-h-[340px] overflow-y-auto">
                        {parsedBlocks.map((b, idx) => (
                          <div
                            key={`${b.kind}-${b.number}-${idx}`}
                            onClick={() => setSelectedBlockIdx(idx)}
                            className={`cursor-pointer rounded-lg border p-2.5 flex items-start gap-2 transition ${
                              idx === selectedBlockIdx
                                ? "border-indigo-400 bg-indigo-500/15"
                                : "border-slate-800 bg-slate-900/60"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={doneSet.has(idx)}
                              onChange={() => toggleBlockDone(idx)}
                              onClick={(e) => e.stopPropagation()}
                              className="mt-0.5 h-4 w-4 accent-emerald-500"
                            />
                            <div className="text-xs">
                              <span className="mr-1.5 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-indigo-300">
                                {b.kind}
                              </span>
                              <span
                                className={
                                  doneSet.has(idx)
                                    ? "line-through text-slate-400"
                                    : "text-slate-100 font-medium"
                                }
                              >
                                {b.title}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="md:col-span-7 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 flex flex-col gap-3">
                      {parsedBlocks[selectedBlockIdx] && (
                        <>
                          <div className="flex items-center justify-between">
                            <h4 className="text-sm font-bold text-indigo-200">
                              {parsedBlocks[selectedBlockIdx].title}
                            </h4>
                            <span className="text-xs text-slate-400">
                              {selectedBlockIdx + 1} / {parsedBlocks.length}
                            </span>
                          </div>
                          <pre className="flex-1 min-h-[220px] whitespace-pre-wrap rounded-lg border border-slate-800 bg-[#070b14] p-3 font-mono text-xs leading-relaxed text-slate-200 overflow-y-auto">
                            {parsedBlocks[selectedBlockIdx].body}
                          </pre>
                          <div className="flex flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => copyCurrentBlock(false)}
                              className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                            >
                              이 항목만 복사
                            </button>
                            <button
                              type="button"
                              onClick={() => copyCurrentBlock(true)}
                              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 hover:bg-emerald-400"
                            >
                              <Check className="h-4 w-4" />
                              <span>복사하고 다음 항목으로 →</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* 💡 인텔리전스 도움말 센터 모달 (검색 + 추천 질문 + 도구별 플레이북) */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setHelpOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[86vh] rounded-2xl border border-slate-700 bg-[#0d1425] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-amber-300" />
                <div>
                  <h2 className="text-base font-bold text-white">
                    인텔리전스 도움말 & 생성 AI 노하우 센터
                  </h2>
                  <p className="text-xs text-slate-400">
                    현재 작업 중인 [{activePackMeta.name}] 맞춤 가이드와 질문 검색
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* 실시간 키워드 검색 */}
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={helpQuery}
                  onChange={(e) => setHelpQuery(e.target.value)}
                  placeholder="궁금한 키워드를 입력하세요 (예: Suno 발음, 뮤비 얼굴 고정, 슬로건 안 촌스럽게, 어디에 붙여넣기...)"
                  className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 pl-10 pr-4 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* 원클릭 추천 질문 칩 */}
              <div className="flex flex-wrap gap-1.5">
                {helpKb.quick_questions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setHelpQuery(q)}
                    className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-amber-200 hover:border-amber-400"
                  >
                    {q}
                  </button>
                ))}
                {helpQuery && (
                  <button
                    type="button"
                    onClick={() => setHelpQuery("")}
                    className="rounded-full border border-rose-500/30 bg-rose-950/30 px-3 py-1 text-xs text-rose-200"
                  >
                    전체 보기 초기화
                  </button>
                )}
              </div>

              {/* 검색 결과 FAQ 카드 */}
              <div className="space-y-3">
                {filteredFaq.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
                    일치하는 도움말이 없습니다. &apos;Suno&apos;, &apos;얼굴&apos;, &apos;슬로건&apos;, &apos;분할&apos;, &apos;초보&apos; 같은 단어로 검색해 보세요.
                  </div>
                ) : (
                  filteredFaq.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-1.5"
                    >
                      <h3 className="text-sm font-bold text-amber-200">
                        Q. {item.title}
                      </h3>
                      <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed">
                        {item.answer}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 토스트 메시지 */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md rounded-xl border border-emerald-400/40 bg-slate-900/95 px-4 py-3 text-xs sm:text-sm font-medium text-emerald-200 shadow-2xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

function VariableField({
  variable,
  value,
  easyMode,
  onChange,
}: {
  variable: VariableSpec;
  value: string;
  easyMode: boolean;
  onChange: (val: string) => void;
}) {
  if (variable.type === "select") {
    const selectedOpt = (variable.options ?? []).find(
      (opt) => opt.value === value
    );
    return (
      <div className="space-y-1">
        <label className="block text-xs font-semibold text-slate-200">
          {variable.label}
        </label>
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs sm:text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
        >
          {(variable.options ?? []).map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {!easyMode && selectedOpt && (
          <p className="text-[11px] leading-snug text-slate-400">
            → {selectedOpt.prompt}
          </p>
        )}
      </div>
    );
  }

  if (variable.type === "number") {
    return (
      <div className="space-y-1">
        <label className="block text-xs font-semibold text-slate-200">
          {variable.label}
        </label>
        <input
          type="number"
          min={variable.min}
          max={variable.max}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs sm:text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
        />
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <label className="block text-xs font-semibold text-slate-200">
        {variable.label}
      </label>
      <textarea
        rows={variable.multiline ? 3 : 2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="한 줄만 적어도 충분합니다! 비워 두면 AI가 가장 매력적인 주제를 자동 제안합니다."
        className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
      />
    </div>
  );
}
