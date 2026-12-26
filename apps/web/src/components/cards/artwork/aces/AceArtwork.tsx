"use client";

import type { Suit } from "@kadi/game-engine";
import { MONARCH_PALETTE, MONARCH_SUIT_PRINT } from "../../card-tokens";
import { MONARCH_SERIF_FONT } from "../CardFrame";
import { MasterSuitGlyph } from "../suits/MasterSuitGlyph";

export interface AceArtworkProps {
  readonly suit: Suit;
  readonly uid: string;
}

const SOVEREIGN_RAY_ANGLES = [
  0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165,
  180, 195, 210, 225, 240, 255, 270, 285, 300, 315, 330, 345
] as const;

/**
 * Ace of Spades — The Sovereign Seal:
 * Signature centerpiece of the Nairobi Monarch deck featuring a monumental obsidian spade,
 * engraved Afro-Deco brass seal, subtle cobalt bevels, twin-K crest, and stepped border.
 */
function AceOfSpadesSeal({ uid }: { readonly uid: string }) {
  const brassGradId = `ace-spades-brass-${uid}`;
  const cobaltGradId = `ace-spades-cobalt-${uid}`;

  return (
    <g>
      <defs>
        <linearGradient id={brassGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={MONARCH_PALETTE.brassBright} />
          <stop offset="50%" stopColor={MONARCH_PALETTE.brass} />
          <stop offset="100%" stopColor={MONARCH_PALETTE.brassBright} />
        </linearGradient>

        <linearGradient id={cobaltGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={MONARCH_PALETTE.jewelSpades} stopOpacity="0.62" />
          <stop offset="100%" stopColor={MONARCH_PALETTE.inkObsidian} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Recessed Heirloom Seal Panel */}
      <rect
        x="50"
        y="42"
        width="152"
        height="268"
        rx="4"
        fill={MONARCH_PALETTE.creamTint}
        fillOpacity="0.34"
        stroke={`url(#${brassGradId})`}
        strokeWidth="1.4"
      />
      <rect
        x="55"
        y="47"
        width="142"
        height="258"
        rx="2.5"
        fill="none"
        stroke={MONARCH_PALETTE.brass}
        strokeOpacity="0.52"
        strokeWidth="0.75"
      />

      {/* Stepped Afro-Deco Corner Brackets + Top/Bottom Axial Finials */}
      {[0, 180].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 126 176)`}>
          <path
            d="M 59 69 V 55 H 65 V 51 H 79"
            fill="none"
            stroke={`url(#${brassGradId})`}
            strokeWidth="1.4"
          />
          <path
            d="M 193 69 V 55 H 187 V 51 H 173"
            fill="none"
            stroke={`url(#${brassGradId})`}
            strokeWidth="1.4"
          />
          {/* Axial diamond crown finial */}
          <polygon
            points="126,51 134,59 126,67 118,59"
            fill={MONARCH_PALETTE.ivoryPaper}
            stroke={`url(#${brassGradId})`}
            strokeWidth="1.15"
          />
          <polygon
            points="126,55 130,59 126,63 122,59"
            fill={MONARCH_PALETTE.inkObsidian}
          />
          <line
            x1="86"
            y1="59"
            x2="114"
            y2="59"
            stroke={MONARCH_PALETTE.brass}
            strokeOpacity="0.6"
            strokeWidth="0.85"
          />
          <line
            x1="138"
            y1="59"
            x2="166"
            y2="59"
            stroke={MONARCH_PALETTE.brass}
            strokeOpacity="0.6"
            strokeWidth="0.85"
          />
        </g>
      ))}

      {/* Subtle Engraved Micro-Typography (Mirrored Heritage Framing) */}
      <text
        x="126"
        y="83"
        textAnchor="middle"
        fill={MONARCH_PALETTE.brassDeep}
        fontFamily={MONARCH_SERIF_FONT}
        fontSize="7.5"
        fontWeight="800"
        letterSpacing="3.8"
      >
        NAIROBI MONARCH
      </text>
      <text
        x="126"
        y="274"
        textAnchor="middle"
        fill={MONARCH_PALETTE.brassDeep}
        fontFamily={MONARCH_SERIF_FONT}
        fontSize="7.5"
        fontWeight="800"
        letterSpacing="4.6"
      >
        KADI · EST. 2026
      </text>

      {/* Delicate Sunburst Orbit Behind the Sovereign Spade */}
      <g stroke={MONARCH_PALETTE.brass} strokeOpacity="0.38">
        {SOVEREIGN_RAY_ANGLES.map((deg, idx) => (
          <line
            key={deg}
            x1="126"
            y1={idx % 2 === 0 ? "105" : "111"}
            x2="126"
            y2="118"
            strokeWidth={idx % 2 === 0 ? "1.1" : "0.7"}
            transform={`rotate(${deg} 126 176)`}
          />
        ))}
      </g>

      <circle
        cx="126"
        cy="176"
        r="64"
        fill="none"
        stroke={MONARCH_PALETTE.brass}
        strokeOpacity="0.45"
        strokeWidth="0.95"
      />
      <circle
        cx="126"
        cy="176"
        r="58"
        fill="none"
        stroke={MONARCH_PALETTE.brass}
        strokeOpacity="0.35"
        strokeWidth="0.75"
        strokeDasharray="2.5 3.5"
      />

      {/* Monumental Sovereign Spade Silhouette (Centered at 126, 176) */}
      <g transform="translate(126 176) scale(5.15)">
        {/* Outer Brass Shadow Halo */}
        <path
          d="M 0 -11.6 C 2.7 -8.1 9.8 -2.9 9.8 2.4 C 9.8 6.1 7.1 8.1 4.1 8.1 C 2.5 8.1 1.4 7.3 0.9 6.3 L 2.2 9.8 L 3.8 11.4 L -3.8 11.4 L -2.2 9.8 L -0.9 6.3 C -1.4 7.3 -2.5 8.1 -4.1 8.1 C -7.1 8.1 -9.8 6.1 -9.8 2.4 C -9.8 -2.9 -2.7 -8.1 0 -11.6 Z"
          fill={MONARCH_PALETTE.inkObsidian}
          stroke={`url(#${brassGradId})`}
          strokeWidth="0.48"
        />

        {/* Subtle Cobalt Left Bevel Highlight */}
        <path
          d="M 0 -10.8 C -2.3 -7.5 -8.8 -2.6 -8.8 2.2 C -8.8 5.2 -6.5 7.0 -4.0 7.0 C -2.2 7.0 -0.9 6.0 0 4.8 Z"
          fill={`url(#${cobaltGradId})`}
        />

        {/* Engraved Inner Brass Filigree Silhouette */}
        <path
          d="M 0 -9.6 C 2.1 -6.7 7.9 -2.2 7.9 2.2 C 7.9 4.9 5.9 6.4 3.7 6.4 C 2.1 6.4 0.9 5.5 0 4.3 C -0.9 5.5 -2.1 6.4 -3.7 6.4 C -5.9 6.4 -7.9 4.9 -7.9 2.2 C -7.9 -2.2 -2.1 -6.7 0 -9.6 Z"
          fill="none"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="0.34"
          strokeOpacity="0.85"
        />

        {/* Geometric Kitenge Diamond Web Inside the Spade */}
        <polygon
          points="0,-6.6 5.0,1.1 0,4.2 -5.0,1.1"
          fill={MONARCH_PALETTE.backMidnight}
          stroke={MONARCH_PALETTE.brass}
          strokeWidth="0.36"
        />
        <polygon
          points="0,-5.0 3.5,1.1 0,3.1 -3.5,1.1"
          fill="none"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="0.24"
          strokeOpacity="0.8"
        />

        {/* Miniature Twin-K Sovereign Crest at Heart of Spade */}
        <g
          fill="none"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="0.46"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M -1.1 -1.5 V 1.9 M -1.1 0.2 L 0.9 -1.5 M -0.3 -0.5 L 1.1 1.9" />
          <path d="M 1.1 1.9 V -1.5 M 1.1 0.2 L -0.9 1.9 M 0.3 0.9 L -1.1 -1.5" />
        </g>

        {/* Central Cobalt Jewel Pinpoint */}
        <polygon
          points="0,-0.4 0.75,0.25 0,0.9 -0.75,0.25"
          fill={MONARCH_PALETTE.jewelSpades}
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="0.2"
        />

        {/* Pedestal Collar Engraving */}
        <line
          x1="-1.5"
          y1="8.7"
          x2="1.5"
          y2="8.7"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="0.32"
        />
        <line
          x1="-2.6"
          y1="10.4"
          x2="2.6"
          y2="10.4"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="0.38"
        />
      </g>
    </g>
  );
}

