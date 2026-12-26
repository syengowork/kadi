"use client";

import type { Suit } from "@kadi/game-engine";
import { MONARCH_PALETTE, MONARCH_SUIT_PRINT } from "../../card-tokens";
import { MONARCH_SERIF_FONT } from "../CardFrame";
import { MasterSuitGlyph } from "../suits/MasterSuitGlyph";
import { type NumberedRank, TRADITIONAL_PIP_LAYOUTS } from "./PipLayouts";

export interface PowerPipArtworkProps {
  readonly rank: NumberedRank;
  readonly suit: Suit;
}

/** Restrained center radial sunburst + engraved brass +2 medallion for 2s */
function BombTwoMotif({ accent }: { readonly accent: string }) {
  const rayAngles = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

  return (
    <g>
      {/* Delicate radial brass ticks */}
      <g stroke={MONARCH_PALETTE.brass} strokeOpacity="0.45" strokeWidth="1">
        {rayAngles.map((deg) => (
          <line
            key={deg}
            x1="126"
            y1="145"
            x2="126"
            y2="137"
            transform={`rotate(${deg} 126 176)`}
          />
        ))}
      </g>

      {/* Concentric hairline orbit */}
      <circle
        cx="126"
        cy="176"
        r="27"
        fill="none"
        stroke={MONARCH_PALETTE.brass}
        strokeOpacity="0.52"
        strokeWidth="0.9"
        strokeDasharray="3 3"
      />

      {/* Brushed brass +2 medallion */}
      <circle
        cx="126"
        cy="176"
        r="21"
        fill={MONARCH_PALETTE.creamTint}
        stroke={MONARCH_PALETTE.brass}
        strokeWidth="1.6"
      />
      <circle
        cx="126"
        cy="176"
        r="17.5"
        fill="none"
        stroke={accent}
        strokeOpacity="0.45"
        strokeWidth="0.8"
      />
      <text
        x="126"
        y="182"
        textAnchor="middle"
        fill={accent}
        fontFamily={MONARCH_SERIF_FONT}
        fontSize="17"
        fontWeight="900"
      >
        +2
      </text>
    </g>
  );
}

/** Discreet 180°-mirrored brass +3 medallions in the open upper-right & lower-left corners */
function BombThreeMotif({ accent }: { readonly accent: string }) {
  return (
    <g>
      {/* Subtle vertical brass spine behind the 3 centerline pips */}
      <line
        x1="126"
        y1="112"
        x2="126"
        y2="240"
        stroke={MONARCH_PALETTE.brass}
        strokeOpacity="0.32"
        strokeWidth="1.1"
        strokeDasharray="3 4"
      />
      <circle
        cx="126"
        cy="176"
        r="28"
        fill="none"
        stroke={MONARCH_PALETTE.brass}
        strokeOpacity="0.35"
        strokeWidth="0.9"
      />

      {/* 180°-symmetric brass +3 medallions opposite the corner indices */}
      {[0, 180].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 126 176)`}>
          <circle
            cx="206"
            cy="52"
            r="16.5"
            fill={MONARCH_PALETTE.creamTint}
            stroke={MONARCH_PALETTE.brass}
            strokeWidth="1.4"
          />
          <circle
            cx="206"
            cy="52"
            r="13.5"
            fill="none"
            stroke={accent}
            strokeOpacity="0.4"
            strokeWidth="0.7"
          />
          <text
            x="206"
            y="57"
            textAnchor="middle"
            fill={accent}
            fontFamily={MONARCH_SERIF_FONT}
            fontSize="13.5"
            fontWeight="900"
          >
            +3
          </text>
        </g>
      ))}
    </g>
  );
}

/** Restrained Afro-Deco question filigree woven behind the authentic 8-pip layout */
function QuestionEightMotif() {
  return (
    <g>
      {/* Subtle diamond halo behind center channel */}
      <polygon
        points="126,118 168,176 126,234 84,176"
        fill={MONARCH_PALETTE.creamTint}
        fillOpacity="0.45"
        stroke={MONARCH_PALETTE.brass}
        strokeOpacity="0.42"
        strokeWidth="1"
      />
      {/* Delicate serif ? watermark centered cleanly between the middle pips */}
      <text
        x="126"
        y="194"
        textAnchor="middle"
        fill={MONARCH_PALETTE.brass}
        fillOpacity="0.34"
        fontFamily={MONARCH_SERIF_FONT}
        fontSize="54"
        fontWeight="700"
      >
        ?
      </text>

      {/* Subtle 180°-symmetric ? brass seals opposite the corner indices */}
      {[0, 180].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 126 176)`}>
          <circle
            cx="211"
            cy="46"
            r="11.5"
            fill={MONARCH_PALETTE.creamTint}
            stroke={MONARCH_PALETTE.brass}
            strokeWidth="1.2"
          />
          <text
            x="211"
            y="50.5"
            textAnchor="middle"
            fill={MONARCH_PALETTE.brassDeep}
            fontFamily={MONARCH_SERIF_FONT}
            fontSize="13"
            fontWeight="900"
          >
            ?
          </text>
        </g>
      ))}
    </g>
  );
}

export function PowerPipArtwork({ rank, suit }: PowerPipArtworkProps) {
  const spec = TRADITIONAL_PIP_LAYOUTS[rank];
  const printStyle = MONARCH_SUIT_PRINT[suit];

  return (
    <g>
      {/* Restrained background Kadi power motifs (never obscure pip readability) */}
      {rank === "2" && <BombTwoMotif accent={printStyle.ink} />}
      {rank === "3" && <BombThreeMotif accent={printStyle.ink} />}
      {rank === "8" && <QuestionEightMotif />}

      {/* Authentic traditional pip arrangement */}
      {spec.coords.map((pip, idx) => (
        <MasterSuitGlyph
          key={idx}
          suit={suit}
          cx={pip.x}
          cy={pip.y}
          size={spec.pipSize}
          detail="pip"
          rotate180={pip.flip}
        />
      ))}
    </g>
  );
}