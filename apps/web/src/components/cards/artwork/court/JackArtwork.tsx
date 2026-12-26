"use client";

import type { Suit } from "@kadi/game-engine";
import { MONARCH_PALETTE } from "../../card-tokens";
import { MasterSuitGlyph } from "../suits/MasterSuitGlyph";
import { CourtFrame } from "./CourtFrame";
import type { CourtArtworkProps } from "./KingArtwork";

/**
 * Jack of Hearts — Youthful Charismatic Messenger:
 * Tilted crimson velvet court cap with curved ivory-and-gold feather plume,
 * playful clean-shaven smile, and ribboned royal scroll & brass courier baton.
 */
function JackOfHeartsUpper() {
  return (
    <g>
      {/* Courier Baton & Ribboned Royal Scroll (Right Side) */}
      <g>
        <line
          x1="176"
          y1="66"
          x2="167"
          y2="160"
          stroke={MONARCH_PALETTE.brass}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        {/* Rolled Ivory Scroll */}
        <rect
          x="166"
          y="78"
          width="17"
          height="32"
          rx="3"
          transform="rotate(8 174 94)"
          fill={MONARCH_PALETTE.ivoryHighlight}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.2"
        />
        <line
          x1="166"
          y1="94"
          x2="183"
          y2="96.5"
          stroke={MONARCH_PALETTE.inkCrimson}
          strokeWidth="3.2"
        />
        <circle cx="174.5" cy="95.2" r="2.8" fill={MONARCH_PALETTE.brassBright} stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="0.8" />
      </g>

      {/* Crimson Courier Tunic with Twin Brass Jump Chevrons */}
      <path
        d="M 52 198 L 66 150 Q 92 138 122 138 Q 152 138 178 150 L 200 162 V 198 Z"
        fill={MONARCH_PALETTE.inkCrimson}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      {/* Diagonal Cream Messenger Baldric */}
      <path
        d="M 88 140 L 146 172 L 136 176 L 76 144 Z"
        fill={MONARCH_PALETTE.ivoryPaper}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.1"
      />
      {/* Twin Jump Chevrons on Sash */}
      <g fill="none" stroke={MONARCH_PALETTE.brassBright} strokeWidth="1.3">
        <path d="M 100 156 L 106 152 L 103 160" />
        <path d="M 108 161 L 114 157 L 111 165" />
      </g>

      {/* Neck & Clean-Shaven Youthful Face */}
      <path
        d="M 114 128 V 142 Q 122 146 130 142 V 128 Z"
        fill="#7E4F32"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      <path
        d="M 103 91 C 102 108 107 122 115 129 C 120 133 125 133 130 129 C 138 122 142 108 141 91 Q 122 85 103 91 Z"
        fill="#A46E4C"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />

      {/* Curved Ivory & Gold Feather Plume */}
      <path
        d="M 134 74 C 148 56 164 50 176 58 C 164 62 155 70 144 82 Z"
        fill={MONARCH_PALETTE.ivoryHighlight}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.25"
      />
      <path
        d="M 138 75 C 150 62 161 57 171 58"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1"
      />

      {/* Tilted Crimson Velvet Court Cap */}
      <path
        d="M 94 88 C 94 69 108 60 128 62 C 142 63 149 72 146 86 Q 120 79 94 88 Z"
        fill={MONARCH_PALETTE.inkCrimson}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      <path
        d="M 96 86 Q 121 78 145 85 L 143 91 Q 121 84 98 91 Z"
        fill={MONARCH_PALETTE.brassBright}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />

      {/* Bright Lively Gaze & Playful Smile */}
      <path
        d="M 107.5 98 Q 112 95 117 97.5 M 127 97 Q 132 94.5 137 97.5"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path d="M 108 103.2 Q 112.5 100.6 117 103.2 Q 112.5 105.6 108 103.2 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="113" cy="103.2" r="1.75" fill={MONARCH_PALETTE.inkObsidian} />
      <path d="M 127 103.2 Q 131.5 100.6 136 103.2 Q 131.5 105.6 127 103.2 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="132" cy="103.2" r="1.75" fill={MONARCH_PALETTE.inkObsidian} />

      <path
        d="M 122 101.5 L 120.8 111 Q 122 112.4 123.3 111"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.05"
        strokeLinecap="round"
      />
      <path
        d="M 115.5 118.2 Q 122.5 123.5 129.5 117.5"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </g>
  );
}

