"use client";

import React from "react";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  ExternalLink,
  Music,
  Sparkles,
  Video,
  X,
} from "lucide-react";
import {
  type AiLauncherTarget,
  PRIMARY_LLM_LAUNCHERS,
} from "@/lib/studio-enhancements";

export interface PostCopyGuideModalProps {
  open: boolean;
  packId: string;
  packShortName: string;
  autoPopupDisabled: boolean;
  generatorLaunchers: AiLauncherTarget[];
  isLight: boolean;
  onClose: () => void;
  onToggleAutoPopupDisabled: (disabled: boolean) => void;
  onOpenLlm: (label: string, url: string) => void;
  onPasteAiAnswerNow: () => Promise<void>;
}

/**
 * 🎬 주문서 복사 직후(또는 언제든 버튼 클릭 시) 뜨는 '생초보용 화면 모형 따라하기 안내창'
 * - 왜 ChatGPT에서 바로 소리/영상이 안 나오는지 1줄로 안심시키고,
 * - ChatGPT 화면 모형 → 우리 프로그램 조각내기 → Suno / Veo·Kling 어느 칸에 넣는지 그림으로 보여줍니다.
 */
export default function PostCopyGuideModal({
  open,
  packId,
  packShortName,
  autoPopupDisabled,
  generatorLaunchers,
  isLight,
  onClose,
  onToggleAutoPopupDisabled,
  onOpenLlm,
  onPasteAiAnswerNow,
}: PostCopyGuideModalProps) {
  if (!open) return null;

  const isTextOnly = packId === "slogan" || packId === "naming";
  const isMusic = packId === "music";
  const isAppWeb = packId === "app_web" || packId === "genrank_contest";
  const isVideoOrAll =
    packId === "shortform" ||
    packId === "music_video" ||
    packId === "brand_campaign";

  const boxCls = isLight
    ? "rounded-2xl border border-slate-200 bg-slate-50 p-4"
    : "rounded-2xl border border-slate-800 bg-slate-950/85 p-4";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="주문서 복사 후 따라하기 그림 안내"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-3xl max-h-[90vh] rounded-3xl border-2 shadow-2xl flex flex-col overflow-hidden ${
          isLight
            ? "border-emerald-400 bg-white text-slate-900"
            : "border-emerald-400/50 bg-[#0d1425] text-slate-100"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 상단 헤더 */}
        <div
          className={`flex items-center justify-between border-b px-5 py-4 ${
            isLight
              ? "border-emerald-100 bg-emerald-50/70"
              : "border-slate-800 bg-emerald-950/25"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-6 w-6 text-emerald-500 shrink-0" />
            <div>
              <h2 className="text-sm sm:text-base font-black">
                ✅ AI 주문서가 복사됐어요! 이제 이 그림대로만 따라 하세요
              </h2>
              <p
                className={`text-xs ${
                  isLight ? "text-slate-600" : "text-slate-300"
                }`}
              >
                [{packShortName}] 결과물을 실제로 얻는 가장 쉬운 순서입니다
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`rounded-xl p-1.5 ${
              isLight
                ? "text-slate-500 hover:bg-slate-200"
                : "text-slate-400 hover:bg-slate-800 hover:text-white"
            }`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 본문 그림 안내 */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          {/* 쉬운 단어 1줄 안심 배너 */}
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
              isLight
                ? "border-amber-300 bg-amber-50 text-amber-950"
                : "border-amber-400/30 bg-amber-950/25 text-amber-100"
            }`}
          >
            💡 <strong>기억할 딱 한 가지!</strong> ChatGPT·Claude는{" "}
            <strong>&apos;대본과 가사를 써주는 작가님&apos;</strong>이에요. 먼저 작가님에게 글을 받은 뒤,{" "}
            {isTextOnly
              ? "마음에 드는 문구를 바로 골라 쓰시면 끝납니다!"
              : isMusic
                ? "노래 부르는 사이트(Suno)에 넣으면 진짜 노래(.mp3)가 나옵니다!"
                : isAppWeb
                  ? "코딩 프로그램에 넣으면 실제 웹사이트·앱 코드가 만들어집니다!"
                  : "영상 찍어주는 사이트(Veo·Kling)에 넣으면 진짜 영상(.mp4)이 나옵니다!"}
          </div>

          {/* STEP 1: 작가 AI(ChatGPT/Claude) 화면 모형 */}
          <div className={boxCls}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="text-xs sm:text-sm font-black text-emerald-500">
                1단계. 글 써주는 AI(ChatGPT 또는 Claude) 창에 붙여넣기
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PRIMARY_LLM_LAUNCHERS.map((ai) => (
                  <button
                    key={ai.id}
                    type="button"
                    onClick={() => onOpenLlm(ai.label, ai.url)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                      isLight
                        ? "border-indigo-300 bg-white text-indigo-700 hover:bg-indigo-50"
                        : "border-indigo-400/40 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25"
                    }`}
                  >
                    <span>{ai.label}</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                ))}
              </div>
            </div>

            {/* ChatGPT 채팅창 시각 모형 */}
            <div
              className={`rounded-xl border-2 border-dashed p-3 text-xs space-y-2 ${
                isLight
                  ? "border-slate-300 bg-white"
                  : "border-slate-700 bg-slate-900"
              }`}
            >
              <div className="opacity-70 text-[11px]">
                [ChatGPT / Claude 화면 예시]
              </div>
              <div
                className={`rounded-lg border px-3 py-2.5 flex items-center justify-between ${
                  isLight
                    ? "border-emerald-400 bg-emerald-50 text-emerald-950"
                    : "border-emerald-400/50 bg-emerald-950/30 text-emerald-100"
                }`}
              >
                <span className="font-bold">
                  👉 채팅 입력칸 클릭 → 붙여넣기(Ctrl + V) → 엔터(전송)!
                </span>
                <span className="rounded-md bg-emerald-500 px-2 py-0.5 text-[11px] font-black text-slate-950">
                  전송 ↑
                </span>
              </div>
              {!isTextOnly && (
                <div
                  className={`text-[11px] pt-1 ${
                    isLight ? "text-slate-600" : "text-slate-300"
                  }`}
                >
                  • AI가 영어와 한글이 섞인 긴 글을 쫙 써줄 거예요. (영어는 읽을 필요 없습니다!)
                  <br />• 글 작성이 멈추면 AI 답변 맨 아래에 있는 작은{" "}
                  <strong>[📋 복사 아이콘]</strong>을 눌러 답변 전체를 복사하세요.
                </div>
              )}
            </div>
          </div>

          {/* STEP 2 & 3 분기: 글자 전용 vs 노래 vs 영상 vs 앱 */}
          {isTextOnly && (
            <div
              className={`rounded-2xl border-2 p-4 text-xs sm:text-sm space-y-1.5 ${
                isLight
                  ? "border-emerald-400 bg-emerald-50 text-emerald-950"
                  : "border-emerald-400/50 bg-emerald-950/25 text-emerald-100"
              }`}
            >
              <div className="font-black text-sm">
                🎉 2단계. 그게 끝입니다! 마음에 드는 이름·문구를 골라 쓰세요!
              </div>
              <p className="text-xs opacity-90 leading-relaxed">
                이름과 광고 문구는 다른 제작 사이트로 갈 필요가 없습니다. AI가 추천해 준 후보 중에서 가장 마음에 드는 것을 골라 바로 사용하세요!
              </p>
            </div>
          )}

          {isMusic && (
            <>
              {/* STEP 2: 이 프로그램으로 돌아와서 조각내기 */}
              <div className={boxCls}>
                <div className="text-xs sm:text-sm font-black text-indigo-400 mb-2">
                  2단계. 복사한 AI 답변을 이 프로그램에 꽂아 &apos;분위기&apos;와 &apos;가사&apos; 두 조각으로 나누기
                </div>
                <p
                  className={`text-xs mb-3 ${
                    isLight ? "text-slate-600" : "text-slate-300"
                  }`}
                >
                  ChatGPT 답변을 복사해 오셨다면 아래 초록 버튼만 누르세요! 자동으로 가위처럼 잘라 드립니다.
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    onClose();
                    await onPasteAiAnswerNow();
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 shadow-md hover:bg-emerald-400 transition"
                >
                  <ClipboardPaste className="h-4 w-4" />
                  <span>복사해 온 AI 답변 여기에 바로 꽂고 자르기! →</span>
                </button>
              </div>

              {/* STEP 3: Suno 사이트 실제 화면 모형 */}
              <div className={boxCls}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="text-xs sm:text-sm font-black text-fuchsia-400 flex items-center gap-1.5">
                    <Music className="h-4 w-4" />
                    <span>3단계. 노래 사이트(Suno) 화면의 이 칸에 각각 붙여넣기!</span>
                  </div>
                  {generatorLaunchers.map((gen) => (
                    <a
                      key={gen.id}
                      href={gen.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-fuchsia-600 px-3 py-1 text-xs font-bold text-white hover:bg-fuchsia-500"
                    >
                      <span>{gen.label}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>

                {/* Suno 입력 화면 모형 그림 */}
                <div
                  className={`rounded-xl border-2 p-3.5 space-y-2.5 text-xs ${
                    isLight
                      ? "border-fuchsia-200 bg-white"
                      : "border-fuchsia-500/30 bg-slate-900"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] opacity-70">
                      [Suno 사이트 왼쪽 메뉴 그림]
                    </span>
                    <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-black text-slate-950">
                      ① 맨 위 [Custom] 스위치 꼭 켜기!
                    </span>
                  </div>

                  <div
                    className={`rounded-lg border p-2.5 ${
                      isLight
                        ? "border-fuchsia-300 bg-fuchsia-50"
                        : "border-fuchsia-400/40 bg-fuchsia-950/25"
                    }`}
                  >
                    <div className="font-bold text-[11px] opacity-80">
                      Lyrics (가사 적는 큰 칸)
                    </div>
                    <div className="font-extrabold mt-0.5">
                      👈 우리 프로그램의 [② 가사 복사] 버튼 누르고 여기에 붙여넣기!
                    </div>
                  </div>

                  <div
                    className={`rounded-lg border p-2.5 ${
                      isLight
                        ? "border-indigo-300 bg-indigo-50"
                        : "border-indigo-400/40 bg-indigo-950/25"
                    }`}
                  >
                    <div className="font-bold text-[11px] opacity-80">
                      Style of Music (노래 분위기 적는 영어 칸)
                    </div>
                    <div className="font-extrabold mt-0.5">
                      👈 우리 프로그램의 [① 노래 분위기(Style) 복사] 누르고 여기에 붙여넣기!
                    </div>
                  </div>

                  <div className="rounded-lg bg-gradient-to-r from-amber-400 to-orange-400 py-2 text-center font-black text-slate-950">
                    ④ 주황색 [ Create (노래 만들기) ] 누르면 1분 뒤 진짜 노래 완성! 🎵
                  </div>
                </div>
              </div>
            </>
          )}

          {isVideoOrAll && (
            <>
              {/* STEP 2: 이 프로그램으로 돌아와서 장면별로 자르기 */}
              <div className={boxCls}>
                <div className="text-xs sm:text-sm font-black text-indigo-400 mb-2">
                  2단계. 복사한 AI 답변을 이 프로그램에 꽂아 &apos;1번 장면, 2번 장면...&apos;으로 자르기
                </div>
                <p
                  className={`text-xs mb-3 ${
                    isLight ? "text-slate-600" : "text-slate-300"
                  }`}
                >
                  ChatGPT가 써준 긴 대본을 한 번에 다 넣으면 영상이 안 만들어져요. 아래 버튼을 누르면 1번 장면, 2번 장면씩 딱딱 잘라 드립니다!
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    onClose();
                    await onPasteAiAnswerNow();
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 shadow-md hover:bg-emerald-400 transition"
                >
                  <ClipboardPaste className="h-4 w-4" />
                  <span>복사해 온 AI 답변 바로 꽂고 장면별로 자르기! →</span>
                </button>
              </div>

              {/* STEP 3: 영상 사이트(Veo / Kling) 실제 화면 모형 */}
              <div className={boxCls}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="text-xs sm:text-sm font-black text-sky-400 flex items-center gap-1.5">
                    <Video className="h-4 w-4" />
                    <span>3단계. 영상 만드는 사이트(Veo · Kling 등)에 한 장면씩 넣기!</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {generatorLaunchers.map((gen) => (
                      <a
                        key={gen.id}
                        href={gen.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-sky-500"
                      >
                        <span>{gen.label}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                </div>

                <div
                  className={`rounded-xl border-2 p-3.5 space-y-2.5 text-xs ${
                    isLight
                      ? "border-sky-200 bg-white"
                      : "border-sky-500/30 bg-slate-900"
                  }`}
                >
                  <div className="text-[11px] opacity-70">
                    [영상 제작 사이트 (Google Flow / Kling / Runway) 화면 그림]
                  </div>
                  <div
                    className={`rounded-lg border p-2.5 ${
                      isLight
                        ? "border-sky-300 bg-sky-50"
                        : "border-sky-400/40 bg-sky-950/25"
                    }`}
                  >
                    <div className="font-bold text-[11px] opacity-80">
                      Prompt (어떤 영상을 찍을지 적는 칸)
                    </div>
                    <div className="font-extrabold mt-0.5">
                      👈 우리 프로그램의 [1번 장면 복사하고 다음으로 →] 누르고 여기에 붙여넣기!
                    </div>
                  </div>
                  <div className="rounded-lg bg-sky-500 py-2 text-center font-black text-slate-950">
                    [ Generate / 만들기 ] 클릭 → 1번, 2번, 3번 영상 클립(.mp4) 차례대로 생성! 🎬
                  </div>
                  <div className="text-[11px] opacity-85">
                    💡 한글 자막은 AI 영상 안에 직접 넣으면 글자가 깨져서 일부러 빼 두었습니다. 대신 상단 <strong>[.srt 자막 파일 받기]</strong>를 눌러 무료 편집앱(캡컷 등)에 올리면 자막이 한 번에 입혀집니다!
                  </div>
                </div>
              </div>
            </>
          )}

          {isAppWeb && (
            <div className={boxCls}>
              <div className="text-xs sm:text-sm font-black text-indigo-400 mb-1.5">
                2단계. 코딩 AI(Cursor · Claude Code) 또는 ChatGPT가 만든 코드 실행하기
              </div>
              <p
                className={`text-xs leading-relaxed ${
                  isLight ? "text-slate-600" : "text-slate-300"
                }`}
              >
                코딩 프로그램(Cursor, Claude Code 등)에 붙여넣으면 파일 생성부터 테스트까지 알아서 끝내 줍니다. 일반 ChatGPT에서 작업 중이라면 출력된 코드 블록을 순서대로 복사해 프로젝트에 붙여넣으세요.
              </p>
            </div>
          )}
        </div>

        {/* 하단 닫기 & 자동 팝업 설정 바 */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5 ${
            isLight
              ? "border-slate-200 bg-slate-50"
              : "border-slate-800 bg-slate-950"
          }`}
        >
          <label className="flex items-center gap-2 cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={autoPopupDisabled}
              onChange={(e) => onToggleAutoPopupDisabled(e.target.checked)}
              className="h-4 w-4 accent-emerald-500"
            />
            <span className={isLight ? "text-slate-600" : "text-slate-400"}>
              익숙해졌어요! 다음부터는 복사할 때 이 안내창 자동으로 안 띄우기
            </span>
          </label>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 text-xs sm:text-sm font-black text-slate-950 hover:bg-emerald-400 transition"
          >
            <Sparkles className="h-4 w-4" />
            <span>이해했어요! 닫기</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
