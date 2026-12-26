"use client";

import type { Suit } from "@kadi/game-engine";
import { MONARCH_PALETTE } from "../../card-tokens";
import { MasterSuitGlyph } from "../suits/MasterSuitGlyph";
import { CourtFrame } from "./CourtFrame";

export interface CourtArtworkProps {
  readonly suit: Suit;
  readonly uid: string;
}

/**
 * King of Hearts — Warm Seasoned Sovereign:
 * Five-point brass crown, trimmed goatee & mustache, crimson velvet mantle,
 * cream Kitenge lapel trim, and upright ceremonial straight sword.
 */
function KingOfHeartsUpper() {
  return (
    <g>
      {/* Subtle Reversal Halo Arc Behind Crown */}
      <path
        d="M 88 76 A 36 36 0 0 1 156 76"
        fill="none"
        stroke={MONARCH_PALETTE.brass}
        strokeOpacity="0.45"
        strokeWidth="1"
        strokeDasharray="4 3"
      />

      {/* Upright Ceremonial Straight Sword (Right Hand / Shoulder) */}
      <g>
        <polygon
          points="178,50 182.5,59 182.5,126 173.5,126 173.5,59"
          fill={MONARCH_PALETTE.ivoryHighlight}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.25"
        />
        <line
          x1="178"
          y1="54"
          x2="178"
          y2="124"
          stroke={MONARCH_PALETTE.brass}
          strokeWidth="1.1"
        />
        {/* Crossguard */}
        <path
          d="M 164 125 L 178 122 L 192 125 L 190 130 L 178 128 L 166 130 Z"
          fill={MONARCH_PALETTE.brassBright}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.2"
        />
        <polygon
          points="178,122 181,126 178,130 175,126"
          fill={MONARCH_PALETTE.jewelHearts}
        />
        {/* Hilt & Pommel */}
        <rect
          x="175"
          y="129"
          width="6"
          height="16"
          fill={MONARCH_PALETTE.inkCrimson}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.1"
        />
        <circle
          cx="178"
          cy="147"
          r="4"
          fill={MONARCH_PALETTE.brassBright}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.1"
        />
      </g>

      {/* Crimson Velvet Royal Mantle & Kitenge Lapels */}
      <path
        d="M 52 198 L 62 152 Q 86 138 122 138 Q 158 138 182 152 L 200 162 V 198 Z"
        fill={MONARCH_PALETTE.inkCrimson}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      {/* Cream & Gold Kitenge Inner Stole */}
      <path
        d="M 96 141 L 122 178 L 148 141 L 138 138 L 122 162 L 106 138 Z"
        fill={MONARCH_PALETTE.ivoryPaper}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.2"
      />
      {/* Geometric Mantle Sash Details */}
      <g
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.05"
        strokeOpacity="0.72"
      >
        <path d="M 74 150 L 94 186" />
        <path d="M 168 149 L 152 172" />
        <polygon points="82,164 89,158 96,164 89,170" />
      </g>
      {/* Fur / Ivory High Collar */}
      <path
        d="M 98 136 Q 122 146 146 136 L 143 145 Q 122 154 101 145 Z"
        fill={MONARCH_PALETTE.creamTint}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
      />

      {/* Neck & Warm Chestnut Face */}
      <path
        d="M 112 128 V 142 Q 122 146 132 142 V 128 Z"
        fill="#704227"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
      />
      {/* Short Royal Locks */}
      <path
        d="M 98 92 C 95 104 97 116 102 122 L 142 122 C 147 116 149 104 146 92 Z"
        fill={MONARCH_PALETTE.inkObsidian}
      />
      {/* Head Silhouette */}
      <path
        d="M 101 90 C 100 108 104 123 113 130 C 118 134 126 134 131 130 C 140 123 144 108 143 90 Q 122 84 101 90 Z"
        fill="#925D3D"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.4"
      />
      {/* Warm Cheek Highlight */}
      <path
        d="M 105 108 Q 110 112 115 110 Q 110 117 106 115 Z"
        fill="#B57E5C"
        fillOpacity="0.6"
      />

      {/* Five-Point Brushed Brass Sovereign Crown */}
      <path
        d="M 98 89 L 94 64 L 106 74 L 113 56 L 122 71 L 131 56 L 138 74 L 150 64 L 146 89 Z"
        fill={MONARCH_PALETTE.brass}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path
        d="M 98 84 H 146 V 90 Q 122 86 98 90 Z"
        fill={MONARCH_PALETTE.brassBright}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      {/* Ruby Crown Jewel */}
      <polygon
        points="122,74 126,80 122,86 118,80"
        fill={MONARCH_PALETTE.jewelHearts}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="0.85"
      />

      {/* Calm, Direct Regal Gaze */}
      <g stroke={MONARCH_PALETTE.inkObsidian} strokeLinecap="round" fill="none">
        <path d="M 107 98 Q 112 95.5 117 97.5" strokeWidth="1.4" />
        <path d="M 127 97.5 Q 132 95.5 137 98" strokeWidth="1.4" />
      </g>
      <path d="M 107.5 103 Q 112 100.5 116.5 103 Q 112 105.5 107.5 103 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="112" cy="103" r="1.8" fill={MONARCH_PALETTE.inkObsidian} />
      <path d="M 127.5 103 Q 132 100.5 136.5 103 Q 132 105.5 127.5 103 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="132" cy="103" r="1.8" fill={MONARCH_PALETTE.inkObsidian} />

      {/* Sculpted Nose */}
      <path
        d="M 122 101 L 120.4 111.5 Q 122 113 123.8 111.5"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
        strokeLinecap="round"
      />

      {/* Trimmed Mustache & Sculpted Goatee */}
      <path
        d="M 111 118.5 Q 117 115 122 116.8 Q 127 115 133 118.5 Q 127 119.5 122 118.6 Q 117 119.5 111 118.5 Z"
        fill={MONARCH_PALETTE.inkObsidian}
      />
      <path
        d="M 113 122 C 114 131 118 135 122 136 C 126 135 130 131 131 122 Q 122 127 113 122 Z"
        fill={MONARCH_PALETTE.inkObsidian}
      />
      <path
        d="M 117 121.2 Q 122 122.8 127 121.2"
        fill="none"
        stroke="#6B3723"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </g>
  );
}

