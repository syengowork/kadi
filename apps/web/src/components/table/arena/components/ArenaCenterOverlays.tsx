"use client";

import type {
  Card,
  PublicGameView,
  PublicPlayerView,
  RequestableRank,
  Suit
} from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import { KadiCameraIcon, KadiGaugeIcon } from "@/components/icons/KadiIcons";
import { DirectionDiagnosticHud } from "@/components/table/DirectionDiagnosticHud";
import {
  type ActivityFeedEntry,
  GameActivityFeed
} from "@/components/table/GameActivityFeed";
import { MobileOrientationPrompt } from "@/components/table/MobileOrientationPrompt";
import { SuitRequestPicker } from "@/components/table/SuitRequestPicker";
import type { ArenaCalloutCue } from "@/lib/animation-director";
import type { ReactionBubble } from "../hooks/useArenaPresentation";

export interface ArenaCenterOverlaysProps {
  readonly isIntroPlaying: boolean;
  readonly isCompactLandscape: boolean;
  readonly isUltraCompactLandscape: boolean;
  readonly reducedMotion: boolean;
  readonly showActivityFeed: boolean;
  readonly activityEntries: readonly ActivityFeedEntry[];
  readonly publicView: PublicGameView;
  readonly players: readonly PublicPlayerView[];
  readonly pendingBombCount: number;
  readonly use3DRenderer: boolean;
  readonly highQuality: boolean;
  readonly showLowFpsPrompt: boolean;
  readonly needsManualRotate: boolean;
  readonly targetOrientation: "LANDSCAPE" | "PORTRAIT" | null;
  readonly inspectCamera: boolean;
  readonly showDirectionDebug: boolean;
  readonly callout: ArenaCalloutCue | null;
  readonly canLocalChooseSuit: boolean;
  readonly allowRankRequest: boolean;
  readonly draftRequestSuit: Suit;
  readonly requestableHandCards: readonly (Card & {
    readonly rank: RequestableRank;
    readonly suit: Suit;
  })[];
  readonly reactions: readonly ReactionBubble[];
  readonly onEnableLowFx: () => void;
  readonly onDismissLowFps: () => void;
  readonly onSwitchOrientationAuto: () => void;
  readonly onDismissRotatePrompt: () => void;
  readonly onLockCamera: () => void;
  readonly onSelectDraftSuit: (suit: Suit) => void;
  readonly onSubmitSuitRequest: (
    suit: Suit,
    rank?: RequestableRank | null
  ) => void;
}

/**
 * Shared center-stage overlay stack for Solo & Online arenas:
 * live activity feed, low-FPS prompt, rotation guidance, orbit-lock chip,
 * top-center pinned callout plaque (zero collision with bomb/hologram),
 * direction diagnostics, suit picker, and floating reactions.
 */