/**
 * Jack of Diamonds — Alert Royal Guard:
 * Short tapered fade, gold-trimmed geometric cap with diamond crest,
 * crimson-and-cream tailored guard tunic, and ornamental brass halberd.
 */
function JackOfDiamondsUpper() {
  return (
    <g>
      {/* Ornamental Brass Halberd (Right Side) */}
      <g>
        <line
          x1="176"
          y1="52"
          x2="165"
          y2="162"
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="4.2"
        />
        <line
          x1="176"
          y1="52"
          x2="165"
          y2="162"
          stroke={MONARCH_PALETTE.brass}
          strokeWidth="2"
        />
        {/* Halberd Crescent Axe Blade */}
        <path
          d="M 173 72 C 160 74 156 88 162 102 L 172 95 Z"
          fill={MONARCH_PALETTE.brassBright}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Counter-Spike & Top Spear Point */}
        <polygon
          points="175,78 190,82 174,88"
          fill={MONARCH_PALETTE.jewelDiamonds}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.1"
        />
        <polygon
          points="177,46 181,64 172,64"
          fill={MONARCH_PALETTE.ivoryHighlight}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.15"
        />
      </g>

      {/* Crimson & Cream Tailored Guard Tunic */}
      <path
        d="M 52 198 L 65 150 Q 92 138 122 138 Q 152 138 178 150 L 200 162 V 198 Z"
        fill={MONARCH_PALETTE.ivoryPaper}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      <path
        d="M 62 196 L 72 148 L 122 140 V 176 L 62 196 Z"
        fill={MONARCH_PALETTE.inkCrimson}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
      />
      {/* Brass Guard Epaulettes & Standing Collar */}
      <rect
        x="108"
        y="135"
        width="28"
        height="9"
        fill={MONARCH_PALETTE.brass}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      <polygon points="122,147 127,154 122,161 117,154" fill={MONARCH_PALETTE.jewelDiamonds} stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="0.9" />

      {/* Neck & Sharp-Jawed Focused Face */}
      <path
        d="M 114 128 V 137 H 130 V 128 Z"
        fill="#6A3E25"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      <path
        d="M 103 90 L 104 118 L 114 130 L 129 130 L 139 118 L 140 90 Q 122 84 103 90 Z"
        fill="#8A5638"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.4"
      />

      {/* Tapered Side Hair & Gold-Trimmed Geometric Guard Cap */}
      <path
        d="M 101 86 L 106 64 H 138 L 143 86 Z"
        fill={MONARCH_PALETTE.inkCrimson}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      <rect
        x="100"
        y="82"
        width="44"
        height="7"
        fill={MONARCH_PALETTE.brassBright}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
      />
      <polygon
        points="122,67 128,75 122,83 116,75"
        fill={MONARCH_PALETTE.jewelDiamonds}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1"
      />

      {/* Focused 3/4 Guard Eyes */}
      <path
        d="M 108 97.5 L 117.5 98.5 M 126.5 98.5 L 136 97.5"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.5"
        strokeLinecap="square"
      />
      <path d="M 108.5 103 Q 113 100.8 117.5 103 Q 113 105.2 108.5 103 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="113.5" cy="103" r="1.7" fill={MONARCH_PALETTE.inkObsidian} />
      <path d="M 126.5 103 Q 131 100.8 135.5 103 Q 131 105.2 126.5 103 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="131.5" cy="103" r="1.7" fill={MONARCH_PALETTE.inkObsidian} />

      <path
        d="M 122.5 101 L 123.5 111 L 120.5 112"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <path
        d="M 116.5 119 L 127 118.2"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </g>
  );
}

/**
 * Jack of Clubs — Clever Court Strategist:
 * Structured emerald beret with brass diamond pin, braided lock detail,
 * lively raised eyebrow, obsidian-trimmed geometric doublet, and club surveyor's staff.
 */
