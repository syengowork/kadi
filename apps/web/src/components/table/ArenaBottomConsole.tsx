"use client";

import {
  type ActiveCardRequest,
  type Card,
  type MoveValidationResult,
  type PlayerState,
  isJokerCard
} from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Flame,
  Play,
  X
} from "lucide-react";
import { useMemo } from "react";
import { PlayerHand } from "@/components/cards/PlayerHand";
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import {
  CHARACTER_SKINS,
  type CharacterSkinId
} from "@/components/characters/character-skins";
import { useArenaViewport } from "@/hooks/useArenaViewport";
import { HAND_SORT_LABELS, type HandSortMode } from "@/lib/hand-sort";

const REACTIONS = ["😂", "🔥", "💀", "👀", "💣", "👏"] as const;

export interface ArenaBottomConsoleProps {
  readonly isIntroPlaying: boolean;
  readonly reducedMotion: boolean;
  readonly localSkinId: CharacterSkinId;
  readonly localPlayer: PlayerState;
  readonly currentPlayerName: string;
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
  readonly onOpenSettings: () => void;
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
  localSkinId,
  localPlayer,
  currentPlayerName,
  isLocalTurn,
  canLocalChooseSuit,
  canLocalDeclareNow,
  remainingHandQualifiesKadi,
  declareKadiOnPlay,
  pendingBombCount,
  activeCardRequest,
  sortedLocalHand,
  selectedCardIds,
  playableCardIds,
  liveValidation,
  errorToast,
  mustDrawHint,
  handSortMode,
  onOpenSettings,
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

  const localSkin = CHARACTER_SKINS[localSkinId];
  const lockSymbol =
    activeCardRequest !== null ? SUIT_THEMES[activeCardRequest.suit].symbol : "";
  const handCardSize = isCompactLandscape ? "xs" : "sm";

  const orderedSelectedCards = useMemo(() => {
    if (selectedCardIds.length === 0) return [];
    const byId = new Map<string, Card>(localPlayer.hand.map((c) => [c.id, c]));
    return selectedCardIds
      .map((id) => byId.get(id))
      .filter((c): c is Card => c !== undefined);
  }, [localPlayer.hand, selectedCardIds]);

  const compactTurnLabel = isLocalTurn
    ? pendingBombCount > 0
      ? `BOMB +${pendingBombCount}`
      : activeCardRequest !== null
        ? `LOCK ${activeCardRequest.rank}${lockSymbol}`
        : localPlayer.isCardless
          ? "CARDLESS"
          : "YOUR TURN"
    : `${currentPlayerName.slice(0, 10).toUpperCase()}'S TURN`;

  const fullTurnLabel = isLocalTurn
    ? pendingBombCount > 0
      ? `BOMB +${pendingBombCount} · DEFEND OR DRAW`
      : activeCardRequest !== null
        ? `LOCKED ${activeCardRequest.rank}${lockSymbol} · PLAY OR COUNTER`
        : localPlayer.isCardless
          ? "CARDLESS · DRAW 1"
          : "YOUR TURN"
    : `${currentPlayerName.toUpperCase()}'S TURN`;

