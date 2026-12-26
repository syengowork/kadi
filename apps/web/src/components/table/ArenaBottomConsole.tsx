"use client";

import {
  type ActiveCardRequest,
  type Card,
  type MoveValidationResult,
  type PlayerState,
  isJokerCard
} from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { PlayerHand } from "@/components/cards/PlayerHand";
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import {
  KadiAlertIcon,
  KadiBombIcon,
  KadiCheckIcon,
  KadiCloseIcon,
  KadiDeckDrawIcon,
  KadiEmojiIcon,
  KadiPlayIcon,
  KadiSortIcon
} from "@/components/icons/KadiIcons";
import { useArenaViewport } from "@/hooks/useArenaViewport";
import { HAND_SORT_LABELS, type HandSortMode } from "@/lib/hand-sort";

const REACTIONS = ["😂", "🔥", "💀", "👀", "💣", "👏"] as const;

export interface ArenaBottomConsoleProps {
  readonly isIntroPlaying: boolean;
  readonly reducedMotion: boolean;
  readonly localPlayer: PlayerState;
  readonly isLocalTurn: boolean;
  readonly canLocalChooseSuit: boolean;
  readonly canLocalDeclareNow: boolean;
  readonly remainingHandQualifiesKadi: boolean;
  readonly declareKadiOnPlay: boolean;
  readonly pendingBombCount: number;
  readonly activeCardRequest: ActiveCardRequest | null;
  readonly sortedLocalHand: readonly Card[];
  readonly selectedCardIds: readonly string[];
  readonly playableCardIds?: ReadonlySet<string>;
  readonly liveValidation: MoveValidationResult | null;
  readonly errorToast: string | null;
  readonly mustDrawHint: string | null;
  readonly handSortMode: HandSortMode;
  readonly onDeclareKadi: () => void;
  readonly onToggleDeclareKadiOnPlay: () => void;
  readonly onDraw: () => void;
  readonly onPlaySelected: () => void;
  readonly onClearSelection: () => void;
  readonly onCycleHandSort: () => void;
  readonly onSendReaction: (emoji: string) => void;
  readonly onToggleCard: (cardId: string) => void;
}