/**
 * King of Diamonds — Wealthy Merchant Ruler:
 * Stepped geometric gold crown, sharp-featured 3/4 face with sculpted beard,
 * ivory-and-amber brocade robe, and faceted gemstone scepter.
 */
function KingOfDiamondsUpper() {
  return (
    <g>
      {/* Faceted Gemstone Brass Scepter (Right Side) */}
      <g>
        <line
          x1="176"
          y1="66"
          x2="167"
          y2="164"
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <line
          x1="176"
          y1="66"
          x2="167"
          y2="164"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        {/* Scepter Crown Rings */}
        <line x1="170" y1="88" x2="179" y2="89" stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="2.2" />
        <line x1="168" y1="104" x2="177" y2="105" stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="2.2" />
        {/* Diamond Gemstone Finial */}
        <polygon
          points="177,48 187,62 175.5,76 165.5,62"
          fill={MONARCH_PALETTE.jewelDiamonds}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.35"
        />
        <polygon
          points="177,53 182.5,62 175.5,71 170,62"
          fill={MONARCH_PALETTE.brassBright}
          fillOpacity="0.55"
        />
      </g>

      {/* Ivory & Amber-Gold Brocade Robe */}
      <path
        d="M 52 198 L 64 150 Q 90 138 120 138 Q 152 138 178 150 L 200 162 V 198 Z"
        fill={MONARCH_PALETTE.ivoryPaper}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      {/* Rich Amber & Crimson Brocade Over-Mantle */}
      <path
        d="M 58 196 L 68 152 Q 86 142 104 140 L 116 176 L 58 196 Z"
        fill={MONARCH_PALETTE.jewelDiamonds}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.2"
      />
      <path
        d="M 186 154 L 172 146 L 140 140 L 130 172 L 194 158 Z"
        fill={MONARCH_PALETTE.inkCrimson}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.2"
      />
      {/* Diamond Collar Pins */}
      <polygon
        points="103,144 109,150 103,156 97,150"
        fill={MONARCH_PALETTE.brassBright}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1"
      />
      <polygon
        points="139,144 145,150 139,156 133,150"
        fill={MONARCH_PALETTE.brassBright}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1"
      />

      {/* Neck & Confident 3/4 Bronze Face */}
      <path
        d="M 111 128 V 142 Q 121 146 131 142 V 128 Z"
        fill="#825335"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
      />
      <path
        d="M 100 90 C 99 109 104 124 114 131 C 120 135 129 134 134 128 C 141 121 143 107 141 90 Q 121 84 100 90 Z"
        fill="#A6704C"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.4"
      />
      {/* Cheekbone Light */}
      <path
        d="M 104 106 Q 111 110 116 108 Q 111 116 105 113 Z"
        fill="#C9926E"
        fillOpacity="0.6"
      />

      {/* Architectural Stepped Geometric Gold Crown */}
      <path
        d="M 97 89 V 72 H 104 V 63 H 112 V 54 H 130 V 63 H 138 V 72 H 145 V 89 Z"
        fill={MONARCH_PALETTE.brassBright}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
        strokeLinejoin="miter"
      />
      <rect
        x="97"
        y="82"
        width="48"
        height="7"
        fill={MONARCH_PALETTE.brass}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      {/* Stepped Amber Center Diamond */}
      <polygon
        points="121,59 128,68 121,77 114,68"
        fill={MONARCH_PALETTE.jewelDiamonds}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1"
      />
      <polygon points="121,63 124.5,68 121,73 117.5,68" fill={MONARCH_PALETTE.ivoryHighlight} />

      {/* Confident 3/4 Gaze (Slightly Rightward) */}
      <path
        d="M 108 97 L 118 98.5 M 127 98.5 L 137 96.5"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <path d="M 109 103 Q 113.5 100.5 118 103 Q 113.5 105.5 109 103 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="114.2" cy="103" r="1.75" fill={MONARCH_PALETTE.inkObsidian} />
      <path d="M 127.5 103 Q 132 100.5 136 103 Q 132 105.5 127.5 103 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="132.4" cy="103" r="1.75" fill={MONARCH_PALETTE.inkObsidian} />

      {/* Crisp Angular Nose */}
      <path
        d="M 123.5 101 L 125.5 111.5 L 121.8 112.8"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Sculpted Full Boxed Beard with Brass Chin Clasp */}
      <path
        d="M 101 112 C 102 125 110 135 122 137 C 134 135 140 125 141 112 L 136 115 C 135 121 130 124 122 124 C 114 124 107 121 106 115 Z"
        fill={MONARCH_PALETTE.inkObsidian}
      />
      <path
        d="M 113 118.2 Q 122 115.5 131 118.2"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M 117 121.2 Q 122 122.4 127 120.5"
        fill="none"
        stroke="#78422A"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <polygon points="122,131 124.5,134 122,137 119.5,134" fill={MONARCH_PALETTE.brassBright} />
    </g>
  );
}

