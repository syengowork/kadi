"use client";

import { MONARCH_PALETTE, MONARCH_SUIT_PRINT } from "../../card-tokens";

export type SuitGlyphDetail = "index" | "pip" | "hero";

export interface SuitPipProps {
  readonly cx: number;
  readonly cy: number;
  readonly size: number;
  readonly detail?: SuitGlyphDetail;
  readonly fill?: string;
  readonly stroke?: string;
  readonly strokeWidth?: number;
  readonly rotate180?: boolean;
}

/**
 * Spades — The Sovereign:
 * Spearhead apex, crisp symmetrical bevels, notched pedestal base, and brass central spine.
 */
export function SpadePip({
  cx,
  cy,
  size,
  detail = "pip",
  fill = MONARCH_SUIT_PRINT.SPADES.ink,
  stroke,
  strokeWidth = 0,
  rotate180 = false
}: SuitPipProps) {
  const scale = size / 24;
  const transform = `translate(${cx} ${cy})${rotate180 ? " rotate(180)" : ""} scale(${scale})`;

  return (
    <g transform={transform}>
      {/* Master Silhouette */}
      <path
        d="M 0 -11.6 C 2.7 -8.1 9.8 -2.9 9.8 2.4 C 9.8 6.1 7.1 8.1 4.1 8.1 C 2.5 8.1 1.4 7.3 0.9 6.3 L 2.2 9.8 L 3.8 11.4 L -3.8 11.4 L -2.2 9.8 L -0.9 6.3 C -1.4 7.3 -2.5 8.1 -4.1 8.1 C -7.1 8.1 -9.8 6.1 -9.8 2.4 C -9.8 -2.9 -2.7 -8.1 0 -11.6 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />

      {/* Two-tone facet + engraved brass spine for pips & hero Aces */}
      {detail !== "index" && (
        <>
          <path
            d="M 0 -10.5 C -2.2 -7.4 -8.2 -2.6 -8.2 2.2 C -8.2 4.9 -6.2 6.6 -3.8 6.6 C -2.1 6.6 -0.8 5.6 0 4.5 Z"
            fill={
              detail === "hero"
                ? MONARCH_SUIT_PRINT.SPADES.jewel
                : MONARCH_SUIT_PRINT.SPADES.facetLight
            }
            fillOpacity={detail === "hero" ? "0.42" : "0.55"}
          />
          <line
            x1="0"
            y1="-9.2"
            x2="0"
            y2="5.2"
            stroke={MONARCH_PALETTE.brassBright}
            strokeWidth={detail === "hero" ? "0.65" : "0.75"}
            strokeLinecap="round"
            strokeOpacity="0.85"
          />
          <polygon
            points="0,3.2 1.35,4.7 0,6.2 -1.35,4.7"
            fill={MONARCH_PALETTE.brassBright}
          />
        </>
      )}

      {detail === "hero" && (
        <>
          <path
            d="M 0 -8.2 L 5.6 1.8 L 0 4.6 L -5.6 1.8 Z"
            fill="none"
            stroke={MONARCH_PALETTE.brass}
            strokeWidth="0.55"
            strokeOpacity="0.75"
          />
          <line
            x1="-2.4"
            y1="10.4"
            x2="2.4"
            y2="10.4"
            stroke={MONARCH_PALETTE.brassBright}
            strokeWidth="0.6"
          />
        </>
      )}
    </g>
  );
}