/** Suit-specific restrained Afro-Deco filigree flanking A♥, A♦, and A♣ */
function MinorAceOrnament({ suit }: { readonly suit: Exclude<Suit, "SPADES"> }) {
  const jewel = MONARCH_SUIT_PRINT[suit].jewel;

  switch (suit) {
    case "HEARTS":
      // Dynasty: delicate crimson-and-brass rose-bud diamond finials
      return (
        <g>
          {[0, 180].map((angle) => (
            <g key={angle} transform={`rotate(${angle} 126 176)`}>
              <path
                d="M 102 104 Q 114 90 126 84 Q 138 90 150 104"
                fill="none"
                stroke={MONARCH_PALETTE.brass}
                strokeWidth="1.2"
              />
              <polygon
                points="126,76 132,84 126,92 120,84"
                fill={jewel}
                stroke={MONARCH_PALETTE.brassBright}
                strokeWidth="1.1"
              />
              <circle cx="102" cy="104" r="2.2" fill={MONARCH_PALETTE.brass} />
              <circle cx="150" cy="104" r="2.2" fill={MONARCH_PALETTE.brass} />
            </g>
          ))}
        </g>
      );

    case "DIAMONDS":
      // Fortune: crisp geometric outer prism frame with amber-gold corner notches
      return (
        <g>
          <polygon
            points="126,82 200,176 126,270 52,176"
            fill="none"
            stroke={MONARCH_PALETTE.brass}
            strokeOpacity="0.58"
            strokeWidth="1.15"
          />
          <polygon
            points="126,92 190,176 126,260 62,176"
            fill="none"
            stroke={jewel}
            strokeOpacity="0.4"
            strokeWidth="0.85"
            strokeDasharray="4 4"
          />
          {[0, 180].map((angle) => (
            <g key={angle} transform={`rotate(${angle} 126 176)`}>
              <polygon
                points="126,75 131,82 126,89 121,82"
                fill={jewel}
                stroke={MONARCH_PALETTE.brassBright}
                strokeWidth="1"
              />
            </g>
          ))}
        </g>
      );

    case "CLUBS":
      // Alliance: sculpted emerald-and-brass botanical trefoil arcs
      return (
        <g>
          {[0, 180].map((angle) => (
            <g key={angle} transform={`rotate(${angle} 126 176)`}>
              <path
                d="M 96 106 C 106 94 116 90 126 84 C 136 90 146 94 156 106"
                fill="none"
                stroke={MONARCH_PALETTE.brass}
                strokeWidth="1.2"
              />
              <circle
                cx="126"
                cy="81"
                r="4"
                fill={jewel}
                stroke={MONARCH_PALETTE.brassBright}
                strokeWidth="1"
              />
              <circle
                cx="118.5"
                cy="87"
                r="3"
                fill={MONARCH_PALETTE.creamTint}
                stroke={MONARCH_PALETTE.brass}
                strokeWidth="1"
              />
              <circle
                cx="133.5"
                cy="87"
                r="3"
                fill={MONARCH_PALETTE.creamTint}
                stroke={MONARCH_PALETTE.brass}
                strokeWidth="1"
              />
            </g>
          ))}
        </g>
      );
  }
}

