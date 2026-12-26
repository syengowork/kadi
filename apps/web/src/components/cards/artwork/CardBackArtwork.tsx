"use client";

import { useId } from "react";
import { MONARCH_PALETTE } from "../card-tokens";
import { CARD_SVG_HEIGHT, CARD_SVG_WIDTH, CARD_VIEWBOX } from "./CardFrame";
import { MasterSuitGlyph } from "./suits/MasterSuitGlyph";

export interface CardBackArtworkProps {
  readonly className?: string;
  readonly decorative?: boolean;
  readonly idPrefix?: string;
}

/**
 * Strictly 180-degree rotationally symmetric Nairobi Monarch card back:
 * rotating the card upside down produces pixel-for-pixel identical geometry.
 */
export function CardBackArtwork({
  className = "h-full w-full",
  decorative = false,
  idPrefix
}: CardBackArtworkProps) {
  const reactId = useId();
  const uid = idPrefix ?? reactId.replace(/:/g, "");
  const fieldGradId = `monarch-back-field-${uid}`;
  const brassGradId = `monarch-back-brass-${uid}`;
  const latticePatternId = `monarch-back-lattice-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={CARD_VIEWBOX}
      width={CARD_SVG_WIDTH}
      height={CARD_SVG_HEIGHT}
      className={className}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Nairobi Monarch Kadi card back"}
    >
      <defs>
        {/* Symmetric radial midnight-navy-to-emerald velvet sheen centered at (126, 176) */}
        <radialGradient id={fieldGradId} cx="50%" cy="50%" r="68%">
          <stop offset="0%" stopColor={MONARCH_PALETTE.backEmeraldBright} />
          <stop offset="52%" stopColor={MONARCH_PALETTE.backEmerald} />
          <stop offset="100%" stopColor={MONARCH_PALETTE.backMidnight} />
        </radialGradient>

        {/* Symmetric brushed-brass foil gradient (identical at 0° and 180°) */}
        <linearGradient id={brassGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={MONARCH_PALETTE.brassBright} />
          <stop offset="50%" stopColor={MONARCH_PALETTE.brass} />
          <stop offset="100%" stopColor={MONARCH_PALETTE.brassBright} />
        </linearGradient>

        {/* Interlocking Afro-Deco diamond lattice centered symmetrically */}
        <pattern
          id={latticePatternId}
          x="14"
          y="8"
          width="28"
          height="28"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 14 1.5 L 26.5 14 L 14 26.5 L 1.5 14 Z"
            fill="none"
            stroke={MONARCH_PALETTE.brass}
            strokeOpacity="0.34"
            strokeWidth="0.95"
          />
          <path
            d="M 14 6.5 L 21.5 14 L 14 21.5 L 6.5 14 Z"
            fill="none"
            stroke={MONARCH_PALETTE.brassBright}
            strokeOpacity="0.2"
            strokeWidth="0.65"
          />
          <polygon
            points="14,11.8 16.2,14 14,16.2 11.8,14"
            fill={MONARCH_PALETTE.brassBright}
            fillOpacity="0.3"
          />
        </pattern>
      </defs>

      {/* Warm Ivory Print Margin (classic luxury playing-card edge) */}
      <rect
        x="2"
        y="2"
        width="248"
        height="348"
        rx="16"
        fill={MONARCH_PALETTE.ivoryPaper}
        stroke={`url(#${brassGradId})`}
        strokeWidth="2.4"
      />

      {/* Deep Midnight-Emerald Velvet Field */}
      <rect
        x="11"
        y="11"
        width="230"
        height="330"
        rx="11"
        fill={`url(#${fieldGradId})`}
        stroke={`url(#${brassGradId})`}
        strokeWidth="2"
      />

      {/* Afro-Deco Brass Lattice */}
      <rect
        x="17"
        y="17"
        width="218"
        height="318"
        rx="8"
        fill={`url(#${latticePatternId})`}
      />

      {/* Double Architectural Inner Frame */}
      <rect
        x="18"
        y="18"
        width="216"
        height="316"
        rx="7.5"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeOpacity="0.6"
        strokeWidth="1.15"
      />
      <rect
        x="23"
        y="23"
        width="206"
        height="306"
        rx="5"
        fill="none"
        stroke={MONARCH_PALETTE.brass}
        strokeOpacity="0.42"
        strokeWidth="0.8"
      />

      {/* 180°-Symmetric Art Deco Corner Brackets, Axial Finials & Four-Suit Crest */}
      {[0, 180].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 126 176)`}>
          {/* Stepped Art Deco Top-Left & Top-Right Corner Filigree */}
          <path
            d="M 28 54 V 34 H 34 V 28 H 54"
            fill="none"
            stroke={`url(#${brassGradId})`}
            strokeWidth="1.8"
          />
          <path
            d="M 224 54 V 34 H 218 V 28 H 198"
            fill="none"
            stroke={`url(#${brassGradId})`}
            strokeWidth="1.8"
          />
          <polygon
            points="39,39 43,35 47,39 43,43"
            fill={MONARCH_PALETTE.brassBright}
            fillOpacity="0.75"
          />
          <polygon
            points="213,39 209,35 205,39 209,43"
            fill={MONARCH_PALETTE.brassBright}
            fillOpacity="0.75"
          />

          {/* Axial Spearhead Finial */}
          <polygon
            points="126,33 141,48 126,63 111,48"
            fill={MONARCH_PALETTE.backMidnight}
            stroke={`url(#${brassGradId})`}
            strokeWidth="1.4"
          />
          <polygon
            points="126,41 133,48 126,55 119,48"
            fill={`url(#${brassGradId})`}
          />
          <line
            x1="126"
            y1="63"
            x2="126"
            y2="96"
            stroke={MONARCH_PALETTE.brass}
            strokeWidth="1.4"
          />

          {/* Four-Suit Symmetric Arch (all 4 master suits paired cleanly at 0° & 180°) */}
          <circle
            cx="84"
            cy="88"
            r="12"
            fill={MONARCH_PALETTE.backMidnight}
            stroke={MONARCH_PALETTE.brass}
            strokeWidth="1.1"
          />
          <MasterSuitGlyph
            suit="DIAMONDS"
            cx={84}
            cy={88}
            size={13}
            detail="index"
            fill={MONARCH_PALETTE.brassBright}
          />

          <circle
            cx="111"
            cy="77"
            r="11"
            fill={MONARCH_PALETTE.backMidnight}
            stroke={MONARCH_PALETTE.brass}
            strokeWidth="1.1"
          />
          <MasterSuitGlyph
            suit="SPADES"
            cx={111}
            cy={77}
            size={12.5}
            detail="index"
            fill={MONARCH_PALETTE.brassBright}
          />

          <circle
            cx="141"
            cy="77"
            r="11"
            fill={MONARCH_PALETTE.backMidnight}
            stroke={MONARCH_PALETTE.brass}
            strokeWidth="1.1"
          />
          <MasterSuitGlyph
            suit="HEARTS"
            cx={141}
            cy={77}
            size={12.5}
            detail="index"
            fill={MONARCH_PALETTE.brassBright}
          />

          <circle
            cx="168"
            cy="88"
            r="12"
            fill={MONARCH_PALETTE.backMidnight}
            stroke={MONARCH_PALETTE.brass}
            strokeWidth="1.1"
          />
          <MasterSuitGlyph
            suit="CLUBS"
            cx={168}
            cy={88}
            size={13}
            detail="index"
            fill={MONARCH_PALETTE.brassBright}
          />

          {/* Side Mid-Rail Chevron Accent */}
          <polygon
            points="31,176 41,166 47,176 41,186"
            fill={MONARCH_PALETTE.backMidnight}
            stroke={MONARCH_PALETTE.brass}
            strokeWidth="1.1"
          />
          <polygon
            points="37,176 41,172 44,176 41,180"
            fill={MONARCH_PALETTE.brassBright}
          />
        </g>
      ))}

      {/* Central Octagonal Monarch Crest */}
      <polygon
        points="126,104 176,134 176,218 126,248 76,218 76,134"
        fill={MONARCH_PALETTE.backMidnight}
        stroke={`url(#${brassGradId})`}
        strokeWidth="2.8"
      />
      <polygon
        points="126,113 168,139 168,213 126,239 84,213 84,139"
        fill={MONARCH_PALETTE.backEmerald}
        fillOpacity="0.45"
        stroke={MONARCH_PALETTE.brass}
        strokeOpacity="0.72"
        strokeWidth="1.2"
      />

      {/* Original 180°-Symmetric Twin-K KADI Monogram */}
      {[0, 180].map((angle) => (
        <g key={`monogram-${angle}`} transform={`rotate(${angle} 126 176)`}>
          <path
            d="M 105 142 L 105 210 M 105 176 L 139 142 M 118 163 L 143 210"
            fill="none"
            stroke={`url(#${brassGradId})`}
            strokeWidth="4.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ))}

      {/* Center Brass Diamond Keystone */}
      <polygon
        points="126,163 139,176 126,189 113,176"
        fill={MONARCH_PALETTE.backMidnight}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="2"
      />
      <polygon
        points="126,169 133,176 126,183 119,176"
        fill={MONARCH_PALETTE.brassBright}
      />
    </svg>
  );
}