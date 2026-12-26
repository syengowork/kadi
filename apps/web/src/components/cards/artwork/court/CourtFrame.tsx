"use client";

import type { Suit } from "@kadi/game-engine";
import type { ReactNode } from "react";
import { MONARCH_PALETTE, MONARCH_SUIT_PRINT } from "../../card-tokens";
import { MasterSuitGlyph } from "../suits/MasterSuitGlyph";

export interface CourtFrameProps {
  readonly suit: Suit;
  readonly uid: string;
  readonly roleGlyph: "KING" | "QUEEN" | "JACK";
  readonly upperHalf: ReactNode;
}

/**
 * Unified 180-degree double-ended court composition frame.
 * Renders the provided upper portrait once upright and once rotated 180° around (126, 176),
 * united by a diagonal Afro-Deco brass sash and suit-jewel central keystone.
 */
export function CourtFrame({
  suit,
  uid,
  roleGlyph,
  upperHalf
}: CourtFrameProps) {
  const upperClipId = `court-upper-${uid}`;
  const brassGradId = `court-brass-${uid}`;
  const suitPrint = MONARCH_SUIT_PRINT[suit];

  return (
    <g>
      <defs>
        {/* Diagonal interlock passing through exact card center (126, 176) */}
        <clipPath id={upperClipId}>
          <path d="M 50 40 H 202 V 154 L 50 198 Z" />
        </clipPath>

        <linearGradient id={brassGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={MONARCH_PALETTE.brassBright} />
          <stop offset="50%" stopColor={MONARCH_PALETTE.brass} />
          <stop offset="100%" stopColor={MONARCH_PALETTE.brassBright} />
        </linearGradient>
      </defs>

      {/* Recessed Cream Court Field */}
      <rect
        x="50"
        y="40"
        width="152"
        height="272"
        rx="4"
        fill={MONARCH_PALETTE.creamTint}
        fillOpacity="0.4"
      />

      {/* Subtle Afro-Deco Arch Watermark Inside Upper & Lower Portrait Halves */}
      {[0, 180].map((angle) => (
        <g
          key={`bg-${angle}`}
          transform={`rotate(${angle} 126 176)`}
          clipPath={`url(#${upperClipId})`}
        >
          <path
            d="M 58 148 V 74 Q 58 50 82 50 H 170 Q 194 50 194 74 V 148"
            fill="none"
            stroke={MONARCH_PALETTE.brass}
            strokeOpacity="0.28"
            strokeWidth="0.9"
          />
          <circle
            cx="126"
            cy="104"
            r="42"
            fill="none"
            stroke={suitPrint.jewel}
            strokeOpacity="0.14"
            strokeWidth="0.9"
            strokeDasharray="3 4"
          />
        </g>
      ))}

      {/* True 180° Rotational Double-Ended Portrait */}
      <g clipPath={`url(#${upperClipId})`}>{upperHalf}</g>
      <g transform="rotate(180 126 176)" clipPath={`url(#${upperClipId})`}>
        {upperHalf}
      </g>

      {/* Inner Court Corner Master Suit Marks (Top-Left & 180° Bottom-Right) */}
      {[0, 180].map((angle) => (
        <g key={`pip-${angle}`} transform={`rotate(${angle} 126 176)`}>
          <circle
            cx="67"
            cy="58"
            r="11.5"
            fill={MONARCH_PALETTE.ivoryPaper}
            fillOpacity="0.88"
            stroke={MONARCH_PALETTE.brass}
            strokeOpacity="0.65"
            strokeWidth="0.9"
          />
          <MasterSuitGlyph
            suit={suit}
            cx={67}
            cy={58}
            size={15.5}
            detail="pip"
          />
        </g>
      ))}

      {/* Interlocking Diagonal Afro-Deco Brass Sash */}
      <line
        x1="50"
        y1="198"
        x2="202"
        y2="154"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="5.4"
      />
      <line
        x1="50"
        y1="198"
        x2="202"
        y2="154"
        stroke={`url(#${brassGradId})`}
        strokeWidth="3.2"
      />
      <line
        x1="54"
        y1="196.8"
        x2="198"
        y2="155.2"
        stroke={MONARCH_PALETTE.ivoryHighlight}
        strokeOpacity="0.45"
        strokeWidth="0.7"
        strokeDasharray="4 6"
      />

      {/* Central 180°-Symmetric Suit-Jewel Keystone */}
      <g transform="translate(126 176)">
        <polygon
          points="0,-12.5 12.5,0 0,12.5 -12.5,0"
          fill={MONARCH_PALETTE.inkObsidian}
          stroke={`url(#${brassGradId})`}
          strokeWidth="1.5"
        />
        <polygon
          points="0,-7.8 7.8,0 0,7.8 -7.8,0"
          fill={suitPrint.jewel}
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="0.8"
        />
        {/* Subtle rotational role cue inside keystone */}
        {roleGlyph === "KING" && (
          <path
            d="M -3.4 -1.2 A 3.6 3.6 0 1 1 3.4 1.2 M 3.4 1.2 A 3.6 3.6 0 1 1 -3.4 -1.2"
            fill="none"
            stroke={MONARCH_PALETTE.ivoryHighlight}
            strokeWidth="0.95"
            strokeDasharray="4 3"
          />
        )}
        {roleGlyph === "QUEEN" && (
          <polygon
            points="0,-3.2 3.2,0 0,3.2 -3.2,0"
            fill={MONARCH_PALETTE.ivoryHighlight}
          />
        )}
        {roleGlyph === "JACK" && (
          <g fill="none" stroke={MONARCH_PALETTE.ivoryHighlight} strokeWidth="0.95">
            <path d="M -2.8 -1.2 L 0 -3.6 L 2.8 -1.2" />
            <path d="M -2.8 1.2 L 0 3.6 L 2.8 1.2" />
          </g>
        )}
      </g>

      {/* Crisp Double-Hairline Brass Court Box */}
      <rect
        x="50"
        y="40"
        width="152"
        height="272"
        rx="4"
        fill="none"
        stroke={`url(#${brassGradId})`}
        strokeWidth="1.5"
      />
      <rect
        x="53.5"
        y="43.5"
        width="145"
        height="265"
        rx="2.5"
        fill="none"
        stroke={MONARCH_PALETTE.brass}
        strokeOpacity="0.45"
        strokeWidth="0.7"
      />

      {/* Corner Brass Diamond Pins */}
      <g
        fill={MONARCH_PALETTE.brassBright}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="0.6"
      >
        <polygon points="50,40 53.5,43.5 50,47 46.5,43.5" />
        <polygon points="202,40 205.5,43.5 202,47 198.5,43.5" />
        <polygon points="50,312 53.5,308.5 50,305 46.5,308.5" />
        <polygon points="202,312 205.5,308.5 202,305 198.5,308.5" />
      </g>
    </g>
  );
}