"use client";

import { MONARCH_PALETTE } from "../../card-tokens";
import { MONARCH_SERIF_FONT } from "../CardFrame";
import { MasterSuitGlyph } from "../suits/MasterSuitGlyph";

export interface JokerArtworkProps {
  readonly uid: string;
}

const SUN_RAYS = [-52, -36, -20, 20, 36, 52] as const;

/**
 * Single upper-half composition for the Fire Joker (Sun Trickster).
 * Rendered twice (0° and 180° around 126, 176) and clipped cleanly along the diagonal sash.
 */
function FireJokerUpperHalf() {
  return (
    <g>
      {/* Subtle Radiating Sunburst Engraving Behind Hood */}
      <g stroke={MONARCH_PALETTE.brass} strokeOpacity="0.32" strokeWidth="0.9">
        {SUN_RAYS.map((deg) => (
          <line
            key={deg}
            x1="126"
            y1="108"
            x2="126"
            y2="46"
            transform={`rotate(${deg} 126 108)`}
          />
        ))}
      </g>

      {/* Crimson Tunic Shoulders Meeting the Diagonal Sash */}
      <path
        d="M 52 198 L 68 156 Q 94 142 126 142 Q 158 142 184 156 L 200 162 V 198 Z"
        fill={MONARCH_PALETTE.inkCrimson}
      />
      {/* Afro-Deco Diamond Tunic Trim */}
      <g
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1"
        strokeOpacity="0.55"
      >
        <polygon points="86,166 96,158 106,166 96,174" />
        <polygon points="146,160 156,152 166,160 156,168" />
      </g>

      {/* Three-Point Belled Crimson Jester Hood (Back Layer) */}
      {/* Left Sweeping Horn */}
      <path
        d="M 103 82 C 92 66 72 62 63 77 C 59 84 65 92 73 91 C 78 90 83 84 89 88 L 96 96 Z"
        fill={MONARCH_PALETTE.inkCrimson}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M 96 81 C 87 71 75 70 69 78"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="0.95"
        strokeLinecap="round"
      />

      {/* Right Sweeping Horn */}
      <path
        d="M 149 82 C 160 66 180 62 189 77 C 193 84 187 92 179 91 C 174 90 169 84 163 88 L 156 96 Z"
        fill={MONARCH_PALETTE.inkCrimsonLight}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M 156 81 C 165 71 177 70 183 78"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="0.95"
        strokeLinecap="round"
      />

      {/* Center Tall Jester Crown Peak */}
      <path
        d="M 101 86 C 102 62 114 48 128 48 C 138 48 145 55 144 63 C 143 68 138 69 135 66 C 133 63 130 61 126 62 C 122 63 121 71 126 78 L 151 86 Z"
        fill={MONARCH_PALETTE.inkCrimson}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Lit Gold-Crimson Fold on Center Peak */}
      <path
        d="M 126 52 C 117 54 111 66 111 81 L 126 81 Z"
        fill={MONARCH_PALETTE.jewelDiamonds}
        fillOpacity="0.28"
      />

      {/* Hanging Brass Bells + Heart (Left) & Diamond (Right) Suit Charms */}
      <g>
        {/* Left Bell + Heart */}
        <circle
          cx="65"
          cy="93"
          r="4.2"
          fill={MONARCH_PALETTE.brassBright}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.1"
        />
        <line x1="62.2" y1="93.5" x2="67.8" y2="93.5" stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="0.9" />
        <MasterSuitGlyph
          suit="HEARTS"
          cx={65}
          cy={105}
          size={11}
          detail="index"
          fill={MONARCH_PALETTE.inkCrimson}
        />

        {/* Right Bell + Diamond */}
        <circle
          cx="187"
          cy="93"
          r="4.2"
          fill={MONARCH_PALETTE.brassBright}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.1"
        />
        <line x1="184.2" y1="93.5" x2="189.8" y2="93.5" stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="0.9" />
        <MasterSuitGlyph
          suit="DIAMONDS"
          cx={187}
          cy={105}
          size={11}
          detail="index"
          fill={MONARCH_PALETTE.jewelDiamonds}
        />

        {/* Center Crown Bell */}
        <circle
          cx="143"
          cy="65"
          r="4"
          fill={MONARCH_PALETTE.brassBright}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.1"
        />
      </g>

      {/* Hood Inner Brass Brow Band */}
      <path
        d="M 98 92 Q 126 81 154 92 L 152 99 Q 126 90 100 99 Z"
        fill={MONARCH_PALETTE.brass}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.2"
      />
      <polygon
        points="126,84 130,89.5 126,95 122,89.5"
        fill={MONARCH_PALETTE.ivoryHighlight}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="0.9"
      />

      {/* Neck & Warm Sculpted Human Face */}
      <path
        d="M 116 130 V 145 Q 126 150 136 145 V 130 Z"
        fill="#7E4E31"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.2"
      />
      {/* Head Silhouette */}
      <path
        d="M 102 97 C 101 114 106 126 116 134 C 121 138 131 138 136 134 C 146 126 151 114 150 97 Q 126 90 102 97 Z"
        fill="#A46D4B"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.45"
      />
      {/* Warm Cheekbone Highlight & Jaw Shadow */}
      <path
        d="M 105 113 Q 112 117 118 114 Q 112 122 106 119 Z"
        fill="#C28B67"
        fillOpacity="0.6"
      />
      <path
        d="M 147 113 Q 140 117 134 114 Q 140 122 146 119 Z"
        fill="#C28B67"
        fillOpacity="0.6"
      />
      <path
        d="M 118 132 Q 126 136 134 132"
        fill="none"
        stroke="#6D3F25"
        strokeWidth="1.1"
      />

      {/* Crimson & Gold Pointed Masquerade Half-Mask */}
      <path
        d="M 100 103 L 114 96 L 126 101 L 138 96 L 152 103 L 148 113 L 136 115 L 126 110 L 116 115 L 104 113 Z"
        fill={MONARCH_PALETTE.inkCrimson}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />

      {/* Expressive Arched Brows & Mischievous Eyes */}
      <path
        d="M 107 101 Q 113 98 119 101"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path
        d="M 133 101 Q 139 98 145 101"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Left & Right Eye Openings */}
      <path
        d="M 107 106 Q 113 102.5 119 106 Q 113 109.5 107 106 Z"
        fill={MONARCH_PALETTE.ivoryHighlight}
      />
      <circle cx="113.5" cy="106" r="2.1" fill={MONARCH_PALETTE.inkObsidian} />
      <circle cx="114.2" cy="105.3" r="0.65" fill={MONARCH_PALETTE.ivoryHighlight} />

      <path
        d="M 133 106 Q 139 102.5 145 106 Q 139 109.5 133 106 Z"
        fill={MONARCH_PALETTE.ivoryHighlight}
      />
      <circle cx="138.5" cy="106" r="2.1" fill={MONARCH_PALETTE.inkObsidian} />
      <circle cx="139.2" cy="105.3" r="0.65" fill={MONARCH_PALETTE.ivoryHighlight} />

      {/* Sculpted Nose */}
      <path
        d="M 126 109 L 124.2 116.8 Q 126 118.2 127.8 116.8"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
        strokeLinecap="round"
      />

      {/* Playful Wide Trickster Grin */}
      <path
        d="M 114 121.5 Q 126 130.5 138 121.5 Q 126 125 114 121.5 Z"
        fill={MONARCH_PALETTE.ivoryHighlight}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M 112.5 120.8 Q 114 122 115.5 121.5 M 139.5 120.8 Q 138 122 136.5 121.5"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1"
        strokeLinecap="round"
      />

      {/* Ruffled Ivory & Crimson Scalloped Jester Collar */}
      <g stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="1.2" strokeLinejoin="round">
        <polygon points="94,142 74,154 96,161 108,144" fill={MONARCH_PALETTE.ivoryPaper} />
        <polygon points="108,144 96,163 116,165 122,146" fill={MONARCH_PALETTE.inkCrimsonLight} />
        <polygon points="144,144 156,163 136,165 130,146" fill={MONARCH_PALETTE.inkCrimsonLight} />
        <polygon points="158,142 178,154 156,161 144,144" fill={MONARCH_PALETTE.ivoryPaper} />
        <polygon points="118,145 126,166 134,145" fill={MONARCH_PALETTE.ivoryPaper} />
      </g>

      {/* Collar Brass Tip Dots */}
      <g fill={MONARCH_PALETTE.brassBright} stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="0.8">
        <circle cx="74" cy="154" r="2.2" />
        <circle cx="96" cy="162" r="2.2" />
        <circle cx="156" cy="162" r="2.2" />
        <circle cx="178" cy="154" r="2.2" />
      </g>

      {/* Hanging Brushed-Brass +5 Medallion at Collar Clasp (180° Mirrored with Portrait) */}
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
        stroke={MONARCH_PALETTE.inkCrimson}
        strokeOpacity="0.45"
        strokeWidth="0.7"
      />
      <text
        x="126"
        y="154.8"
        textAnchor="middle"
        fill={MONARCH_PALETTE.inkCrimson}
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
 * Fire Joker — The Sun Trickster:
 * Double-ended 180° rotational composition inside the standard Nairobi Monarch court frame.
 */
