"use client";

import { MONARCH_PALETTE } from "../../card-tokens";
import { MONARCH_SERIF_FONT } from "../CardFrame";
import { MasterSuitGlyph } from "../suits/MasterSuitGlyph";
import type { JokerArtworkProps } from "./FireJokerArtwork";

/**
 * Single upper-half composition for the Shadow Joker (Moon Trickster).
 * Rendered twice (0° and 180° around 126, 176) and clipped cleanly along the diagonal sash.
 */
function ShadowJokerUpperHalf() {
  return (
    <g>
      {/* Subtle Crescent-Moon & Star Engraving in Upper Backdrop */}
      <path
        d="M 100 54 A 34 34 0 1 0 152 54 A 27 27 0 1 1 100 54 Z"
        fill={MONARCH_PALETTE.jokerViolet}
        fillOpacity="0.16"
        stroke={MONARCH_PALETTE.brass}
        strokeOpacity="0.38"
        strokeWidth="0.9"
      />
      <g fill={MONARCH_PALETTE.brass} fillOpacity="0.65">
        <polygon points="68,54 70,57 68,60 66,57" />
        <polygon points="184,54 186,57 184,60 182,57" />
        <polygon points="126,48 128.5,51.5 126,55 123.5,51.5" />
      </g>

      {/* Obsidian & Violet Tunic Shoulders Meeting the Diagonal Sash */}
      <path
        d="M 52 198 L 66 156 Q 94 142 126 142 Q 158 142 186 156 L 200 162 V 198 Z"
        fill={MONARCH_PALETTE.inkObsidian}
      />
      {/* Violet & Emerald Geometric Shoulders */}
      <polygon
        points="66,156 98,144 108,176 58,186"
        fill={MONARCH_PALETTE.jokerViolet}
        fillOpacity="0.55"
      />
      <polygon
        points="186,156 154,144 144,172 194,166"
        fill={MONARCH_PALETTE.backEmerald}
        fillOpacity="0.72"
      />
      <g
        fill="none"
        stroke={MONARCH_PALETTE.jokerCyan}
        strokeWidth="0.85"
        strokeOpacity="0.55"
      >
        <polygon points="84,166 93,159 102,166 93,173" />
        <polygon points="150,159 159,152 168,159 159,166" />
      </g>

      {/* Twin-Crescent Lunar Jester Hood */}
      {/* Left Sweeping Crescent Horn */}
      <path
        d="M 103 88 C 94 64 78 50 61 56 C 72 64 72 78 65 89 C 76 92 86 86 96 95 Z"
        fill={MONARCH_PALETTE.inkObsidian}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M 97 84 C 90 68 79 59 69 60"
        fill="none"
        stroke={MONARCH_PALETTE.jokerCyan}
        strokeWidth="1"
        strokeLinecap="round"
        strokeOpacity="0.8"
      />

      {/* Right Sweeping Crescent Horn */}
      <path
        d="M 149 88 C 158 64 174 50 191 56 C 180 64 180 78 187 89 C 176 92 166 86 156 95 Z"
        fill={MONARCH_PALETTE.jokerViolet}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M 155 84 C 162 68 173 59 183 60"
        fill="none"
        stroke={MONARCH_PALETTE.jokerCyan}
        strokeWidth="1"
        strokeLinecap="round"
        strokeOpacity="0.8"
      />

      {/* Central Hood Crown Cap */}
      <path
        d="M 100 91 C 103 68 113 60 126 58 C 139 60 149 68 152 91 Q 126 82 100 91 Z"
        fill={MONARCH_PALETTE.inkObsidian}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.2"
      />
      {/* Violet Left Crown Facet */}
      <path
        d="M 126 59 C 137 61 146 69 149 88 L 126 83 Z"
        fill={MONARCH_PALETTE.jokerViolet}
        fillOpacity="0.72"
      />

      {/* Hanging Brass Bells + Spade (Left) & Club (Right) Charms */}
      <g>
        {/* Left Bell + Spade */}
        <circle
          cx="65"
          cy="93"
          r="4"
          fill={MONARCH_PALETTE.brassBright}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.1"
        />
        <MasterSuitGlyph
          suit="SPADES"
          cx={65}
          cy={105}
          size={11}
          detail="index"
          fill={MONARCH_PALETTE.inkObsidian}
        />

        {/* Right Bell + Club */}
        <circle
          cx="187"
          cy="93"
          r="4"
          fill={MONARCH_PALETTE.brassBright}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.1"
        />
        <MasterSuitGlyph
          suit="CLUBS"
          cx={187}
          cy={105}
          size={11}
          detail="index"
          fill={MONARCH_PALETTE.backEmerald}
        />
      </g>

      {/* Sharp Lunar Brow Diadem */}
      <path
        d="M 98 92 Q 126 82 154 92 L 151 99 Q 126 91 101 99 Z"
        fill={MONARCH_PALETTE.brass}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
      />
      <polygon
        points="126,80 131,89 126,96 121,89"
        fill={MONARCH_PALETTE.jokerCyan}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="0.95"
      />

      {/* Neck & Sculpted Deep Mahogany Human Face */}
      <path
        d="M 116 130 V 145 Q 126 150 136 145 V 130 Z"
        fill="#57311D"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.2"
      />
      <path
        d="M 103 97 C 102 114 108 126 117 134 C 122 138 130 138 135 134 C 144 126 150 114 149 97 Q 126 90 103 97 Z"
        fill="#76462C"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.45"
      />
      {/* Cheekbone Sculpted Highlights */}
      <path
        d="M 106 113 Q 112 117 118 114 Q 112 121 107 119 Z"
        fill="#966143"
        fillOpacity="0.65"
      />
      <path
        d="M 146 113 Q 140 117 134 114 Q 140 121 145 119 Z"
        fill="#966143"
        fillOpacity="0.65"
      />

      {/* Sharp Obsidian Masquerade Half-Mask */}
      <path
        d="M 99 102 L 114 96 L 126 102 L 138 96 L 153 102 L 147 113 L 135 115 L 126 109.5 L 117 115 L 105 113 Z"
        fill={MONARCH_PALETTE.inkObsidian}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Luminous Half-Lidded Cyan Eyes & Confident Brows */}
      <path
        d="M 107 101.5 L 119.5 103"
        fill="none"
        stroke={MONARCH_PALETTE.jokerCyan}
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path
        d="M 132.5 103 L 145 101.5"
        fill="none"
        stroke={MONARCH_PALETTE.jokerCyan}
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path
        d="M 107.5 106.5 Q 113.5 103.5 119.5 106.5 Q 113.5 109.2 107.5 106.5 Z"
        fill={MONARCH_PALETTE.jokerCyan}
      />
      <circle cx="113.8" cy="106.4" r="1.65" fill={MONARCH_PALETTE.inkObsidian} />
      <circle cx="114.5" cy="105.8" r="0.55" fill={MONARCH_PALETTE.ivoryHighlight} />

      <path
        d="M 132.5 106.5 Q 138.5 103.5 144.5 106.5 Q 138.5 109.2 132.5 106.5 Z"
        fill={MONARCH_PALETTE.jokerCyan}
      />
      <circle cx="138.2" cy="106.4" r="1.65" fill={MONARCH_PALETTE.inkObsidian} />
      <circle cx="138.9" cy="105.8" r="0.55" fill={MONARCH_PALETTE.ivoryHighlight} />

      {/* Sculpted Nose */}
      <path
        d="M 126 109 L 124.5 116.8 Q 126 118 127.6 116.8"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
        strokeLinecap="round"
      />

      {/* Knowing, Slightly Sinister Asymmetric Smirk */}
      <path
        d="M 116 123.2 Q 127 128 138 120.2"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M 119 124.2 Q 128 126.5 135 122.2"
        fill="none"
        stroke={MONARCH_PALETTE.ivoryHighlight}
        strokeWidth="0.9"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />

      {/* Emerald-Violet Geometric Pointed Collar */}
      <g stroke={MONARCH_PALETTE.brass} strokeWidth="1.15" strokeLinejoin="round">
        <polygon points="94,142 73,155 96,161 108,144" fill={MONARCH_PALETTE.backEmerald} />
        <polygon points="108,144 96,164 116,165 122,146" fill={MONARCH_PALETTE.jokerViolet} />
        <polygon points="144,144 156,164 136,165 130,146" fill={MONARCH_PALETTE.jokerViolet} />
        <polygon points="158,142 179,155 156,161 144,144" fill={MONARCH_PALETTE.backEmerald} />
        <polygon points="118,145 126,167 134,145" fill={MONARCH_PALETTE.inkObsidian} />
      </g>

      {/* Collar Cyan-Brass Tip Studs */}
      <g fill={MONARCH_PALETTE.jokerCyan} stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="0.8">
        <circle cx="73" cy="155" r="2.1" />
        <circle cx="96" cy="163" r="2.1" />
        <circle cx="156" cy="163" r="2.1" />
        <circle cx="179" cy="155" r="2.1" />
      </g>

      {/* Hanging Brushed-Brass +5 Medallion at Collar Clasp */}
      <circle
        cx="126"
        cy="151"
        r="10.5"
        fill={MONARCH_PALETTE.creamTint}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.5"
      />
      <circle
        cx="126"
        cy="151"
        r="8.2"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeOpacity="0.45"
        strokeWidth="0.7"
      />
      <text
        x="126"
        y="154.8"
        textAnchor="middle"
        fill={MONARCH_PALETTE.inkObsidian}
        fontFamily={MONARCH_SERIF_FONT}
        fontSize="10.5"
        fontWeight="900"
      >
        +5
      </text>
    </g>
  );
}

