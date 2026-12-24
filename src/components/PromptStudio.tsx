"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileJson,
  FileText,
  Film,
  FolderKanban,
  HelpCircle,
  Keyboard,
  Layers,
  Lightbulb,
  Link2,
  ListChecks,
  Lock,
  Map as MapIcon,
  Menu,
  Moon,
  Music,
  Mic,
  Plus,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Subtitles,
  Sun,
  Trash2,
  Trophy,
  Unlock,
  Upload,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import BeginnerJourneyNavigator from "@/components/BeginnerJourneyNavigator";
import BeginnerWizard, {
  BeginnerVisualDiagram,
} from "@/components/BeginnerWizard";
import PostCopyGuideModal from "@/components/PostCopyGuideModal";
import StructuredPromptViewer from "@/components/StructuredPromptViewer";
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
  createDefaultPackState,
  createDefaultUnifiedSession,
  parseUnifiedSessionJson,
  renderPrompt,
  serializeUnifiedSession,
} from "@/lib/renderer";
import { evaluateUniversalQualityRubric } from "@/lib/rubric-checker";
import {
  appendUniversalContestBooster,
  applyShareTokenToSession,
  buildMusicToMvBridge,
  buildVideoToMusicOstBridge,
  collectUserHighlightTerms,
  computeBeginnerJourney,
  createDefaultContestBooster,
  createInitialWorkspaceStore,
  DEFAULT_CONTEST_CRITERIA,
  encodeShareState,
  estimateTokenCount,
  getActiveGeneratorLaunchers,
  getVariablePlaceholder,
  isPresetActive,
  PRIMARY_LLM_LAUNCHERS,
  type UniversalContestBooster,
  type WorkspaceSlot,
  type WorkspaceStore,
} from "@/lib/studio-enhancements";
import {
  blockCleanPrompt,
  extractBlockNotes,
  extractEditCueSheet,
  extractTrackParts,
  splitBlocks,
} from "@/lib/task-splitter";

const LEGACY_STORAGE_KEY = "integrated_creative_meta_prompt_v2";
const WORKSPACE_STORE_KEY = "integrated_creative_workspace_store_v1";
const THEME_STORAGE_KEY = "integrated_creative_theme_v1";
const WIZARD_STORAGE_KEY = "integrated_creative_wizard_mode_v1";
const CONTEST_BOOSTER_KEY = "integrated_creative_contest_booster_v1";
const POST_COPY_SILENT_KEY = "integrated_creative_post_copy_silent_v1";