function JackOfClubsUpper() {
  return (
    <g>
      {/* Geometric Brass Surveyor's Staff with Miniature Club Finial */}
      <g>
        <line
          x1="176"
          y1="72"
          x2="172"
          y2="162"
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="4.2"
        />
        <line
          x1="176"
          y1="72"
          x2="172"
          y2="162"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="2.1"
        />
        {/* Compass Ring */}
        <circle
          cx="175"
          cy="86"
          r="9"
          fill="none"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="1.5"
        />
        <MasterSuitGlyph
          suit="CLUBS"
          cx={176}
          cy={65}
          size={15}
          detail="index"
          fill={MONARCH_PALETTE.jewelClubs}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth={0.7}
        />
      </g>

      {/* Braided Side Locks */}
      <g fill={MONARCH_PALETTE.inkObsidian}>
        <path d="M 98 92 L 94 128 L 101 128 L 103 94 Z" />
        <path d="M 146 92 L 150 128 L 143 128 L 141 94 Z" />
      </g>
      <g fill={MONARCH_PALETTE.brassBright}>
        <rect x="95" y="114" width="6" height="2.4" />
        <rect x="143" y="114" width="6" height="2.4" />
      </g>

      {/* Obsidian-Trimmed Emerald Geometric Doublet */}
      <path
        d="M 52 198 L 66 150 Q 92 138 122 138 Q 152 138 178 150 L 200 162 V 198 Z"
        fill={MONARCH_PALETTE.backEmerald}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      <path
        d="M 98 139 L 122 172 L 146 139 L 136 137 L 122 157 L 108 137 Z"
        fill={MONARCH_PALETTE.inkObsidian}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.15"
      />
      <polygon points="122,158 126,163 122,168 118,163" fill={MONARCH_PALETTE.brassBright} />

      {/* Neck & Lively Deep Mahogany Face */}
      <path
        d="M 114 128 V 142 Q 122 146 130 142 V 128 Z"
        fill="#57311D"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      <path
        d="M 103 91 C 102 108 107 122 115 129 C 120 133 125 133 130 129 C 138 122 142 108 141 91 Q 122 85 103 91 Z"
        fill="#75452A"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />

      {/* Structured Emerald Court Beret with Brass Diamond Pin */}
      <path
        d="M 94 87 C 90 71 104 59 124 60 C 144 61 154 72 148 87 Q 122 80 94 87 Z"
        fill={MONARCH_PALETTE.backEmerald}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      <path
        d="M 97 85 Q 122 79 146 85 L 144 90 Q 122 84 99 90 Z"
        fill={MONARCH_PALETTE.inkObsidian}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1"
      />
      <polygon
        points="111,72 116,78 111,84 106,78"
        fill={MONARCH_PALETTE.brassBright}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="0.9"
      />

      {/* Clever Asymmetric Raised Eyebrow & Knowing Grin */}
      <path
        d="M 107.5 98.5 Q 112.5 96.5 117.5 98.5 M 126.5 96.5 Q 132 93.2 137 96.8"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path d="M 108 103.5 Q 112.5 101 117 103.5 Q 112.5 105.8 108 103.5 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="112.8" cy="103.5" r="1.75" fill={MONARCH_PALETTE.inkObsidian} />
      <path d="M 127 103 Q 131.5 100.2 136 103 Q 131.5 105.6 127 103 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="131.8" cy="103" r="1.75" fill={MONARCH_PALETTE.inkObsidian} />

      <path
        d="M 122 101.5 L 120.8 111 Q 122 112.4 123.3 111"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.05"
        strokeLinecap="round"
      />
      <path
        d="M 116 119.2 Q 123 122.4 129.5 116.8"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </g>
  );
}

/**
 * Jack of Spades — Nimble Armoured Knave:
 * Dark articulated cap with swept cobalt-and-brass plume, sleek dark pauldrons,
 * confident smirk, and slender twin-bladed spear lance with chevron brass bands.
 */
