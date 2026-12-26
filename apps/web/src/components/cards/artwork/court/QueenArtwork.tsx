"use client";

import type { Suit } from "@kadi/game-engine";
import { MONARCH_PALETTE } from "../../card-tokens";
import { CourtFrame } from "./CourtFrame";
import type { CourtArtworkProps } from "./KingArtwork";

/**
 * Queen of Hearts — Serene Royal Sovereign:
 * Delicate open-work brass tiara, crimson high-collar silk gown with gold filigree,
 * and stylized crimson rose whose gracefully curled brass stem echoes Kadi's Question motif.
 */
function QueenOfHeartsUpper() {
  return (
    <g>
      {/* Stylized Crimson Rose with Curled Brass Stem (Right Side) */}
      <g>
        <path
          d="M 172 152 C 166 138 182 128 176 112 C 173 105 168 100 172 92"
          fill="none"
          stroke={MONARCH_PALETTE.brass}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Leaf accents */}
        <path
          d="M 174 128 Q 186 124 188 115 Q 178 118 174 128 Z"
          fill={MONARCH_PALETTE.backEmerald}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="0.95"
        />
        {/* Sculpted Crimson Rose Blossom */}
        <circle
          cx="173"
          cy="86"
          r="11.5"
          fill={MONARCH_PALETTE.inkCrimson}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.25"
        />
        <path
          d="M 167 84 Q 173 77 179 84 Q 177 92 170 91 Q 166 86 173 83 Q 177 85 174 88"
          fill="none"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </g>

      {/* Sweeping Coiled Hair Silhouette */}
      <path
        d="M 96 92 C 94 74 106 64 122 64 C 138 64 150 74 148 92 C 150 112 146 128 139 134 H 105 C 98 128 94 112 96 92 Z"
        fill={MONARCH_PALETTE.inkObsidian}
      />

      {/* Crimson High-Collar Silk Gown */}
      <path
        d="M 52 198 L 66 152 Q 92 138 122 138 Q 152 138 178 152 L 200 162 V 198 Z"
        fill={MONARCH_PALETTE.inkCrimson}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      {/* Sculpted Cream & Gold Filigree Bodice Collar */}
      <path
        d="M 94 140 Q 122 162 150 140 L 144 134 Q 122 150 100 134 Z"
        fill={MONARCH_PALETTE.ivoryPaper}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.2"
      />
      <path
        d="M 102 152 Q 122 166 142 152"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.2"
      />
      <polygon
        points="122,152 126,158 122,164 118,158"
        fill={MONARCH_PALETTE.jewelHearts}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1"
      />

      {/* Slender Neck & Warm Bronze Portrait Face */}
      <path
        d="M 115 127 V 143 Q 122 147 129 143 V 127 Z"
        fill="#7E4E31"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      {/* Gold Choker Line */}
      <path
        d="M 114.5 135 Q 122 138.5 129.5 135"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.8"
      />

      {/* Drop Ruby Earrings */}
      <circle cx="101.5" cy="116" r="2.6" fill={MONARCH_PALETTE.jewelHearts} stroke={MONARCH_PALETTE.brassBright} strokeWidth="0.9" />
      <circle cx="142.5" cy="116" r="2.6" fill={MONARCH_PALETTE.jewelHearts} stroke={MONARCH_PALETTE.brassBright} strokeWidth="0.9" />

      {/* Face Oval */}
      <path
        d="M 103 91 C 102 108 107 122 116 129 C 120 132 124 132 128 129 C 137 122 142 108 141 91 Q 122 83 103 91 Z"
        fill="#A46D4B"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      {/* Sculpted Cheekbones */}
      <path d="M 106 108 Q 111 112 115 110 Q 111 116 107 114 Z" fill="#C48D69" fillOpacity="0.65" />
      <path d="M 138 108 Q 133 112 129 110 Q 133 116 137 114 Z" fill="#C48D69" fillOpacity="0.65" />

      {/* Delicate Open-Work Brass Tiara */}
      <path
        d="M 100 88 C 105 76 113 68 122 58 C 131 68 139 76 144 88 Q 122 81 100 88 Z"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.6"
      />
      <path
        d="M 104 86 L 111 71 L 122 81 L 133 71 L 140 86"
        fill="none"
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.25"
      />
      <polygon
        points="122,55 126,64 122,72 118,64"
        fill={MONARCH_PALETTE.jewelHearts}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1"
      />
      <circle cx="111" cy="70" r="2" fill={MONARCH_PALETTE.brassBright} />
      <circle cx="133" cy="70" r="2" fill={MONARCH_PALETTE.brassBright} />

      {/* Soft Arched Brows & Serene Warm Eyes */}
      <path
        d="M 107.5 98 Q 112.5 95 117.5 97.5 M 126.5 97.5 Q 131.5 95 136.5 98"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path d="M 108 103.2 Q 112.5 100.5 117 103.2 Q 112.5 105.8 108 103.2 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="112.6" cy="103.2" r="1.75" fill={MONARCH_PALETTE.inkObsidian} />
      <circle cx="113.2" cy="102.6" r="0.55" fill={MONARCH_PALETTE.ivoryHighlight} />

      <path d="M 127 103.2 Q 131.5 100.5 136 103.2 Q 131.5 105.8 127 103.2 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="131.4" cy="103.2" r="1.75" fill={MONARCH_PALETTE.inkObsidian} />
      <circle cx="132" cy="102.6" r="0.55" fill={MONARCH_PALETTE.ivoryHighlight} />

      {/* Delicate Nose & Crimson Royal Lips */}
      <path
        d="M 122 102 L 120.8 111.2 Q 122 112.5 123.3 111.2"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.05"
        strokeLinecap="round"
      />
      <path
        d="M 116 118.5 Q 119 116.5 122 118 Q 125 116.5 128 118.5 Q 122 123 116 118.5 Z"
        fill={MONARCH_PALETTE.inkCrimson}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="0.85"
      />
    </g>
  );
}

