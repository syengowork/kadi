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
 * borderless callouts, direction diagnostics, suit picker, and floating reactions.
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

      {/* Player-Choice Low-FPS Advisory Banner */}
      <AnimatePresence>
        {!isIntroPlaying && use3DRenderer && highQuality && showLowFpsPrompt && (
          <motion.div
            role="status"
            initial={reducedMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
            className="pointer-events-auto flex max-w-[92vw] flex-wrap items-center justify-center gap-2 rounded-lg border border-amber-400/50 bg-[#0E1219]/92 px-3 py-1.5 text-[11px] shadow-2xl backdrop-blur-md"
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
                className="rounded border border-white/15 bg-black/45 px-2 py-0.5 text-[10px] font-bold text-neutral-200 transition hover:border-[#E6C987] hover:text-white"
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
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-emerald-400/55 bg-emerald-950/80 px-2.5 py-1 text-[10px] font-bold text-emerald-200 shadow-lg backdrop-blur-sm transition hover:bg-emerald-900"
        >
          <KadiCameraIcon className="h-3.5 w-3.5" />
          Orbit Active · Lock
        </button>
      )}

      {/* Clean Borderless Cinematic Callout Typography */}
      <AnimatePresence>
        {!isIntroPlaying && callout && (
          <motion.div
            key={callout.id}
            initial={reducedMotion ? false : { opacity: 0, scale: 0.92, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.18 }}
            className="flex max-w-[90vw] flex-col items-center text-center drop-shadow-[0_3px_10px_rgba(0,0,0,0.98)]"
          >
            <span
              className={[
                "text-sm font-black tracking-[0.16em] uppercase md:text-base",
                callout.tone === "crimson"
                  ? "text-rose-400"
                  : callout.tone === "cyan"
                    ? "text-sky-300"
                    : callout.tone === "emerald"
                      ? "text-emerald-300"
                      : "text-[#F5D68E]"
              ].join(" ")}
            >
              {callout.title}
            </span>
            {callout.subtitle && (
              <span className="text-[11px] font-semibold text-white/90">
                {callout.subtitle}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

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
              initial={reducedMotion ? false : { opacity: 0, y: 14, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -20, scale: 1.08 }}
              className="flex items-center gap-1.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
            >
              <span className="text-[10px] font-extrabold text-neutral-200">
                {r.playerName}
              </span>
              <span className="text-xl leading-none">{r.emoji}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}