export function FireJokerArtwork({ uid }: JokerArtworkProps) {
  const upperClipId = `fire-joker-upper-${uid}`;
  const brassGradId = `fire-joker-brass-${uid}`;

  return (
    <g>
      <defs>
        {/* Interlocking diagonal clip passing directly through center (126, 176) */}
        <clipPath id={upperClipId}>
          <path d="M 50 40 H 202 V 154 L 50 198 Z" />
        </clipPath>

        <linearGradient id={brassGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={MONARCH_PALETTE.brassBright} />
          <stop offset="50%" stopColor={MONARCH_PALETTE.brass} />
          <stop offset="100%" stopColor={MONARCH_PALETTE.brassBright} />
        </linearGradient>
      </defs>

      {/* Court Box Recessed Warm Ivory-Cream Backdrop */}
      <rect
        x="50"
        y="40"
        width="152"
        height="272"
        rx="4"
        fill={MONARCH_PALETTE.creamTint}
        fillOpacity="0.4"
      />

      {/* True 180° Rotational Double-Ended Portrait */}
      <g clipPath={`url(#${upperClipId})`}>
        <FireJokerUpperHalf />
      </g>
      <g transform="rotate(180 126 176)" clipPath={`url(#${upperClipId})`}>
        <FireJokerUpperHalf />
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

      {/* Central 180°-Symmetric Sunburst Diamond Keystone */}
      <g transform="translate(126 176)">
        <polygon
          points="0,-13 13,0 0,13 -13,0"
          fill={MONARCH_PALETTE.inkCrimson}
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="1.6"
        />
        <polygon
          points="0,-7.5 7.5,0 0,7.5 -7.5,0"
          fill={MONARCH_PALETTE.brassBright}
        />
        <polygon
          points="0,-3.5 3.5,0 0,3.5 -3.5,0"
          fill={MONARCH_PALETTE.inkObsidian}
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