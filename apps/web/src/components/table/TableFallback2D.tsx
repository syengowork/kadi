"use client";

import {
  type ActiveCardRequest,
  type Card,
  type JokerColor,
  type PublicPlayerView,
  type Suit,
  type TurnDirection,
  isJokerCard
} from "@kadi/game-engine";
import { Flame, Lock, Monitor, RotateCw } from "lucide-react";
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import {
  CHARACTER_SKINS,
  type CharacterSkinId
} from "@/components/characters/character-skins";
import {
  CARD_BACK_TEXTURE_URL,
  getCardFaceTextureUrl
} from "@/lib/card-texture-cache";

export interface TableFallback2DProps {
  readonly players: readonly PublicPlayerView[];
  readonly playerSkins: Readonly<Record<string, CharacterSkinId>>;
  readonly localPlayerId: string;
  readonly currentPlayerId: string;
  readonly winnerId: string | null;
  readonly discardCards: readonly Card[];
  readonly drawPileCount: number;
  readonly deckCycle: number;
  readonly activeSuit: Suit;
  readonly direction: TurnDirection;
  readonly pendingBombCount: number;
  readonly activeCardRequest: ActiveCardRequest | null;
  readonly openColor: JokerColor | null;
  readonly isLocalTurn: boolean;
  readonly reducedMotion: boolean;
  readonly webglAvailable: boolean;
  readonly onDrawClick?: () => void;
  readonly onSwitchTo3D: () => void;
}

/**
 * Fully playable, zero-WebGL 2D Nairobi Midnight Lounge tabletop.
 * Activates automatically if WebGL is unsupported/unrecoverable, or manually via 2D Mode.
 */