  return (
    <section
      className={[
        "pointer-events-none relative z-20 flex w-full flex-col items-center transition-all duration-300",
        "pr-[max(0.375rem,env(safe-area-inset-right))] pl-[max(0.375rem,env(safe-area-inset-left))] sm:px-4",
        isCompactLandscape
          ? "pb-[max(0.25rem,env(safe-area-inset-bottom))]"
          : "pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-2.5",
        isIntroPlaying ? "translate-y-4 opacity-0" : "translate-y-0 opacity-100"
      ].join(" ")}
    >
      {/* Inline Move Explanation / Must-Draw Guidance / Error Toast */}
      <AnimatePresence mode="wait">
        {errorToast ? (
          <motion.div
            key="err-toast"
            role="alert"
            initial={reducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 6 }}
            className="mb-1 inline-flex max-w-[94vw] items-center gap-1.5 rounded-xl border border-rose-500/65 bg-rose-950/92 px-3 py-1 text-center text-[10px] font-semibold text-rose-100 shadow-lg backdrop-blur-md sm:mb-1.5 sm:gap-2 sm:px-3.5 sm:py-1.5 sm:text-[11px]"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span>{errorToast}</span>
          </motion.div>
        ) : isLocalTurn && liveValidation !== null ? (
          <motion.div
            key={liveValidation.ok ? "valid-move" : `invalid-${liveValidation.code}`}
            role="status"
            aria-live="polite"
            initial={reducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 6 }}
            className={[
              "mb-1 inline-flex max-w-[94vw] items-center gap-1.5 rounded-xl border px-3 py-1 text-center text-[10px] font-semibold shadow-lg backdrop-blur-md sm:mb-1.5 sm:max-w-xl sm:gap-2 sm:px-3.5 sm:py-1.5 sm:text-[11px]",
              liveValidation.ok
                ? "border-emerald-400/55 bg-emerald-950/88 text-emerald-100"
                : "border-rose-400/60 bg-rose-950/90 text-rose-100"
            ].join(" ")}
          >
            {liveValidation.ok ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>
                  {liveValidation.move.wouldWin
                    ? "Winning finish ready — press Play or Enter!"
                    : liveValidation.move.isBombBlock
                      ? "Valid Ace Shield — cancels active bomb"
                      : liveValidation.move.bombRedirect === "KICKBACK"
                        ? "Valid Kickback — redirects active bomb backward"
                        : liveValidation.move.bombRedirect === "SELF_JUMP"
                          ? "Valid Self-Jump — forwards active bomb to next player"
                          : liveValidation.move.isJokerRequestDefense
                            ? selectedCardIds.length === 1
                              ? "Valid Joker Defense — strips rank lock, keeps suit"
                              : "Valid 2-Joker Defense — opens table to last Joker color"
                            : liveValidation.move.sequence.kind === "QUESTION_UNANSWERED"
                              ? "Valid Unanswered Question (you will draw 1 penalty card)"
                              : `Valid ${liveValidation.move.sequence.kind.replaceAll("_", " ")}`}
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                <span>{liveValidation.message}</span>
              </>
            )}
          </motion.div>
        ) : mustDrawHint !== null ? (
          <motion.div
            key="must-draw-hint"
            role="status"
            aria-live="polite"
            initial={reducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 6 }}
            className="mb-1 inline-flex max-w-[94vw] items-center gap-2 rounded-xl border border-amber-400/50 bg-[#17191C]/90 px-3 py-1 text-center text-[10px] font-semibold text-amber-200 shadow-lg backdrop-blur-md sm:mb-1.5 sm:px-3.5 sm:py-1.5 sm:text-[11px]"
          >
            <span>{mustDrawHint}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Selected Combo Stack Tray */}
      <AnimatePresence>
        {orderedSelectedCards.length >= 2 && (
          <motion.div
            data-allow-scroll="true"
            initial={reducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 6 }}
            className={[
              "pointer-events-auto mb-1 flex max-w-[96vw] items-center gap-1 rounded-xl border border-[#C49A52]/40 bg-[#0E1218]/92 px-2.5 py-1 shadow-xl backdrop-blur-md sm:mb-1.5 sm:max-w-4xl",
              isCompactLandscape
                ? "flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                : "flex-wrap justify-center"
            ].join(" ")}
          >
            <span className="mr-1 shrink-0 text-[9px] font-extrabold uppercase tracking-widest text-[#E6C987]">
              Stack:
            </span>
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
                    title={`Remove ${label} from stack`}
                    onClick={() => onToggleCard(card.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#171C25] px-2 py-0.5 font-mono text-[11px] font-black text-white transition hover:border-rose-400/70 hover:bg-rose-950/50"
                  >
                    <span className="text-[9px] text-amber-300">{idx + 1}.</span>
                    <span style={{ color: accent }}>{label}</span>
                    <X className="h-3 w-3 text-neutral-400" />
                  </button>
                  {idx < orderedSelectedCards.length - 1 && (
                    <span className="text-[10px] text-neutral-500">→</span>
                  )}
                </span>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Contextual Action Bar */}
      <div
        className={[
          "pointer-events-auto flex max-w-full flex-wrap items-center justify-center rounded-2xl border border-[#C49A52]/30 bg-[#12151B]/88 shadow-2xl backdrop-blur-md",
          isCompactLandscape
            ? "mb-0.5 gap-1 px-2 py-1"
            : "mb-1 gap-1.5 px-2.5 py-1.5 sm:mb-1.5 sm:gap-2 sm:px-3.5 sm:py-2"
        ].join(" ")}
      >
        <button
          type="button"
          title={`Your skin: ${localSkin.name} — tap to change`}
          onClick={onOpenSettings}
          className="hidden items-center gap-1.5 rounded-xl border px-2 py-1 text-[10px] font-bold transition hover:brightness-110 md:inline-flex"
          style={{
            backgroundColor: localSkin.swatchPrimary,
            borderColor: `${localSkin.swatchAccent}88`,
            color: localSkin.swatchAccent
          }}
        >
          <span className="text-xs">{localSkin.badgeGlyph}</span>
          <span className="text-white">{localSkin.name.split(" ")[0]}</span>
        </button>

        <span
          className={[
            "whitespace-nowrap rounded-lg px-2 py-1 text-[10px] font-black tracking-wider sm:px-2.5 sm:text-[11px]",
            isLocalTurn
              ? "bg-emerald-400/20 text-emerald-300"
              : "bg-neutral-800 text-neutral-400"
          ].join(" ")}
        >
          <span className="sm:hidden">{compactTurnLabel}</span>
          <span className="hidden sm:inline">{fullTurnLabel}</span>
        </span>

        {localPlayer.hasDeclaredKadi && (
          <span className="whitespace-nowrap rounded-lg bg-amber-400 px-2 py-1 text-[10px] font-black text-neutral-950 sm:px-2.5 sm:text-[11px]">
            NIKO KADI!
          </span>
        )}

        {canLocalDeclareNow && (
          <button
            type="button"
            onClick={onDeclareKadi}
            className="animate-pulse whitespace-nowrap rounded-xl bg-gradient-to-r from-amber-300 to-amber-500 px-2.5 py-1 text-[11px] font-black text-neutral-950 shadow-lg sm:px-3.5 sm:py-1.5 sm:text-xs"
          >
            CALL NIKO KADI!
            <span className="hidden sm:inline"> (K)</span>
          </button>
        )}

        {isLocalTurn && remainingHandQualifiesKadi && !localPlayer.hasDeclaredKadi && (
          <button
            type="button"
            onClick={onToggleDeclareKadiOnPlay}
            className={[
              "whitespace-nowrap rounded-xl border px-2.5 py-1 text-[11px] font-extrabold transition sm:px-3 sm:py-1.5 sm:text-xs",
              declareKadiOnPlay
                ? "border-amber-200 bg-amber-400 text-neutral-950"
                : "border-amber-400/60 bg-amber-400/15 text-amber-200"
            ].join(" ")}
          >
            ★ Play + Niko Kadi
          </button>
        )}

        <button
          type="button"
          disabled={!isLocalTurn || canLocalChooseSuit}
          onClick={onDraw}
          className={[
            "inline-flex items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-35 sm:gap-1.5 sm:px-3.5 sm:py-1.5 sm:text-xs",
            pendingBombCount > 0 && isLocalTurn
              ? "border-rose-400 bg-rose-500/25 text-rose-100 hover:bg-rose-500/35"
              : "border-white/15 bg-neutral-800/90 text-neutral-100 hover:bg-neutral-700"
          ].join(" ")}
        >
          {pendingBombCount > 0 ? (
            <>
              <Flame className="h-3.5 w-3.5 text-rose-400" />
              Draw +{pendingBombCount}
            </>
          ) : (
            "Draw Card"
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
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#C49A52] to-[#E6C987] px-3 py-1 text-[11px] font-black text-neutral-950 shadow-lg transition hover:brightness-110 disabled:opacity-35 sm:gap-1.5 sm:px-4 sm:py-1.5 sm:text-xs"
        >
          <Play className="h-3 w-3 fill-current sm:h-3.5 sm:w-3.5" />
          {liveValidation?.ok && liveValidation.move.wouldWin
            ? "WIN ROUND!"
            : `Play (${selectedCardIds.length})`}
        </button>

        {selectedCardIds.length > 0 && (
          <button
            type="button"
            onClick={onClearSelection}
            className="whitespace-nowrap rounded-lg px-1.5 py-1 text-[11px] font-semibold text-neutral-400 hover:text-white sm:px-2"
          >
            Clear
          </button>
        )}

        <button
          type="button"
          title="Cycle hand sort mode (S)"
          onClick={onCycleHandSort}
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-white/15 bg-black/40 px-2 py-1 text-[10px] font-semibold text-neutral-200 transition hover:border-[#E6C987]/60 hover:text-white sm:px-2.5 sm:py-1.5 sm:text-[11px]"
        >
          <ArrowUpDown className="h-3 w-3 text-[#E6C987]" />
          <span>{HAND_SORT_LABELS[handSortMode]}</span>
        </button>

        <div className="hidden items-center gap-1 border-l border-white/10 pl-2 md:flex">
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onSendReaction(emoji)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-sm transition hover:scale-125 hover:bg-white/10"
            >
              {emoji}
            </button>
          ))}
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