/**
 * King of Clubs — Dignified Elder Diplomat:
 * Domed brass coronet with emerald inlay, silver-flecked beard,
 * emerald-and-obsidian high-collar cloak, and ornate sovereign trefoil orb.
 */
function KingOfClubsUpper() {
  return (
    <g>
      {/* Ornate Sovereign Orb Topped with Trefoil Cross (Right Side) */}
      <g>
        <circle
          cx="175"
          cy="118"
          r="15"
          fill={MONARCH_PALETTE.backEmerald}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.4"
        />
        {/* Brass Equatorial & Meridian Bands */}
        <path
          d="M 160 118 Q 175 124 190 118"
          fill="none"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="2.2"
        />
        <line
          x1="175"
          y1="103"
          x2="175"
          y2="133"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="1.8"
        />
        {/* Trefoil Finial */}
        <line
          x1="175"
          y1="103"
          x2="175"
          y2="92"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="2.2"
        />
        <MasterSuitGlyph
          suit="CLUBS"
          cx={175}
          cy={87}
          size={13}
          detail="index"
          fill={MONARCH_PALETTE.brassBright}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth={0.7}
        />
      </g>

      {/* Deep Emerald & Obsidian Diplomatic Cloak */}
      <path
        d="M 52 198 L 62 150 Q 90 137 122 137 Q 154 137 182 150 L 200 162 V 198 Z"
        fill={MONARCH_PALETTE.backEmerald}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      {/* High Obsidian Diplomatic Collar */}
      <path
        d="M 92 137 L 106 155 L 122 148 L 138 155 L 152 137 L 146 130 L 122 140 L 98 130 Z"
        fill={MONARCH_PALETTE.inkObsidian}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.2"
      />
      {/* Diplomatic Brass Chain of Office */}
      <path
        d="M 90 152 Q 122 174 154 152"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="2.2"
        strokeDasharray="4 3"
      />
      <circle
        cx="122"
        cy="163"
        r="5.5"
        fill={MONARCH_PALETTE.jewelClubs}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.3"
      />

      {/* Neck & Dignified Deep Mahogany Face */}
      <path
        d="M 112 128 V 142 Q 122 146 132 142 V 128 Z"
        fill="#532E1A"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
      />
      <path
        d="M 101 91 C 100 108 104 123 113 130 C 118 134 126 134 131 130 C 140 123 144 108 143 91 Q 122 85 101 91 Z"
        fill="#6E4128"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.4"
      />
      <path
        d="M 105 108 Q 111 112 115 110 Q 111 116 106 114 Z"
        fill="#8E5B3E"
        fillOpacity="0.6"
      />

      {/* Domed Brass Coronet with Emerald Inlay */}
      <path
        d="M 99 88 C 100 66 110 56 122 55 C 134 56 144 66 145 88 Z"
        fill={MONARCH_PALETTE.backEmerald}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      {/* Brass Arched Crown Ribs */}
      <path
        d="M 122 55 V 87 M 106 87 C 108 71 114 60 122 55 M 138 87 C 136 71 130 60 122 55"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.5"
      />
      <circle
        cx="122"
        cy="53"
        r="3.6"
        fill={MONARCH_PALETTE.brassBright}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      <rect
        x="98"
        y="82"
        width="48"
        height="7.5"
        rx="1.5"
        fill={MONARCH_PALETTE.brass}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
      />
      <circle cx="122" cy="85.8" r="2.6" fill={MONARCH_PALETTE.jewelClubs} />
      <circle cx="109" cy="85.8" r="1.8" fill={MONARCH_PALETTE.brassBright} />
      <circle cx="135" cy="85.8" r="1.8" fill={MONARCH_PALETTE.brassBright} />

      {/* Poised Elder Brows (Silver-Flecked) & Steady Eyes */}
      <path
        d="M 106 98.5 Q 112 95.8 117.5 98 M 126.5 98 Q 132 95.8 138 98.5"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M 107.5 97.6 Q 112 96 116 97.4 M 128 97.4 Q 132 96 136.5 97.6"
        fill="none"
        stroke={MONARCH_PALETTE.creamTint}
        strokeWidth="0.7"
        strokeOpacity="0.8"
      />
      <path d="M 107.5 103.5 Q 112 101 116.5 103.5 Q 112 106 107.5 103.5 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="112" cy="103.5" r="1.75" fill={MONARCH_PALETTE.inkObsidian} />
      <path d="M 127.5 103.5 Q 132 101 136.5 103.5 Q 132 106 127.5 103.5 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="132" cy="103.5" r="1.75" fill={MONARCH_PALETTE.inkObsidian} />

      {/* Broad Dignified Nose */}
      <path
        d="M 122 101 L 120 111.5 Q 122 113.5 124 111.5"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
        strokeLinecap="round"
      />

      {/* Short Silver-Flecked Diplomatic Beard */}
      <path
        d="M 102 114 C 103 127 111 135 122 136.5 C 133 135 141 127 142 114 L 136 117 C 135 123 129 126 122 126 C 115 126 109 123 108 117 Z"
        fill={MONARCH_PALETTE.inkObsidian}
      />
      {/* Silver Wisdom Streaks */}
      <g stroke={MONARCH_PALETTE.creamTint} strokeWidth="0.95" strokeOpacity="0.7" strokeLinecap="round">
        <line x1="108" y1="123" x2="112" y2="129" />
        <line x1="136" y1="123" x2="132" y2="129" />
        <line x1="122" y1="128" x2="122" y2="134" />
      </g>
      <path
        d="M 114 118.8 Q 122 116.5 130 118.8"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M 117.5 121.8 Q 122 123 126.5 121.8"
        fill="none"
        stroke="#9A684C"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </g>
  );
}

