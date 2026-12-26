"use client";

import { type Card, type PublicPlayerView, isJokerCard } from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import {
  CHARACTER_SKINS,
  type CharacterSkinId
} from "@/components/characters/character-skins";
import { KadiDeckDrawIcon, KadiPlayIcon } from "@/components/icons/KadiIcons";

export type MatchIntroPhase =
  | "SHUFFLING"
  | "REVEALING_FIRST"
  | "DEALING"
  | "ACTIVE";

const SEAT_ACCENTS = [
  "#F5C451",
  "#38BDF8",
  "#34D399",
  "#C084FC",
  "#FB7185",
  "#FBBF24"
] as const;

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
        transition={{ duration: 0.2 }}
        className="pointer-events-auto fixed inset-0 z-30 flex flex-col items-center justify-center bg-black/45 px-4 backdrop-blur-[3px]"
      >
        <motion.div
          initial={reducedMotion ? false : { scale: 0.96, y: 10 }}
          animate={{ scale: 1, y: 0 }}
          className="flex w-full max-w-lg flex-col items-center gap-5 rounded-xl border border-white/12 border-t-[#C49A52]/75 bg-[#0B0E14]/92 px-6 py-5 text-center shadow-2xl backdrop-blur-xl"
        >
          {/* Minimalist Eyebrow */}
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#E6C987]">
            <span>{modeLabel}</span>
            <span className="text-white/25">·</span>
            <span className="text-neutral-300">{players.length}P TABLE</span>
          </div>

          {phase === "SHUFFLING" && (
            <div className="flex flex-col items-center gap-2.5 py-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#C49A52]/45 bg-[#C49A52]/12 text-[#E6C987]">
                <KadiDeckDrawIcon
                  className={reducedMotion ? "h-5 w-5" : "h-5 w-5 animate-pulse"}
                />
              </div>
              <h2 className="text-xl font-black tracking-tight text-white">
                Shuffling Deck
              </h2>
              <p className="text-xs text-neutral-400">
                Setting opening card and selecting first turn...
              </p>
            </div>
          )}

          {phase === "REVEALING_FIRST" && (
            <div className="flex w-full flex-col items-center gap-4">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
                  {firstPlayerLocked ? "FIRST TURN LOCKED" : "ROLLING FIRST SEAT"}
                </p>
                <h2 className="mt-1 text-xl font-black tracking-tight text-white sm:text-2xl">
                  {firstPlayerLocked
                    ? isLocalStarter
                      ? "You Open the Table"
                      : `${starter?.nickname ?? "Opponent"} Opens First`
                    : "Selecting Opening Seat"}
                </h2>
              </div>

              <div className="grid w-full grid-cols-2 gap-1.5 sm:grid-cols-3">
                {players.map((p, idx) => {
                  const isHighlighted = idx === spotlightIndex;
                  const isLockedWinner = firstPlayerLocked && idx === startingPlayerIndex;
                  const accent = SEAT_ACCENTS[idx % SEAT_ACCENTS.length]!;
                  const skin = CHARACTER_SKINS[playerSkins[p.id] ?? "nairobi_gold"];

                  return (
                    <div
                      key={p.id}
                      className={[
                        "flex flex-col overflow-hidden rounded-md border transition-all duration-150",
                        isLockedWinner
                          ? "border-[#E6C987] bg-[#C49A52]/18"
                          : isHighlighted
                            ? "border-emerald-400/75 bg-emerald-500/15"
                            : "border-white/10 bg-white/[0.03] opacity-45"
                      ].join(" ")}
                    >
                      <div className="flex items-center gap-2 px-2.5 py-1.5">
                        <span
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm font-mono text-[10px] font-black text-neutral-950"
                          style={{ backgroundColor: accent }}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1 text-left leading-tight">
                          <p className="truncate text-xs font-bold text-white">
                            {p.nickname}
                          </p>
                          <p className="font-mono text-[9px] uppercase tracking-wider text-neutral-400">
                            {isLockedWinner ? "STARTS ↻" : skin.badgeGlyph}
                          </p>
                        </div>
                      </div>
                      <div className="h-[2px] w-full bg-black/50">
                        <div
                          className="h-full transition-all duration-150"
                          style={{
                            width: isLockedWinner || isHighlighted ? "100%" : "0%",
                            backgroundColor: isLockedWinner ? "#E6C987" : accent
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {phase === "DEALING" && (
            <div className="flex flex-col items-center gap-3 py-1">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300">
                DEALING {initialHandSize} CARDS EACH ·{" "}
                {isLocalStarter
                  ? "YOUR TURN FIRST"
                  : `${(starter?.nickname ?? "").toUpperCase()} OPENS`}
              </p>

              <div
                className="flex items-center gap-3.5 rounded-md border border-white/12 bg-white/[0.03] px-5 py-2.5"
                style={{ borderLeft: `3px solid ${openSuitTheme.accent}` }}
              >
                <span
                  className="text-3xl font-black leading-none"
                  style={{ color: openSuitTheme.accent }}
                >
                  {isJokerCard(openingCard) ? "★" : openSuitTheme.symbol}
                </span>
                <div className="text-left leading-tight">
                  <p className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                    Opening Card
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

          {/* Minimalist Skip Bar */}
          <div className="flex items-center justify-center gap-3 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={onSkip}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-neutral-200 transition hover:border-[#E6C987]/65 hover:text-white"
            >
              <KadiPlayIcon className="h-3 w-3 text-[#E6C987]" />
              Skip
              <span className="font-mono text-[9px] text-neutral-400">SPACE</span>
            </button>
            <button
              type="button"
              onClick={onSkipFutureIntros}
              className="text-[11px] font-medium text-neutral-400 transition hover:text-neutral-200"
            >
              Always skip
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}