/**
 * Queen of Diamonds — Contemporary Nairobi Architectural Headwrap:
 * Sculpted Afro-Deco Kitenge headwrap pinned with an amber-diamond brooch,
 * geometric gold drop earrings, and faceted diamond amulet on a brass chain.
 */
function QueenOfDiamondsUpper() {
  return (
    <g>
      {/* Faceted Diamond Amulet Suspended on Fine Brass Chain (Right Side) */}
      <g>
        <path
          d="M 176 58 V 96"
          fill="none"
          stroke={MONARCH_PALETTE.brass}
          strokeWidth="1.15"
          strokeDasharray="2.5 2"
        />
        <circle cx="176" cy="58" r="2.5" fill={MONARCH_PALETTE.brassBright} />
        <polygon
          points="176,94 188,111 176,128 164,111"
          fill={MONARCH_PALETTE.jewelDiamonds}
          stroke={MONARCH_PALETTE.inkObsidian}
          strokeWidth="1.3"
        />
        <polygon
          points="176,100 183,111 176,122 169,111"
          fill={MONARCH_PALETTE.brassBright}
          fillOpacity="0.6"
        />
        <polygon
          points="176,106 179.5,111 176,116 172.5,111"
          fill={MONARCH_PALETTE.ivoryHighlight}
        />
      </g>

      {/* Tailored Gold & Ivory Contemporary Royal Gown */}
      <path
        d="M 52 198 L 66 150 Q 92 138 122 138 Q 152 138 178 150 L 200 162 V 198 Z"
        fill={MONARCH_PALETTE.inkCrimson}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      {/* Architectural Asymmetric Gold Shoulder Drape */}
      <path
        d="M 60 196 L 74 148 L 116 140 L 140 168 L 58 196 Z"
        fill={MONARCH_PALETTE.brass}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.2"
      />
      {/* Kitenge Chevron Accent Line */}
      <path
        d="M 76 164 L 88 156 L 100 164 L 112 156 L 124 164"
        fill="none"
        stroke={MONARCH_PALETTE.ivoryPaper}
        strokeWidth="1.3"
      />

      {/* Neck & Radiant Mahogany Face */}
      <path
        d="M 115 127 V 143 Q 122 147 129 143 V 127 Z"
        fill="#5D341E"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      {/* Layered Brass Neck Rings */}
      <path
        d="M 113 134 Q 122 138 131 134 M 112 138.5 Q 122 142.5 132 138.5"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.5"
      />

      {/* Geometric Gold Diamond Drop Earrings */}
      <polygon
        points="100,111 103.5,118 100,125 96.5,118"
        fill={MONARCH_PALETTE.brassBright}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="0.9"
      />
      <polygon
        points="144,111 147.5,118 144,125 140.5,118"
        fill={MONARCH_PALETTE.brassBright}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="0.9"
      />

      {/* Face Silhouette */}
      <path
        d="M 103 91 C 102 108 107 122 116 129 C 120 132 124 132 128 129 C 137 122 142 108 141 91 Q 122 84 103 91 Z"
        fill="#7C4B2F"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      <path d="M 106 108 Q 111 112 116 110 Q 111 116 107 114 Z" fill="#9E6848" fillOpacity="0.65" />
      <path d="M 138 108 Q 133 112 128 110 Q 133 116 137 114 Z" fill="#9E6848" fillOpacity="0.65" />

      {/* Contemporary Architectural Kitenge Headwrap */}
      <path
        d="M 96 92 C 92 74 102 54 122 50 C 142 54 152 74 148 92 Q 122 82 96 92 Z"
        fill={MONARCH_PALETTE.inkCrimson}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      {/* Crisscrossing Sculpted Headwrap Folds */}
      <path
        d="M 96 86 Q 118 70 148 76 L 149 85 Q 120 77 97 92 Z"
        fill={MONARCH_PALETTE.brass}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
      />
      <path
        d="M 100 66 Q 124 62 146 72"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.4"
      />
      <path
        d="M 106 58 L 114 63 L 122 57 L 130 63 L 138 58"
        fill="none"
        stroke={MONARCH_PALETTE.ivoryPaper}
        strokeWidth="1.1"
        strokeOpacity="0.85"
      />
      {/* Central Amber-Diamond Headwrap Brooch */}
      <polygon
        points="122,68 129,77 122,86 115,77"
        fill={MONARCH_PALETTE.jewelDiamonds}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.15"
      />
      <polygon points="122,72 125.5,77 122,82 118.5,77" fill={MONARCH_PALETTE.ivoryHighlight} />

      {/* Self-Assured Expressive Gaze */}
      <path
        d="M 107.5 97.5 Q 112.5 94.5 117.5 97 M 126.5 97 Q 131.5 94.5 136.5 97.5"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path d="M 108 103 Q 112.5 100.4 117 103 Q 112.5 105.5 108 103 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="112.5" cy="103" r="1.75" fill={MONARCH_PALETTE.inkObsidian} />
      <path d="M 127 103 Q 131.5 100.4 136 103 Q 131.5 105.5 127 103 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="131.5" cy="103" r="1.75" fill={MONARCH_PALETTE.inkObsidian} />

      {/* Nose & Confident Warm Smile */}
      <path
        d="M 122 101.5 L 120.8 111 Q 122 112.4 123.3 111"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.05"
        strokeLinecap="round"
      />
      <path
        d="M 115.5 118.2 Q 122 122.8 128.5 118.2 Q 122 119.8 115.5 118.2 Z"
        fill={MONARCH_PALETTE.inkCrimsonLight}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="0.9"
      />
    </g>
  );
}