function JackOfSpadesUpper() {
  return (
    <g>
      {/* Slender Twin-Bladed Spear Lance with Brass Chevron Bands */}
      <g>
        <line
          x1="178"
          y1="52"
          x2="171"
          y2="162"
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="3.8"
        />
        <line
          x1="178"
          y1="52"
          x2="171"
          y2="162"
          stroke={MONARCH_PALETTE.brass}
          strokeWidth="1.6"
        />
        {/* Twin Spearhead Blades */}
        <polygon
          points="178,46 184,68 177,64 171,68"
          fill={MONARCH_PALETTE.ivoryHighlight}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.2"
        />
        <polygon
          points="178,52 181,64 177.5,62 174,64"
          fill={MONARCH_PALETTE.jewelSpades}
        />
        {/* Chevron Lance Bands */}
        <path
          d="M 171 84 L 176 80 L 180 84 M 170 93 L 175 89 L 179 93"
          fill="none"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="1.35"
        />
      </g>

      {/* Sleek Dark Armoured Knave Jacket & Shoulder Pauldrons */}
      <path
        d="M 52 198 L 64 150 Q 92 138 122 138 Q 152 138 180 150 L 200 162 V 198 Z"
        fill={MONARCH_PALETTE.inkObsidian}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.3"
      />
      <path
        d="M 64 150 L 96 142 L 106 168 L 58 184 Z"
        fill={MONARCH_PALETTE.inkSlate}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.05"
      />
      {/* Cobalt-Edged Diagonal Collar */}
      <path
        d="M 102 140 L 124 168 L 144 140"
        fill="none"
        stroke={MONARCH_PALETTE.jewelSpades}
        strokeWidth="1.8"
      />
      <path
        d="M 106 140 L 124 162 L 140 140"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1"
      />

      {/* Neck & Edgy Sculpted Face */}
      <path
        d="M 114 128 V 141 H 130 V 128 Z"
        fill="#6D4127"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      <path
        d="M 103 90 L 105 119 L 115 130 L 129 130 L 139 119 L 141 90 Q 122 84 103 90 Z"
        fill="#8E5B3D"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.4"
      />

      {/* Sharp Swept Cobalt & Brass Plume */}
      <path
        d="M 134 70 C 149 52 165 48 175 56 C 164 60 155 68 144 79 Z"
        fill={MONARCH_PALETTE.jewelSpades}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.2"
      />
      <path
        d="M 137 72 C 150 58 161 54 170 56"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.1"
      />

      {/* Dark Articulated Knave Cap */}
      <path
        d="M 96 89 L 101 66 L 122 59 L 143 66 L 147 89 Q 122 81 96 89 Z"
        fill={MONARCH_PALETTE.inkObsidian}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.3"
      />
      <path
        d="M 104 75 L 122 69 L 140 75"
        fill="none"
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.1"
      />

      {/* Sharp Angular Brow Line & Confident Smirk */}
      <path
        d="M 106.5 97 L 118 99.5 M 137.5 97 L 126 99.5"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.55"
        strokeLinecap="square"
      />
      <path d="M 108 103 L 112.5 101.2 L 117 103 L 112.5 104.8 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="113" cy="103" r="1.65" fill={MONARCH_PALETTE.inkObsidian} />
      <path d="M 127 103 L 131.5 101.2 L 136 103 L 131.5 104.8 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="131" cy="103" r="1.65" fill={MONARCH_PALETTE.inkObsidian} />

      <path
        d="M 122 101 L 120.8 111 L 123.2 111"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
      />
      <path
        d="M 116 119.5 Q 123.5 121.8 129.5 116.5"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </g>
  );
}

export function JackArtwork({ suit, uid }: CourtArtworkProps) {
  const upperHalf =
    suit === "HEARTS" ? (
      <JackOfHeartsUpper />
    ) : suit === "DIAMONDS" ? (
      <JackOfDiamondsUpper />
    ) : suit === "CLUBS" ? (
      <JackOfClubsUpper />
    ) : (
      <JackOfSpadesUpper />
    );

  return (
    <CourtFrame suit={suit} uid={uid} roleGlyph="JACK" upperHalf={upperHalf} />
  );
}