"use client";

import { type Card, type Suit, getCardCategory, isJokerCard } from "@kadi/game-engine";

const SUIT_META: Readonly<
  Record<Suit, { symbol: string; bg: string; border: string; accent: string }>
> = {
  HEARTS: {
    symbol: "♥",
    bg: "bg-rose-600/20 hover:bg-rose-600/30",
    border: "border-rose-500/60",
    accent: "text-rose-300"
  },
  DIAMONDS: {
    symbol: "♦",
    bg: "bg-amber-500/20 hover:bg-amber-500/30",
    border: "border-amber-400/60",
    accent: "text-amber-300"
  },
  CLUBS: {
    symbol: "♣",
    bg: "bg-emerald-600/20 hover:bg-emerald-600/30",
    border: "border-emerald-500/60",
    accent: "text-emerald-300"
  },
  SPADES: {
    symbol: "♠",
    bg: "bg-sky-600/20 hover:bg-sky-600/30",
    border: "border-sky-400/60",
    accent: "text-sky-300"
  }
};

const CATEGORY_LABEL: Readonly<Record<string, string>> = {
  PLAIN: "PLAIN",
  QUESTION: "QST",
  BOMB: "BOMB",
  JUMP: "JUMP",
  KICKBACK: "KICK",
  ACE: "ACE"
};

interface MiniCardProps {
  readonly card: Card;
  readonly selectionOrder?: number | null;
  readonly disabled?: boolean;
  readonly compact?: boolean;
  readonly onClick?: () => void;
}

export function MiniCard({
  card,
  selectionOrder = null,
  disabled = false,
  compact = false,
  onClick
}: MiniCardProps) {
  const isSelected = selectionOrder !== null;
  const category = getCardCategory(card);

  const style = isJokerCard(card)
    ? card.jokerColor === "RED"
      ? {
          symbol: "★",
          bg: "bg-fuchsia-600/25 hover:bg-fuchsia-600/35",
          border: "border-fuchsia-400/70",
          accent: "text-fuchsia-200"
        }
      : {
          symbol: "★",
          bg: "bg-zinc-700/60 hover:bg-zinc-700/80",
          border: "border-zinc-400/70",
          accent: "text-zinc-200"
        }
    : SUIT_META[card.suit];

  const rankDisplay = isJokerCard(card)
    ? card.jokerColor === "RED"
      ? "JKR-R"
      : "JKR-B"
    : card.rank;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={[
        "relative flex flex-col items-center justify-between rounded-xl border text-left transition-all select-none",
        compact ? "h-20 w-14 p-1.5" : "h-24 w-17 p-2",
        style.bg,
        style.border,
        isSelected
          ? "-translate-y-2 ring-2 ring-amber-300 shadow-lg shadow-amber-500/20"
          : "",
        disabled
          ? "cursor-default opacity-80"
          : "cursor-pointer active:scale-95"
      ].join(" ")}
    >
      {isSelected && (
        <span className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-[11px] font-bold text-neutral-950 shadow">
          {selectionOrder}
        </span>
      )}

      <div className="flex w-full items-center justify-between">
        <span className={`font-bold leading-none ${compact ? "text-xs" : "text-sm"} ${style.accent}`}>
          {rankDisplay}
        </span>
        <span className={`leading-none ${compact ? "text-xs" : "text-sm"} ${style.accent}`}>
          {style.symbol}
        </span>
      </div>

      <span className={`text-xl leading-none ${style.accent}`}>{style.symbol}</span>

      <span className="w-full text-center text-[9px] font-semibold tracking-wider text-neutral-300/80">
        {CATEGORY_LABEL[category] ?? category}
      </span>
    </button>
  );
}