export function AceArtwork({ suit, uid }: AceArtworkProps) {
  if (suit === "SPADES") {
    return <AceOfSpadesSeal uid={uid} />;
  }

  const print = MONARCH_SUIT_PRINT[suit];

  return (
    <g>
      {/* Subtle Concentric Brass Halo */}
      <circle
        cx="126"
        cy="176"
        r="64"
        fill={MONARCH_PALETTE.creamTint}
        fillOpacity="0.28"
        stroke={MONARCH_PALETTE.brass}
        strokeOpacity="0.58"
        strokeWidth="1.25"
      />
      <circle
        cx="126"
        cy="176"
        r="56"
        fill="none"
        stroke={print.jewel}
        strokeOpacity="0.34"
        strokeWidth="0.9"
        strokeDasharray="3.5 3.5"
      />

      {/* Cardinal Brass Compass Pins */}
      {[0, 90, 180, 270].map((deg) => (
        <polygon
          key={deg}
          points="126,108 129,112 126,116 123,112"
          fill={MONARCH_PALETTE.brass}
          transform={`rotate(${deg} 126 176)`}
        />
      ))}

      {/* Restrained Suit-Specific Ornament */}
      <MinorAceOrnament suit={suit} />

      {/* Oversized Hero Master Suit Glyph */}
      <MasterSuitGlyph suit={suit} cx={126} cy={176} size={96} detail="hero" />
    </g>
  );
}