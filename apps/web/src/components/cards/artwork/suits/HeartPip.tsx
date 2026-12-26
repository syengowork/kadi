"use client";

import { MONARCH_PALETTE, MONARCH_SUIT_PRINT } from "../../card-tokens";
import type { SuitPipProps } from "./SpadePip";

/**
 * Hearts — The Dynasty:
 * High-shouldered sculpted heart, crisp cleft, tapered base, and ruby crystal facets.
 */
export function HeartPip({
  cx,
  cy,
  size,
  detail = "pip",
  fill = MONARCH_SUIT_PRINT.HEARTS.ink,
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
        d="M 0 11.2 C -3.1 7.9 -10.2 3.1 -10.2 -3.1 C -10.2 -7.7 -7.1 -10.5 -3.7 -10.5 C -1.6 -10.5 -0.4 -9.2 0 -7.2 C 0.4 -9.2 1.6 -10.5 3.7 -10.5 C 7.1 -10.5 10.2 -7.7 10.2 -3.1 C 10.2 3.1 3.1 7.9 0 11.2 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />

      {detail !== "index" && (
        <>
          <path
            d="M 0 9.6 C -2.5 6.8 -8.6 2.5 -8.6 -3.0 C -8.6 -6.5 -6.2 -8.9 -3.6 -8.9 C -1.8 -8.9 -0.6 -7.6 0 -5.8 Z"
            fill={
              detail === "hero"
                ? MONARCH_SUIT_PRINT.HEARTS.jewel
                : MONARCH_SUIT_PRINT.HEARTS.facetLight
            }
            fillOpacity={detail === "hero" ? "0.48" : "0.42"}
          />
          <polygon
            points="0,-4.4 1.5,-1.4 0,1.8 -1.5,-1.4"
            fill={MONARCH_PALETTE.brassBright}
            fillOpacity="0.88"
          />
        </>
      )}

      {detail === "hero" && (
        <path
          d="M 0 7.6 L -6.4 -2.2 L -3.5 -6.8 L 0 -4.0 L 3.5 -6.8 L 6.4 -2.2 Z"
          fill="none"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="0.55"
          strokeOpacity="0.8"
        />
      )}
    </g>
  );
}