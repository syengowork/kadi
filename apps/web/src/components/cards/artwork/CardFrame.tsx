"use client";

import { type Card, isJokerCard } from "@kadi/game-engine";
import { type ReactNode } from "react";
import { MONARCH_PALETTE, MONARCH_SUIT_PRINT } from "../card-tokens";
import { MasterSuitGlyph } from "./suits/MasterSuitGlyph";

export const CARD_VIEWBOX = "0 0 252 352";
export const CARD_SVG_WIDTH = 252;
export const CARD_SVG_HEIGHT = 352;

export const MONARCH_SERIF_FONT =
  "var(--font-monarch-serif), 'Cinzel', 'Georgia', 'Times New Roman', serif";

export interface CardFrameProps {
  readonly card: Card;
  readonly uid: string;
  readonly className?: string;
  readonly decorative?: boolean;
  readonly children: ReactNode;
}

const JOKER_LETTERS = ["J", "O", "K", "E", "R"] as const;

export function CardFrame({
  card,
  uid,
  className = "h-full w-full",
  decorative = false,
  children
}: CardFrameProps) {
  const paperGradId = `monarch-paper-${uid}`;
  const vignetteGradId = `monarch-vig-${uid}`;
  const brassGradId = `monarch-brass-${uid}`;

  const isJoker = isJokerCard(card);
  const indexInk = isJoker
    ? card.jokerColor === "RED"
      ? MONARCH_PALETTE.inkCrimson
      : MONARCH_PALETTE.inkObsidian
    : MONARCH_SUIT_PRINT[card.suit].ink;

  const ariaLabel = isJoker
    ? `${card.jokerColor === "RED" ? "Fire" : "Shadow"} Joker`
    : `${card.rank} of ${card.suit}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={CARD_VIEWBOX}
      width={CARD_SVG_WIDTH}
      height={CARD_SVG_HEIGHT}
      className={className}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : ariaLabel}
    >
      <defs>
        <linearGradient id={paperGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={MONARCH_PALETTE.ivoryHighlight} />
          <stop offset="52%" stopColor={MONARCH_PALETTE.ivoryPaper} />
          <stop offset="100%" stopColor="#EBE0CC" />
        </linearGradient>

        <radialGradient id={vignetteGradId} cx="50%" cy="50%" r="68%">
          <stop offset="68%" stopColor={MONARCH_PALETTE.creamTint} stopOpacity="0" />
          <stop offset="100%" stopColor={MONARCH_PALETTE.creamBorder} stopOpacity="0.32" />
        </radialGradient>

        <linearGradient id={brassGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={MONARCH_PALETTE.brassBright} />
          <stop offset="50%" stopColor={MONARCH_PALETTE.brass} />
          <stop offset="100%" stopColor={MONARCH_PALETTE.brassBright} />
        </linearGradient>
      </defs>

      {/* Outer Warm Ivory Card Body + Antique Brass Rim */}
      <rect
        x="2"
        y="2"
        width="248"
        height="348"
        rx="16"
        fill={`url(#${paperGradId})`}
        stroke={`url(#${brassGradId})`}
        strokeWidth="2.4"
      />

      {/* Subtle Warm Paper Edge Vignette */}
      <rect
        x="4"
        y="4"
        width="244"
        height="344"
        rx="14"
        fill={`url(#${vignetteGradId})`}
      />

      {/* Restrained Afro-Deco Inner Border (Broken cleanly behind both corner indices) */}
      <g
        fill="none"
        stroke={MONARCH_PALETTE.brass}
        strokeOpacity="0.46"
        strokeWidth="1"
      >
        {/* Top-right to bottom-right bracket */}
        <path d="M 52 14 H 232 Q 238 14 238 20 V 252" />
        {/* Bottom-left to top-left bracket */}
        <path d="M 200 338 H 20 Q 14 338 14 332 V 100" />
      </g>

      {/* Subtle Corner Brass Micro-Diamonds opposite the indices */}
      <g fill={MONARCH_PALETTE.brass} fillOpacity="0.65">
        <polygon points="232,20 235,23 232,26 229,23" />
        <polygon points="20,332 23,335 20,338 17,335" />
      </g>

      {/* Card Center Artwork */}
      {children}

      {/* Top-Left & 180°-Mirrored Bottom-Right Corner Indices */}
      {[0, 180].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 126 176)`}>
          {isJoker ? (
            <g>
              {JOKER_LETTERS.map((ch, idx) => (
                <text
                  key={ch}
                  x="27"
                  y={32 + idx * 12.5}
                  textAnchor="middle"
                  fill={indexInk}
                  fontFamily={MONARCH_SERIF_FONT}
                  fontSize="11.5"
                  fontWeight="800"
                >
                  {ch}
                </text>
              ))}
              {/* Compact Brass +5 Index Seal */}
              <circle
                cx="27"
                cy="97"
                r="9.5"
                fill={MONARCH_PALETTE.creamTint}
                stroke={MONARCH_PALETTE.brass}
                strokeWidth="1.2"
              />
              <text
                x="27"
                y="100.5"
                textAnchor="middle"
                fill={indexInk}
                fontFamily={MONARCH_SERIF_FONT}
                fontSize="9.5"
                fontWeight="900"
              >
                +5
              </text>
            </g>
          ) : (
            <g>
              <text
                x="28"
                y={card.rank === "10" ? "46" : "48"}
                textAnchor="middle"
                fill={indexInk}
                fontFamily={MONARCH_SERIF_FONT}
                fontSize={card.rank === "10" ? "26" : "32"}
                fontWeight="800"
                letterSpacing={card.rank === "10" ? "-2.2" : "-0.5"}
              >
                {card.rank}
              </text>
              <MasterSuitGlyph
                suit={card.suit}
                cx={28}
                cy={71}
                size={19}
                detail="index"
              />
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}