export function TableFallback2D({
  players,
  playerSkins,
  localPlayerId,
  currentPlayerId,
  winnerId,
  discardCards,
  drawPileCount,
  deckCycle,
  activeSuit,
  direction,
  pendingBombCount,
  activeCardRequest,
  openColor,
  isLocalTurn,
  reducedMotion,
  webglAvailable,
  onDrawClick,
  onSwitchTo3D
}: TableFallback2DProps) {
  const opponents = players.filter((p) => p.id !== localPlayerId);
  const recentDiscards = discardCards.slice(-3);
  const topDiscard = recentDiscards[recentDiscards.length - 1];

  const displaySuit = activeCardRequest?.suit ?? activeSuit;
  const suitTheme = SUIT_THEMES[displaySuit];
  const accentColor =
    pendingBombCount > 0
      ? "#FF3B6B"
      : activeCardRequest !== null
        ? "#F5C451"
        : openColor === "RED"
          ? "#FF4D8D"
          : openColor === "BLACK"
            ? "#38BDF8"
            : suitTheme.accent;

  return (
    <div
      className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-4 pb-28 pt-16"
      style={{
        background:
          "radial-gradient(circle at 50% 38%, #162438 0%, #0A0E16 58%, #06080D 100%)"
      }}
    >
      {/* Subtle 2D Fallback Mode Indicator + Return to 3D Action */}
      <div className="pointer-events-auto absolute bottom-2 right-3 z-10 flex items-center gap-2 rounded-xl border border-[#C49A52]/35 bg-[#12161E]/90 px-3 py-1.5 text-[10px] font-bold text-neutral-300 shadow-lg backdrop-blur-md">
        <span className="h-2 w-2 rounded-full bg-emerald-400" />
        <span>2D TABLE MODE</span>
        {webglAvailable && (
          <button
            type="button"
            onClick={onSwitchTo3D}
            className="ml-1 inline-flex items-center gap-1 rounded-lg border border-[#E6C987]/45 bg-[#C49A52]/20 px-2 py-0.5 text-[#E6C987] hover:bg-[#C49A52]/30"
          >
            <Monitor className="h-3 w-3" />
            3D
          </button>
        )}
      </div>

      {/* Opponent Arc Seated Around Upper Felt */}
      <div className="mb-3 flex w-full max-w-3xl flex-wrap items-center justify-center gap-2.5">
        {opponents.map((opp) => {
          const isTurn = opp.id === currentPlayerId && winnerId === null;
          const isWin = winnerId === opp.id;
          const skin = CHARACTER_SKINS[playerSkins[opp.id] ?? "nairobi_gold"];
          const visibleBacks = Math.min(5, opp.cardCount);

          return (
            <div
              key={opp.id}
              className={[
                "flex items-center gap-2.5 rounded-2xl border px-3 py-2 shadow-xl backdrop-blur-md transition",
                isWin
                  ? "border-amber-300 bg-amber-500/20 ring-2 ring-amber-300/50"
                  : isTurn
                    ? "border-emerald-400/80 bg-[#123B32]/85 ring-2 ring-emerald-400/35"
                    : "border-white/15 bg-[#12161E]/85"
              ].join(" ")}
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-xl border text-sm font-black"
                style={{
                  backgroundColor: skin.swatchPrimary,
                  borderColor: skin.swatchAccent,
                  color: skin.swatchAccent
                }}
              >
                {skin.badgeGlyph}
              </span>
              <div className="leading-tight">
                <p className="text-xs font-bold text-white">{opp.nickname}</p>
                <p className="text-[10px] text-neutral-300">
                  {opp.cardCount} {opp.cardCount === 1 ? "card" : "cards"}
                  {opp.hasDeclaredKadi ? " · KADI!" : ""}
                  {opp.isCardless ? " · CARDLESS" : ""}
                </p>
              </div>
              {visibleBacks > 0 && (
                <div className="ml-1 flex -space-x-3">
                  {Array.from({ length: visibleBacks }, (_, idx) => (
                    <div
                      key={idx}
                      role="img"
                      aria-label="Opponent card back"
                      className="h-9 w-6 rounded border border-[#C49A52]/70 bg-cover bg-center shadow"
                      style={{
                        backgroundImage: `url(${CARD_BACK_TEXTURE_URL})`
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Sculpted 2D Octagonal Emerald Felt Tabletop */}
      <div
        className="relative flex w-full max-w-2xl flex-col items-center justify-center rounded-[3rem] border-[6px] border-[#1A1D24] px-6 py-8 shadow-[0_28px_80px_rgba(0,0,0,0.8)] md:px-12 md:py-10"
        style={{
          background:
            "radial-gradient(ellipse at 50% 48%, #154A3E 0%, #0D3028 62%, #08201B 100%)",
          boxShadow: `inset 0 0 0 2px rgba(196,154,82,0.55), 0 0 60px ${accentColor}26`
        }}
      >
        {/* Subtle Directional Flow Ring */}
        <div
          className="pointer-events-none absolute inset-4 rounded-[2.4rem] border border-dashed"
          style={{ borderColor: `${accentColor}55` }}
        />

        {/* Top Felt Telemetry Banner */}
        <div className="relative z-10 mb-5 flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/15 bg-black/40 px-4 py-1.5 text-[11px] font-extrabold tracking-wider backdrop-blur-sm">
          <span
            className="inline-flex items-center gap-1"
            style={{ color: accentColor }}
          >
            <RotateCw
              className={[
                "h-3.5 w-3.5",
                direction === -1 ? "-scale-x-100" : "",
                !reducedMotion ? "animate-spin" : ""
              ].join(" ")}
              style={!reducedMotion ? { animationDuration: "8s" } : undefined}
            />
            {direction === 1 ? "CLOCKWISE" : "COUNTER-CW"}
          </span>
          <span className="text-white/30">·</span>
          {pendingBombCount > 0 ? (
            <span className="inline-flex items-center gap-1 text-rose-300">
              <Flame className="h-3.5 w-3.5" />
              BOMB +{pendingBombCount}
            </span>
          ) : activeCardRequest !== null ? (
            <span className="inline-flex items-center gap-1 text-[#F5C451]">
              <Lock className="h-3.5 w-3.5" />
              LOCKED {activeCardRequest.rank}
              {suitTheme.symbol}
            </span>
          ) : openColor !== null ? (
            <span style={{ color: accentColor }}>
              OPEN {openColor} ({openColor === "RED" ? "♥/♦" : "♣/♠"})
            </span>
          ) : (
            <span style={{ color: suitTheme.accent }}>
              ACTIVE {suitTheme.symbol} {suitTheme.label.toUpperCase()}
            </span>
          )}
        </div>

        {/* Center Pads: Draw Stack + Discard Stack */}
        <div className="relative z-10 flex items-center justify-center gap-10 sm:gap-16">
          {/* Interactive Draw Pile */}
          <button
            type="button"
            disabled={!isLocalTurn || onDrawClick === undefined}
            onClick={onDrawClick}
            className="group relative flex flex-col items-center gap-2 focus:outline-none disabled:cursor-default"
          >
            <div className="relative h-36 w-26 sm:h-40 sm:w-28">
              {drawPileCount > 0 ? (
                <>
                  <div
                    className="absolute inset-0 translate-x-1 translate-y-1 rounded-xl border border-[#C49A52]/50 bg-[#0E1418]"
                  />
                  <div
                    role="img"
                    aria-label={`Draw pile with ${drawPileCount} cards`}
                    className={[
                      "relative h-full w-full rounded-xl border-2 border-[#C49A52] bg-cover bg-center shadow-2xl transition",
                      isLocalTurn
                        ? "group-hover:-translate-y-1 group-hover:border-[#E6C987]"
                        : ""
                    ].join(" ")}
                    style={{
                      backgroundImage: `url(${CARD_BACK_TEXTURE_URL})`
                    }}
                  />
                </>
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-xl border-2 border-dashed border-[#C49A52]/40 bg-black/30 text-[10px] font-bold text-neutral-400">
                  EMPTY
                </div>
              )}
            </div>
            <span className="rounded-md bg-black/45 px-2 py-0.5 font-mono text-[10px] font-bold text-[#E6C987]">
              DRAW · {drawPileCount}
              {deckCycle > 1 ? ` (C${deckCycle})` : ""}
            </span>
          </button>

          {/* Active Bomb Core Pill between piles */}
          {pendingBombCount > 0 && (
            <div className="flex flex-col items-center gap-1 rounded-2xl border border-rose-400/70 bg-rose-950/90 px-3 py-2 text-center shadow-2xl">
              <Flame className="h-5 w-5 text-rose-400" />
              <span className="font-mono text-sm font-black text-rose-100">
                +{pendingBombCount}
              </span>
            </div>
          )}

          {/* Discard Stack */}
          <div className="flex flex-col items-center gap-2">
            <div className="relative h-36 w-26 sm:h-40 sm:w-28">
              {recentDiscards.length === 0 ? (
                <div className="flex h-full w-full items-center justify-center rounded-xl border-2 border-dashed border-[#C49A52]/40 bg-black/25 text-[10px] font-bold text-neutral-400">
                  DISCARD
                </div>
              ) : (
                recentDiscards.map((card, idx) => {
                  const isTop = idx === recentDiscards.length - 1;
                  const rot = isTop ? 0 : idx === 0 ? -7 : 5;
                  return (
                    <div
                      key={card.id}
                      role="img"
                      aria-label={card.id}
                      className="absolute inset-0 rounded-xl border-2 bg-cover bg-center shadow-2xl"
                      style={{
                        backgroundImage: `url(${getCardFaceTextureUrl(card)})`,
                        borderColor: isTop ? accentColor : "rgba(196,154,82,0.45)",
                        transform: `rotate(${rot}deg)`,
                        boxShadow: isTop
                          ? `0 0 26px ${accentColor}55`
                          : "0 8px 18px rgba(0,0,0,0.45)"
                      }}
                    />
                  );
                })
              )}
            </div>
            <span className="rounded-md bg-black/45 px-2 py-0.5 font-mono text-[10px] font-bold text-neutral-200">
              {topDiscard
                ? isJokerCard(topDiscard)
                  ? `${topDiscard.jokerColor} JOKER`
                  : `${topDiscard.rank}${SUIT_THEMES[topDiscard.suit].symbol}`
                : "TABLE"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}