/**
 * Queen of Clubs — Wise Botanical Sovereign:
 * Braided crown accents, emerald-and-brass floral coronet, statement brass cuff collar,
 * structured emerald mantle, and botanical emerald lotus-trefoil sprig.
 */
function QueenOfClubsUpper() {
  return (
    <g>
      {/* Botanical Emerald Lotus-Trefoil Sprig (Right Side) */}
      <g>
        <path
          d="M 173 152 C 175 134 176 114 175 94"
          fill="none"
          stroke={MONARCH_PALETTE.brass}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Hairline Gold Botanical Leaves */}
        <path
          d="M 175 128 Q 162 120 163 108 Q 173 114 175 128 Z"
          fill={MONARCH_PALETTE.jewelClubs}
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="1"
        />
        <path
          d="M 175 120 Q 188 112 187 100 Q 177 106 175 120 Z"
          fill={MONARCH_PALETTE.backEmerald}
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="1"
        />
        {/* Trefoil Lotus Blossom */}
        <circle cx="175" cy="83" r="6.5" fill={MONARCH_PALETTE.jewelClubs} stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="1.15" />
        <circle cx="167.5" cy="91" r="6" fill={MONARCH_PALETTE.backEmerald} stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="1.15" />
        <circle cx="182.5" cy="91" r="6" fill={MONARCH_PALETTE.backEmerald} stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="1.15" />
        <polygon points="175,86 178,90 175,94 172,90" fill={MONARCH_PALETTE.brassBright} />
      </g>

      {/* Sculpted Braided Crown Silhouette */}
      <path
        d="M 97 96 C 95 76 105 64 122 62 C 139 64 149 76 147 96 C 149 112 145 126 138 134 H 106 C 99 126 95 112 97 96 Z"
        fill={MONARCH_PALETTE.inkObsidian}
      />
      {/* Braided Side Plait Accents */}
      <g fill={MONARCH_PALETTE.inkSlate} stroke={MONARCH_PALETTE.brass} strokeWidth="0.65">
        <circle cx="99" cy="108" r="3.2" />
        <circle cx="99" cy="116" r="3.1" />
        <circle cx="100" cy="124" r="2.9" />
        <circle cx="145" cy="108" r="3.2" />
        <circle cx="145" cy="116" r="3.1" />
        <circle cx="144" cy="124" r="2.9" />
      </g>

      {/* Structured Emerald Royal Mantle */}
      <path
        d="M 52 198 L 66 150 Q 92 138 122 138 Q 152 138 178 150 L 200 162 V 198 Z"
        fill={MONARCH_PALETTE.backEmerald}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      {/* Statement Sculpted Brass Cuff Collar */}
      <path
        d="M 94 139 Q 122 156 150 139 L 146 153 Q 122 168 98 153 Z"
        fill={MONARCH_PALETTE.brass}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.2"
      />
      <path
        d="M 102 148 Q 122 159 142 148"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.2"
      />
      <circle
        cx="122"
        cy="154"
        r="4"
        fill={MONARCH_PALETTE.jewelClubs}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="0.9"
      />

      {/* Neck & Poised Chestnut Face */}
      <path
        d="M 115 127 V 142 Q 122 146 129 142 V 127 Z"
        fill="#6D4026"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      <path
        d="M 103 91 C 102 108 107 122 116 129 C 120 132 124 132 128 129 C 137 122 142 108 141 91 Q 122 84 103 91 Z"
        fill="#8E593A"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
      />
      <path d="M 106 108 Q 111 112 116 110 Q 111 116 107 114 Z" fill="#AE7756" fillOpacity="0.6" />

      {/* Sculpted Emerald & Brass Floral Coronet */}
      <path
        d="M 98 88 L 104 68 L 114 77 L 122 58 L 130 77 L 140 68 L 146 88 Q 122 81 98 88 Z"
        fill={MONARCH_PALETTE.brassBright}
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <circle cx="122" cy="70" r="4.2" fill={MONARCH_PALETTE.jewelClubs} stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="0.9" />
      <circle cx="107" cy="77" r="2.6" fill={MONARCH_PALETTE.jewelClubs} stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="0.8" />
      <circle cx="137" cy="77" r="2.6" fill={MONARCH_PALETTE.jewelClubs} stroke={MONARCH_PALETTE.inkObsidian} strokeWidth="0.8" />

      {/* Wise Composed Gaze */}
      <path
        d="M 107.5 98 Q 112.5 95.8 117.5 97.8 M 126.5 97.8 Q 131.5 95.8 136.5 98"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path d="M 108 103.2 Q 112.5 100.8 117 103.2 Q 112.5 105.6 108 103.2 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="112.5" cy="103.2" r="1.75" fill={MONARCH_PALETTE.inkObsidian} />
      <path d="M 127 103.2 Q 131.5 100.8 136 103.2 Q 131.5 105.6 127 103.2 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="131.5" cy="103.2" r="1.75" fill={MONARCH_PALETTE.inkObsidian} />

      <path
        d="M 122 101.5 L 120.8 111.2 Q 122 112.5 123.3 111.2"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.05"
        strokeLinecap="round"
      />
      <path
        d="M 116.5 118.4 Q 122 121.6 127.5 118.4 Q 122 119.5 116.5 118.4 Z"
        fill="#7C3438"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="0.85"
      />
    </g>
  );
}

