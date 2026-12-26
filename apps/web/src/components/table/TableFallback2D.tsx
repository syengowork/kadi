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
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import type { CharacterSkinId } from "@/components/characters/character-skins";
import { KadiBombIcon } from "@/components/icons/KadiIcons";
import { useArenaViewport } from "@/hooks/useArenaViewport";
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
 * Minimalist, high-visibility zero-WebGL 2D Nairobi Lounge tabletop.
 * Positioned high and balanced in the viewport with zero overlapping badges.
 */
export function TableFallback2D({
  discardCards,
  drawPileCount,
  deckCycle,
  activeSuit,
  direction,
  pendingBombCount,
  activeCardRequest,
  openColor,
  isLocalTurn,
  onDrawClick
}: TableFallback2DProps) {
  const { isCompactLandscape } = useArenaViewport();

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
      className={[
        "relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-3 sm:px-6",
        isCompactLandscape ? "pt-6 pb-28" : "pt-10 pb-40 sm:pt-12 sm:pb-44"
      ].join(" ")}
      style={{
        background:
          "radial-gradient(circle at 50% 42%, #142234 0%, #090D14 58%, #06080D 100%)"
      }}
    >
      {/* Sculpted Octagonal-Feel Emerald Felt Tabletop */}
      <div
        className={[
          "relative flex w-full flex-col items-center justify-center rounded-[2.2rem] border-[5px] border-[#1A1D24] shadow-[0_24px_70px_rgba(0,0,0,0.82)]",
          isCompactLandscape
            ? "max-w-lg px-6 py-4"
            : "max-w-xl px-5 py-7 sm:px-10 sm:py-9"
        ].join(" ")}
        style={{
          background:
            "radial-gradient(ellipse at 50% 48%, #154A3E 0%, #0D3028 62%, #08201B 100%)",
          boxShadow: `inset 0 0 0 1.5px rgba(196,154,82,0.52), 0 0 55px ${accentColor}24`
        }}
      >
        {/* Subtle Directional Felt Border */}
        <div
          className="pointer-events-none absolute inset-3 rounded-[1.7rem] border border-dashed"
          style={{ borderColor: `${accentColor}48` }}
        />

        {/* Etched Minimalist Felt Telemetry (No Oval Pill Background) */}
        <div className="relative z-10 mb-4 flex items-center justify-center gap-2 text-[11px] font-black tracking-[0.18em] uppercase drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] sm:mb-5">
          {pendingBombCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-rose-300">
              <KadiBombIcon className="h-3.5 w-3.5 text-rose-400" />
              BOMB +{pendingBombCount}
            </span>
          ) : activeCardRequest !== null ? (
            <span className="text-[#F5C451]">
              LOCKED {activeCardRequest.rank}
              {suitTheme.symbol}
            </span>
          ) : openColor !== null ? (
            <span style={{ color: accentColor }}>
              OPEN {openColor} ({openColor === "RED" ? "♥/♦" : "♣/♠"})
            </span>
          ) : (
            <span style={{ color: suitTheme.accent }}>
              {suitTheme.symbol} {suitTheme.label}
            </span>
          )}
          <span className="text-white/25">·</span>
          <span className="text-neutral-300">
            {direction === 1 ? "CW ↻" : "CCW ↺"}
          </span>
        </div>

        {/* Center Pads: Draw Pile & Discard Stack */}
        <div className="relative z-10 flex items-center justify-center gap-8 sm:gap-14">
          {/* Interactive Draw Pile */}
          <button
            type="button"
            disabled={!isLocalTurn || onDrawClick === undefined}
            onClick={onDrawClick}
            className="group relative flex flex-col items-center gap-1.5 focus:outline-none disabled:cursor-default"
          >
            <div
              className={
                isCompactLandscape
                  ? "relative h-28 w-20"
                  : "relative h-36 w-[104px] sm:h-40 sm:w-28"
              }
            >
              {drawPileCount > 0 ? (
                <>
                  <div className="absolute inset-0 translate-x-1 translate-y-1 rounded-xl border border-[#C49A52]/50 bg-[#0E1418]" />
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
            <span className="font-mono text-[10px] font-bold tracking-wider text-[#E6C987] drop-shadow">
              DRAW {drawPileCount}
              {deckCycle > 1 ? ` · C${deckCycle}` : ""}
            </span>
          </button>

          {/* Discard Stack */}
          <div className="flex flex-col items-center gap-1.5">
            <div
              className={
                isCompactLandscape
                  ? "relative h-28 w-20"
                  : "relative h-36 w-[104px] sm:h-40 sm:w-28"
              }
            >
              {recentDiscards.length === 0 ? (
                <div className="flex h-full w-full items-center justify-center rounded-xl border-2 border-dashed border-[#C49A52]/40 bg-black/25 text-[10px] font-bold text-neutral-400">
                  DISCARD
                </div>
              ) : (
                recentDiscards.map((card, idx) => {
                  const isTop = idx === recentDiscards.length - 1;
                  const rot = isTop ? 0 : idx === 0 ? -6 : 5;
                  return (
                    <div
                      key={`${card.id}-${idx}`}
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
            <span className="font-mono text-[10px] font-bold tracking-wider text-neutral-200 drop-shadow">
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