export function ArenaBottomConsole({
  isIntroPlaying,
  reducedMotion,
  localPlayer,
  isLocalTurn,
  canLocalChooseSuit,
  canLocalDeclareNow,
  remainingHandQualifiesKadi,
  declareKadiOnPlay,
  pendingBombCount,
  sortedLocalHand,
  selectedCardIds,
  playableCardIds,
  liveValidation,
  errorToast,
  mustDrawHint,
  handSortMode,
  onDeclareKadi,
  onToggleDeclareKadiOnPlay,
  onDraw,
  onPlaySelected,
  onClearSelection,
  onCycleHandSort,
  onSendReaction,
  onToggleCard
}: ArenaBottomConsoleProps) {
  const { isCompactLandscape } = useArenaViewport();
  const [emojiTrayOpen, setEmojiTrayOpen] = useState<boolean>(false);

  const handCardSize = isCompactLandscape ? "xs" : "sm";

  const orderedSelectedCards = useMemo(() => {
    if (selectedCardIds.length === 0) return [];
    const byId = new Map<string, Card>(localPlayer.hand.map((c) => [c.id, c]));
    return selectedCardIds
      .map((id) => byId.get(id))
      .filter((c): c is Card => c !== undefined);
  }, [localPlayer.hand, selectedCardIds]);

  const statusLine = useMemo(() => {
    if (errorToast) {
      return { kind: "error" as const, text: errorToast };
    }
    if (isLocalTurn && liveValidation !== null) {
      if (liveValidation.ok) {
        const text = liveValidation.move.wouldWin
          ? "Winning finish ready"
          : liveValidation.move.isBombBlock
            ? "Ace Shield — cancels bomb"
            : liveValidation.move.bombRedirect === "KICKBACK"
              ? "Kickback — redirects bomb"
              : liveValidation.move.bombRedirect === "SELF_JUMP"
                ? "Self-Jump — forwards bomb"
                : liveValidation.move.isJokerRequestDefense
                  ? selectedCardIds.length === 1
                    ? "Joker Defense — strips rank lock"
                    : "2-Joker Defense — opens table color"
                  : liveValidation.move.sequence.kind === "QUESTION_UNANSWERED"
                    ? "Unanswered Question (+1 draw)"
                    : liveValidation.move.sequence.kind.replaceAll("_", " ");
        return { kind: "valid" as const, text };
      }
      return { kind: "error" as const, text: liveValidation.message };
    }
    if (mustDrawHint) {
      return { kind: "hint" as const, text: mustDrawHint };
    }
    return null;
  }, [errorToast, isLocalTurn, liveValidation, mustDrawHint, selectedCardIds.length]);

  return (
    <section
      className={[
        "pointer-events-none relative z-20 flex w-full flex-col items-center transition-all duration-300",
        "pr-[max(0.375rem,env(safe-area-inset-right))] pl-[max(0.375rem,env(safe-area-inset-left))] sm:px-4",
        isCompactLandscape
          ? "pb-[max(0.2rem,env(safe-area-inset-bottom))]"
          : "pb-[max(0.45rem,env(safe-area-inset-bottom))] sm:pb-2",
        isIntroPlaying ? "translate-y-4 opacity-0" : "translate-y-0 opacity-100"
      ].join(" ")}
    >
      {/* Clean Borderless Status Typography (Zero Oval Backgrounds) */}
      <AnimatePresence mode="wait">
        {statusLine && (
          <motion.div
            key={`${statusLine.kind}-${statusLine.text}`}
            role={statusLine.kind === "error" ? "alert" : "status"}
            aria-live="polite"
            initial={reducedMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 4 }}
            className={[
              "mb-0.5 inline-flex max-w-[92vw] items-center gap-1.5 text-center text-[11px] font-bold tracking-wide drop-shadow-[0_2px_6px_rgba(0,0,0,0.98)]",
              statusLine.kind === "error"
                ? "text-rose-300"
                : statusLine.kind === "valid"
                  ? "text-emerald-300"
                  : "text-amber-200"
            ].join(" ")}
          >
            {statusLine.kind === "valid" ? (
              <KadiCheckIcon className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            ) : (
              <KadiAlertIcon
                className={`h-3.5 w-3.5 shrink-0 ${
                  statusLine.kind === "error" ? "text-rose-400" : "text-amber-300"
                }`}
              />
            )}
            <span>{statusLine.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtle Combo Sequence Chips (only when 2+ cards staged — no bulky container) */}
      <AnimatePresence>
        {orderedSelectedCards.length >= 2 && (
          <motion.div
            data-allow-scroll="true"
            initial={reducedMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 4 }}
            className="pointer-events-auto mb-1 flex max-w-[94vw] items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {orderedSelectedCards.map((card, idx) => {
              const accent = isJokerCard(card)
                ? card.jokerColor === "RED"
                  ? "#FF4D8D"
                  : "#38BDF8"
                : SUIT_THEMES[card.suit].accent;
              const label = isJokerCard(card)
                ? `${card.jokerColor === "RED" ? "R" : "B"}★`
                : `${card.rank}${SUIT_THEMES[card.suit].symbol}`;

              return (
                <span key={card.id} className="inline-flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    title={`Remove ${label}`}
                    onClick={() => onToggleCard(card.id)}
                    className="inline-flex items-center gap-1 border-b border-white/25 bg-black/45 px-1.5 py-0.5 font-mono text-[10px] font-black text-white backdrop-blur-xs transition hover:border-rose-400 hover:text-rose-200"
                  >
                    <span style={{ color: accent }}>{label}</span>
                    <KadiCloseIcon className="h-2.5 w-2.5 text-neutral-400" />
                  </button>
                  {idx < orderedSelectedCards.length - 1 && (
                    <span className="text-[10px] text-neutral-400">→</span>
                  )}
                </span>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimalist Low-Profile Action Strip (No Giant Oval Pill) */}
      <div
        className={[
          "pointer-events-auto relative flex max-w-full items-center justify-center gap-1.5 sm:gap-2",
          isCompactLandscape ? "mb-0.5" : "mb-1"
        ].join(" ")}
      >
        {canLocalDeclareNow && (
          <button
            type="button"
            onClick={onDeclareKadi}
            className="animate-pulse whitespace-nowrap rounded-md bg-gradient-to-r from-amber-300 to-amber-500 px-2.5 py-1 text-[11px] font-black text-neutral-950 shadow-lg"
          >
            NIKO KADI!
          </button>
        )}

        {isLocalTurn && remainingHandQualifiesKadi && !localPlayer.hasDeclaredKadi && (
          <button
            type="button"
            onClick={onToggleDeclareKadiOnPlay}
            className={[
              "whitespace-nowrap rounded-md border px-2 py-1 text-[10px] font-extrabold transition sm:text-[11px]",
              declareKadiOnPlay
                ? "border-amber-200 bg-amber-400 text-neutral-950"
                : "border-amber-400/60 bg-black/55 text-amber-200 backdrop-blur-sm"
            ].join(" ")}
          >
            ★ +KADI
          </button>
        )}

        <button
          type="button"
          disabled={!isLocalTurn || canLocalChooseSuit}
          onClick={onDraw}
          className={[
            "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-bold backdrop-blur-sm transition disabled:opacity-35 sm:px-3 sm:py-1.5 sm:text-xs",
            pendingBombCount > 0 && isLocalTurn
              ? "border-rose-400/80 bg-rose-950/75 text-rose-100 hover:bg-rose-900/85"
              : "border-white/15 bg-[#0B0E14]/75 text-neutral-100 hover:border-[#E6C987]/60"
          ].join(" ")}
        >
          {pendingBombCount > 0 ? (
            <>
              <KadiBombIcon className="h-3.5 w-3.5 text-rose-400" />
              +{pendingBombCount}
            </>
          ) : (
            <>
              <KadiDeckDrawIcon className="h-3.5 w-3.5 text-[#E6C987]" />
              Draw
            </>
          )}
        </button>

        <button
          type="button"
          disabled={
            !isLocalTurn ||
            canLocalChooseSuit ||
            selectedCardIds.length === 0 ||
            (liveValidation !== null && !liveValidation.ok)
          }
          onClick={onPlaySelected}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-gradient-to-r from-[#C49A52] to-[#E6C987] px-3 py-1 text-[11px] font-black text-neutral-950 shadow-lg transition hover:brightness-110 disabled:opacity-30 sm:px-4 sm:py-1.5 sm:text-xs"
        >
          <KadiPlayIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          {liveValidation?.ok && liveValidation.move.wouldWin
            ? "WIN"
            : selectedCardIds.length > 0
              ? `Play (${selectedCardIds.length})`
              : "Play"}
        </button>

        {selectedCardIds.length > 0 && (
          <button
            type="button"
            aria-label="Clear selected cards"
            title="Clear selection"
            onClick={onClearSelection}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-white/12 bg-[#0B0E14]/70 text-neutral-300 backdrop-blur-sm transition hover:border-rose-400/60 hover:text-white sm:h-8 sm:w-8"
          >
            <KadiCloseIcon className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          title={`Sort hand: ${HAND_SORT_LABELS[handSortMode]} (S)`}
          aria-label="Cycle hand sort mode"
          onClick={onCycleHandSort}
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-white/12 bg-[#0B0E14]/70 px-2 py-1 text-[10px] font-bold text-neutral-200 backdrop-blur-sm transition hover:border-[#E6C987]/60 sm:py-1.5 sm:text-[11px]"
        >
          <KadiSortIcon className="h-3.5 w-3.5 text-[#E6C987]" />
          <span className="hidden sm:inline">{HAND_SORT_LABELS[handSortMode]}</span>
        </button>

        {/* Single Grouped Emoji Popover Trigger (Desktop & Mobile) */}
        <div className="relative">
          <button
            type="button"
            title="Send reaction"
            aria-label="Open reactions"
            aria-expanded={emojiTrayOpen}
            onClick={() => setEmojiTrayOpen((v) => !v)}
            className={[
              "flex h-7 w-7 items-center justify-center rounded-md border backdrop-blur-sm transition sm:h-8 sm:w-8",
              emojiTrayOpen
                ? "border-[#E6C987] bg-[#C49A52]/25 text-[#E6C987]"
                : "border-white/12 bg-[#0B0E14]/70 text-neutral-200 hover:border-[#E6C987]/60 hover:text-[#E6C987]"
            ].join(" ")}
          >
            <KadiEmojiIcon className="h-4 w-4" />
          </button>

          <AnimatePresence>
            {emojiTrayOpen && (
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 6, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: 6, scale: 0.94 }}
                className="absolute right-0 bottom-full mb-2 flex items-center gap-1 rounded-lg border border-[#C49A52]/45 bg-[#0B0E14]/94 px-2 py-1 shadow-2xl backdrop-blur-md"
              >
                {REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      onSendReaction(emoji);
                      setEmojiTrayOpen(false);
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded text-base transition hover:scale-125 hover:bg-white/10 active:scale-110"
                  >
                    {emoji}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Responsive Interactive Hand Dock */}
      <div data-allow-scroll="true" className="pointer-events-auto w-full max-w-5xl">
        <PlayerHand
          cards={sortedLocalHand}
          selectedCardIds={selectedCardIds}
          size={handCardSize}
          compact={isCompactLandscape}
          disabled={!isLocalTurn || canLocalChooseSuit}
          reducedMotion={reducedMotion}
          playableCardIds={playableCardIds}
          onToggleCard={onToggleCard}
        />
      </div>
    </section>
  );
}