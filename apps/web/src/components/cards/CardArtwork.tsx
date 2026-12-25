"use client";

import { type Card, type PlainRank, type Suit, isJokerCard, isPlainCard } from "@kadi/game-engine";
import { useId } from "react";
import { ARENA_PALETTE, getCardTheme, getSpecialCardMeta } from "./card-tokens";

/**
 * Canonical poker-proportioned SVG canvas (63mm x 88mm at 4px/mm).
 * Shared 1:1 between 2.5D hand cards and exported Blender/Three.js UV textures.
 */
export const CARD_VIEWBOX = "0 0 252 352";
export const CARD_SVG_WIDTH = 252;
export const CARD_SVG_HEIGHT = 352;

const CARD_FONT_FAMILY =
  "'Inter', 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif";

interface SuitGlyphProps {
  readonly suit: Suit;
  readonly cx: number;
  readonly cy: number;
  readonly size: number;
  readonly fill: string;
  readonly stroke?: string;
  readonly strokeWidth?: number;
  readonly rotate180?: boolean;
}

export function SuitGlyph({
  suit,
  cx,
  cy,
  size,
  fill,
  stroke,
  strokeWidth = 0,
  rotate180 = false
}: SuitGlyphProps) {
  const scale = size / 24;
  const transform = `translate(${cx} ${cy})${rotate180 ? " rotate(180)" : ""} scale(${scale})`;

  switch (suit) {
    case "HEARTS":
      return (
        <path
          transform={transform}
          d="M 0 9.8 C -2.8 7.1 -10 2.5 -10 -3.5 C -10 -7.6 -6.9 -10.2 -3.4 -10.2 C -1.4 -10.2 -0.3 -9.1 0 -7.7 C 0.3 -9.1 1.4 -10.2 3.4 -10.2 C 6.9 -10.2 10 -7.6 10 -3.5 C 10 2.5 2.8 7.1 0 9.8 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      );
    case "DIAMONDS":
      return (
        <path
          transform={transform}
          d="M 0 -11.2 L 9.2 0 L 0 11.2 L -9.2 0 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      );
    case "CLUBS":
      return (
        <path
          transform={transform}
          d="M 0 -10.8 C 2.9 -10.8 5.1 -8.6 5.1 -5.8 C 5.1 -4.6 4.7 -3.6 4 -2.8 C 7.1 -3.1 9.8 -0.8 9.8 2.2 C 9.8 5 7.5 7.2 4.6 7.2 C 3.2 7.2 2 6.6 1.2 5.7 L 2.8 10.6 L -2.8 10.6 L -1.2 5.7 C -2 6.6 -3.2 7.2 -4.6 7.2 C -7.5 7.2 -9.8 5 -9.8 2.2 C -9.8 -0.8 -7.1 -3.1 -4 -2.8 C -4.7 -3.6 -5.1 -4.6 -5.1 -5.8 C -5.1 -8.6 -2.9 -10.8 0 -10.8 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      );
    case "SPADES":
      return (
        <path
          transform={transform}
          d="M 0 -11.2 C 3.4 -7.5 9.8 -2.3 9.8 2.6 C 9.8 6.1 7.2 8.2 4.2 8.2 C 2.5 8.2 1.4 7.4 0.9 6.5 L 2.8 11 L -2.8 11 L -0.9 6.5 C -1.4 7.4 -2.5 8.2 -4.2 8.2 C -7.2 8.2 -9.8 6.1 -9.8 2.6 C -9.8 -2.3 -3.4 -7.5 0 -11.2 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      );
  }
}

interface PipCoord {
  readonly x: number;
  readonly y: number;
  readonly flip?: boolean;
}

const PLAIN_PIP_LAYOUTS: Readonly<Record<PlainRank, readonly PipCoord[]>> = {
  "4": [
    { x: 92, y: 112 },
    { x: 160, y: 112 },
    { x: 92, y: 240, flip: true },
    { x: 160, y: 240, flip: true }
  ],
  "5": [
    { x: 92, y: 112 },
    { x: 160, y: 112 },
    { x: 126, y: 176 },
    { x: 92, y: 240, flip: true },
    { x: 160, y: 240, flip: true }
  ],
  "6": [
    { x: 92, y: 108 },
    { x: 160, y: 108 },
    { x: 92, y: 176 },
    { x: 160, y: 176 },
    { x: 92, y: 244, flip: true },
    { x: 160, y: 244, flip: true }
  ],
  "7": [
    { x: 92, y: 104 },
    { x: 160, y: 104 },
    { x: 126, y: 140 },
    { x: 92, y: 176 },
    { x: 160, y: 176 },
    { x: 92, y: 248, flip: true },
    { x: 160, y: 248, flip: true }
  ],
  "9": [
    { x: 90, y: 98 },
    { x: 162, y: 98 },
    { x: 90, y: 148 },
    { x: 162, y: 148 },
    { x: 126, y: 176 },
    { x: 90, y: 204, flip: true },
    { x: 162, y: 204, flip: true },
    { x: 90, y: 254, flip: true },
    { x: 162, y: 254, flip: true }
  ],
  "10": [
    { x: 90, y: 96 },
    { x: 162, y: 96 },
    { x: 126, y: 124 },
    { x: 90, y: 148 },
    { x: 162, y: 148 },
    { x: 90, y: 204, flip: true },
    { x: 162, y: 204, flip: true },
    { x: 126, y: 228, flip: true },
    { x: 90, y: 256, flip: true },
    { x: 162, y: 256, flip: true }
  ]
};

function SpecialCenterArtwork({
  card,
  yOffset
}: {
  readonly card: Card;
  readonly yOffset: number;
}) {
  const theme = getCardTheme(card);

  if (isJokerCard(card)) {
    const isRed = card.jokerColor === "RED";
    const primary = isRed ? "#FF4D8D" : "#A855F7";
    const secondary = isRed ? "#F59E0B" : "#22D3EE";

    return (
      <g transform={`translate(0 ${yOffset})`}>
        <polygon
          points="126,88 145,132 190,128 158,164 188,200 143,196 126,240 109,196 64,200 94,164 62,128 107,132"
          fill={primary}
          fillOpacity="0.24"
          stroke={secondary}
          strokeWidth="2.6"
        />
        <polygon
          points="126,106 174,164 126,222 78,164"
          fill="#0B0D10"
          fillOpacity="0.74"
          stroke={theme.highlight}
          strokeWidth="2.5"
        />
        <polygon
          points="126,124 156,164 126,204 96,164"
          fill={primary}
          fillOpacity="0.36"
          stroke={secondary}
          strokeWidth="1.8"
        />
        <path
          d="M 126 138 L 132 156 L 151 156 L 136 167 L 141 185 L 126 174 L 111 185 L 116 167 L 101 156 L 120 156 Z"
          fill={theme.highlight}
        />
        {isRed ? (
          <>
            <SuitGlyph suit="HEARTS" cx={96} cy={112} size={18} fill="#FF3B6B" />
            <SuitGlyph suit="DIAMONDS" cx={156} cy={112} size={18} fill="#FFB020" />
          </>
        ) : (
          <>
            <SuitGlyph suit="CLUBS" cx={96} cy={112} size={18} fill="#1AD196" />
            <SuitGlyph suit="SPADES" cx={156} cy={112} size={18} fill="#38BDF8" />
          </>
        )}
      </g>
    );
  }

  switch (card.rank) {
    case "2":
      return (
        <g transform={`translate(0 ${yOffset})`}>
          <circle
            cx="126"
            cy="166"
            r="58"
            fill="#FF3B6B"
            fillOpacity="0.14"
            stroke="#FF3B6B"
            strokeWidth="2.2"
            strokeDasharray="8 6"
          />
          <circle
            cx="126"
            cy="166"
            r="39"
            fill="#FF3B6B"
            fillOpacity="0.22"
            stroke={theme.highlight}
            strokeWidth="2"
          />
          <polygon
            points="126,110 139,146 176,141 147,166 172,197 137,185 126,220 115,185 80,197 105,166 76,141 113,146"
            fill="#FF3B6B"
            fillOpacity="0.3"
            stroke="#FF6B8B"
            strokeWidth="2"
          />
          <text
            x="126"
            y="182"
            textAnchor="middle"
            fill={ARENA_PALETTE.ivory}
            fontFamily={CARD_FONT_FAMILY}
            fontSize="46"
            fontWeight="900"
            letterSpacing="-1"
          >
            +2
          </text>
        </g>
      );

    case "3":
      return (
        <g transform={`translate(0 ${yOffset})`}>
          <polygon
            points="126,100 139,138 179,123 157,156 192,174 153,185 167,222 132,199 126,234 120,199 85,222 99,185 60,174 95,156 73,123 113,138"
            fill="#FF7A1A"
            fillOpacity="0.28"
            stroke="#FFB020"
            strokeWidth="2.2"
          />
          <circle
            cx="126"
            cy="166"
            r="37"
            fill="#17191C"
            fillOpacity="0.84"
            stroke="#FFB020"
            strokeWidth="2.6"
          />
          <text
            x="126"
            y="182"
            textAnchor="middle"
            fill="#FDE68A"
            fontFamily={CARD_FONT_FAMILY}
            fontSize="46"
            fontWeight="900"
            letterSpacing="-1"
          >
            +3
          </text>
        </g>
      );

    case "Q":
      return (
        <g transform={`translate(0 ${yOffset})`}>
          <polygon
            points="126,102 178,164 126,226 74,164"
            fill={theme.accent}
            fillOpacity="0.18"
            stroke={ARENA_PALETTE.brassBright}
            strokeWidth="2.4"
          />
          <path
            d="M 103 133 L 108 115 L 119 125 L 126 111 L 133 125 L 144 115 L 149 133 Z"
            fill={ARENA_PALETTE.brassBright}
          />
          <text
            x="126"
            y="196"
            textAnchor="middle"
            fill={ARENA_PALETTE.ivory}
            fontFamily={CARD_FONT_FAMILY}
            fontSize="66"
            fontWeight="900"
          >
            ?
          </text>
        </g>
      );

    case "8":
      return (
        <g transform={`translate(0 ${yOffset})`}>
          <circle cx="126" cy="143" r="25" fill="none" stroke={theme.accent} strokeWidth="4.2" />
          <circle cx="126" cy="187" r="29" fill="none" stroke={theme.highlight} strokeWidth="3.8" />
          <circle
            cx="126"
            cy="165"
            r="48"
            fill={theme.accent}
            fillOpacity="0.15"
            stroke={theme.border}
            strokeWidth="1.6"
            strokeDasharray="5 5"
          />
          <text
            x="126"
            y="185"
            textAnchor="middle"
            fill={ARENA_PALETTE.ivory}
            fontFamily={CARD_FONT_FAMILY}
            fontSize="54"
            fontWeight="900"
          >
            ?
          </text>
        </g>
      );

    case "J":
      return (
        <g transform={`translate(0 ${yOffset})`}>
          <circle
            cx="126"
            cy="166"
            r="52"
            fill={theme.accent}
            fillOpacity="0.16"
            stroke={theme.accent}
            strokeWidth="2.2"
          />
          <path
            d="M 84 142 L 122 142 L 114 126 L 156 153 L 114 180 L 122 164 L 84 164 Z"
            fill={theme.highlight}
          />
          <path
            d="M 102 176 L 138 176 L 131 162 L 170 187 L 131 212 L 138 198 L 102 198 Z"
            fill={theme.accent}
          />
        </g>
      );

    case "K":
      return (
        <g transform={`translate(0 ${yOffset})`}>
          <path
            d="M 80 148 A 50 50 0 0 1 166 133"
            fill="none"
            stroke={ARENA_PALETTE.brassBright}
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <polygon points="170,123 174,144 155,137" fill={ARENA_PALETTE.brassBright} />
          <path
            d="M 172 184 A 50 50 0 0 1 86 199"
            fill="none"
            stroke={theme.accent}
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <polygon points="82,209 78,188 97,195" fill={theme.accent} />
          <path
            d="M 93 185 L 89 149 L 110 164 L 126 139 L 142 164 L 163 149 L 159 185 Z"
            fill={ARENA_PALETTE.brass}
            stroke={ARENA_PALETTE.brassBright}
            strokeWidth="2.2"
          />
          <rect x="93" y="187" width="66" height="8" rx="3" fill={ARENA_PALETTE.brassBright} />
        </g>
      );

    case "A":
      return (
        <g transform={`translate(0 ${yOffset})`}>
          <circle cx="126" cy="166" r="58" fill={theme.accent} fillOpacity="0.16" />
          <path
            d="M 126 102 L 178 123 L 172 177 C 168 206 147 222 126 232 C 105 222 84 206 80 177 L 74 123 Z"
            fill="#111418"
            stroke={ARENA_PALETTE.brassBright}
            strokeWidth="3.6"
          />
          <path
            d="M 126 114 L 166 131 L 161 174 C 158 197 142 210 126 218 C 110 210 94 197 91 174 L 86 131 Z"
            fill={theme.accent}
            fillOpacity="0.22"
            stroke={theme.highlight}
            strokeWidth="1.6"
          />
          <SuitGlyph
            suit={card.suit}
            cx={126}
            cy={166}
            size={48}
            fill={theme.accent}
            stroke={theme.highlight}
            strokeWidth={1.2}
          />
        </g>
      );

    default:
      return null;
  }
}

export interface CardFaceSvgProps {
  readonly card: Card;
  readonly className?: string;
  /** Hide small-card role pills when scaled down below ~90px wide. */
  readonly showRoleTag?: boolean;
  /** True inside accessible buttons so screen readers don't double-announce. */
  readonly decorative?: boolean;
  /** Deterministic SVG gradient ID prefix for reproducible texture export. */
  readonly idPrefix?: string;
}

export function CardFaceSvg({
  card,
  className = "h-full w-full",
  showRoleTag = true,
  decorative = false,
  idPrefix
}: CardFaceSvgProps) {
  const reactId = useId();
  const uid = idPrefix ?? reactId.replace(/:/g, "");
  const theme = getCardTheme(card);
  const meta = getSpecialCardMeta(card);

  const bgGradId = `bg-${uid}`;
  const glowGradId = `glow-${uid}`;
  const frameGradId = `frame-${uid}`;

  const cornerRank = isJokerCard(card) ? "★" : card.rank;
  const centerYOffset = showRoleTag ? 0 : 10;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={CARD_VIEWBOX}
      width={CARD_SVG_WIDTH}
      height={CARD_SVG_HEIGHT}
      className={className}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : `${card.rank} ${card.suit ?? card.jokerColor}`}
    >
      <defs>
        <linearGradient id={bgGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={theme.bgTop} />
          <stop offset="100%" stopColor={theme.bgBottom} />
        </linearGradient>

        <radialGradient id={glowGradId} cx="50%" cy="47%" r="48%">
          <stop
            offset="0%"
            stopColor={theme.accent}
            stopOpacity={meta.isPower ? "0.34" : "0.16"}
          />
          <stop offset="100%" stopColor={theme.bgBottom} stopOpacity="0" />
        </radialGradient>

        <linearGradient id={frameGradId} x1="0" y1="0" x2="1" y2="1">
          <stop
            offset="0%"
            stopColor={meta.isPower ? ARENA_PALETTE.brassBright : theme.border}
          />
          <stop offset="50%" stopColor={theme.accent} />
          <stop
            offset="100%"
            stopColor={meta.isPower ? ARENA_PALETTE.brass : theme.border}
          />
        </linearGradient>
      </defs>

      {/* Outer Card Body */}
      <rect
        x="2"
        y="2"
        width="248"
        height="348"
        rx="18"
        fill={`url(#${bgGradId})`}
        stroke={`url(#${frameGradId})`}
        strokeWidth={meta.isPower ? "3.8" : "2.6"}
      />

      {/* Ambient Center Glow */}
      <rect x="6" y="6" width="240" height="340" rx="15" fill={`url(#${glowGradId})`} />

      {/* Inner Architectural Frame */}
      <rect
        x="12"
        y="12"
        width="228"
        height="328"
        rx="11"
        fill="none"
        stroke={meta.isPower ? ARENA_PALETTE.brass : theme.border}
        strokeOpacity={meta.isPower ? "0.58" : "0.28"}
        strokeWidth="1.2"
      />

      {/* Kenyan Geometric Corner Diamonds on Power Cards */}
      {meta.isPower && (
        <g fill={ARENA_PALETTE.brassBright} fillOpacity="0.75">
          <polygon points="126,16 131,21 126,26 121,21" />
          <polygon points="126,326 131,331 126,336 121,331" />
          <polygon points="18,176 23,181 18,186 13,181" />
          <polygon points="234,176 239,181 234,186 229,181" />
        </g>
      )}

      {/* Top-Left Corner Index (Sized for fast 375px fanned scanning) */}
      <g>
        <text
          x="36"
          y="52"
          textAnchor="middle"
          fill={ARENA_PALETTE.ivory}
          fontFamily={CARD_FONT_FAMILY}
          fontSize={cornerRank.length > 1 ? "30" : "36"}
          fontWeight="900"
          letterSpacing="-1.2"
        >
          {cornerRank}
        </text>
        {isJokerCard(card) ? (
          <text
            x="36"
            y="76"
            textAnchor="middle"
            fill={theme.highlight}
            fontFamily={CARD_FONT_FAMILY}
            fontSize="16"
            fontWeight="900"
          >
            +5
          </text>
        ) : (
          <SuitGlyph suit={card.suit} cx={36} cy={75} size={22} fill={theme.accent} />
        )}
      </g>

      {/* Bottom-Right 180-deg Rotated Index */}
      <g transform="rotate(180 126 176)">
        <text
          x="36"
          y="52"
          textAnchor="middle"
          fill={ARENA_PALETTE.ivory}
          fontFamily={CARD_FONT_FAMILY}
          fontSize={cornerRank.length > 1 ? "30" : "36"}
          fontWeight="900"
          letterSpacing="-1.2"
        >
          {cornerRank}
        </text>
        {isJokerCard(card) ? (
          <text
            x="36"
            y="76"
            textAnchor="middle"
            fill={theme.highlight}
            fontFamily={CARD_FONT_FAMILY}
            fontSize="16"
            fontWeight="900"
          >
            +5
          </text>
        ) : (
          <SuitGlyph suit={card.suit} cx={36} cy={75} size={22} fill={theme.accent} />
        )}
      </g>

      {/* Center Artwork */}
      {isPlainCard(card) ? (
        <g>
          {PLAIN_PIP_LAYOUTS[card.rank].map((pip, idx) => (
            <SuitGlyph
              key={idx}
              suit={card.suit}
              cx={pip.x}
              cy={pip.y}
              size={card.rank === "9" || card.rank === "10" ? 28 : 34}
              fill={theme.accent}
              stroke={theme.highlight}
              strokeWidth={0.8}
              rotate180={pip.flip}
            />
          ))}
        </g>
      ) : (
        <>
          <SpecialCenterArtwork card={card} yOffset={centerYOffset} />

          {/* Role micro-tag rendered on md/lg cards & 3D textures; hidden on xs/sm for clean readability */}
          {showRoleTag && (
            <g>
              <rect
                x="62"
                y="256"
                width="128"
                height="24"
                rx="12"
                fill="#0B0D10"
                fillOpacity="0.76"
                stroke={ARENA_PALETTE.brass}
                strokeOpacity="0.7"
                strokeWidth="1.2"
              />
              <text
                x="126"
                y="272"
                textAnchor="middle"
                fill={ARENA_PALETTE.ivory}
                fontFamily={CARD_FONT_FAMILY}
                fontSize="11.5"
                fontWeight="800"
                letterSpacing="1.5"
              >
                {meta.roleTag}
              </text>
            </g>
          )}
        </>
      )}
    </svg>
  );
}

export interface CardBackSvgProps {
  readonly className?: string;
  readonly decorative?: boolean;
  readonly idPrefix?: string;
}

/**
 * Strictly 180-degree rotationally symmetric Nairobi Midnight Lounge card back:
 * rotating the card upside down produces the exact same visual composition.
 */
export function CardBackSvg({
  className = "h-full w-full",
  decorative = false,
  idPrefix
}: CardBackSvgProps) {
  const reactId = useId();
  const uid = idPrefix ?? reactId.replace(/:/g, "");
  const emeraldGradId = `back-emerald-${uid}`;
  const brassGradId = `back-brass-${uid}`;
  const patternId = `back-lattice-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={CARD_VIEWBOX}
      width={CARD_SVG_WIDTH}
      height={CARD_SVG_HEIGHT}
      className={className}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Kadi card back"}
    >
      <defs>
        {/* Symmetric radial velvet sheen centered at (126, 176) */}
        <radialGradient id={emeraldGradId} cx="50%" cy="50%" r="65%">
          <stop offset="0%" stopColor="#1B5A4C" />
          <stop offset="58%" stopColor="#123B32" />
          <stop offset="100%" stopColor="#091E19" />
        </radialGradient>

        {/* Symmetric brass gradient (identical when rotated 180 degrees) */}
        <linearGradient id={brassGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E6C987" />
          <stop offset="50%" stopColor="#C49A52" />
          <stop offset="100%" stopColor="#E6C987" />
        </linearGradient>

        {/* Interlocking Kitenge-inspired geometric diamond lattice (centered symmetrically) */}
        <pattern
          id={patternId}
          x="14"
          y="8"
          width="28"
          height="28"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 14 2 L 26 14 L 14 26 L 2 14 Z"
            fill="none"
            stroke="#C49A52"
            strokeOpacity="0.28"
            strokeWidth="1"
          />
          <polygon points="14,10 18,14 14,18 10,14" fill="#E6C987" fillOpacity="0.18" />
        </pattern>
      </defs>

      {/* Outer Obsidian Rim */}
      <rect
        x="2"
        y="2"
        width="248"
        height="348"
        rx="18"
        fill={ARENA_PALETTE.obsidian}
        stroke={`url(#${brassGradId})`}
        strokeWidth="3.6"
      />

      {/* Inner Emerald Felt Field */}
      <rect
        x="14"
        y="14"
        width="224"
        height="324"
        rx="12"
        fill={`url(#${emeraldGradId})`}
        stroke={`url(#${brassGradId})`}
        strokeWidth="1.8"
      />

      {/* Symmetric Geometric Lattice */}
      <rect x="20" y="20" width="212" height="312" rx="9" fill={`url(#${patternId})`} />

      {/* Inner Hairline Frame */}
      <rect
        x="24"
        y="24"
        width="204"
        height="304"
        rx="7"
        fill="none"
        stroke="#E6C987"
        strokeOpacity="0.48"
        strokeWidth="1.1"
      />

      {/* Symmetric Top & Bottom Geometric Finials + Corner Chevrons (180-deg pair) */}
      {[0, 180].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 126 176)`}>
          {/* Top-left corner bracket */}
          <path
            d="M 32 52 L 32 32 L 52 32"
            fill="none"
            stroke="#E6C987"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Top-right corner bracket */}
          <path
            d="M 220 52 L 220 32 L 200 32"
            fill="none"
            stroke="#E6C987"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Axial diamond spearhead */}
          <polygon
            points="126,38 144,56 126,74 108,56"
            fill="#0B0D10"
            fillOpacity="0.55"
            stroke="#E6C987"
            strokeWidth="1.4"
          />
          <polygon points="126,48 134,56 126,64 118,56" fill={`url(#${brassGradId})`} />
          <line
            x1="126"
            y1="74"
            x2="126"
            y2="104"
            stroke="#C49A52"
            strokeOpacity="0.7"
            strokeWidth="1.5"
          />
          {/* Mirrored KADI micro-band along inner crest rim */}
          <text
            x="126"
            y="95"
            textAnchor="middle"
            fill={ARENA_PALETTE.ivory}
            fillOpacity="0.82"
            fontFamily={CARD_FONT_FAMILY}
            fontSize="9"
            fontWeight="800"
            letterSpacing="4.5"
          >
            KADI
          </text>
        </g>
      ))}

      {/* Center Octagonal Obsidian & Brass Crest */}
      <polygon
        points="126,108 178,138 178,214 126,244 74,214 74,138"
        fill={ARENA_PALETTE.obsidian}
        stroke={`url(#${brassGradId})`}
        strokeWidth="3.2"
      />
      <polygon
        points="126,118 168,143 168,209 126,234 84,209 84,143"
        fill="#123B32"
        fillOpacity="0.35"
        stroke="#C49A52"
        strokeOpacity="0.65"
        strokeWidth="1.3"
      />

      {/* 180-Degree Rotationally Symmetric Twin Geometric 'K' Monogram */}
      {[0, 180].map((angle) => (
        <g key={`k-${angle}`} transform={`rotate(${angle} 126 176)`}>
          {/* Vertical spine + twin chevron arms forming a symmetrical K-diamond */}
          <path
            d="M 108 144 L 108 208 M 108 176 L 140 144 M 120 164 L 144 208"
            fill="none"
            stroke={`url(#${brassGradId})`}
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ))}

      {/* Center Brass Diamond Keystone */}
      <polygon
        points="126,164 138,176 126,188 114,176"
        fill={ARENA_PALETTE.obsidian}
        stroke="#E6C987"
        strokeWidth="2.2"
      />
      <polygon points="126,170 132,176 126,182 120,176" fill="#E6C987" />
    </svg>
  );
}