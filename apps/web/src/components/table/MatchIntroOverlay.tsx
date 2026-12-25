"use client";

import { type Card, type PublicPlayerView, isJokerCard } from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import { FastForward, Shuffle, Sparkles } from "lucide-react";
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import {
  CHARACTER_SKINS,
  type CharacterSkinId
} from "@/components/characters/character-skins";

export type MatchIntroPhase =
  | "SHUFFLING"
  | "REVEALING_FIRST"
  | "DEALING"
  | "ACTIVE";

export interface MatchIntroOverlayProps {
  readonly phase: MatchIntroPhase;
  readonly modeLabel: string;
  readonly initialHandSize: number;
  readonly players: readonly PublicPlayerView[];
  readonly playerSkins: Readonly<Record<string, CharacterSkinId>>;
  readonly localPlayerId: string;
  readonly spotlightIndex: number;
  readonly firstPlayerLocked: boolean;
  readonly startingPlayerIndex: number;
  readonly openingCard: Card;
  readonly reducedMotion: boolean;
  readonly onSkip: () => void;
  readonly onSkipFutureIntros: () => void;
}

export function MatchIntroOverlay({
  phase,
  modeLabel,
  initialHandSize,
  players,
  playerSkins,
  localPlayerId,
  spotlightIndex,
  firstPlayerLocked,
  startingPlayerIndex,
  openingCard,
  reducedMotion,
  onSkip,
  onSkipFutureIntros
}: MatchIntroOverlayProps) {
  if (phase === "ACTIVE") {
    return null;
  }

  const starter = players[startingPlayerIndex];
  const isLocalStarter = starter?.id === localPlayerId;
  const openSuitTheme = isJokerCard(openingCard)
    ? SUIT_THEMES.SPADES
    : SUIT_THEMES[openingCard.suit];

  return (
    <AnimatePresence>
      <motion.div
        key="match-intro-overlay"
        initial={reducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={reducedMotion ? undefined : { opacity: 0 }}
        transition={{ duration: 0.22 }}
        className="pointer-events-auto fixed inset-0 z-30 flex flex-col items-center justify-center bg-black/45 px-4 backdrop-blur-[3px]"
      >
        <motion.div
          initial={reducedMotion ? false : { scale: 0.94, y: 14 }}
          animate={{ scale: 1, y: 0 }}
          className="flex w-full max-w-xl flex-col items-center gap-4 rounded-3xl border border-[#C49A52]/55 bg-gradient-to-b from-[#161B23]/95 to-[#0B0E14]/95 p-6 text-center shadow-2xl backdrop-blur-xl"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E6C987]/40 bg-[#C49A52]/15 px-3.5 py-1 text-[10px] font-extrabold tracking-[0.22em] text-[#E6C987]">
            <Sparkles className="h-3 w-3" />
            {modeLabel.toUpperCase()} · {players.length} PLAYERS
          </div>

          {phase === "SHUFFLING" && (
            <div className="flex flex-col items-center gap-2 py-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E6C987]/50 bg-[#123B32]/70 text-[#E6C987]">
                <Shuffle className={reducedMotion ? "h-6 w-6" : "h-6 w-6 animate-pulse"} />
              </div>
              <h2 className="text-2xl font-black tracking-tight text-white">
                Shuffling 54-Card Deck
              </h2>
              <p className="text-xs text-neutral-400">
                Reserving opening Plain card &amp; rolling first seat...
              </p>
            </div>
          )}

          {phase === "REVEALING_FIRST" && (
            <div className="flex w-full flex-col items-center gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-400">
                  {firstPlayerLocked ? "FIRST TURN LOCKED" : "SELECTING OPENING SEAT"}
                </p>
                <h2 className="mt-1 text-2xl font-black tracking-tight text-white">
                  {firstPlayerLocked
                    ? isLocalStarter
                      ? "You Go First!"
                      : `${starter?.nickname ?? "Opponent"} Goes First!`
                    : "Who Opens the Table?"}
                </h2>
              </div>

              <div className="flex w-full flex-wrap items-center justify-center gap-2">
                {players.map((p, idx) => {
                  const isHighlighted = idx === spotlightIndex;
                  const isLockedWinner = firstPlayerLocked && idx === startingPlayerIndex;
                  const skin = CHARACTER_SKINS[playerSkins[p.id] ?? "nairobi_gold"];

                  return (
                    <div
                      key={p.id}
                      className={[
                        "flex items-center gap-2 rounded-2xl border px-3 py-1.5 transition-all duration-150",
                        isLockedWinner
                          ? "scale-105 border-[#E6C987] bg-[#C49A52]/28 ring-2 ring-[#E6C987]/60"
                          : isHighlighted
                            ? "scale-105 border-emerald-400/80 bg-[#123B32]/80"
                            : "border-white/10 bg-black/40 opacity-55"
                      ].join(" ")}
                    >
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-full border text-xs font-black"
                        style={{
                          backgroundColor: skin.swatchPrimary,
                          borderColor: skin.swatchAccent,
                          color: skin.swatchAccent
                        }}
                      >
                        {skin.badgeGlyph}
                      </span>
                      <div className="text-left leading-tight">
                        <p className="text-xs font-black text-white">{p.nickname}</p>
                        <p className="text-[9px] font-semibold uppercase tracking-wider text-neutral-300">
                          {isLockedWinner ? "STARTS ↻" : `Seat ${idx + 1}`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {phase === "DEALING" && (
            <div className="flex flex-col items-center gap-2.5 py-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-emerald-300">
                DEALING {initialHandSize} CARDS EACH ·{" "}
                {isLocalStarter
                  ? "YOUR TURN FIRST"
                  : `${(starter?.nickname ?? "").toUpperCase()} OPENS`}
              </p>
              <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-black/45 px-5 py-2.5">
                <span
                  className="text-3xl font-black leading-none"
                  style={{ color: openSuitTheme.accent }}
                >
                  {isJokerCard(openingCard) ? "★" : openSuitTheme.symbol}
                </span>
                <div className="text-left leading-tight">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                    Opening Table Card
                  </p>
                  <p className="text-base font-black text-white">
                    {isJokerCard(openingCard)
                      ? `${openingCard.jokerColor} JOKER`
                      : `${openingCard.rank} of ${openSuitTheme.label}`}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onSkip}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3.5 py-1.5 text-[11px] font-semibold text-neutral-200 transition hover:border-[#E6C987]/60 hover:text-white"
            >
              <FastForward className="h-3.5 w-3.5 text-[#E6C987]" />
              Skip Intro (Space)
            </button>
            <button
              type="button"
              onClick={onSkipFutureIntros}
              className="rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-neutral-400 hover:text-neutral-200"
            >
              Always Skip
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}