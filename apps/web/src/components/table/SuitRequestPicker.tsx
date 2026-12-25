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
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          data-allow-scroll="true"
          initial={reducedMotion ? false : { opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0, scale: 0.92 }}
          className="pointer-events-auto mt-auto mb-3 flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-[#E6C987]/70 bg-[#12151B]/94 p-4 shadow-2xl backdrop-blur-lg"
        >
          <p className="text-[11px] font-extrabold tracking-widest text-[#E6C987]">
            {allowRankRequest
              ? "SPECIAL ACE · LOCK SUIT + RANK (OR SUIT ONLY)"
              : "CHOOSE ACTIVE SUIT"}
          </p>

          {allowRankRequest && requestableHandCards.length > 0 && (
            <div className="flex w-full flex-col gap-1.5 rounded-xl border border-[#C49A52]/30 bg-black/35 p-2.5">
              <span className="text-[10px] font-bold tracking-wider text-neutral-400">
                QUICK LOCK FROM YOUR HAND
              </span>
              <div className="flex flex-wrap gap-1.5">
                {requestableHandCards.map((card) => {
                  const theme = SUIT_THEMES[card.suit];
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => onSubmitRequest(card.suit, card.rank)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E6C987]/45 bg-[#171B22] px-2.5 py-1 text-xs font-black text-white transition hover:scale-105 hover:border-[#E6C987]"
                    >
                      <span>{card.rank}</span>
                      <span style={{ color: theme.accent }}>{theme.symbol}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-2">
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
                    "flex flex-col items-center gap-1 rounded-xl border px-3.5 py-2 transition hover:scale-105",
                    selected
                      ? "border-[#E6C987] bg-[#C49A52]/25 ring-2 ring-[#E6C987]/40"
                      : "border-white/15 bg-black/45 hover:border-[#E6C987]"
                  ].join(" ")}
                >
                  <span
                    className="text-2xl leading-none"
                    style={{ color: theme.accent }}
                  >
                    {theme.symbol}
                  </span>
                  <span className="text-[10px] font-bold tracking-wider text-neutral-200">
                    {theme.label.toUpperCase()}
                  </span>
                </button>
              );
            })}
          </div>

          {allowRankRequest && (
            <div className="flex w-full flex-col gap-2">
              <div className="grid grid-cols-6 gap-1.5">
                {REQUESTABLE_RANKS.map((rank) => (
                  <button
                    key={rank}
                    type="button"
                    onClick={() => onSubmitRequest(draftSuit, rank)}
                    className="rounded-lg border border-white/15 bg-neutral-900 py-1.5 text-xs font-black text-white transition hover:border-[#E6C987] hover:bg-[#C49A52]/25"
                  >
                    {rank}
                    <span
                      className="ml-0.5"
                      style={{ color: SUIT_THEMES[draftSuit].accent }}
                    >
                      {SUIT_THEMES[draftSuit].symbol}
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onSubmitRequest(draftSuit, null)}
                className="w-full rounded-xl border border-white/15 bg-black/45 py-1.5 text-[11px] font-bold tracking-wider text-neutral-200 hover:border-[#E6C987] hover:text-white"
              >
                Request {SUIT_THEMES[draftSuit].symbol}{" "}
                {SUIT_THEMES[draftSuit].label} Only (No Rank Lock)
              </button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}