/**
 * Queen of Spades — Sharp Enigmatic Sovereign:
 * Tall razor-cut obsidian & brass crown, sweeping architectural obsidian collar,
 * cool confident gaze, and ivory-and-brass ceremonial fan etched with spade latticework.
 */
function QueenOfSpadesUpper() {
  return (
    <g>
      {/* Ivory & Brass Ceremonial Fan (Right Side) */}
      <g>
        <path
          d="M 164 146 L 154 98 A 42 42 0 0 1 196 108 Z"
          fill={MONARCH_PALETTE.ivoryHighlight}
          stroke={MONARCH_PALETTE.brass}
          strokeWidth="1.35"
        />
        <g stroke={MONARCH_PALETTE.inkObsidian} strokeOpacity="0.45" strokeWidth="0.8">
          <line x1="164" y1="146" x2="164" y2="98" />
          <line x1="164" y1="146" x2="175" y2="100" />
          <line x1="164" y1="146" x2="186" y2="104" />
        </g>
        <path
          d="M 157 110 A 30 30 0 0 1 189 118"
          fill="none"
          stroke={MONARCH_PALETTE.jewelSpades}
          strokeWidth="1.2"
          strokeOpacity="0.7"
        />
      </g>

      {/* Dramatic High Sweeping Obsidian Collar */}
      <path
        d="M 78 148 L 88 106 L 106 132 H 138 L 156 106 L 166 148 Z"
        fill={MONARCH_PALETTE.inkObsidian}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.25"
        strokeLinejoin="miter"
      />

      {/* Structured Obsidian Gown */}
      <path
        d="M 52 198 L 66 150 Q 92 138 122 138 Q 152 138 178 150 L 200 162 V 198 Z"
        fill={MONARCH_PALETTE.inkObsidian}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.3"
      />
      <path
        d="M 96 142 L 122 172 L 148 142"
        fill="none"
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.4"
      />
      <polygon
        points="122,147 127,154 122,161 117,154"
        fill={MONARCH_PALETTE.jewelSpades}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1"
      />

      {/* Sleek Updo Hair */}
      <path
        d="M 100 91 C 100 72 110 66 122 66 C 134 66 144 72 144 91 Z"
        fill={MONARCH_PALETTE.inkObsidian}
      />

      {/* Neck & Sharp Deep Espresso Face */}
      <path
        d="M 115 127 V 142 Q 122 146 129 142 V 127 Z"
        fill="#4A2716"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      <path
        d="M 103 90 C 103 108 108 122 117 129 C 120 132 124 132 127 129 C 136 122 141 108 141 90 Q 122 84 103 90 Z"
        fill="#663A22"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.4"
      />
      <path d="M 106 108 L 114 111 L 110 116 L 106 113 Z" fill="#855236" fillOpacity="0.65" />

      {/* Tall Razor-Cut Obsidian & Brass Crown */}
      <path
        d="M 99 88 L 98 63 L 111 76 L 122 48 L 133 76 L 146 63 L 145 88 Z"
        fill={MONARCH_PALETTE.inkObsidian}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="1.35"
        strokeLinejoin="miter"
      />
      <polygon
        points="122,55 126.5,74 122,82 117.5,74"
        fill={MONARCH_PALETTE.jewelSpades}
        stroke={MONARCH_PALETTE.brassBright}
        strokeWidth="0.95"
      />

      {/* Cool Enigmatic Eyes & Angular Brows */}
      <path
        d="M 106.5 97 L 117.5 98.5 M 137.5 97 L 126.5 98.5"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.45"
        strokeLinecap="square"
      />
      <path d="M 107.5 103 L 112.5 101 L 117 103 L 112.5 105 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="112.6" cy="103" r="1.65" fill={MONARCH_PALETTE.inkObsidian} />
      <path d="M 127 103 L 131.5 101 L 136.5 103 L 131.5 105 Z" fill={MONARCH_PALETTE.ivoryHighlight} />
      <circle cx="131.4" cy="103" r="1.65" fill={MONARCH_PALETTE.inkObsidian} />

      <path
        d="M 122 101 L 120.8 111 L 123.2 111"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.1"
      />
      {/* Composed Slight Smirk */}
      <path
        d="M 116 118.6 Q 122 120.5 128.5 117.4"
        fill="none"
        stroke={MONARCH_PALETTE.inkObsidian}
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </g>
  );
}

export function QueenArtwork({ suit, uid }: CourtArtworkProps) {
  const upperHalf =
    suit === "HEARTS" ? (
      <QueenOfHeartsUpper />
    ) : suit === "DIAMONDS" ? (
      <QueenOfDiamondsUpper />
    ) : suit === "CLUBS" ? (
      <QueenOfClubsUpper />
    ) : (
      <QueenOfSpadesUpper />
    );

  return (
    <CourtFrame suit={suit} uid={uid} roleGlyph="QUEEN" upperHalf={upperHalf} />
  );
}