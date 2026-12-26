"use client";

import {
  type RequestableRank,
  type Suit,
  REQUESTABLE_RANKS,
  SUITS
} from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import { SUIT_THEMES } from "@/components/cards/card-tokens";

export interface RequestableHandCard {
  readonly id: string;
  readonly rank: RequestableRank;
  readonly suit: Suit;
}

export interface SuitRequestPickerProps {
  readonly open: boolean;
  readonly allowRankRequest: boolean;
  readonly draftSuit: Suit;
  readonly requestableHandCards: readonly RequestableHandCard[];
  readonly reducedMotion: boolean;
  readonly onSelectDraftSuit: (suit: Suit) => void;
  readonly onSubmitRequest: (suit: Suit, rank: RequestableRank | null) => void;
}

export function SuitRequestPicker({
  open,
  allowRankRequest,
  draftSuit,
  requestableHandCards,
  reducedMotion,
  onSelectDraftSuit,
  onSubmitRequest
}: SuitRequestPickerProps) {
  const draftTheme = SUIT_THEMES[draftSuit];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          data-allow-scroll="true"
          role="dialog"
          aria-label={allowRankRequest ? "Lock Suit and Rank" : "Choose Active Suit"}
          initial={reducedMotion ? false : { opacity: 0, scale: 0.94, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reducedMotion ? undefined : { opacity: 0, scale: 0.94, y: 6 }}
          transition={{ duration: 0.16 }}
          className="pointer-events-auto mt-auto mb-2 flex w-full max-w-sm flex-col items-center gap-2.5 rounded-xl border border-white/15 border-t-2 border-t-[#E6C987] bg-[#0B0E14]/94 p-3.5 shadow-2xl backdrop-blur-xl sm:max-w-md sm:p-4"
        >
          <p className="font-mono text-[10px] font-black uppercase tracking-[0.22em] text-[#E6C987]">
            {allowRankRequest
              ? "SPECIAL ACE · LOCK SUIT + RANK"
              : "SELECT ACTIVE SUIT"}
          </p>

          {/* Quick-Lock Chips From Local Hand */}
          {allowRankRequest && requestableHandCards.length > 0 && (
            <div className="flex w-full flex-col gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] p-2">
              <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                Quick Lock From Hand
              </span>
              <div className="flex flex-wrap gap-1">
                {requestableHandCards.map((card) => {
                  const theme = SUIT_THEMES[card.suit];
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => onSubmitRequest(card.suit, card.rank)}
                      className="inline-flex items-center gap-1 rounded border border-white/15 bg-black/50 px-2 py-1 font-mono text-xs font-black text-white transition hover:border-[#E6C987] hover:bg-[#C49A52]/20"
                    >
                      <span>{card.rank}</span>
                      <span style={{ color: theme.accent }}>{theme.symbol}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4-Suit Tactile Row */}
          <div className="grid w-full grid-cols-4 gap-1.5">
            {SUITS.map((suit) => {
              const theme = SUIT_THEMES[suit];
              const selected = allowRankRequest && draftSuit === suit;
              return (
                <button
                  key={suit}
                  type="button"
                  onClick={() =>
                    allowRankRequest
                      ? onSelectDraftSuit(suit)
                      : onSubmitRequest(suit, null)
                  }
                  className={[
                    "flex flex-col items-center gap-1 rounded-lg border py-2 transition active:scale-95",
                    selected
                      ? "border-[#E6C987] bg-[#C49A52]/22"
                      : "border-white/12 bg-white/[0.03] hover:border-white/35 hover:bg-white/[0.07]"
                  ].join(" ")}
                  style={
                    selected
                      ? { boxShadow: `inset 0 -2px 0 ${theme.accent}` }
                      : undefined
                  }
                >
                  <span
                    className="text-2xl leading-none drop-shadow"
                    style={{ color: theme.accent }}
                  >
                    {theme.symbol}
                  </span>
                  <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-neutral-300">
                    {theme.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 6x2 Rank Lock Grid */}
          {allowRankRequest && (
            <div className="flex w-full flex-col gap-2">
              <div className="grid grid-cols-6 gap-1">
                {REQUESTABLE_RANKS.map((rank) => (
                  <button
                    key={rank}
                    type="button"
                    onClick={() => onSubmitRequest(draftSuit, rank)}
                    className="rounded border border-white/12 bg-white/[0.04] py-1.5 font-mono text-xs font-black text-white transition hover:border-[#E6C987] hover:bg-[#C49A52]/22 active:scale-95"
                  >
                    {rank}
                    <span
                      className="ml-0.5"
                      style={{ color: draftTheme.accent }}
                    >
                      {draftTheme.symbol}
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onSubmitRequest(draftSuit, null)}
                className="w-full rounded-md border border-white/15 bg-white/5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-200 transition hover:border-[#E6C987] hover:text-white"
              >
                {draftTheme.symbol} {draftTheme.label} Only (No Rank Lock)
              </button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}