/**
 * Shadow Joker — The Moon Trickster:
 * Double-ended 180° rotational composition inside the standard Nairobi Monarch court frame.
 */
export function ShadowJokerArtwork({ uid }: JokerArtworkProps) {
  const upperClipId = `shadow-joker-upper-${uid}`;
  const brassGradId = `shadow-joker-brass-${uid}`;

  return (
    <g>
      <defs>
        <clipPath id={upperClipId}>
          <path d="M 50 40 H 202 V 154 L 50 198 Z" />
        </clipPath>

        <linearGradient id={brassGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={MONARCH_PALETTE.brassBright} />
          <stop offset="50%" stopColor={MONARCH_PALETTE.brass} />
          <stop offset="100%" stopColor={MONARCH_PALETTE.brassBright} />
        </linearGradient>
      </defs>

      {/* Court Box Recessed Backdrop */}
      <rect
        x="50"
        y="40"
        width="152"
        height="272"
        rx="4"
        fill={MONARCH_PALETTE.creamTint}
        fillOpacity="0.42"
      />

      {/* True 180° Rotational Double-Ended Portrait */}
      <g clipPath={`url(#${upperClipId})`}>
        <ShadowJokerUpperHalf />
      </g>
      <g transform="rotate(180 126 176)" clipPath={`url(#${upperClipId})`}>
        <ShadowJokerUpperHalf />
      </g>

      {/* Interlocking Diagonal Afro-Deco Brass Sash */}
      <line
        x1="50"
        y1="198"
        x2="202"
        y2="154"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="5.2"
      />
      <line
        x1="50"
        y1="198"
        x2="202"
        y2="154"
        stroke={`url(#${brassGradId})`}
        strokeWidth="3"
      />

      {/* Central 180°-Symmetric Lunar Diamond Keystone */}
      <g transform="translate(126 176)">
        <polygon
          points="0,-13 13,0 0,13 -13,0"
          fill={MONARCH_PALETTE.inkObsidian}
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="1.6"
        />
        <polygon
          points="0,-7.5 7.5,0 0,7.5 -7.5,0"
          fill={MONARCH_PALETTE.jokerViolet}
          stroke={MONARCH_PALETTE.jokerCyan}
          strokeWidth="0.9"
        />
        <polygon
          points="0,-3.2 3.2,0 0,3.2 -3.2,0"
          fill={MONARCH_PALETTE.jokerCyan}
        />
      </g>

      {/* Crisp Double-Hairline Brass Court Frame */}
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
      <g fill={MONARCH_PALETTE.brassBright} stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="0.6">
        <polygon points="50,40 53.5,43.5 50,47 46.5,43.5" />
        <polygon points="202,40 205.5,43.5 202,47 198.5,43.5" />
        <polygon points="50,312 53.5,308.5 50,305 46.5,308.5" />
        <polygon points="202,312 205.5,308.5 202,305 198.5,308.5" />
      </g>
    </g>
  );
}