type MainTab = "oneshot" | "steps" | "splitter";
type PromptViewMode = "structured" | "raw";
type StudioTheme = "dark" | "light";
type HelpModalTab = "diagram" | "faq";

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

  const [workspace, setWorkspace] = useState<WorkspaceStore>(() =>
    createInitialWorkspaceStore(suite)
  );
  const [hydrated, setHydrated] = useState(false);
  const [theme, setTheme] = useState<StudioTheme>("dark");
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [wizardMode, setWizardMode] = useState(false);

  const [mainTab, setMainTab] = useState<MainTab>("oneshot");
  const [oneshotMode, setOneshotMode] = useState<"oneshot" | "master">(
    "oneshot"
  );
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [selectedBlockIdx, setSelectedBlockIdx] = useState<number>(0);

  // 프롬프트 뷰어 모드 & 직접 편집 상태
  const [promptViewMode, setPromptViewMode] =
    useState<PromptViewMode>("structured");
  const [isDirectEditUnlocked, setIsDirectEditUnlocked] = useState(false);
  const [customPromptDraft, setCustomPromptDraft] = useState<string | null>(
    null
  );
  const [flashKey, setFlashKey] = useState(0);
  const [justUpdatedBadge, setJustUpdatedBadge] = useState(false);

  // 단계별 복사 완료 추적 + 생초보 여정 상태 추적
  const [copiedSteps, setCopiedSteps] = useState<Record<string, boolean>>({});
  const [topicSkippedPacks, setTopicSkippedPacks] = useState<
    Record<string, boolean>
  >({});
  const [copiedTrackParts, setCopiedTrackParts] = useState<
    Record<string, { style?: boolean; lyrics?: boolean }>
  >({});

  // 슬롯 이름 편집 & 커스텀 프리셋 추가 인라인 폼 상태
  const [renamingSlot, setRenamingSlot] = useState(false);
  const [slotNameDraft, setSlotNameDraft] = useState("");
  const [addingPreset, setAddingPreset] = useState(false);
  const [presetNameDraft, setPresetNameDraft] = useState("");

  // 모바일/노트북 접이식 카드 상태 & 범용 공모전 부스터 & 체크리스트 상태
  const [coachCollapsed, setCoachCollapsed] = useState(true);
  const [rubricCollapsed, setRubricCollapsed] = useState(true);
  const [checkedRubricIds, setCheckedRubricIds] = useState<
    Record<string, boolean>
  >({});
  const [contestBooster, setContestBooster] = useState<UniversalContestBooster>(
    () => createDefaultContestBooster()
  );

  // 도움말 모달 & 복사 직후 실전 화면 모형 따라하기 모달
  const [helpOpen, setHelpOpen] = useState<boolean>(false);
  const [helpTab, setHelpTab] = useState<HelpModalTab>("diagram");
  const [helpQuery, setHelpQuery] = useState<string>("");
  const [postCopyGuideOpen, setPostCopyGuideOpen] = useState<boolean>(false);
  const [postCopyAutoDisabled, setPostCopyAutoDisabled] =
    useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const helpSearchInputRef = useRef<HTMLInputElement | null>(null);
  const outputSectionRef = useRef<HTMLDivElement | null>(null);
  const splitterTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const updateBadgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const isLight = theme === "light";

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 3500);
  }, []);

  // 현재 활성 슬롯 & 세션 도출
  const activeSlot: WorkspaceSlot = useMemo(() => {
    return (
      workspace.slots.find((s) => s.id === workspace.activeSlotId) ??
      workspace.slots[0]
    );
  }, [workspace.slots, workspace.activeSlotId]);

  const session: UnifiedSessionData = activeSlot.session;

  const updateSession = useCallback(
    (
      updater:
        | UnifiedSessionData
        | ((prev: UnifiedSessionData) => UnifiedSessionData)
    ) => {
      setWorkspace((prevStore) => {
        const nextSlots = prevStore.slots.map((slot) => {
          if (slot.id !== prevStore.activeSlotId) return slot;
          const nextSession =
            typeof updater === "function" ? updater(slot.session) : updater;
          return {
            ...slot,
            updatedAt: Date.now(),
            session: nextSession,
          };
        });
        return { ...prevStore, slots: nextSlots };
      });
    },
    []
  );

  // 초기 하이드레이션 (테마 + 다중 슬롯 스토어 + 레거시 호환 + ?share= 링크 디코딩)
  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
        document.documentElement.dataset.theme = savedTheme;
      } else {
        document.documentElement.dataset.theme = "dark";
      }

      const savedWizard = window.localStorage.getItem(WIZARD_STORAGE_KEY);
      // 처음 온 사람은 쉬운 안내 마법사부터. 끈 적 있는 사람만 꺼진 상태 유지.
      if (savedWizard !== "0") {
        setWizardMode(true);
      }

      const savedSilent = window.localStorage.getItem(POST_COPY_SILENT_KEY);
      if (savedSilent === "1") {
        setPostCopyAutoDisabled(true);
      }

      const savedBooster = window.localStorage.getItem(CONTEST_BOOSTER_KEY);
      if (savedBooster) {
        const parsedB = JSON.parse(
          savedBooster
        ) as Partial<UniversalContestBooster>;
        if (parsedB && typeof parsedB === "object") {
          setContestBooster((prev) => ({
            enabled: Boolean(parsedB.enabled),
            subjectAppeal:
              typeof parsedB.subjectAppeal === "string"
                ? parsedB.subjectAppeal
                : prev.subjectAppeal,
            coreMessage:
              typeof parsedB.coreMessage === "string"
                ? parsedB.coreMessage
                : prev.coreMessage,
            customCriteria:
              typeof parsedB.customCriteria === "string" &&
              parsedB.customCriteria.trim()
                ? parsedB.customCriteria
                : DEFAULT_CONTEST_CRITERIA,
            includeSubmissionPitch:
              typeof parsedB.includeSubmissionPitch === "boolean"
                ? parsedB.includeSubmissionPitch
                : true,
          }));
        }
      }

      let initialStore: WorkspaceStore | null = null;
      const rawStore = window.localStorage.getItem(WORKSPACE_STORE_KEY);
      if (rawStore) {
        const parsed = JSON.parse(rawStore) as Partial<WorkspaceStore>;
        if (
          parsed &&
          Array.isArray(parsed.slots) &&
          parsed.slots.length > 0 &&
          typeof parsed.activeSlotId === "string"
        ) {
          const normalizedSlots: WorkspaceSlot[] = parsed.slots.map(
            (sl, idx) => ({
              id: typeof sl.id === "string" ? sl.id : `slot_${idx + 1}`,
              name:
                typeof sl.name === "string" && sl.name.trim()
                  ? sl.name.trim()
                  : `프로젝트 ${idx + 1}`,
              updatedAt:
                typeof sl.updatedAt === "number" ? sl.updatedAt : Date.now(),
              session: parseUnifiedSessionJson(
                JSON.stringify(sl.session ?? {}),
                suite
              ),
            })
          );
          const validActiveId = normalizedSlots.some(
            (s) => s.id === parsed.activeSlotId
          )
            ? parsed.activeSlotId
            : normalizedSlots[0].id;
          initialStore = {
            version: 1,
            activeSlotId: validActiveId,
            slots: normalizedSlots,
            customPresets:
              parsed.customPresets && typeof parsed.customPresets === "object"
                ? parsed.customPresets
                : {},
          };
        }
      }

      if (!initialStore) {
        const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
        const migratedSession = legacyRaw
          ? parseUnifiedSessionJson(legacyRaw, suite)
          : createDefaultUnifiedSession(suite);
        initialStore = createInitialWorkspaceStore(suite, migratedSession);
      }

      // URL 공유 링크(?share=...) 자동 감지 및 적용
      const params = new URLSearchParams(window.location.search);
      const shareToken = params.get("share");
      if (shareToken) {
        try {
          const targetSlot =
            initialStore.slots.find(
              (s) => s.id === initialStore!.activeSlotId
            ) ?? initialStore.slots[0];
          const { session: sharedSession, packId } = applyShareTokenToSession(
            shareToken,
            targetSlot.session,
            suite
          );
          initialStore = {
            ...initialStore,
            slots: initialStore.slots.map((s) =>
              s.id === targetSlot.id
                ? { ...s, updatedAt: Date.now(), session: sharedSession }
                : s
            ),
          };
          params.delete("share");
          const cleanQuery = params.toString();
          const cleanUrl =
            window.location.pathname +
            (cleanQuery ? `?${cleanQuery}` : "") +
            window.location.hash;
          window.history.replaceState({}, "", cleanUrl);
          const packLabel =
            suite.catalog.packs.find((p) => p.id === packId)?.name ?? packId;
          setTimeout(() => {
            showToast(`🔗 공유 링크에서 [${packLabel}] 설정을 불러왔습니다!`);
          }, 120);
        } catch {
          setTimeout(() => {
            showToast("공유 링크 형식이 올바르지 않아 기본 작업공간을 열었습니다.");
          }, 120);
        }
      }

      setWorkspace(initialStore);
    } catch {
      // 손상된 캐시 무시
    } finally {
      setHydrated(true);
    }
  }, [suite, showToast]);

  // 테마 변경 동기화
  const toggleTheme = () => {
    const next: StudioTheme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // 무시
    }
  };

  // 워크스페이스 자동 저장 (다중 슬롯 + 레거시 v2 키 동시 유지)
  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      try {
        window.localStorage.setItem(
          WORKSPACE_STORE_KEY,
          JSON.stringify(workspace)
        );
        window.localStorage.setItem(
          LEGACY_STORAGE_KEY,
          serializeUnifiedSession(session)
        );
        window.localStorage.setItem(
          CONTEST_BOOSTER_KEY,
          JSON.stringify(contestBooster)
        );
      } catch {
        // 스토리지 초과 무시
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [workspace, session, hydrated]);

  // 스크롤 감지 → 스티키 헤더 자동 축소(Compact)
  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 44);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

  const safeStepIndex = Math.min(
    stepIndex,
    Math.max(0, orderedSteps.length - 1)
  );
  const activeStep: StepSpec =
    mainTab === "oneshot"
      ? oneshotMode === "oneshot"
        ? activeManifest.oneshot
        : activeManifest.master
      : orderedSteps[safeStepIndex];

  // 카테고리나 단계가 바뀌면 수동 직접 편집 오버라이드 초기화
  useEffect(() => {
    setCustomPromptDraft(null);
    setIsDirectEditUnlocked(false);
  }, [activePackId, activeStep.id, workspace.activeSlotId]);

  const renderedResult = useMemo(() => {
    try {
      const baseText = renderPrompt(
        activeBundle,
        activeStep.id,
        packState.values,
        packState.inputs
      );
      const text = appendUniversalContestBooster(baseText, contestBooster);
      return { ok: true as const, text, error: "" };
    } catch (err) {
      return {
        ok: false as const,
        text: "",
        error: err instanceof Error ? err.message : "프롬프트 조립 오류",
      };
    }
  }, [
    activeBundle,
    activeStep.id,
    packState.values,
    packState.inputs,
    contestBooster,
  ]);

  // 조건 변경 시 프롬프트 업데이트 플래시 피드백
  useEffect(() => {
    if (!hydrated || !renderedResult.ok) return;
    setFlashKey((k) => k + 1);
    setJustUpdatedBadge(true);
    if (updateBadgeTimerRef.current) clearTimeout(updateBadgeTimerRef.current);
    updateBadgeTimerRef.current = setTimeout(
      () => setJustUpdatedBadge(false),
      1500
    );
  }, [renderedResult.ok, renderedResult.text, hydrated]);

  const finalPromptText =
    customPromptDraft !== null ? customPromptDraft : renderedResult.text;

  const estimatedTokens = useMemo(
    () => estimateTokenCount(finalPromptText),
    [finalPromptText]
  );

  const userHighlightTerms = useMemo(() => {
    const base = collectUserHighlightTerms(activeManifest, packState.values);
    if (contestBooster.enabled) {
      if (contestBooster.subjectAppeal.trim().length >= 2) {
        base.push(contestBooster.subjectAppeal.trim());
      }
      if (contestBooster.coreMessage.trim().length >= 2) {
        base.push(contestBooster.coreMessage.trim());
      }
    }
    return [...new Set(base)].sort((a, b) => b.length - a.length);
  }, [activeManifest, packState.values, contestBooster]);

  const activeGeneratorLaunchers = useMemo(
    () => getActiveGeneratorLaunchers(packState.values),
    [packState.values]
  );

  const parsedBlocks: SplitBlock[] = useMemo(
    () => splitBlocks(packState.blocks_output),
    [packState.blocks_output]
  );

  const safeBlockIdx = Math.min(
    selectedBlockIdx,
    Math.max(0, parsedBlocks.length - 1)
  );
  const currentBlock: SplitBlock | undefined = parsedBlocks[safeBlockIdx];

  const currentBlockNotes = useMemo(
    () => (currentBlock ? extractBlockNotes(currentBlock) : null),
    [currentBlock]
  );

  const currentTrackParts = useMemo(
    () =>
      currentBlock ? extractTrackParts(currentBlock) : { style: null, lyrics: null },
    [currentBlock]
  );

  const editCueSheet = useMemo(
    () => extractEditCueSheet(parsedBlocks),
    [parsedBlocks]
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

  const activeRubric = useMemo(
    () =>
      evaluateUniversalQualityRubric({
        packId: activePackId,
        values: packState.values,
        boosterEnabled: contestBooster.enabled,
        subjectAppeal: contestBooster.subjectAppeal,
        coreMessage: contestBooster.coreMessage,
      }),
    [
      activePackId,
      packState.values,
      contestBooster.enabled,
      contestBooster.subjectAppeal,
      contestBooster.coreMessage,
    ]
  );

  const visibleVariables = useMemo(() => {
    if (!session.easy_mode) return activeManifest.variables;
    const easySet = new Set(activePackMeta.easyVariables);
    const filtered = activeManifest.variables.filter((v) => easySet.has(v.id));
    return filtered.length > 0
      ? filtered
      : activeManifest.variables.slice(0, 3);
  }, [
    session.easy_mode,
    activeManifest.variables,
    activePackMeta.easyVariables,
  ]);

  const hiddenVarCount =
    activeManifest.variables.length - visibleVariables.length;

  const packCustomPresets = useMemo(
    () => workspace.customPresets[activePackId] ?? [],
    [workspace.customPresets, activePackId]
  );

  // 생초보 실시간 진행 상태 & 다음 단계 도우미 계산
  const currentTrackCopyKey = `${activePackId}:${safeBlockIdx}`;
  const currentTrackCopiedState = copiedTrackParts[currentTrackCopyKey] ?? {};

  const hasTopicReady = useMemo(() => {
    const primaryKey = findPrimaryTextVarId(activeManifest);
    const hasTypedIdea = primaryKey
      ? Boolean((packState.values[primaryKey] ?? "").trim())
      : false;
    const anyPresetOn =
      activePackMeta.presets.some((pr) =>
        isPresetActive(pr, packState.values)
      ) ||
      packCustomPresets.some((pr) => isPresetActive(pr, packState.values));
    return (
      hasTypedIdea || anyPresetOn || Boolean(topicSkippedPacks[activePackId])
    );
  }, [
    activeManifest,
    packState.values,
    activePackMeta.presets,
    packCustomPresets,
    topicSkippedPacks,
    activePackId,
  ]);

  const beginnerJourney = useMemo(
    () =>
      computeBeginnerJourney({
        packId: activePackId,
        hasTopicReady,
        hasCopiedPrompt: Boolean(
          copiedSteps[`${activePackId}:${activeStep.id}`]
        ),
        parsedBlockCount: parsedBlocks.length,
        doneBlockCount: doneSet.size,
        currentBlockKind: currentBlock?.kind,
        trackStyleCopied: Boolean(currentTrackCopiedState.style),
        trackLyricsCopied: Boolean(currentTrackCopiedState.lyrics),
        hasLyricsInCurrentTrack: Boolean(currentTrackParts.lyrics),
      }),
    [
      activePackId,
      hasTopicReady,
      copiedSteps,
      activeStep.id,
      parsedBlocks.length,
      doneSet.size,
      currentBlock?.kind,
      currentTrackCopiedState.style,
      currentTrackCopiedState.lyrics,
      currentTrackParts.lyrics,
    ]
  );

  // 음악 탭 및 통합 캠페인 탭의 분할 도우미에 저장된 TRACK 블록 목록 (뮤직비디오 원클릭 연동용)
  const savedMusicTracks: SplitBlock[] = useMemo(() => {
    const fromMusic = splitBlocks(
      session.pack_states.music?.blocks_output ?? ""
    ).filter((b) => b.kind === "TRACK");
    const fromCampaign = splitBlocks(
      session.pack_states.brand_campaign?.blocks_output ?? ""
    ).filter((b) => b.kind === "TRACK");
    return [...fromMusic, ...fromCampaign];
  }, [
    session.pack_states.music?.blocks_output,
    session.pack_states.brand_campaign?.blocks_output,
  ]);

  const selectPack = (packId: string) => {
    updateSession((prev) => ({ ...prev, active_pack: packId }));
    setStepIndex(0);
    setSelectedBlockIdx(0);
    setAddingPreset(false);
  };

  const setWizardActive = (active: boolean) => {
    setWizardMode(active);
    try {
      window.localStorage.setItem(WIZARD_STORAGE_KEY, active ? "1" : "0");
    } catch {
      // 무시
    }
    if (active) {
      setMainTab("oneshot");
      setOneshotMode("oneshot");
    }
  };

  const toggleEasyMode = (easy: boolean) => {
    setWizardActive(false);
    updateSession((prev) => ({ ...prev, easy_mode: easy }));
    if (easy && mainTab === "steps") {
      setMainTab("oneshot");
    }
  };

  const setVariableValue = (varId: string, val: string) => {
    if (customPromptDraft !== null) {
      setCustomPromptDraft(null);
    }
    updateSession((prev) => ({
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
    if (customPromptDraft !== null) {
      setCustomPromptDraft(null);
    }
    updateSession((prev) => ({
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
    setCustomPromptDraft(null);
    updateSession((prev) => ({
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
    showToast(
      `✨ '${preset.label}' 프리셋 적용 완료! [프롬프트 복사하기]만 누르면 끝입니다.`
    );
  };

  const handleSaveCustomPreset = () => {
    const trimmed = presetNameDraft.trim();
    if (!trimmed) {
      showToast("저장할 프리셋 이름을 입력해 주세요.");
      return;
    }
    const newPreset: PackPreset = {
      id: `custom_${Date.now()}`,
      label: trimmed,
      desc: "내가 저장한 맞춤 프리셋",
      values: { ...packState.values },
    };
    setWorkspace((prev) => ({
      ...prev,
      customPresets: {
        ...prev.customPresets,
        [activePackId]: [
          ...(prev.customPresets[activePackId] ?? []),
          newPreset,
        ],
      },
    }));
    setPresetNameDraft("");
    setAddingPreset(false);
    showToast(`⭐ '${trimmed}' 내 프리셋을 저장했습니다!`);
  };

  const handleDeleteCustomPreset = (presetId: string, label: string) => {
    setWorkspace((prev) => ({
      ...prev,
      customPresets: {
        ...prev.customPresets,
        [activePackId]: (prev.customPresets[activePackId] ?? []).filter(
          (p) => p.id !== presetId
        ),
      },
    }));
    showToast(`'${label}' 프리셋을 삭제했습니다.`);
  };

  // 다중 프로젝트 슬롯 액션
  const handleSelectSlot = (slotId: string) => {
    setWorkspace((prev) => ({ ...prev, activeSlotId: slotId }));
    setStepIndex(0);
    setSelectedBlockIdx(0);
    setRenamingSlot(false);
  };

  const handleAddSlot = () => {
    const nextNum = workspace.slots.length + 1;
    const newId = `slot_${Date.now()}`;
    const newSlot: WorkspaceSlot = {
      id: newId,
      name: `프로젝트 ${nextNum}`,
      updatedAt: Date.now(),
      session: createDefaultUnifiedSession(suite),
    };
    setWorkspace((prev) => ({
      ...prev,
      activeSlotId: newId,
      slots: [...prev.slots, newSlot],
    }));
    setStepIndex(0);
    setSelectedBlockIdx(0);
    showToast(`📁 새 작업 슬롯 '프로젝트 ${nextNum}'을 만들었습니다.`);
  };

  const handleDuplicateSlot = () => {
    const newId = `slot_${Date.now()}`;
    const clonedSession = parseUnifiedSessionJson(
      serializeUnifiedSession(session),
      suite
    );
    const newSlot: WorkspaceSlot = {
      id: newId,
      name: `${activeSlot.name} (복사본)`,
      updatedAt: Date.now(),
      session: clonedSession,
    };
    setWorkspace((prev) => ({
      ...prev,
      activeSlotId: newId,
      slots: [...prev.slots, newSlot],
    }));
    showToast(`📋 '${newSlot.name}' 슬롯으로 복제했습니다.`);
  };

  const handleCommitRenameSlot = () => {
    const trimmed = slotNameDraft.trim();
    if (!trimmed) {
      setRenamingSlot(false);
      return;
    }
    setWorkspace((prev) => ({
      ...prev,
      slots: prev.slots.map((s) =>
        s.id === prev.activeSlotId ? { ...s, name: trimmed } : s
      ),
    }));
    setRenamingSlot(false);
    showToast(`슬롯 이름을 '${trimmed}'(으)로 변경했습니다.`);
  };

  const handleDeleteCurrentSlot = () => {
    if (workspace.slots.length <= 1) return;
    if (
      !window.confirm(
        `'${activeSlot.name}' 슬롯을 삭제할까요? (다른 슬롯은 그대로 유지됩니다)`
      )
    ) {
      return;
    }
    setWorkspace((prev) => {
      const remaining = prev.slots.filter((s) => s.id !== prev.activeSlotId);
      return {
        ...prev,
        activeSlotId: remaining[0].id,
        slots: remaining,
      };
    });
    showToast(`'${activeSlot.name}' 슬롯을 삭제했습니다.`);
  };

  const syncTopicAcrossAllPacks = () => {
    const primaryKey = findPrimaryTextVarId(activeManifest);
    const currentIdea = primaryKey
      ? (packState.values[primaryKey] ?? "").trim()
      : "";
    if (!currentIdea) {
      showToast(
        "먼저 현재 카테고리의 주제/설명 칸에 내용을 한 줄 입력하거나 프리셋을 선택해 주세요."
      );
      return;
    }

    updateSession((prev) => {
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
    showToast(
      "🔗 현재 주제를 숏폼·뮤직비디오·음악·슬로건·네이밍·App/Web 전 카테고리에 연동했습니다!"
    );
  };

  // 📱 영상/숏폼/통합 캠페인 → 🎵 맞춤 배경음악·시네마틱 OST 작곡 탭 연동
  const handleBridgeVideoToMusicOst = useCallback(() => {
    const nextMusicVals = buildVideoToMusicOstBridge(
      suite,
      session,
      activePackId,
      contestBooster
    );
    setCustomPromptDraft(null);
    updateSession((prev) => ({
      ...prev,
      active_pack: "music",
      pack_states: {
        ...prev.pack_states,
        music: {
          ...prev.pack_states.music,
          values: nextMusicVals,
        },
      },
    }));
    setMainTab("oneshot");
    setOneshotMode("oneshot");
    setStepIndex(0);
    showToast(
      "🎵 현재 영상의 주제·공간 매력·메시지에 맞춰 [음악 탭]의 시네마틱 OST 작곡 조건을 세팅했습니다!"
    );
  }, [suite, session, activePackId, contestBooster, updateSession, showToast]);

  // 🎵 음악 → 🎬 뮤직비디오 원클릭 브릿지
  const handleBridgeMusicToMv = useCallback(
    (specificTrack?: SplitBlock) => {
      const { mvValues, summary } = buildMusicToMvBridge(
        suite,
        session,
        specificTrack
      );
      setCustomPromptDraft(null);
      updateSession((prev) => ({
        ...prev,
        active_pack: "music_video",
        pack_states: {
          ...prev.pack_states,
          music_video: {
            ...prev.pack_states.music_video,
            values: mvValues,
          },
        },
      }));
      setMainTab("oneshot");
      setOneshotMode("oneshot");
      setStepIndex(0);
      showToast(`🎬 ${summary}`);
    },
    [suite, session, updateSession, showToast]
  );

  // 클립보드에 복사해 둔 Suno/Udio 가사·트랙을 뮤직비디오에 즉시 연동
  const handlePasteClipboardSongToMv = async () => {
    try {
      const clip = (await navigator.clipboard.readText()).trim();
      if (!clip) {
        showToast("클립보드가 비어 있습니다. 먼저 가사나 곡 정보를 복사해 주세요.");
        return;
      }
      setCustomPromptDraft(null);
      updateSession((prev) => ({
        ...prev,
        pack_states: {
          ...prev.pack_states,
          music_video: {
            ...prev.pack_states.music_video,
            values: {
              ...prev.pack_states.music_video.values,
              music_source_mode: "from_suno_udio_song",
              song_info: clip,
            },
          },
        },
      }));
      showToast(
        "🎵 클립보드의 가사·곡 정보를 불러오고 '1:1 비트·가사 정밀 싱크' 모드로 설정했습니다!"
      );
    } catch {
      showToast("좌측 '곡 분위기·BPM·완성 가사' 입력칸에 Ctrl+V로 직접 붙여넣어 주세요.");
    }
  };

  const handleShareUrl = async () => {
    try {
      const token = encodeShareState(session, suite);
      const url = `${window.location.origin}${window.location.pathname}?share=${token}`;
      await navigator.clipboard.writeText(url);
      showToast("🔗 현재 프롬프트 설정 공유 링크를 클립보드에 복사했습니다!");
    } catch {
      showToast("공유 링크 생성 중 오류가 발생했습니다.");
    }
  };

  const handleTogglePostCopySilent = (disabled: boolean) => {
    setPostCopyAutoDisabled(disabled);
    try {
      window.localStorage.setItem(POST_COPY_SILENT_KEY, disabled ? "1" : "0");
    } catch {
      // 무시
    }
  };

  const handleCopyPrompt = useCallback(async () => {
    if (!renderedResult.ok && customPromptDraft === null) return;
    await navigator.clipboard.writeText(finalPromptText);
    setCopiedSteps((prev) => ({
      ...prev,
      [`${activePackId}:${activeStep.id}`]: true,
    }));
    if ((session.easy_mode || wizardMode) && !postCopyAutoDisabled) {
      setPostCopyGuideOpen(true);
    }
    showToast(
      "✅ AI 주문서가 복사됐어요! ChatGPT나 Claude 채팅창에 붙여넣기(Ctrl+V) 하세요."
    );
  }, [
    renderedResult.ok,
    customPromptDraft,
    finalPromptText,
    activePackId,
    activeStep.id,
    session.easy_mode,
    wizardMode,
    postCopyAutoDisabled,
    showToast,
  ]);

  const handleCopyAndLaunchAi = async (label: string, url: string) => {
    if (!renderedResult.ok && customPromptDraft === null) return;
    await navigator.clipboard.writeText(finalPromptText);
    setCopiedSteps((prev) => ({
      ...prev,
      [`${activePackId}:${activeStep.id}`]: true,
    }));
    window.open(url, "_blank", "noopener,noreferrer");
    if ((session.easy_mode || wizardMode) && !postCopyAutoDisabled) {
      setPostCopyGuideOpen(true);
    }
    showToast(
      `✅ 주문서 복사 후 [${label}] 새 탭을 열었습니다! 열린 창에서 붙여넣기(Ctrl+V) 하세요.`
    );
  };

  const downloadTextFile = (
    content: string,
    filename: string,
    mimeType: string = "text/markdown;charset=utf-8"
  ) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveMarkdown = () => {
    if (!renderedResult.ok && customPromptDraft === null) return;
    const filename = `${activePackId}_${activeStep.id}.md`;
    downloadTextFile(finalPromptText, filename);
    showToast(`${filename} 파일로 저장했습니다.`);
  };

  const handleExportSession = () => {
    downloadTextFile(
      serializeUnifiedSession(session),
      `${activeSlot.name.replace(/\s+/g, "_")}.json`,
      "application/json;charset=utf-8"
    );
    showToast(
      "통합 작업 파일(.json)을 저장했습니다. (Python 데스크톱 앱과 100% 호환)"
    );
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
        updateSession(loaded);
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

  // 현재 카테고리만 초기화 vs 전체 초기화 분리
  const handleResetCurrentPack = () => {
    if (
      !window.confirm(
        `[${activePackMeta.name}] 카테고리의 입력값만 기본값으로 초기화할까요?\n(다른 6개 카테고리의 작업 내용은 안전하게 유지됩니다.)`
      )
    ) {
      return;
    }
    setCustomPromptDraft(null);
    setTopicSkippedPacks((prev) => ({ ...prev, [activePackId]: false }));
    setCopiedSteps((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(next)) {
        if (k.startsWith(`${activePackId}:`)) delete next[k];
      }
      return next;
    });
    updateSession((prev) => ({
      ...prev,
      pack_states: {
        ...prev.pack_states,
        [activePackId]: createDefaultPackState(activeManifest),
      },
    }));
    setStepIndex(0);
    setSelectedBlockIdx(0);
    showToast(`[${activePackMeta.shortName}] 카테고리만 초기화했습니다.`);
  };

  const handleResetAllPacks = () => {
    if (
      !window.confirm(
        `현재 슬롯('${activeSlot.name}')의 7개 카테고리 입력 내용을 모두 초기화할까요?`
      )
    ) {
      return;
    }
    setCustomPromptDraft(null);
    setTopicSkippedPacks({});
    setCopiedSteps({});
    setCopiedTrackParts({});
    updateSession(createDefaultUnifiedSession(suite));
    setStepIndex(0);
    setSelectedBlockIdx(0);
    showToast("현재 슬롯의 전체 카테고리를 초기화했습니다.");
  };

  const setSplitterText = useCallback(
    (text: string) => {
      setCopiedTrackParts({});
      updateSession((prev) => ({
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
    },
    [updateSession, activePackId]
  );

  // 생초보 3단계 도우미: 클립보드에서 AI 답변을 읽어 즉시 분할 도우미로 넣고 전환
  const handlePasteAiResponseToSplitter = async () => {
    setMainTab("splitter");
    try {
      const clip = (await navigator.clipboard.readText()).trim();
      if (clip) {
        setSplitterText(clip);
        outputSectionRef.current?.scrollIntoView({ behavior: "smooth" });
        showToast(
          "🧩 클립보드의 AI 답변을 붙여넣고 조각별로 나눴습니다! 이제 4단계 버튼을 누르세요!"
        );
        return;
      }
    } catch {
      // 클립보드 권한 차단 시 수동 붙여넣기 포커스로 유도
    }
    setTimeout(() => {
      outputSectionRef.current?.scrollIntoView({ behavior: "smooth" });
      splitterTextareaRef.current?.focus();
    }, 60);
    showToast("열린 분할 도우미 입력칸에 Ctrl+V로 AI 답변을 붙여넣어 주세요!");
  };

  // 생초보 도우미 신호등 클릭 시 해당 위치/탭으로 이동
  const handleJumpToJourneyStage = (stageNum: number) => {
    if (stageNum === 1) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (stageNum === 2) {
      if (mainTab === "splitter") setMainTab("oneshot");
      outputSectionRef.current?.scrollIntoView({ behavior: "smooth" });
    } else if (stageNum >= 3) {
      if (beginnerJourney.needsSplitterStage) {
        setMainTab("splitter");
        outputSectionRef.current?.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  const sendTextToSplitter = (text: string, sourceLabel: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      showToast("분할 도우미로 보낼 텍스트가 비어 있습니다.");
      return;
    }
    setSplitterText(trimmed);
    setMainTab("splitter");
    showToast(`🧩 '${sourceLabel}' 내용을 분할 도우미로 가져왔습니다!`);
  };

  const toggleBlockDone = (idx: number) => {
    updateSession((prev) => {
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

  const markCurrentBlockDone = useCallback(
    (idx: number) => {
      updateSession((prev) => {
        const current = new Set(
          prev.pack_states[activePackId].done_blocks ?? []
        );
        current.add(idx);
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
    },
    [updateSession, activePackId]
  );

  const copyCurrentBlock = useCallback(
    async (advance: boolean) => {
      const block = parsedBlocks[safeBlockIdx];
      if (!block) return;
      await navigator.clipboard.writeText(blockCleanPrompt(block));
      markCurrentBlockDone(safeBlockIdx);

      if (advance && safeBlockIdx + 1 < parsedBlocks.length) {
        setSelectedBlockIdx(safeBlockIdx + 1);
        showToast(`${block.title} 복사 완료 → 다음 항목으로 이동했습니다.`);
      } else {
        showToast(`${block.title} 복사 완료! (EDIT/NOTE 메모 자동 제외됨)`);
      }
    },
    [parsedBlocks, safeBlockIdx, markCurrentBlockDone, showToast]
  );

  const copyTrackPart = async (part: "style" | "lyrics") => {
    if (!currentBlock) return;
    const text =
      part === "style" ? currentTrackParts.style : currentTrackParts.lyrics;
    if (!text) return;
    await navigator.clipboard.writeText(text);

    const key = `${activePackId}:${safeBlockIdx}`;
    const prevPartState = copiedTrackParts[key] ?? {};
    const nextPartState = { ...prevPartState, [part]: true };
    setCopiedTrackParts((prev) => ({ ...prev, [key]: nextPartState }));

    // Style과 Lyrics를 모두 복사했거나(또는 가사 없는 연주곡의 Style을 복사했을 때) 자동으로 완료 체크!
    const styleReady = !currentTrackParts.style || Boolean(nextPartState.style);
    const lyricsReady =
      !currentTrackParts.lyrics || Boolean(nextPartState.lyrics);
    if (styleReady && lyricsReady) {
      markCurrentBlockDone(safeBlockIdx);
    }

    showToast(
      part === "style"
        ? `🎵 [${currentBlock.title}] Style 태그 복사 완료! 이어서 가사(Lyrics)도 복사해 Suno에 넣으세요.`
        : `🎤 [${currentBlock.title}] 가사(Lyrics) 복사 완료! Suno의 Lyrics 칸에 붙여넣고 Create를 누르세요.`
    );
  };

  const handleApkDownloadClick = async (
    e: React.MouseEvent<HTMLAnchorElement>
  ) => {
    try {
      const res = await fetch("/downloads/creative-prompt-studio-1.0.apk", {
        method: "HEAD",
      });
      if (!res.ok) {
        e.preventDefault();
        showToast(
          "현재 배포 환경에 APK 바이너리가 포함되어 있지 않습니다. 로컬 android 폴더 빌드 또는 프로덕션 배포본을 확인해 주세요."
        );
      }
    } catch {
      // 오프라인 등에서는 기본 링크 동작 허용
    }
  };

  // 도움말 모달 열릴 때 검색창 자동 포커스
  useEffect(() => {
    if (helpOpen && helpTab === "faq") {
      const t = setTimeout(() => helpSearchInputRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
  }, [helpOpen, helpTab]);

  // 전역 키보드 단축키 (Ctrl/Cmd+Enter, Ctrl/Cmd+K, Escape, 분할 도우미 ↑/↓/Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (postCopyGuideOpen) {
          e.preventDefault();
          setPostCopyGuideOpen(false);
          return;
        }
        if (helpOpen) {
          e.preventDefault();
          setHelpOpen(false);
          return;
        }
        if (addingPreset) {
          setAddingPreset(false);
          return;
        }
        if (renamingSlot) {
          setRenamingSlot(false);
          return;
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setHelpOpen((prev) => !prev);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        if (mainTab === "splitter" && parsedBlocks.length > 0) {
          void copyCurrentBlock(true);
        } else {
          void handleCopyPrompt();
        }
        return;
      }

      // 분할 도우미 탭에서 입력창 포커스가 아닐 때 ↑/↓ 및 Enter 단축 조작
      if (mainTab === "splitter" && parsedBlocks.length > 0 && !helpOpen) {
        const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
        const isTypingTarget =
          tag === "textarea" || tag === "input" || tag === "select";
        if (!isTypingTarget) {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setSelectedBlockIdx((idx) =>
              Math.min(parsedBlocks.length - 1, idx + 1)
            );
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setSelectedBlockIdx((idx) => Math.max(0, idx - 1));
          } else if (e.key === "Enter" && tag !== "button") {
            e.preventDefault();
            void copyCurrentBlock(true);
          }
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    helpOpen,
    postCopyGuideOpen,
    addingPreset,
    renamingSlot,
    mainTab,
    parsedBlocks.length,
    copyCurrentBlock,
    handleCopyPrompt,
  ]);

  // 테마별 공통 클래스 토큰
  const surfaceCard = isLight
    ? "rounded-2xl border border-slate-200 bg-white shadow-sm"
    : "rounded-2xl border border-slate-800 bg-[#0d1425] shadow-xl";

  const subCard = isLight
    ? "rounded-xl border border-slate-200 bg-slate-50"
    : "rounded-xl border border-slate-800 bg-slate-900/80";

  const neutralBtn = isLight
    ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
    : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800";

  return (
    <div
      className={`min-h-screen flex flex-col ${
        isLight ? "bg-slate-100 text-slate-900" : "bg-[#070b14] text-slate-100"
      }`}
    >
      {/* 상단 통합 헤더 (스크롤 시 Compact 자동 축소) */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md transition-all ${
          isLight
            ? "border-slate-200/90 bg-white/95"
            : "border-slate-800/90 bg-[#070b14]/95"
        }`}
      >
        <div
          className={`mx-auto max-w-[1560px] px-4 sm:px-6 transition-all ${
            isScrolled ? "py-2 space-y-2" : "py-3 space-y-3"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-3">
              <div
                className={`flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-fuchsia-500 to-amber-400 text-slate-950 font-black shadow-lg transition-all ${
                  isScrolled ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm"
                }`}
              >
                AI
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1
                    className={`font-bold ${
                      isScrolled ? "text-sm sm:text-base" : "text-base sm:text-lg"
                    } ${isLight ? "text-slate-900" : "text-white"}`}
                  >
                    클릭 3번 AI 제작 도우미
                    <span className="hidden sm:inline">
                      {" "}
                      (노래 · 영상 · 문구 · 이름 · 앱)
                    </span>
                  </h1>
                  {!isScrolled && (
                    <span
                      className={`hidden sm:inline rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        isLight
                          ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                          : "border-indigo-400/30 bg-indigo-500/15 text-indigo-200"
                      }`}
                    >
                      AI 주문서 자동 작성기
                    </span>
                  )}
                </div>
                {!isScrolled && (
                  <p
                    className={`text-xs hidden sm:block ${
                      isLight ? "text-slate-500" : "text-slate-400"
                    }`}
                  >
                    어려운 영어·AI 용어를 몰라도 예시 버튼만 누르면 노래·숏폼·뮤직비디오·슬로건 주문서를 대신 써 드립니다
                  </p>
                )}
              </div>
            </div>

            {/* 휴대폰에서는 보조 메뉴를 접어 첫 화면 공간을 확보 */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-controls="header-tools"
              className={`sm:hidden inline-flex min-h-[44px] items-center gap-1 rounded-xl border px-3 text-xs font-bold ${neutralBtn}`}
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
              <span>메뉴</span>
            </button>

            {/* 쉬운 모드 / 상세 모드 스위치 + 테마 + 공유 + 도움말 + 파일 메뉴 */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <div
                className={`inline-flex rounded-xl border p-1 ${
                  isLight
                    ? "border-slate-300 bg-slate-100"
                    : "border-slate-700 bg-slate-900"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setWizardActive(true)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 transition ${
                    wizardMode
                      ? "bg-amber-400 text-slate-950 shadow-sm"
                      : isLight
                        ? "text-slate-600 hover:text-slate-900"
                        : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>초보자 마법사</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleEasyMode(true)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 transition ${
                    !wizardMode && session.easy_mode
                      ? "bg-emerald-500 text-slate-950 shadow-sm"
                      : isLight
                        ? "text-slate-600 hover:text-slate-900"
                        : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>쉬운 3클릭</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleEasyMode(false)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 transition ${
                    !wizardMode && !session.easy_mode
                      ? "bg-indigo-600 text-white shadow-sm"
                      : isLight
                        ? "text-slate-600 hover:text-slate-900"
                        : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Sliders className="h-3.5 w-3.5" />
                  <span>상세 모드</span>
                </button>
              </div>

              <div
                id="header-tools"
                className={`${
                  mobileMenuOpen ? "flex" : "hidden"
                } w-full flex-wrap items-center gap-1.5 sm:contents`}
              >
              <button
                type="button"
                onClick={() => {
                  setHelpTab("diagram");
                  setHelpOpen(true);
                }}
                title="초보자용 한장 그림 도식 가이드 열기"
                className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  isLight
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span className="sm:inline">한장 그림</span>
              </button>

              <button
                type="button"
                onClick={handleShareUrl}
                title="현재 카테고리와 설정값을 공유 링크(URL)로 복사"
                className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  isLight
                    ? "border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                    : "border-indigo-400/40 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25"
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span className="sm:hidden md:inline">설정 링크 공유</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setHelpTab("faq");
                  setHelpOpen(true);
                }}
                title="인텔리전스 도움말 & 단축키 (Ctrl+K)"
                className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  isLight
                    ? "border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100"
                    : "border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                }`}
              >
                <HelpCircle className="h-4 w-4" />
                <span>도움말</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                title={isLight ? "다크 모드로 전환" : "라이트 모드로 전환"}
                className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${neutralBtn}`}
              >
                {isLight ? (
                  <Moon className="h-3.5 w-3.5 text-indigo-600" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                )}
                <span className="sm:hidden xl:inline">
                  {isLight ? "다크" : "라이트"}
                </span>
              </button>

              {!isScrolled && (
                <a
                  href="/downloads/creative-prompt-studio-1.0.apk"
                  download="creative-prompt-studio-1.0.apk"
                  onClick={handleApkDownloadClick}
                  title="Android 스마트폰용 설치 파일(.apk) 다운로드"
                  className={`hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    isLight
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">Android(.apk)</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="작업 파일(.json) 불러오기"
                className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs transition ${neutralBtn}`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="sm:hidden xl:inline">불러오기</span>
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
                title="통합 작업 파일(.json) 내보내기"
                className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs transition ${neutralBtn}`}
              >
                <FileJson className="h-3.5 w-3.5" />
                <span className="sm:hidden xl:inline">저장(.json)</span>
              </button>
              </div>
            </div>
          </div>

          {/* 1단계: 무엇을 만들까요? (마법사 모드에서는 숨겨 심플한 헤더 유지) */}
          {!wizardMode && (
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-0.5">
              {catalog.packs.map((p) => {
                const selected = p.id === activePackId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectPack(p.id)}
                    className={`shrink-0 rounded-xl border px-3 sm:px-3.5 font-bold transition flex items-center gap-1.5 ${
                      isScrolled
                        ? "min-h-[36px] py-1 text-xs"
                        : "min-h-[40px] py-1.5 text-xs sm:text-sm"
                    } ${
                      selected
                        ? "border-indigo-500 bg-indigo-600 text-white shadow-md shadow-indigo-600/25"
                        : isLight
                          ? "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400 hover:bg-white"
                          : "border-slate-800 bg-slate-900/90 text-slate-300 hover:border-slate-600 hover:text-white"
                    }`}
                  >
                    <span>{p.shortName}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {/* 본문 (모바일 하단 플로팅 바 여백 pb-24 확보) */}
      <main className="mx-auto w-full max-w-[1560px] flex-1 px-4 py-4 pb-24 lg:pb-8 sm:px-6 space-y-4">
        {wizardMode ? (
          <BeginnerWizard
            packs={catalog.packs}
            activePackId={activePackId}
            activePackMeta={activePackMeta}
            activeManifest={activeManifest}
            values={packState.values}
            easyVariables={(() => {
              const easySet = new Set(activePackMeta.easyVariables);
              const found = activeManifest.variables.filter((v) =>
                easySet.has(v.id)
              );
              return found.length > 0
                ? found
                : activeManifest.variables.slice(0, 3);
            })()}
            promptText={finalPromptText}
            splitterText={packState.blocks_output}
            parsedBlocks={parsedBlocks}
            selectedBlockIdx={safeBlockIdx}
            doneSet={doneSet}
            sampleSplitterText={SAMPLE_SPLITTER_TEXT}
            isLight={isLight}
            onSelectPack={selectPack}
            onApplyPreset={applyPreset}
            onChangeVariable={setVariableValue}
            onCopyPrompt={handleCopyPrompt}
            onCopyAndLaunchAi={handleCopyAndLaunchAi}
            onSyncTopicAcrossPacks={syncTopicAcrossAllPacks}
            onSetSplitterText={setSplitterText}
            onSelectBlockIdx={setSelectedBlockIdx}
            onCopyCurrentBlock={copyCurrentBlock}
            onCopyTrackPart={copyTrackPart}
            trackStyleCopied={Boolean(currentTrackCopiedState.style)}
            trackLyricsCopied={Boolean(currentTrackCopiedState.lyrics)}
            contestBooster={contestBooster}
            onChangeContestBooster={(patch) => {
              setCustomPromptDraft(null);
              setContestBooster((prev) => ({ ...prev, ...patch }));
            }}
            onBridgeMusicToMv={handleBridgeMusicToMv}
            onOpenPostCopyGuide={() => setPostCopyGuideOpen(true)}
            onDownloadFile={downloadTextFile}
            onExitWizard={() => setWizardActive(false)}
            showToast={showToast}
          />
        ) : (
          <>
            {/* 🧭 생초보자 실시간 진행 상태(신호등) & 원터치 다음 단계 도우미 */}
            <BeginnerJourneyNavigator
              packId={activePackId}
              packShortName={activePackMeta.shortName}
              journey={beginnerJourney}
              firstPreset={activePackMeta.presets[0]}
              currentBlock={currentBlock}
              safeBlockIdx={safeBlockIdx}
              totalBlocks={parsedBlocks.length}
              trackStyleAvailable={Boolean(currentTrackParts.style)}
              trackLyricsAvailable={Boolean(currentTrackParts.lyrics)}
              trackStyleCopied={Boolean(currentTrackCopiedState.style)}
              trackLyricsCopied={Boolean(currentTrackCopiedState.lyrics)}
              srtCueCount={editCueSheet.count}
              generatorLaunchers={activeGeneratorLaunchers}
              isLight={isLight}
              onApplyFirstPreset={() => {
                if (activePackMeta.presets[0]) {
                  applyPreset(activePackMeta.presets[0]);
                }
              }}
              onSkipTopicToStage2={() => {
                setTopicSkippedPacks((prev) => ({
                  ...prev,
                  [activePackId]: true,
                }));
                showToast(
                  "👍 주제는 AI가 가장 매력적인 소재로 자동 설계합니다! 이제 2단계 버튼을 눌러 AI에 붙여넣으세요."
                );
              }}
              onJumpToStage={handleJumpToJourneyStage}
              onCopyPrompt={handleCopyPrompt}
              onCopyAndLaunchAi={handleCopyAndLaunchAi}
              onPasteAiResponseToSplitter={handlePasteAiResponseToSplitter}
              onLoadSplitterSample={() => {
                setMainTab("splitter");
                setSplitterText(SAMPLE_SPLITTER_TEXT);
                outputSectionRef.current?.scrollIntoView({
                  behavior: "smooth",
                });
                showToast(
                  "연습용 샘플을 넣었습니다! 4단계 버튼을 눌러 조각별 복사를 체험해 보세요."
                );
              }}
              onCopyCurrentBlockNext={() => copyCurrentBlock(true)}
              onCopyTrackPart={copyTrackPart}
              onBridgeMusicToMv={handleBridgeMusicToMv}
              onCarryTopicToPack={(targetId) => {
                syncTopicAcrossAllPacks();
                selectPack(targetId);
              }}
              onDownloadSrt={() => {
                downloadTextFile(
                  editCueSheet.srt,
                  `${activePackId}_subtitles.srt`,
                  "text/plain;charset=utf-8"
                );
                showToast(
                  "💬 영상 편집기용 자막 초안(.srt) 파일을 저장했습니다!"
                );
              }}
              onResetCurrentPack={handleResetCurrentPack}
              onOpenWizard={() => setWizardActive(true)}
              onOpenPostCopyGuide={() => setPostCopyGuideOpen(true)}
            />
        {/* 다중 프로젝트 슬롯 & 안전한 초기화 관리 바 */}
        <section
          className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 ${
            isLight
              ? "border-slate-200 bg-white shadow-xs"
              : "border-slate-800/90 bg-[#0b1120]"
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 text-xs font-bold mr-1 ${
                isLight ? "text-slate-600" : "text-slate-300"
              }`}
            >
              <FolderKanban className="h-3.5 w-3.5 text-indigo-400" />
              내 작업방:
            </span>

            {workspace.slots.map((slot) => {
              const isCurrent = slot.id === activeSlot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => handleSelectSlot(slot.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                    isCurrent
                      ? isLight
                        ? "border-indigo-500 bg-indigo-50 text-indigo-800"
                        : "border-indigo-400 bg-indigo-500/20 text-white"
                      : isLight
                        ? "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                        : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {slot.name}
                </button>
              );
            })}

            {renamingSlot ? (
              <div className="inline-flex items-center gap-1">
                <input
                  type="text"
                  value={slotNameDraft}
                  onChange={(e) => setSlotNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleCommitRenameSlot();
                    if (e.key === "Escape") setRenamingSlot(false);
                  }}
                  autoFocus
                  aria-label="작업방 이름"
                  placeholder="슬롯 이름"
                  className={`rounded-lg border px-2 py-1 text-xs w-28 focus:outline-none ${
                    isLight
                      ? "border-indigo-400 bg-white text-slate-900"
                      : "border-indigo-400 bg-slate-950 text-white"
                  }`}
                />
                <button
                  type="button"
                  onClick={handleCommitRenameSlot}
                  className="rounded-lg bg-indigo-600 px-2 py-1 text-xs font-bold text-white"
                >
                  확인
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleAddSlot}
                  title="새 빈 프로젝트 슬롯 추가"
                  className={`inline-flex items-center gap-0.5 rounded-lg border px-2 py-1 text-xs font-semibold transition ${neutralBtn}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>새 작업방</span>
                </button>
                <button
                  type="button"
                  onClick={handleDuplicateSlot}
                  title="현재 슬롯 복제 (A/B 비교 작업용)"
                  className={`inline-flex items-center gap-0.5 rounded-lg border px-2 py-1 text-xs transition ${neutralBtn}`}
                >
                  <CopyPlus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">복제</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSlotNameDraft(activeSlot.name);
                    setRenamingSlot(true);
                  }}
                  title="현재 슬롯 이름 변경"
                  className={`inline-flex items-center gap-0.5 rounded-lg border px-2 py-1 text-xs transition ${neutralBtn}`}
                >
                  <Edit3 className="h-3 w-3" />
                </button>
                {workspace.slots.length > 1 && (
                  <button
                    type="button"
                    onClick={handleDeleteCurrentSlot}
                    title="현재 슬롯 삭제"
                    className="inline-flex items-center rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 안전한 초기화 (현재 카테고리만 초기화 vs 전체 초기화 분리) */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleResetCurrentPack}
              title="다른 카테고리는 유지하고 현재 카테고리만 기본값으로 되돌립니다"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                isLight
                  ? "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  : "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              <RotateCcw className="h-3 w-3" />
              <span>현재 탭만 초기화</span>
            </button>
            <button
              type="button"
              onClick={handleResetAllPacks}
              title="현재 슬롯의 7개 카테고리를 모두 초기화합니다"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                isLight
                  ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  : "border-rose-500/30 bg-rose-950/30 text-rose-200 hover:bg-rose-900/40"
              }`}
            >
              <span>전체 초기화</span>
            </button>
          </div>
        </section>

        {/* 초보자 3클릭 안내 & 원클릭 프리셋 바 (+ 활성 프리셋 표시 + 내 프리셋 저장) */}
        <section className={`${surfaceCard} p-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg">{activePackMeta.icon}</span>
                <h2
                  className={`text-sm sm:text-base font-bold ${
                    isLight ? "text-slate-900" : "text-white"
                  }`}
                >
                  {activePackMeta.name}
                </h2>
              </div>
              <p
                className={`text-xs mt-0.5 ${
                  isLight ? "text-slate-600" : "text-slate-300"
                }`}
              >
                {activePackMeta.tagline}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(activePackId === "shortform" ||
                activePackId === "brand_campaign") && (
                <button
                  type="button"
                  onClick={handleBridgeVideoToMusicOst}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    isLight
                      ? "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-900 hover:bg-fuchsia-100"
                      : "border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-200 hover:bg-fuchsia-500/25"
                  }`}
                >
                  <Music className="h-3.5 w-3.5" />
                  <span>이 영상용 배경음악·OST 작곡하기 →</span>
                </button>
              )}

              {activePackId === "music" && (
                <button
                  type="button"
                  onClick={() => handleBridgeMusicToMv()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 px-3.5 py-1.5 text-xs font-black text-white shadow-md hover:from-fuchsia-500 hover:to-indigo-500 transition"
                >
                  <Film className="h-3.5 w-3.5" />
                  <span>이 음악으로 뮤직비디오 만들기 →</span>
                </button>
              )}

              <button
                type="button"
                onClick={syncTopicAcrossAllPacks}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  isLight
                    ? "border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                    : "border-indigo-400/40 bg-indigo-500/10 text-indigo-200 hover:bg-indigo-500/20"
                }`}
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>현재 주제를 모든 카테고리에 공유</span>
              </button>
            </div>
          </div>

          {/* 🎬 뮤직비디오 탭 전용: 🎵 음악 카테고리와 연결하는 원클릭 브릿지 패널 */}
          {activePackId === "music_video" && (
            <div
              className={`mt-3 rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 ${
                isLight
                  ? "border-fuchsia-200 bg-fuchsia-50/70"
                  : "border-fuchsia-500/30 bg-fuchsia-950/20"
              }`}
            >
              <div className="flex items-center gap-2 text-xs">
                <Music
                  className={`h-4 w-4 shrink-0 ${
                    isLight ? "text-fuchsia-700" : "text-fuchsia-300"
                  }`}
                />
                <span
                  className={`font-bold ${
                    isLight ? "text-fuchsia-950" : "text-fuchsia-100"
                  }`}
                >
                  만든 음악으로 뮤직비디오 만들기:
                </span>
                <span
                  className={`hidden md:inline ${
                    isLight ? "text-slate-600" : "text-slate-300"
                  }`}
                >
                  음악 탭의 장르·보컬·가사를 가져와 비주얼 스타일과 립싱크 컷을 자동 매칭합니다
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleBridgeMusicToMv()}
                  className="inline-flex items-center gap-1 rounded-lg bg-fuchsia-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-fuchsia-500 transition"
                >
                  <Music className="h-3.5 w-3.5" />
                  <span>🎵 음악 탭 설정·가사 불러오기</span>
                </button>

                {savedMusicTracks.slice(0, 3).map((tr, i) => (
                  <button
                    key={`${tr.title}-${i}`}
                    type="button"
                    onClick={() => handleBridgeMusicToMv(tr)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                      isLight
                        ? "border-fuchsia-300 bg-white text-fuchsia-800 hover:bg-fuchsia-100"
                        : "border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-100 hover:bg-fuchsia-500/25"
                    }`}
                  >
                    <span>TRACK {tr.number}로 MV 세팅</span>
                  </button>
                ))}

                <button
                  type="button"
                  onClick={handlePasteClipboardSongToMv}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    isLight
                      ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                      : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                  }`}
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  <span>클립보드 가사 붙여넣기 (1:1 싱크)</span>
                </button>
              </div>
            </div>
          )}

          {/* 추천 프리셋 + 내 커스텀 프리셋 칩 */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              className={`text-xs font-bold flex items-center gap-1 ${
                isLight ? "text-emerald-700" : "text-emerald-300"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" /> 클릭 한 번 예시 샘플:
            </span>

            {activePackMeta.presets.map((preset) => {
              const active = isPresetActive(preset, packState.values);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  title={preset.desc}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? isLight
                        ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                        : "border-emerald-400 bg-emerald-500/25 text-emerald-100 ring-1 ring-emerald-400/50"
                      : isLight
                        ? "border-slate-300 bg-slate-50 text-slate-700 hover:border-emerald-500 hover:bg-emerald-50"
                        : "border-slate-700 bg-slate-900 text-slate-200 hover:border-emerald-400 hover:bg-emerald-500/15 hover:text-white"
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                  <span>{preset.label}</span>
                </button>
              );
            })}

            {/* 사용자가 저장한 커스텀 프리셋 */}
            {packCustomPresets.map((preset) => {
              const active = isPresetActive(preset, packState.values);
              return (
                <div
                  key={preset.id}
                  className={`inline-flex items-center rounded-full border text-xs font-semibold transition ${
                    active
                      ? isLight
                        ? "border-amber-500 bg-amber-100 text-amber-950"
                        : "border-amber-400 bg-amber-500/25 text-amber-100"
                      : isLight
                        ? "border-amber-300 bg-amber-50 text-amber-900"
                        : "border-amber-400/40 bg-amber-950/30 text-amber-200"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="inline-flex items-center gap-1 pl-3 pr-1.5 py-1.5"
                  >
                    {active ? <Check className="h-3 w-3" /> : <span>⭐</span>}
                    <span>{preset.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleDeleteCustomPreset(preset.id, preset.label)
                    }
                    title="내 프리셋 삭제"
                    className="pr-2.5 pl-1 py-1.5 opacity-70 hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}

            {/* 내 프리셋 추가 버튼 / 인라인 폼 */}
            {addingPreset ? (
              <div className="inline-flex items-center gap-1">
                <input
                  type="text"
                  value={presetNameDraft}
                  onChange={(e) => setPresetNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveCustomPreset();
                    if (e.key === "Escape") setAddingPreset(false);
                  }}
                  autoFocus
                  aria-label="내 프리셋 이름"
                  placeholder="내 프리셋 이름..."
                  className={`rounded-full border px-3 py-1 text-xs w-36 focus:outline-none ${
                    isLight
                      ? "border-emerald-500 bg-white text-slate-900"
                      : "border-emerald-400 bg-slate-950 text-white"
                  }`}
                />
                <button
                  type="button"
                  onClick={handleSaveCustomPreset}
                  className="rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-slate-950"
                >
                  저장
                </button>
                <button
                  type="button"
                  onClick={() => setAddingPreset(false)}
                  className="rounded-full px-2 py-1 text-xs text-slate-400 hover:text-slate-200"
                >
                  취소
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAddingPreset(true)}
                className={`inline-flex items-center gap-1 rounded-full border border-dashed px-3 py-1.5 text-xs font-semibold transition ${
                  isLight
                    ? "border-slate-400 text-slate-600 hover:border-indigo-500 hover:text-indigo-700"
                    : "border-slate-600 text-slate-300 hover:border-amber-400 hover:text-amber-200"
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>내 예시로 저장</span>
              </button>
            )}
          </div>
        </section>

        {/* 메인 2단 레이아웃 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 좌측: 조건 입력 + 접이식 인텔리전스 스마트 코치 + 접이식 루브릭 */}
          <aside className="lg:col-span-4 space-y-4">
            {/* 조건 폼 */}
            <section className={`${surfaceCard} p-4`}>
              <div className="flex items-center justify-between mb-3">
                <h3
                  className={`text-sm font-bold ${
                    isLight ? "text-slate-900" : "text-white"
                  }`}
                >
                  {session.easy_mode
                    ? "✨ 핵심 조건 입력 (쉬운 모드)"
                    : "⚙️ 전체 세부 조건 설정"}
                </h3>
                {session.easy_mode && hiddenVarCount > 0 && (
                  <button
                    type="button"
                    onClick={() => toggleEasyMode(false)}
                    className={`text-xs font-semibold ${
                      isLight
                        ? "text-indigo-600 hover:text-indigo-800"
                        : "text-indigo-300 hover:text-indigo-200"
                    }`}
                  >
                    + 세부 옵션 {hiddenVarCount}개 더 보기
                  </button>
                )}
              </div>

              <div className="space-y-3.5">
                {visibleVariables.map((variable) => (
                  <VariableField
                    key={variable.id}
                    packId={activePackId}
                    variable={variable}
                    value={packState.values[variable.id] ?? ""}
                    easyMode={session.easy_mode}
                    isLight={isLight}
                    onChange={(val) => setVariableValue(variable.id, val)}
                  />
                ))}
              </div>
            </section>

            {/* 🏆 전 카테고리 공통: 범용 공모전 · 심사 100점 부스터 (자유 주제·매력·배점 적용) */}
            <section
              className={`rounded-2xl border p-4 shadow-lg space-y-3 transition ${
                contestBooster.enabled
                  ? isLight
                    ? "border-emerald-400 bg-gradient-to-b from-emerald-50/80 to-white"
                    : "border-emerald-400/50 bg-gradient-to-b from-emerald-950/25 to-[#0d1425]"
                  : isLight
                    ? "border-slate-200 bg-white"
                    : "border-slate-800 bg-[#0d1425]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy
                    className={`h-4 w-4 ${
                      contestBooster.enabled
                        ? "text-emerald-400"
                        : "text-amber-400"
                    }`}
                  />
                  <h3
                    className={`text-xs sm:text-sm font-bold ${
                      isLight ? "text-slate-900" : "text-white"
                    }`}
                  >
                    범용 공모전 · 심사 100점 부스터
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCustomPromptDraft(null);
                    setContestBooster((prev) => {
                      const nextOn = !prev.enabled;
                      showToast(
                        nextOn
                          ? "🏆 범용 공모전·심사 100점 부스터 ON! 현재 탭 프롬프트에 심사 방어 수칙과 출품 기획서가 자동 결합됩니다."
                          : "공모전 부스터를 껐습니다. (기본 100점 품질 규칙은 계속 유지됩니다)"
                      );
                      return { ...prev, enabled: nextOn };
                    });
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-black transition ${
                    contestBooster.enabled
                      ? "bg-emerald-500 text-slate-950 shadow-sm"
                      : isLight
                        ? "border border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200"
                        : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {contestBooster.enabled ? "ON 적용 중" : "OFF 켜기"}
                </button>
              </div>

              {!contestBooster.enabled ? (
                <p
                  className={`text-[11px] leading-relaxed ${
                    isLight ? "text-slate-600" : "text-slate-400"
                  }`}
                >
                  어떤 탭(숏폼·뮤비·음악·통합·카피)에서든 켜면{" "}
                  <strong>기술성(30)·창의성(30)·작품성(40)</strong> 또는{" "}
                  <strong>내가 입력한 공모전 심사 기준</strong>과{" "}
                  <strong>출품 신청서 문구</strong>를 프롬프트에 자동 결합합니다.
                </p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  <div className="space-y-1">
                    <label htmlFor="booster-appeal"
                      className={`block font-bold ${
                        isLight ? "text-slate-800" : "text-slate-200"
                      }`}
                    >
                      ✨ 강조할 장소·계절·소재 고유 매력 (작품성 40점 핵심)
                    </label>
                    <input id="booster-appeal"
                      type="text"
                      value={contestBooster.subjectAppeal}
                      onChange={(e) => {
                        setCustomPromptDraft(null);
                        setContestBooster((prev) => ({
                          ...prev,
                          subjectAppeal: e.target.value,
                        }));
                      }}
                      placeholder="예: 겨울 섬의 메타세쿼이아 설경·새벽 물안개·모닥불 / 비 오는 서울 야경..."
                      className={`w-full rounded-xl border px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none ${
                        isLight
                          ? "border-slate-300 bg-white text-slate-900"
                          : "border-slate-700 bg-slate-950 text-slate-100"
                      }`}
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="booster-message"
                      className={`block font-bold ${
                        isLight ? "text-slate-800" : "text-slate-200"
                      }`}
                    >
                      💬 관통할 핵심 한 줄 메시지
                    </label>
                    <input id="booster-message"
                      type="text"
                      value={contestBooster.coreMessage}
                      onChange={(e) => {
                        setCustomPromptDraft(null);
                        setContestBooster((prev) => ({
                          ...prev,
                          coreMessage: e.target.value,
                        }));
                      }}
                      placeholder="예: 차가운 계절일수록 사람의 온기가 더 선명해진다"
                      className={`w-full rounded-xl border px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none ${
                        isLight
                          ? "border-slate-300 bg-white text-slate-900"
                          : "border-slate-700 bg-slate-950 text-slate-100"
                      }`}
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label htmlFor="booster-criteria"
                        className={`font-bold ${
                          isLight ? "text-slate-800" : "text-slate-200"
                        }`}
                      >
                        📋 심사 배점 기준 (자유 수정 가능)
                      </label>
                      {contestBooster.customCriteria !==
                        DEFAULT_CONTEST_CRITERIA && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomPromptDraft(null);
                            setContestBooster((prev) => ({
                              ...prev,
                              customCriteria: DEFAULT_CONTEST_CRITERIA,
                            }));
                          }}
                          className="text-[11px] font-semibold text-indigo-400 hover:underline"
                        >
                          기본(30/30/40) 복원
                        </button>
                      )}
                    </div>
                    <textarea id="booster-criteria"
                      rows={3}
                      value={contestBooster.customCriteria}
                      onChange={(e) => {
                        setCustomPromptDraft(null);
                        setContestBooster((prev) => ({
                          ...prev,
                          customCriteria: e.target.value,
                        }));
                      }}
                      className={`w-full rounded-xl border p-2.5 text-[11px] leading-relaxed focus:border-emerald-500 focus:outline-none ${
                        isLight
                          ? "border-slate-300 bg-white text-slate-900"
                          : "border-slate-700 bg-slate-950 text-slate-100"
                      }`}
                    />
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer pt-0.5 text-[11px] font-semibold">
                    <input
                      type="checkbox"
                      checked={contestBooster.includeSubmissionPitch}
                      onChange={(e) => {
                        setCustomPromptDraft(null);
                        setContestBooster((prev) => ({
                          ...prev,
                          includeSubmissionPitch: e.target.checked,
                        }));
                      }}
                      className="h-4 w-4 accent-emerald-500"
                    />
                    <span>
                      출품 신청서용 [기획 의도 + AI 기술 활용 설명문]도 함께 생성
                    </span>
                  </label>
                </div>
              )}
            </section>

            {/* 🧠 인텔리전스 스마트 코치 카드 (접기/펼치기 지원) */}
            <section
              className={`rounded-2xl border p-4 shadow-lg space-y-3 ${
                isLight
                  ? "border-amber-300 bg-gradient-to-b from-amber-50/80 to-white"
                  : "border-amber-400/30 bg-gradient-to-b from-amber-950/20 to-[#0d1425]"
              }`}
            >
              <button
                type="button"
                onClick={() => setCoachCollapsed((c) => !c)}
                className="w-full flex items-center justify-between gap-2 text-left"
              >
                <div className="flex items-center gap-2">
                  <Lightbulb
                    className={`h-4 w-4 ${
                      isLight ? "text-amber-600" : "text-amber-300"
                    }`}
                  />
                  <h3
                    className={`text-sm font-bold ${
                      isLight ? "text-amber-950" : "text-amber-100"
                    }`}
                  >
                    친절한 길잡이 도우미
                  </h3>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      isLight
                        ? "border-amber-300 bg-amber-100 text-amber-900"
                        : "border-amber-400/30 bg-amber-500/20 text-amber-200"
                    }`}
                  >
                    준비도 {coach.readinessScore}%
                  </span>
                  {coachCollapsed ? (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronUp className="h-4 w-4 text-slate-400" />
                  )}
                </div>
              </button>

              {/* 진행률 바 */}
              <div
                className={`w-full h-2 rounded-full overflow-hidden ${
                  isLight ? "bg-slate-200" : "bg-slate-800"
                }`}
              >
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-300"
                  style={{ width: `${coach.readinessScore}%` }}
                />
              </div>

              {!coachCollapsed && (
                <>
                  {/* 지금 할 일 안내 */}
                  <div
                    className={`rounded-xl border p-3 ${
                      isLight
                        ? "border-slate-200 bg-white"
                        : "border-slate-800 bg-slate-950/80"
                    }`}
                  >
                    <div
                      className={`text-[11px] font-bold ${
                        isLight ? "text-emerald-700" : "text-emerald-300"
                      }`}
                    >
                      👉 지금 바로 할 일
                    </div>
                    <p
                      className={`mt-1 text-xs font-bold leading-snug ${
                        isLight ? "text-slate-900" : "text-white"
                      }`}
                    >
                      {coach.nextActionTitle}
                    </p>
                    <p
                      className={`mt-1 text-[11px] leading-relaxed ${
                        isLight ? "text-slate-600" : "text-slate-300"
                      }`}
                    >
                      {coach.nextActionDetail}
                    </p>
                  </div>

                  {/* 선택된 생성 AI 도구 맞춤 붙여넣기 플레이북 */}
                  {coach.activePlaybooks.map((pb) => (
                    <div
                      key={pb.name}
                      className={`rounded-xl border p-3 space-y-1.5 ${
                        isLight
                          ? "border-indigo-200 bg-indigo-50/70"
                          : "border-indigo-500/30 bg-indigo-950/20"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-bold ${
                            isLight ? "text-indigo-900" : "text-indigo-200"
                          }`}
                        >
                          🎯 {pb.name}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            isLight
                              ? "bg-indigo-100 text-indigo-800"
                              : "bg-indigo-500/20 text-indigo-200"
                          }`}
                        >
                          {pb.badge}
                        </span>
                      </div>
                      {pb.steps.map((st, idx) => (
                        <p
                          key={idx}
                          className={`text-[11px] leading-relaxed ${
                            isLight ? "text-slate-700" : "text-slate-300"
                          }`}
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
                        className={`rounded-lg border p-2.5 text-[11px] ${
                          isLight
                            ? "border-slate-200 bg-slate-50"
                            : "border-slate-800 bg-slate-900/70"
                        }`}
                      >
                        <div
                          className={`font-semibold ${
                            isLight ? "text-slate-800" : "text-slate-100"
                          }`}
                        >
                          • {tip.title}
                        </div>
                        <div
                          className={`mt-0.5 ${
                            isLight ? "text-slate-600" : "text-slate-400"
                          }`}
                        >
                          {tip.detail}
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setHelpOpen(true)}
                    className={`w-full min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                      isLight
                        ? "border-amber-300 bg-amber-100/70 text-amber-900 hover:bg-amber-100"
                        : "border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                    }`}
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>궁금한 점 검색 · 전체 제작 노하우 보기 (Ctrl+K)</span>
                  </button>
                </>
              )}
            </section>

            {/* 공모전 100점 루브릭 실시간 방어 & 제출 전 검수 체크리스트 (남이섬 겨울 공모전 / App·Web) */}
            {activeRubric && (
              <section className={`${surfaceCard} p-4 space-y-2.5`}>
                <button
                  type="button"
                  onClick={() => setRubricCollapsed((c) => !c)}
                  className="w-full flex items-center justify-between text-left"
                >
                  <span
                    className={`text-xs font-bold flex items-center gap-1.5 ${
                      isLight ? "text-emerald-700" : "text-emerald-300"
                    }`}
                  >
                    <ShieldCheck className="h-4 w-4" />{" "}
                    {activeRubric.rubricTitle}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-xs font-bold ${
                        isLight ? "text-slate-800" : "text-white"
                      }`}
                    >
                      {activeRubric.totalPoints}점 만점
                    </span>
                    {rubricCollapsed ? (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronUp className="h-4 w-4 text-slate-400" />
                    )}
                  </div>
                </button>
                {!rubricCollapsed && (
                  <>
                    {activeRubric.axes.map((ax) => (
                      <div
                        key={ax.id}
                        className={`rounded-lg border p-2.5 text-[11px] space-y-1 ${
                          ax.points >= 40
                            ? isLight
                              ? "border-emerald-300 bg-emerald-50/70"
                              : "border-emerald-500/40 bg-emerald-950/20"
                            : isLight
                              ? "border-slate-200 bg-slate-50"
                              : "border-slate-800 bg-slate-900/60"
                        }`}
                      >
                        <div
                          className={`flex justify-between gap-1 font-bold ${
                            isLight ? "text-slate-900" : "text-slate-100"
                          }`}
                        >
                          <span>
                            {ax.title} ({ax.points}점)
                          </span>
                          <span
                            className={
                              isLight ? "text-indigo-700" : "text-indigo-300"
                            }
                          >
                            {ax.gradeLabel}
                          </span>
                        </div>
                        <div
                          className={
                            isLight ? "text-slate-700" : "text-slate-300"
                          }
                        >
                          {ax.summary}
                        </div>
                        <div
                          className={`pt-0.5 font-medium ${
                            isLight ? "text-emerald-800" : "text-emerald-300/90"
                          }`}
                        >
                          💡 {ax.tip}
                        </div>
                      </div>
                    ))}

                    {/* 제출 전 최종 감점 방어 체크리스트 (남이섬 겨울 공모전용) */}
                    {activeRubric.checklist &&
                      activeRubric.checklist.length > 0 && (
                        <div
                          className={`rounded-xl border p-3 space-y-2 ${
                            isLight
                              ? "border-amber-300 bg-amber-50/70"
                              : "border-amber-400/30 bg-amber-950/15"
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs font-extrabold">
                            <span
                              className={
                                isLight ? "text-amber-900" : "text-amber-200"
                              }
                            >
                              ✅ 제출 전 최종 감점 방어 체크리스트
                            </span>
                            <span
                              className={
                                isLight
                                  ? "text-emerald-700"
                                  : "text-emerald-300"
                              }
                            >
                              {
                                activeRubric.checklist.filter(
                                  (item) => checkedRubricIds[item.id]
                                ).length
                              }
                              /{activeRubric.checklist.length}
                            </span>
                          </div>
                          <div className="space-y-1.5">
                            {activeRubric.checklist.map((item) => {
                              const checked = Boolean(
                                checkedRubricIds[item.id]
                              );
                              return (
                                <label
                                  key={item.id}
                                  className="flex items-start gap-2 cursor-pointer text-[11px] leading-snug"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setCheckedRubricIds((prev) => ({
                                        ...prev,
                                        [item.id]: !prev[item.id],
                                      }))
                                    }
                                    className="mt-0.5 h-3.5 w-3.5 accent-emerald-500 shrink-0"
                                  />
                                  <span
                                    className={
                                      checked
                                        ? "line-through opacity-60"
                                        : isLight
                                          ? "text-slate-800"
                                          : "text-slate-200"
                                    }
                                  >
                                    <strong className="text-indigo-400">
                                      [{item.category}]
                                    </strong>{" "}
                                    {item.text}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}
                  </>
                )}
              </section>
            )}
          </aside>

          {/* 우측: 프롬프트 조립 & 분할 도우미 */}
          <section
            ref={outputSectionRef}
            className="lg:col-span-8 flex flex-col gap-4"
          >
            {/* 상단 모드 탭 */}
            <div className={`grid grid-cols-3 gap-2 ${surfaceCard} p-1.5`}>
              <button
                type="button"
                onClick={() => setMainTab("oneshot")}
                className={`min-h-[44px] rounded-xl px-3 py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                  mainTab === "oneshot"
                    ? "bg-indigo-600 text-white shadow-md"
                    : isLight
                      ? "text-slate-600 hover:bg-slate-100"
                      : "text-slate-300 hover:bg-slate-800/70"
                }`}
              >
                <Zap className="h-4 w-4 shrink-0" />
                <span>한 번에 다 만들기</span>
              </button>
              <button
                type="button"
                onClick={() => setMainTab("steps")}
                className={`min-h-[44px] rounded-xl px-3 py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                  mainTab === "steps"
                    ? "bg-indigo-600 text-white shadow-md"
                    : isLight
                      ? "text-slate-600 hover:bg-slate-100"
                      : "text-slate-300 hover:bg-slate-800/70"
                }`}
              >
                <Layers className="h-4 w-4 shrink-0" />
                <span>한 단계씩 만들기 ({orderedSteps.length}단계)</span>
              </button>
              <button
                type="button"
                onClick={() => setMainTab("splitter")}
                className={`min-h-[44px] rounded-xl px-3 py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                  mainTab === "splitter"
                    ? "bg-indigo-600 text-white shadow-md"
                    : isLight
                      ? "text-slate-600 hover:bg-slate-100"
                      : "text-slate-300 hover:bg-slate-800/70"
                }`}
              >
                <ListChecks className="h-4 w-4 shrink-0" />
                <span>
                  ✂️ AI 답변 조각내기
                  {parsedBlocks.length > 0 ? ` (${parsedBlocks.length})` : ""}
                </span>
              </button>
            </div>

            {mainTab !== "splitter" ? (
              <div
                className={`${surfaceCard} p-4 sm:p-5 flex-1 flex flex-col gap-4`}
              >
                {mainTab === "oneshot" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setOneshotMode("oneshot")}
                      className={`rounded-xl border p-3 text-left transition ${
                        oneshotMode === "oneshot"
                          ? isLight
                            ? "border-indigo-500 bg-indigo-50"
                            : "border-indigo-400 bg-indigo-500/15"
                          : isLight
                            ? "border-slate-200 bg-slate-50 hover:border-slate-300"
                            : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-bold ${
                            isLight ? "text-indigo-700" : "text-indigo-300"
                          }`}
                        >
                          ⚡ 원샷 한 번에 완성 (가장 쉬움)
                        </span>
                        {oneshotMode === "oneshot" && (
                          <CheckCircle2 className="h-4 w-4 text-indigo-500" />
                        )}
                      </div>
                      <p
                        className={`mt-1 text-xs ${
                          isLight ? "text-slate-600" : "text-slate-300"
                        }`}
                      >
                        프롬프트 한 번 붙여넣기로 기획부터 최종 가사·카피·영상 컷까지 일괄 출력합니다.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOneshotMode("master")}
                      className={`rounded-xl border p-3 text-left transition ${
                        oneshotMode === "master"
                          ? isLight
                            ? "border-emerald-500 bg-emerald-50"
                            : "border-emerald-400 bg-emerald-500/15"
                          : isLight
                            ? "border-slate-200 bg-slate-50 hover:border-slate-300"
                            : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-bold ${
                            isLight ? "text-emerald-700" : "text-emerald-300"
                          }`}
                        >
                          🧭 AI와 대화하며 단계별 선택
                        </span>
                        {oneshotMode === "master" && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        )}
                      </div>
                      <p
                        className={`mt-1 text-xs ${
                          isLight ? "text-slate-600" : "text-slate-300"
                        }`}
                      >
                        한 번만 붙여넣으면 AI가 매 단계 후보 3개를 보여 주고 내 선택을 기다립니다.
                      </p>
                    </button>
                  </div>
                ) : (
                  /* 단계별 탭 목록 + 완료/입력 배지 표시 */
                  <div className="flex flex-wrap gap-1.5">
                    {orderedSteps.map((st, idx) => {
                      const reqInputs = (st.inputs ?? []).filter(
                        (i) => !i.optional
                      );
                      const inputsReady = reqInputs.every((i) =>
                        Boolean((packState.inputs[i.id] ?? "").trim())
                      );
                      const wasCopied = Boolean(
                        copiedSteps[`${activePackId}:${st.id}`]
                      );
                      const isCurrent = idx === safeStepIndex;

                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setStepIndex(idx)}
                          className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition inline-flex items-center gap-1.5 ${
                            isCurrent
                              ? isLight
                                ? "border-indigo-600 bg-indigo-600 text-white"
                                : "border-indigo-400 bg-indigo-500/25 text-white"
                              : isLight
                                ? "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400"
                                : "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600"
                          }`}
                        >
                          {wasCopied ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          ) : !inputsReady ? (
                            <span
                              title="이전 단계 입력 필요"
                              className="h-2 w-2 rounded-full bg-amber-400 shrink-0"
                            />
                          ) : null}
                          <span>{st.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 현재 프롬프트 요약 & 어디에 붙여넣는지 배너 */}
                <div className={`${subCard} p-3.5 space-y-1.5`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3
                      className={`text-sm sm:text-base font-bold ${
                        isLight ? "text-slate-900" : "text-white"
                      }`}
                    >
                      {activeStep.title}
                    </h3>
                    {justUpdatedBadge && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isLight
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        ✨ 방금 조건 반영됨
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      isLight ? "text-slate-600" : "text-slate-300"
                    }`}
                  >
                    {activeStep.description}
                  </p>
                  <div
                    className={`pt-1 text-xs font-semibold ${
                      isLight ? "text-emerald-700" : "text-emerald-300"
                    }`}
                  >
                    📌 사용처: {activePackMeta.pasteGuide}
                  </div>
                </div>

                {/* 이전 단계 결과 붙여넣기 칸 (+ 개별 지우기 + 분할 도우미 직결) */}
                {(activeStep.inputs ?? []).length > 0 && (
                  <div
                    className={`space-y-3 rounded-xl border p-3.5 ${
                      isLight
                        ? "border-indigo-200 bg-indigo-50/50"
                        : "border-indigo-500/30 bg-indigo-950/15"
                    }`}
                  >
                    <div
                      className={`text-xs font-bold ${
                        isLight ? "text-indigo-900" : "text-indigo-200"
                      }`}
                    >
                      📥 이전 단계에서 AI가 준 답 붙여넣기
                    </div>
                    {(activeStep.inputs ?? []).map((inp) => {
                      const val = packState.inputs[inp.id] ?? "";
                      return (
                        <div key={inp.id} className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label htmlFor={`step-input-${inp.id}`}
                              className={`text-xs font-semibold ${
                                isLight ? "text-slate-800" : "text-slate-200"
                              }`}
                            >
                              {inp.label}{" "}
                              {inp.optional ? (
                                <span className="text-slate-400 font-normal">
                                  (선택)
                                </span>
                              ) : (
                                <span
                                  className={`font-semibold ${
                                    isLight
                                      ? "text-amber-700"
                                      : "text-amber-300"
                                  }`}
                                >
                                  (필수)
                                </span>
                              )}
                            </label>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {val.trim().length > 0 && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      sendTextToSplitter(val, inp.label)
                                    }
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                                      isLight
                                        ? "border-indigo-300 bg-white text-indigo-700 hover:bg-indigo-50"
                                        : "border-indigo-400/40 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25"
                                    }`}
                                  >
                                    <ListChecks className="h-3 w-3" />
                                    <span>분할 도우미로 보내기</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setInputValue(inp.id, "")}
                                    className={`inline-flex items-center gap-0.5 rounded-lg border px-2 py-1 text-[11px] ${neutralBtn}`}
                                  >
                                    <X className="h-3 w-3" />
                                    <span>지우기</span>
                                  </button>
                                </>
                              )}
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
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs ${neutralBtn}`}
                              >
                                <ClipboardPaste className="h-3.5 w-3.5" />
                                <span>클립보드 붙여넣기</span>
                              </button>
                            </div>
                          </div>
                          <textarea id={`step-input-${inp.id}`}
                            rows={3}
                            value={val}
                            onChange={(e) =>
                              setInputValue(inp.id, e.target.value)
                            }
                            placeholder="이전 단계 AI 응답을 여기에 붙여넣으세요."
                            className={`w-full rounded-xl border p-3 text-xs focus:border-indigo-500 focus:outline-none ${
                              isLight
                                ? "border-slate-300 bg-white text-slate-900"
                                : "border-slate-700 bg-slate-950 text-slate-100"
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 프롬프트 상단 툴바: 글자수·토큰수 + 뷰어 전환 + 직접 수정 토글 + 복사 & AI 바로 열기 */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-xs font-bold ${
                        isLight ? "text-slate-800" : "text-slate-200"
                      }`}
                    >
                      완성된 AI 주문서 (
                      {finalPromptText.length.toLocaleString()}자
                      {!session.easy_mode
                        ? ` · 약 ${estimatedTokens.toLocaleString()} 토큰`
                        : ""}
                      )
                    </span>

                    {/* 구조화 하이라이트 뷰 vs 원문/직접 편집 전환 */}
                    <div
                      className={`inline-flex rounded-lg border p-0.5 text-[11px] font-bold ${
                        isLight
                          ? "border-slate-300 bg-slate-100"
                          : "border-slate-700 bg-slate-900"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setPromptViewMode("structured")}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                          promptViewMode === "structured"
                            ? "bg-indigo-600 text-white"
                            : isLight
                              ? "text-slate-600 hover:text-slate-900"
                              : "text-slate-300 hover:text-white"
                        }`}
                      >
                        <Eye className="h-3 w-3" />
                        <span>읽기 쉽게 보기</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPromptViewMode("raw")}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                          promptViewMode === "raw"
                            ? "bg-indigo-600 text-white"
                            : isLight
                              ? "text-slate-600 hover:text-slate-900"
                              : "text-slate-300 hover:text-white"
                        }`}
                      >
                        <FileText className="h-3 w-3" />
                        <span>글자 직접 고치기</span>
                      </button>
                    </div>

                    {promptViewMode === "raw" && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextUnlock = !isDirectEditUnlocked;
                          setIsDirectEditUnlocked(nextUnlock);
                          if (nextUnlock && customPromptDraft === null) {
                            setCustomPromptDraft(renderedResult.text);
                          }
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                          isDirectEditUnlocked
                            ? "border-amber-400 bg-amber-500/20 text-amber-300"
                            : neutralBtn
                        }`}
                      >
                        {isDirectEditUnlocked ? (
                          <>
                            <Unlock className="h-3 w-3" />
                            <span>직접 편집 중</span>
                          </>
                        ) : (
                          <>
                            <Lock className="h-3 w-3" />
                            <span>직접 다듬기 잠금 해제</span>
                          </>
                        )}
                      </button>
                    )}

                    {customPromptDraft !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomPromptDraft(null);
                          setIsDirectEditUnlocked(false);
                          showToast("자동 조립된 원본 프롬프트로 복원했습니다.");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/25"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>원본 조립본 복원</span>
                      </button>
                    )}
                  </div>

                  {/* 우측 액션 버튼군 (사용법 그림 보기 + 파일 저장 + AI 주문서 복사) */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPostCopyGuideOpen(true)}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        isLight
                          ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                          : "border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                      }`}
                    >
                      <HelpCircle className="h-4 w-4" />
                      <span>복사한 뒤 어떻게 쓰나요?</span>
                    </button>
                    <button
                      type="button"
                      disabled={!renderedResult.ok && customPromptDraft === null}
                      onClick={handleSaveMarkdown}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${neutralBtn}`}
                    >
                      <Download className="h-4 w-4" />
                      <span>파일 저장</span>
                    </button>
                    <button
                      type="button"
                      disabled={!renderedResult.ok && customPromptDraft === null}
                      onClick={handleCopyPrompt}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2 text-xs sm:text-sm font-black text-slate-950 shadow-lg shadow-emerald-500/25 hover:bg-emerald-400 transition"
                    >
                      <Copy className="h-4 w-4" />
                      <span>AI 주문서 복사하기</span>
                    </button>
                  </div>
                </div>

                {/* 복사 후 타깃 AI 바로 열기 원클릭 런처 바 */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                    isLight
                      ? "border-slate-200 bg-slate-50"
                      : "border-slate-800/90 bg-slate-950/60"
                  }`}
                >
                  <span
                    className={`font-semibold ${
                      isLight ? "text-slate-600" : "text-slate-400"
                    }`}
                  >
                    🚀 주문서 자동 복사 + 글 써주는 AI 바로 열기:
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PRIMARY_LLM_LAUNCHERS.map((ai) => (
                      <button
                        key={ai.id}
                        type="button"
                        onClick={() => handleCopyAndLaunchAi(ai.label, ai.url)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                          isLight
                            ? "border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50"
                            : "border-indigo-500/30 bg-indigo-500/10 text-indigo-200 hover:bg-indigo-500/25"
                        }`}
                      >
                        <span>{ai.label}</span>
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* 프롬프트 본문 뷰어 (구조화 하이라이트 뷰 vs 원문/직접 편집 textarea) */}
                {!renderedResult.ok && customPromptDraft === null ? (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-950/20 p-4 text-xs text-rose-300">
                    오류: {renderedResult.error}
                  </div>
                ) : promptViewMode === "structured" &&
                  customPromptDraft === null ? (
                  <StructuredPromptViewer
                    text={finalPromptText}
                    highlightTerms={userHighlightTerms}
                    isLight={isLight}
                    flashKey={flashKey}
                  />
                ) : (
                  <textarea
                    aria-label="AI 주문서 원문"
                    readOnly={!isDirectEditUnlocked}
                    value={finalPromptText}
                    onChange={(e) => setCustomPromptDraft(e.target.value)}
                    className={`min-h-[380px] flex-1 w-full rounded-xl border p-4 font-mono text-xs sm:text-[13px] leading-relaxed focus:outline-none ${
                      isDirectEditUnlocked
                        ? isLight
                          ? "border-amber-400 bg-white text-slate-900 ring-2 ring-amber-300/40"
                          : "border-amber-400/70 bg-slate-950 text-slate-100 ring-2 ring-amber-400/20"
                        : isLight
                          ? "border-slate-300 bg-slate-50 text-slate-900"
                          : "border-slate-800 bg-[#070b14] text-slate-100"
                    }`}
                  />
                )}

                {mainTab === "steps" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      disabled={safeStepIndex <= 0}
                      onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                      className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3.5 py-2 text-xs font-semibold disabled:opacity-40 ${neutralBtn}`}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>이전 단계</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMainTab("splitter");
                        showToast(
                          "AI가 출력한 SHOT / TRACK / OPTION / TASK 응답을 아래 입력칸에 붙여넣으세요!"
                        );
                      }}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                        isLight
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          : "border-emerald-400/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20"
                      }`}
                    >
                      <ListChecks className="h-4 w-4" />
                      <span>AI 응답을 분할 도우미로 쪼개기 →</span>
                    </button>

                    <button
                      type="button"
                      disabled={safeStepIndex >= orderedSteps.length - 1}
                      onClick={() =>
                        setStepIndex((i) =>
                          Math.min(orderedSteps.length - 1, i + 1)
                        )
                      }
                      className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-3.5 py-2 text-xs font-semibold disabled:opacity-40 ${neutralBtn}`}
                    >
                      <span>다음 단계</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* 🧩 통합 분할 도우미 (TRACK Style/Lyrics 분리 복사 + EDIT/NOTE 카드 분리 + 큐시트 내보내기) */
              <div
                className={`${surfaceCard} p-4 sm:p-5 flex-1 flex flex-col gap-4`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3
                      className={`text-base font-bold ${
                        isLight ? "text-slate-900" : "text-white"
                      }`}
                    >
                      🧩 {activePackMeta.splitterLabel}
                    </h3>
                    <p
                      className={`text-xs ${
                        isLight ? "text-slate-600" : "text-slate-400"
                      }`}
                    >
                      ChatGPT/Claude가 써준 긴 답변을 아래에 붙여넣으면 노래·영상·문구 조각별로 가위처럼 잘라 드립니다!
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {editCueSheet.count > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            downloadTextFile(
                              editCueSheet.markdown,
                              `${activePackId}_edit_cuesheet.md`
                            );
                            showToast(
                              `🎬 자막·편집 큐시트(${editCueSheet.count}개 컷)를 .md로 저장했습니다.`
                            );
                          }}
                          className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                            isLight
                              ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                              : "border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                          }`}
                        >
                          <Subtitles className="h-3.5 w-3.5" />
                          <span>자막 큐시트(.md)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            downloadTextFile(
                              editCueSheet.srt,
                              `${activePackId}_subtitles.srt`,
                              "text/plain;charset=utf-8"
                            );
                            showToast(
                              "💬 영상 편집기용 자막 초안(.srt) 파일을 저장했습니다!"
                            );
                          }}
                          className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                            isLight
                              ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                              : "border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                          }`}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>.srt 자막</span>
                        </button>
                      </>
                    )}
                    {packState.blocks_output.trim().length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSplitterText("")}
                        className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold ${neutralBtn}`}
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>비우기</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSplitterText(SAMPLE_SPLITTER_TEXT);
                        showToast("음악 TRACK + 영상 SHOT 통합 샘플을 불러왔습니다.");
                      }}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                        isLight
                          ? "border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                          : "border-indigo-400/40 bg-indigo-500/10 text-indigo-200 hover:bg-indigo-500/20"
                      }`}
                    >
                      샘플 넣어 보기
                    </button>
                  </div>
                </div>

                {/* 2차 생성 AI 바로가기 바 (Suno / Udio / Veo / Kling / Runway / Sora) */}
                {activeGeneratorLaunchers.length > 0 && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                      isLight
                        ? "border-slate-200 bg-slate-50"
                        : "border-slate-800 bg-slate-950/60"
                    }`}
                  >
                    <span
                      className={isLight ? "text-slate-600" : "text-slate-400"}
                    >
                      🎯 노래 · 영상 실제로 만드는 사이트 바로 열기:
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeGeneratorLaunchers.map((gen) => (
                        <a
                          key={gen.id}
                          href={gen.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                            isLight
                              ? "border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50"
                              : "border-emerald-400/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/25"
                          }`}
                        >
                          <span>{gen.label}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <textarea
                  ref={splitterTextareaRef}
                  rows={4}
                  value={packState.blocks_output}
                  onChange={(e) => setSplitterText(e.target.value)}
                  aria-label="AI 답변 붙여넣기"
                  placeholder="ChatGPT나 Claude에서 받은 답변 전체를 여기에 붙여넣기(Ctrl+V) 하세요! 노래·장면·후보별로 알아서 깔끔하게 조각내 드립니다."
                  className={`w-full rounded-xl border p-3 font-mono text-xs focus:border-indigo-500 focus:outline-none ${
                    isLight
                      ? "border-slate-300 bg-slate-50 text-slate-900"
                      : "border-slate-700 bg-slate-950 text-slate-200"
                  }`}
                />

                {parsedBlocks.length === 0 ? (
                  <div
                    className={`rounded-xl border border-dashed p-8 text-center text-xs ${
                      isLight
                        ? "border-slate-300 bg-slate-50 text-slate-500"
                        : "border-slate-700 bg-slate-900/40 text-slate-400"
                    }`}
                  >
                    ChatGPT나 Claude에서 받은 답변을 위 칸에 붙여넣거나 [샘플 넣어 보기]를 눌러 보세요.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 flex-1">
                    {/* 좌측 블록 리스트 */}
                    <div
                      className={`md:col-span-5 rounded-xl border p-3 space-y-2 ${
                        isLight
                          ? "border-slate-200 bg-slate-50"
                          : "border-slate-800 bg-slate-950/70"
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span
                          className={
                            isLight ? "text-slate-800" : "text-slate-200"
                          }
                        >
                          항목 목록
                        </span>
                        <span
                          className={
                            isLight ? "text-emerald-700" : "text-emerald-300"
                          }
                        >
                          완료 {doneSet.size} / {parsedBlocks.length}
                        </span>
                      </div>
                      <div className="space-y-1.5 max-h-[380px] overflow-y-auto">
                        {parsedBlocks.map((b, idx) => (
                          <div
                            key={`${b.kind}-${b.number}-${idx}`}
                            onClick={() => setSelectedBlockIdx(idx)}
                            className={`cursor-pointer rounded-lg border p-2.5 flex items-start gap-2 transition ${
                              idx === safeBlockIdx
                                ? isLight
                                  ? "border-indigo-500 bg-indigo-50"
                                  : "border-indigo-400 bg-indigo-500/15"
                                : isLight
                                  ? "border-slate-200 bg-white hover:border-slate-300"
                                  : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
                            }`}
                          >
                            <input
                              type="checkbox"
                              aria-label={`${b.title} 완료 표시`}
                              checked={doneSet.has(idx)}
                              onChange={() => toggleBlockDone(idx)}
                              onClick={(e) => e.stopPropagation()}
                              className="mt-0.5 h-4 w-4 accent-emerald-500"
                            />
                            <div className="text-xs">
                              <span
                                className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  isLight
                                    ? "bg-indigo-100 text-indigo-800"
                                    : "bg-slate-800 text-indigo-300"
                                }`}
                              >
                                {b.kind}
                              </span>
                              <span
                                className={
                                  doneSet.has(idx)
                                    ? "line-through text-slate-400"
                                    : isLight
                                      ? "text-slate-900 font-medium"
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

                    {/* 우측 선택 블록 상세: 순수 프롬프트 vs EDIT/NOTE 시각 카드 분리 + TRACK 전용 개별 복사 */}
                    <div
                      className={`md:col-span-7 rounded-xl border p-3.5 flex flex-col gap-3 ${
                        isLight
                          ? "border-slate-200 bg-slate-50"
                          : "border-slate-800 bg-slate-950/70"
                      }`}
                    >
                      {currentBlock && currentBlockNotes && (
                        <>
                          <div className="flex items-center justify-between">
                            <h4
                              className={`text-sm font-bold ${
                                isLight ? "text-indigo-900" : "text-indigo-200"
                              }`}
                            >
                              {currentBlock.title}
                            </h4>
                            <span className="text-xs text-slate-400">
                              {safeBlockIdx + 1} / {parsedBlocks.length}
                            </span>
                          </div>

                          {/* 순수 복사 대상 본문 */}
                          <div className="space-y-1 flex-1 flex flex-col">
                            <div className="flex items-center justify-between text-[11px]">
                              <span
                                className={`font-bold ${
                                  isLight
                                    ? "text-emerald-700"
                                    : "text-emerald-300"
                                }`}
                              >
                                ✅ 노래·영상 만드는 사이트에 그대로 붙여넣을 내용 (설명 메모 자동 제외)
                              </span>
                            </div>
                            <pre
                              className={`flex-1 min-h-[180px] whitespace-pre-wrap rounded-lg border p-3 font-mono text-xs leading-relaxed overflow-y-auto ${
                                isLight
                                  ? "border-slate-300 bg-white text-slate-900"
                                  : "border-slate-800 bg-[#070b14] text-slate-200"
                              }`}
                            >
                              {currentBlockNotes.cleanBody}
                            </pre>
                          </div>

                          {/* 시각적으로 분리된 EDIT: 자막/편집 카드 */}
                          {currentBlockNotes.editNotes.length > 0 && (
                            <div
                              className={`rounded-lg border p-2.5 text-xs space-y-1 ${
                                isLight
                                  ? "border-amber-300 bg-amber-50 text-amber-950"
                                  : "border-amber-400/30 bg-amber-950/25 text-amber-100"
                              }`}
                            >
                              <div className="font-bold text-[11px] flex items-center justify-between">
                                <span>🎬 편집 · 자막 메모 (EDIT:)</span>
                                <span className="opacity-75 font-normal">
                                  복사 시 자동 제외됨
                                </span>
                              </div>
                              {currentBlockNotes.editNotes.map((note, idx) => (
                                <p key={idx} className="leading-relaxed">
                                  • {note}
                                </p>
                              ))}
                            </div>
                          )}

                          {/* 시각적으로 분리된 NOTE: 도구 설정 메모 카드 */}
                          {currentBlockNotes.generalNotes.length > 0 && (
                            <div
                              className={`rounded-lg border p-2.5 text-xs space-y-1 ${
                                isLight
                                  ? "border-indigo-200 bg-indigo-50 text-indigo-950"
                                  : "border-indigo-400/30 bg-indigo-950/25 text-indigo-100"
                              }`}
                            >
                              <div className="font-bold text-[11px] flex items-center justify-between">
                                <span>💡 도구 설정 참고 (NOTE:)</span>
                                <span className="opacity-75 font-normal">
                                  복사 시 자동 제외됨
                                </span>
                              </div>
                              {currentBlockNotes.generalNotes.map(
                                (note, idx) => (
                                  <p key={idx} className="leading-relaxed">
                                    • {note}
                                  </p>
                                )
                              )}
                            </div>
                          )}

                          {/* TRACK 블록 전용: Suno/Udio용 Style 태그 / Lyrics 가사 개별 원클릭 복사 + 이 트랙으로 뮤직비디오 제작 연동 */}
                          {currentBlock.kind === "TRACK" && (
                              <div
                                className={`flex flex-wrap items-center gap-2 rounded-xl border p-2.5 ${
                                  isLight
                                    ? "border-indigo-200 bg-white"
                                    : "border-indigo-500/30 bg-indigo-950/20"
                                }`}
                              >
                                <span
                                  className={`text-[11px] font-bold ${
                                    isLight
                                      ? "text-indigo-800"
                                      : "text-indigo-200"
                                  }`}
                                >
                                  음악 활용:
                                </span>
                                {currentTrackParts.style && (
                                  <button
                                    type="button"
                                    onClick={() => copyTrackPart("style")}
                                    className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                                      currentTrackCopiedState.style
                                        ? isLight
                                          ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                                          : "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                                        : isLight
                                          ? "border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                                          : "border-indigo-400/40 bg-indigo-500/20 text-indigo-100 hover:bg-indigo-500/30"
                                    }`}
                                  >
                                    {currentTrackCopiedState.style ? (
                                      <Check className="h-3.5 w-3.5" />
                                    ) : (
                                      <Music className="h-3.5 w-3.5" />
                                    )}
                                    <span>
                                      ① 노래 분위기(Suno Style 칸) 복사
                                      {currentTrackCopiedState.style ? " ✓" : ""}
                                    </span>
                                  </button>
                                )}
                                {currentTrackParts.lyrics && (
                                  <button
                                    type="button"
                                    onClick={() => copyTrackPart("lyrics")}
                                    className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                                      currentTrackCopiedState.lyrics
                                        ? isLight
                                          ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                                          : "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                                        : isLight
                                          ? "border-fuchsia-300 bg-fuchsia-50 text-fuchsia-800 hover:bg-fuchsia-100"
                                          : "border-fuchsia-400/40 bg-fuchsia-500/20 text-fuchsia-100 hover:bg-fuchsia-500/30"
                                    }`}
                                  >
                                    {currentTrackCopiedState.lyrics ? (
                                      <Check className="h-3.5 w-3.5" />
                                    ) : (
                                      <Mic className="h-3.5 w-3.5" />
                                    )}
                                    <span>
                                      ② 가사(Suno Lyrics 칸) 복사
                                      {currentTrackCopiedState.lyrics ? " ✓" : ""}
                                    </span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleBridgeMusicToMv(currentBlock)
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-fuchsia-600 to-indigo-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:from-fuchsia-500 hover:to-indigo-500 transition"
                                >
                                  <Film className="h-3.5 w-3.5" />
                                  <span>이 트랙으로 뮤직비디오 만들기 →</span>
                                </button>
                              </div>
                            )}

                          {/* 기본 블록 복사 & 다음 항목 이동 버튼 */}
                          <div className="flex flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => copyCurrentBlock(false)}
                              className={`min-h-[40px] rounded-xl border px-4 py-2 text-xs font-semibold transition ${neutralBtn}`}
                            >
                              이 조각만 복사
                            </button>
                            <button
                              type="button"
                              onClick={() => copyCurrentBlock(true)}
                              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 hover:bg-emerald-400 transition"
                            >
                              <Check className="h-4 w-4" />
                              <span>이 조각 복사하고 다음으로 →</span>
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
          </>
        )}
      </main>

      {/* 📱 모바일 전용 하단 고정 플로팅 다음 단계 액션 바 (생초보 여정 실시간 연동) */}
      {!wizardMode && (
      <div
        className={`lg:hidden fixed bottom-0 inset-x-0 z-40 border-t px-4 py-2.5 backdrop-blur-md flex items-center justify-between gap-2 ${
          isLight
            ? "border-slate-200 bg-white/95 shadow-lg"
            : "border-slate-800 bg-[#070b14]/95 shadow-2xl"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`truncate rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
              beginnerJourney.isAllComplete
                ? "bg-emerald-500 text-slate-950"
                : isLight
                  ? "bg-indigo-100 text-indigo-900"
                  : "bg-indigo-500/25 text-indigo-200"
            }`}
          >
            {beginnerJourney.mobileBadge}
          </span>
        </div>

        {beginnerJourney.currentStage === 1 && !beginnerJourney.isAllComplete ? (
          <button
            type="button"
            onClick={() => {
              if (activePackMeta.presets[0]) {
                applyPreset(activePackMeta.presets[0]);
              }
            }}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 shadow-md"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>예시 채우고 2단계로 →</span>
          </button>
        ) : beginnerJourney.currentStage === 3 &&
          beginnerJourney.needsSplitterStage &&
          !beginnerJourney.isAllComplete ? (
          <button
            type="button"
            onClick={handlePasteAiResponseToSplitter}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 shadow-md"
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
            <span>AI 답변 꽂고 쪼개기 →</span>
          </button>
        ) : beginnerJourney.currentStage === 4 &&
          parsedBlocks.length > 0 &&
          !beginnerJourney.isAllComplete ? (
          <button
            type="button"
            onClick={() => copyCurrentBlock(true)}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 shadow-md"
          >
            <Check className="h-4 w-4" />
            <span>
              조각 복사 ({safeBlockIdx + 1}/{parsedBlocks.length}) →
            </span>
          </button>
        ) : beginnerJourney.isAllComplete && activePackId === "music" ? (
          <button
            type="button"
            onClick={() => handleBridgeMusicToMv(currentBlock)}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-fuchsia-600 px-4 py-2 text-xs font-black text-white shadow-md"
          >
            <Film className="h-3.5 w-3.5" />
            <span>이 노래로 뮤비 만들기 →</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCopyPrompt}
            disabled={!renderedResult.ok && customPromptDraft === null}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 shadow-md"
          >
            <Copy className="h-4 w-4" />
            <span>주문서 복사하기</span>
          </button>
        )}
      </div>
      )}

      {/* 🎬 주문서 복사 후 어떻게 쓰는지 화면 모형으로 알려주는 생초보 따라하기 안내창 */}
      <PostCopyGuideModal
        open={postCopyGuideOpen}
        packId={activePackId}
        packShortName={activePackMeta.shortName}
        autoPopupDisabled={postCopyAutoDisabled}
        generatorLaunchers={activeGeneratorLaunchers}
        isLight={isLight}
        onClose={() => setPostCopyGuideOpen(false)}
        onToggleAutoPopupDisabled={handleTogglePostCopySilent}
        onOpenLlm={(label, url) => {
          window.open(url, "_blank", "noopener,noreferrer");
          showToast(`${label} 창을 열었습니다! 채팅창에 붙여넣기(Ctrl+V) 하세요.`);
        }}
        onPasteAiAnswerNow={handlePasteAiResponseToSplitter}
      />

      {/* 💡 인텔리전스 도움말 센터 모달 (ESC 닫기 · autoFocus · 단축키 요약 + 검색) */}
      {helpOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="인텔리전스 도움말 및 생성 AI 노하우 센터"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setHelpOpen(false)}
        >
          <div
            className={`w-full max-w-3xl max-h-[88vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${
              isLight
                ? "border-slate-300 bg-white text-slate-900"
                : "border-slate-700 bg-[#0d1425] text-slate-100"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`flex items-center justify-between border-b px-5 py-4 ${
                isLight ? "border-slate-200" : "border-slate-800"
              }`}
            >
              <div className="flex items-center gap-2">
                <BookOpen
                  className={`h-5 w-5 ${
                    isLight ? "text-amber-600" : "text-amber-300"
                  }`}
                />
                <div>
                  <h2 className="text-base font-bold">
                    쉬운 도움말 &amp; AI 제작 꿀팁 사전
                  </h2>
                  <p
                    className={`text-xs ${
                      isLight ? "text-slate-500" : "text-slate-400"
                    }`}
                  >
                    현재 작업 중인 [{activePackMeta.name}] 맞춤 가이드 · ESC로 닫기
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className={`rounded-lg p-1.5 ${
                  isLight
                    ? "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* 도움말 상단 탭 전환: 한장 그림 도식 vs 노하우 FAQ 검색 */}
              <div
                className={`grid grid-cols-2 gap-1.5 rounded-xl border p-1 ${
                  isLight
                    ? "border-slate-200 bg-slate-100"
                    : "border-slate-800 bg-slate-950"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setHelpTab("diagram")}
                  className={`rounded-lg py-2 px-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                    helpTab === "diagram"
                      ? "bg-emerald-500 text-slate-950 shadow-xs"
                      : isLight
                        ? "text-slate-600 hover:text-slate-900"
                        : "text-slate-300 hover:text-white"
                  }`}
                >
                  <MapIcon className="h-4 w-4" />
                  <span>초보자 한장 그림 도식</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHelpTab("faq")}
                  className={`rounded-lg py-2 px-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                    helpTab === "faq"
                      ? "bg-indigo-600 text-white shadow-xs"
                      : isLight
                        ? "text-slate-600 hover:text-slate-900"
                        : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Search className="h-4 w-4" />
                  <span>노하우 FAQ 검색 &amp; 단축키</span>
                </button>
              </div>

              {helpTab === "diagram" ? (
                <BeginnerVisualDiagram
                  packs={catalog.packs}
                  activePackId={activePackId}
                  isLight={isLight}
                  onSelectPack={(pid) => {
                    selectPack(pid);
                    setHelpOpen(false);
                    showToast("선택한 카테고리로 이동했습니다!");
                  }}
                  onStartWizard={() => {
                    setWizardActive(true);
                    setHelpOpen(false);
                    showToast("✨ 초보자 안내 마법사를 시작합니다!");
                  }}
                />
              ) : (
                <>
                  {/* 키보드 단축키 & 편의 기능 빠른 요약 카드 */}
              <div
                className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                  isLight
                    ? "border-indigo-200 bg-indigo-50/70"
                    : "border-indigo-500/30 bg-indigo-950/20"
                }`}
              >
                <div
                  className={`font-bold flex items-center gap-1.5 ${
                    isLight ? "text-indigo-900" : "text-indigo-200"
                  }`}
                >
                  <Keyboard className="h-4 w-4" />
                  <span>빠른 키보드 단축키 & 핵심 편의 기능</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                  <div>
                    • <kbd className="rounded border px-1.5 py-0.5 font-mono">Ctrl/Cmd + Enter</kbd> : 프롬프트 즉시 복사 (분할 탭은 다음 이동)
                  </div>
                  <div>
                    • <kbd className="rounded border px-1.5 py-0.5 font-mono">Ctrl/Cmd + K</kbd> / <kbd className="rounded border px-1.5 py-0.5 font-mono">ESC</kbd> : 도움말 열기 / 닫기
                  </div>
                  <div>
                    • <kbd className="rounded border px-1.5 py-0.5 font-mono">↑</kbd> <kbd className="rounded border px-1.5 py-0.5 font-mono">↓</kbd> <kbd className="rounded border px-1.5 py-0.5 font-mono">Enter</kbd> : 분할 도우미 항목 이동 및 연속 복사
                  </div>
                  <div>
                    • <strong>TRACK 칸별 복사 & .srt 추출</strong> : 음악 Style/가사 분리 복사 및 자막 큐시트 저장
                  </div>
                </div>
              </div>

              {/* 실시간 키워드 검색 */}
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  ref={helpSearchInputRef}
                  type="text"
                  value={helpQuery}
                  onChange={(e) => setHelpQuery(e.target.value)}
                  aria-label="도움말 검색"
                  placeholder="궁금한 키워드를 입력하세요 (예: Suno 가사 분리, 자막 srt, 슬롯, 공유 링크, 직접 수정, 단축키...)"
                  className={`w-full min-h-[44px] rounded-xl border pl-10 pr-9 py-2 text-xs sm:text-sm focus:border-amber-400 focus:outline-none ${
                    isLight
                      ? "border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400"
                      : "border-slate-700 bg-slate-950 text-white placeholder:text-slate-500"
                  }`}
                />
                {helpQuery && (
                  <button
                    type="button"
                    onClick={() => setHelpQuery("")}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* 원클릭 추천 질문 칩 */}
              <div className="flex flex-wrap gap-1.5">
                {helpKb.quick_questions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setHelpQuery(q)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      isLight
                        ? "border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-500"
                        : "border-slate-700 bg-slate-900 text-amber-200 hover:border-amber-400"
                    }`}
                  >
                    {q}
                  </button>
                ))}
                {helpQuery && (
                  <button
                    type="button"
                    onClick={() => setHelpQuery("")}
                    className="rounded-full border border-rose-500/30 bg-rose-500/15 px-3 py-1 text-xs font-semibold text-rose-400"
                  >
                    전체 보기 초기화
                  </button>
                )}
              </div>

              {/* 검색 결과 FAQ 카드 */}
              <div className="space-y-3">
                {filteredFaq.length === 0 ? (
                  <div
                    className={`rounded-xl border p-6 text-center text-xs ${
                      isLight
                        ? "border-slate-200 bg-slate-50 text-slate-500"
                        : "border-slate-800 bg-slate-900/50 text-slate-400"
                    }`}
                  >
                    일치하는 도움말이 없습니다. &apos;Suno&apos;, &apos;얼굴&apos;, &apos;자막&apos;, &apos;슬롯&apos;, &apos;공유&apos;, &apos;단축키&apos; 같은 단어로 검색해 보세요.
                  </div>
                ) : (
                  filteredFaq.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-4 space-y-1.5 ${
                        isLight
                          ? "border-slate-200 bg-slate-50"
                          : "border-slate-800 bg-slate-900/70"
                      }`}
                    >
                      <h3
                        className={`text-sm font-bold ${
                          isLight ? "text-amber-800" : "text-amber-200"
                        }`}
                      >
                        Q. {item.title}
                      </h3>
                      <p
                        className={`text-xs sm:text-[13px] leading-relaxed ${
                          isLight ? "text-slate-700" : "text-slate-200"
                        }`}
                      >
                        {item.answer}
                      </p>
                    </div>
                  ))
                )}
              </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 토스트 메시지 */}
      {toastMsg && (
        <div
          className={`fixed bottom-16 lg:bottom-5 right-4 sm:right-5 z-50 max-w-md rounded-xl border px-4 py-3 text-xs sm:text-sm font-semibold shadow-2xl ${
            isLight
              ? "border-emerald-500 bg-slate-900 text-emerald-200"
              : "border-emerald-400/40 bg-slate-900/95 text-emerald-200"
          }`}
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

function VariableField({
  packId,
  variable,
  value,
  easyMode,
  isLight,
  onChange,
}: {
  packId: string;
  variable: VariableSpec;
  value: string;
  easyMode: boolean;
  isLight: boolean;
  onChange: (val: string) => void;
}) {
  const fieldId = useId();
  if (variable.type === "select") {
    const selectedOpt = (variable.options ?? []).find(
      (opt) => opt.value === value
    );
    return (
      <div className="space-y-1">
        <label
          htmlFor={fieldId}
          className={`block text-xs font-semibold ${
            isLight ? "text-slate-800" : "text-slate-200"
          }`}
        >
          {variable.label}
        </label>
        <select
          id={fieldId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full min-h-[42px] rounded-xl border px-3 py-2 text-xs sm:text-sm focus:border-indigo-500 focus:outline-none ${
            isLight
              ? "border-slate-300 bg-slate-50 text-slate-900"
              : "border-slate-700 bg-slate-950 text-slate-100"
          }`}
        >
          {(variable.options ?? []).map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {!easyMode && selectedOpt && (
          <p
            className={`text-[11px] leading-snug ${
              isLight ? "text-slate-500" : "text-slate-400"
            }`}
          >
            → {selectedOpt.prompt}
          </p>
        )}
      </div>
    );
  }

  if (variable.type === "number") {
    return (
      <div className="space-y-1">
        <label
          htmlFor={fieldId}
          className={`block text-xs font-semibold ${
            isLight ? "text-slate-800" : "text-slate-200"
          }`}
        >
          {variable.label}
        </label>
        <input
          id={fieldId}
          type="number"
          min={variable.min}
          max={variable.max}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full min-h-[42px] rounded-xl border px-3 py-2 text-xs sm:text-sm focus:border-indigo-500 focus:outline-none ${
            isLight
              ? "border-slate-300 bg-slate-50 text-slate-900"
              : "border-slate-700 bg-slate-950 text-slate-100"
          }`}
        />
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={fieldId}
          className={`block text-xs font-semibold ${
            isLight ? "text-slate-800" : "text-slate-200"
          }`}
        >
          {variable.label}
        </label>
        {value.trim().length > 0 && (
          <button
            type="button"
            onClick={() => onChange("")}
            title="입력 내용 지우기"
            className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] transition ${
              isLight
                ? "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            }`}
          >
            <X className="h-3 w-3" />
            <span>지우기</span>
          </button>
        )}
      </div>
      <textarea
          id={fieldId}
        rows={variable.multiline ? 3 : 2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={getVariablePlaceholder(packId, variable.id)}
        className={`w-full rounded-xl border p-3 text-xs sm:text-sm focus:border-indigo-500 focus:outline-none ${
          isLight
            ? "border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400"
            : "border-slate-700 bg-slate-950 text-slate-100 placeholder:text-slate-500"
        }`}
      />
    </div>
  );
}