export function ArenaCenterOverlays({
  isIntroPlaying,
  isCompactLandscape,
  isUltraCompactLandscape,
  reducedMotion,
  showActivityFeed,
  activityEntries,
  publicView,
  players,
  pendingBombCount,
  use3DRenderer,
  highQuality,
  showLowFpsPrompt,
  needsManualRotate,
  targetOrientation,
  inspectCamera,
  showDirectionDebug,
  callout,
  canLocalChooseSuit,
  allowRankRequest,
  draftRequestSuit,
  requestableHandCards,
  reactions,
  onEnableLowFx,
  onDismissLowFps,
  onSwitchOrientationAuto,
  onDismissRotatePrompt,
  onLockCamera,
  onSelectDraftSuit,
  onSubmitSuitRequest
}: ArenaCenterOverlaysProps) {
  return (
    <div
      className={[
        "pointer-events-none relative z-20 flex flex-1 flex-col items-center justify-start",
        isCompactLandscape ? "gap-1 px-2" : "gap-1.5 px-3 md:px-4"
      ].join(" ")}
    >
      {!isIntroPlaying && (
        <GameActivityFeed
          entries={activityEntries}
          open={showActivityFeed}
          pendingBombCount={pendingBombCount}
          activeCardRequest={publicView.activeCardRequest}
          openColor={publicView.openColor}
          activeSuit={publicView.activeSuit}
          reducedMotion={reducedMotion}
          compact={isCompactLandscape}
          ultraCompact={isUltraCompactLandscape}
        />
      )}

      {/* Top-Center Pinned Callout Plaque (Sits cleanly in the open corridor between top-left squad & top-right controls) */}
      <div
        className={[
          "pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4",
          isCompactLandscape
            ? "top-[max(0.32rem,env(safe-area-inset-top))]"
            : "top-[max(0.55rem,env(safe-area-inset-top))] md:top-3.5"
        ].join(" ")}
      >
        <AnimatePresence mode="wait">
          {!isIntroPlaying && callout && (
            <motion.div
              key={callout.id}
              role="status"
              aria-live="polite"
              initial={reducedMotion ? false : { opacity: 0, scale: 0.94, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, scale: 0.96, y: -6 }}
              transition={{ duration: 0.16 }}
              className={[
                "flex max-w-[min(52vw,290px)] flex-col items-center rounded-lg border bg-[#080C14]/92 px-3 py-1 text-center shadow-[0_8px_24px_rgba(0,0,0,0.8)] sm:max-w-sm sm:px-4 sm:py-1.5",
                callout.tone === "crimson"
                  ? "border-rose-500/60 border-t-2 border-t-rose-400"
                  : callout.tone === "cyan"
                    ? "border-sky-400/55 border-t-2 border-t-sky-300"
                    : callout.tone === "emerald"
                      ? "border-emerald-400/55 border-t-2 border-t-emerald-300"
                      : "border-[#C49A52]/65 border-t-2 border-t-[#E6C987]"
              ].join(" ")}
            >
              <span
                className={[
                  "truncate text-xs font-black tracking-[0.16em] uppercase sm:text-sm",
                  callout.tone === "crimson"
                    ? "text-rose-300"
                    : callout.tone === "cyan"
                      ? "text-sky-200"
                      : callout.tone === "emerald"
                        ? "text-emerald-200"
                        : "text-[#F5D68E]"
                ].join(" ")}
              >
                {callout.title}
              </span>
              {callout.subtitle && (
                <span className="truncate text-[10px] font-semibold text-neutral-200 sm:text-[11px]">
                  {callout.subtitle}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Player-Choice Low-FPS Advisory Banner (Zero mobile blur overhead) */}
      <AnimatePresence>
        {!isIntroPlaying && use3DRenderer && highQuality && showLowFpsPrompt && (
          <motion.div
            role="status"
            initial={reducedMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
            className="pointer-events-auto flex max-w-[92vw] flex-wrap items-center justify-center gap-2 rounded-lg border border-amber-400/55 bg-[#0B0E16]/95 px-3 py-1.5 text-[11px] shadow-2xl"
          >
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
              <KadiGaugeIcon className="h-3.5 w-3.5 text-amber-300" />
              Low FPS on High Graphics.
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onEnableLowFx}
                className="rounded bg-[#C49A52] px-2 py-0.5 text-[10px] font-black text-neutral-950 transition hover:bg-[#E6C987]"
              >
                Low-FX
              </button>
              <button
                type="button"
                onClick={onDismissLowFps}
                className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-neutral-200 transition hover:border-[#E6C987] hover:text-white"
              >
                Keep High
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Non-Blocking Mobile Rotation Prompt */}
      <MobileOrientationPrompt
        open={!isIntroPlaying && needsManualRotate}
        targetOrientation={targetOrientation}
        reducedMotion={reducedMotion}
        onSwitchToAuto={onSwitchOrientationAuto}
        onDismiss={onDismissRotatePrompt}
      />

      {/* Quick 1-Tap Re-Lock Control when Orbit Inspect Camera is active */}
      {use3DRenderer && inspectCamera && !isIntroPlaying && (
        <button
          type="button"
          onClick={onLockCamera}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-emerald-400/60 bg-emerald-950/92 px-2.5 py-1 text-[10px] font-bold text-emerald-200 shadow-lg transition hover:bg-emerald-900"
        >
          <KadiCameraIcon className="h-3.5 w-3.5" />
          Orbit Active · Lock
        </button>
      )}

      {showDirectionDebug && (
        <DirectionDiagnosticHud
          players={players}
          currentPlayerId={publicView.currentPlayerId}
          direction={publicView.direction}
        />
      )}

      <SuitRequestPicker
        open={canLocalChooseSuit}
        allowRankRequest={allowRankRequest}
        draftSuit={draftRequestSuit}
        requestableHandCards={requestableHandCards}
        reducedMotion={reducedMotion}
        onSelectDraftSuit={onSelectDraftSuit}
        onSubmitRequest={onSubmitSuitRequest}
      />

      {/* Floating Live Reaction Stream */}
      <div className="pointer-events-none absolute right-[max(0.75rem,env(safe-area-inset-right))] bottom-1 flex flex-col items-end gap-1 md:right-5">
        <AnimatePresence>
          {reactions.map((r) => (
            <motion.div
              key={r.id}
              initial={reducedMotion ? false : { opacity: 0, y: 14, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -18, scale: 1.05 }}
              className="flex items-center gap-1.5 rounded-full border border-white/12 bg-[#080C14]/88 px-2.5 py-0.5 shadow-lg"
            >
              <span className="text-[10px] font-extrabold text-neutral-100">
                {r.playerName}
              </span>
              <span className="text-lg leading-none">{r.emoji}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}