/**
 * King of Spades — Stern Commanding Sovereign:
 * High obsidian-and-brass spiked crown, full angular beard, piercing narrowed eyes,
 * fluted ceremonial dark armour, and tall cobalt-spade spear-staff.
 */
function KingOfSpadesUpper() {
  return (
    <g>
      {/* Tall Spear-Halberd Staff with Cobalt Spade Finial */}
      <g>
        <line
          x1="178"
          y1="72"
          x2="178"
          y2="162"
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="4.4"
        />
        <line
          x1="178"
          y1="72"
          x2="178"
          y2="162"
          stroke={MONARCH_PALETTE.brass}
          strokeWidth="2"
        />
        {/* Halberd Cross-Spikes */}
        <polygon
          points="167,82 178,78 189,82 178,86"
          fill={MONARCH_PALETTE.brassBright}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1"
        />
        {/* Spade Spearhead Finial */}
        <MasterSuitGlyph
          suit="SPADES"
          cx={178}
          cy={64}
          size={24}
          detail="hero"
        />
      </g>

      {/* Fluted Obsidian Ceremonial Shoulder Armour */}
      <path
        d="M 52 198 L 60 150 L 92 138 H 152 L 184 150 L 200 162 V 198 Z"
        fill={MONARCH_PALETTE.inkObsidian}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.3"
      />
      {/* Sculpted Shoulder Pauldrons */}
      <path
        d="M 60 150 Q 82 140 100 154 L 88 184 L 54 190 Z"
        fill={MONARCH_PALETTE.inkSlate}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.15"
      />
      <path
        d="M 184 150 Q 162 140 144 154 L 154 168 L 194 160 Z"
        fill={MONARCH_PALETTE.inkSlate}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.15"
      />
      {/* Brass Breastplate Chevrons */}
      <path
        d="M 102 146 L 122 166 L 142 146 M 108 140 L 122 154 L 136 140"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.3"
      />
      <polygon
        points="122,147 126,152 122,157 118,152"
        fill={MONARCH_PALETTE.jewelSpades}
      />

      {/* Neck & Stern Deep Espresso Face */}
      <path
        d="M 112 128 V 141 H 132 V 128 Z"
        fill="#4A2817"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
      />
      <path
        d="M 101 90 L 103 121 L 114 132 L 130 132 L 141 121 L 143 90 Q 122 84 101 90 Z"
        fill="#623720"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.45"
      />
      {/* Sharp Sculpted Brow & Cheek Planes */}
      <path
        d="M 105 108 L 114 111 L 110 116 L 105 114 Z"
        fill="#804E32"
        fillOpacity="0.6"
      />

      {/* High Obsidian & Brass Spiked Sovereign Crown */}
      <path
        d="M 97 89 L 95 62 L 107 73 L 115 52 L 122 68 L 129 52 L 137 73 L 149 62 L 147 89 Z"
        fill={MONARCH_PALETTE.inkObsidian}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.35"
        strokeLinejoin="miter"
      />
      {/* Tall Central Sovereign Spire */}
      <polygon
        points="122,47 127,66 122,74 117,66"
        fill={MONARCH_PALETTE.brassBright}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      <rect
        x="97"
        y="82"
        width="50"
        height="7"
        fill={MONARCH_PALETTE.brass}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      <polygon
        points="122,78 126,85.5 122,90 118,85.5"
        fill={MONARCH_PALETTE.jewelSpades}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="0.9"
      />

      {/* Stern Piercing Narrowed Eyes */}
      <path
        d="M 105 97 L 118.5 99.5 M 139 97 L 125.5 99.5"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.8"
        strokeLinecap="square"
      />
      <path d="M 107 103 L 112 101.2 L 117 103 L 112 104.8 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="112.2" cy="103" r="1.6" fill={MONARCH_PALETTE.inkObsidian} />
      <path d="M 127 103 L 132 101.2 L 137 103 L 132 104.8 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="131.8" cy="103" r="1.6" fill={MONARCH_PALETTE.inkObsidian} />

      {/* Straight Aquiline Nose */}
      <path
        d="M 122 100.5 L 120.5 111.8 L 123.5 111.8"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Full Angular Sovereign Beard */}
      <path
        d="M 101 112 L 105 128 L 115 137 L 122 140 L 129 137 L 139 128 L 143 112 L 136 116 L 132 124 L 122 126 L 112 124 L 108 116 Z"
        fill={MONARCH_PALETTE.inkObsidian}
      />
      <path
        d="M 111 118.5 L 122 115.8 L 133 118.5 L 131 120.8 L 122 118.8 L 113 120.8 Z"
        fill={MONARCH_PALETTE.inkObsidian}
      />
      <line
        x1="117.5"
        y1="121.6"
        x2="126.5"
        y2="121.6"
        stroke="#825338"
        strokeWidth="1.15"
      />
    </g>
  );
}

export function KingArtwork({ suit, uid }: CourtArtworkProps) {
  const upperHalf =
    suit === "HEARTS" ? (
      <KingOfHeartsUpper />
    ) : suit === "DIAMONDS" ? (
      <KingOfDiamondsUpper />
    ) : suit === "CLUBS" ? (
      <KingOfClubsUpper />
    ) : (
      <KingOfSpadesUpper />
    );

  return (
    <CourtFrame suit={suit} uid={uid} roleGlyph="KING" upperHalf={upperHalf} />
  );
}