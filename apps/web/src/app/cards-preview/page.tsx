"use client";

import {
  type Card,
  type Suit,
  SUITS,
  assertCardById,
  createStandardDeck,
  isJokerCard,
  isPlainCard
} from "@kadi/game-engine";
import { RotateCw, Smartphone, Sparkles } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CardBackSvg } from "@/components/cards/CardArtwork";
import { KadiCard, type KadiCardSize } from "@/components/cards/KadiCard";
import { PlayerHand } from "@/components/cards/PlayerHand";
import { ARENA_PALETTE, SUIT_THEMES } from "@/components/cards/card-tokens";

const ALL_CARDS: readonly Card[] = createStandardDeck();

const MOBILE_POOL: readonly Card[] = [
  assertCardById("Q_HEARTS"),
  assertCardById("8_HEARTS"),
  assertCardById("5_HEARTS"),
  assertCardById("5_CLUBS"),
  assertCardById("K_SPADES"),
  assertCardById("A_DIAMONDS"),
  assertCardById("JOKER_RED"),
  assertCardById("2_CLUBS"),
  assertCardById("3_DIAMONDS"),
  assertCardById("J_SPADES"),
  assertCardById("10_HEARTS"),
  assertCardById("JOKER_BLACK")
];

export default function CardsPreviewPage() {
  const [filter, setFilter] = useState<"ALL" | "POWER" | "PLAIN" | Suit>("ALL");
  const [cardSize, setCardSize] = useState<KadiCardSize>("md");
  const [showBack, setShowBack] = useState<boolean>(false);
  const [flipBackPreview, setFlipBackPreview] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [mobileCount, setMobileCount] = useState<4 | 7 | 12>(7);
  const [selectedIds, setSelectedIds] = useState<string[]>([
    "Q_HEARTS",
    "8_HEARTS",
    "5_HEARTS"
  ]);

  const mobileHand = useMemo(
    () => MOBILE_POOL.slice(0, mobileCount),
    [mobileCount]
  );

  const filteredCards = useMemo(() => {
    switch (filter) {
      case "ALL":
        return ALL_CARDS;
      case "POWER":
        return ALL_CARDS.filter((c) => !isPlainCard(c));
      case "PLAIN":
        return ALL_CARDS.filter((c) => isPlainCard(c));
      default:
        return ALL_CARDS.filter((c) => !isJokerCard(c) && c.suit === filter);
    }
  }, [filter]);

  const toggleSampleCard = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <main
      className="min-h-dvh text-[#E8E0D1]"
      style={{
        background: `radial-gradient(circle at 50% 0%, ${ARENA_PALETTE.emeraldGlow}38 0%, ${ARENA_PALETTE.obsidianDeep} 58%)`
      }}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 md:px-8">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#C49A52]/25 bg-[#17191C]/85 p-5 backdrop-blur-md">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="rounded-full border border-[#C49A52]/50 bg-[#C49A52]/15 px-3 py-0.5 text-[11px] font-bold tracking-[0.2em] text-[#E6C987]">
                DESIGN SYSTEM · 54 CARDS
              </span>
              <span className="text-xs text-neutral-400">
                63×88 Poker Ratio · 180° Symmetric Back
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-white md:text-3xl">
              KADI — Nairobi Midnight Lounge × Neo-Arcade
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBack((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C49A52]/40 bg-[#123B32]/60 px-3.5 py-2 text-xs font-semibold text-[#E6C987] transition hover:bg-[#123B32]"
            >
              <RotateCw className="h-3.5 w-3.5" />
              {showBack ? "Show Faces" : "Flip All to Back"}
            </button>

            <button
              type="button"
              onClick={() => setReducedMotion((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-700 bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-neutral-200 hover:bg-neutral-800"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              {reducedMotion ? "Reduced Motion: ON" : "Reduced Motion: OFF"}
            </button>

            <Link
              href="/playground"
              className="rounded-xl border border-neutral-700 px-3.5 py-2 text-xs font-semibold text-neutral-300 hover:border-neutral-500 hover:text-white"
            >
              Engine Playground
            </Link>
          </div>
        </header>

        {/* Hero Row: Symmetric Card Back + Responsive 375px Mobile Hand */}
        <section className="grid gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-5 rounded-2xl border border-[#C49A52]/25 bg-[#17191C]/80 p-5 lg:col-span-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#E6C987]">
                  180° Symmetric Card Back
                </h2>
                <p className="mt-1 text-xs text-neutral-400">
                  Obsidian rim, emerald velvet field, Kitenge-inspired brass diamond lattice, and twin-K rotational monogram.
                </p>
                <button
                  type="button"
                  onClick={() => setFlipBackPreview((prev) => !prev)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#C49A52]/40 bg-black/30 px-2.5 py-1.5 text-[11px] font-semibold text-[#E6C987] hover:bg-black/50"
                >
                  <RotateCw className="h-3 w-3" />
                  Rotate 180° ({flipBackPreview ? "180°" : "0°"})
                </button>
              </div>
              <div
                className="w-[116px] shrink-0 overflow-hidden rounded-[10%] shadow-2xl shadow-black/80 transition-transform duration-300"
                style={{ transform: flipBackPreview ? "rotate(180deg)" : "rotate(0deg)" }}
              >
                <CardBackSvg />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 pt-2">
              {[
                { name: "Obsidian", hex: ARENA_PALETTE.obsidian },
                { name: "Emerald", hex: ARENA_PALETTE.emerald },
                { name: "Brass", hex: ARENA_PALETTE.brass },
                { name: "Ivory", hex: ARENA_PALETTE.ivory }
              ].map((swatch) => (
                <div
                  key={swatch.name}
                  className="flex flex-col gap-1 rounded-xl border border-white/10 bg-black/30 p-2"
                >
                  <div
                    className="h-6 w-full rounded-md border border-white/15"
                    style={{ backgroundColor: swatch.hex }}
                  />
                  <span className="text-[10px] font-semibold text-neutral-200">
                    {swatch.name}
                  </span>
                  <span className="font-mono text-[9px] text-neutral-400">
                    {swatch.hex}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 375px Mobile Readability & Responsive Fan Test */}
          <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#C49A52]/25 bg-[#123B32]/35 p-5 lg:col-span-7">
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-[#E6C987]" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#E6C987]">
                  Responsive Mobile Hand (375px)
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                {([4, 7, 12] as const).map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setMobileCount(count)}
                    className={[
                      "rounded-lg px-2.5 py-1 text-xs font-semibold transition",
                      mobileCount === count
                        ? "bg-[#C49A52] text-neutral-950"
                        : "bg-black/30 text-neutral-300 hover:bg-black/50"
                    ].join(" ")}
                  >
                    {count} cards
                  </button>
                ))}
              </div>
            </div>

            {/* Simulated Exact 375px Phone Viewport */}
            <div className="relative flex w-full max-w-[375px] flex-col items-center justify-end rounded-3xl border border-[#C49A52]/35 bg-gradient-to-b from-[#123B32] via-[#0E2B25] to-[#0B0D10] px-2 pt-8 pb-4 shadow-2xl">
              <span className="mb-3 rounded-full border border-[#C49A52]/30 bg-black/35 px-3 py-1 text-[10px] font-semibold tracking-widest text-[#E6C987]">
                SELECTED ({selectedIds.length}) · NO CLIPPING
              </span>

              <PlayerHand
                cards={mobileHand}
                selectedCardIds={selectedIds}
                size="sm"
                reducedMotion={reducedMotion}
                onToggleCard={toggleSampleCard}
              />
            </div>
          </div>
        </section>

        {/* Filter & Size Bar */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#17191C]/80 p-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "ALL", label: "All 54" },
                { id: "POWER", label: "Special / Power (30)" },
                { id: "PLAIN", label: "Plain / Winning (24)" },
                ...SUITS.map((suit) => ({
                  id: suit,
                  label: `${SUIT_THEMES[suit].symbol} ${SUIT_THEMES[suit].label}`
                }))
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={[
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                  filter === tab.id
                    ? "bg-[#C49A52] text-neutral-950"
                    : "bg-neutral-900 text-neutral-300 hover:bg-neutral-800"
                ].join(" ")}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-neutral-400">Size:</span>
            {(["xs", "sm", "md", "lg"] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setCardSize(sz)}
                className={[
                  "rounded-md px-2.5 py-1 font-mono uppercase transition",
                  cardSize === sz
                    ? "bg-white text-neutral-950 font-bold"
                    : "bg-neutral-900 text-neutral-400 hover:text-white"
                ].join(" ")}
              >
                {sz}
              </button>
            ))}
          </div>
        </section>

        {/* Full 54-Card Grid */}
        <section className="flex flex-wrap justify-center gap-4 rounded-2xl border border-[#C49A52]/20 bg-[#123B32]/25 p-6">
          {filteredCards.map((card) => (
            <div key={card.id} className="flex flex-col items-center gap-1.5">
              <KadiCard
                card={card}
                size={cardSize}
                faceDown={showBack}
                reducedMotion={reducedMotion}
              />
              <span className="font-mono text-[10px] text-neutral-400">
                {card.id}
              </span>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}