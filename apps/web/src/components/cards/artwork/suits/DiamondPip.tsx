"use client";

import { MONARCH_PALETTE, MONARCH_SUIT_PRINT } from "../../card-tokens";
import type { SuitPipProps } from "./SpadePip";

/**
 * Diamonds — The Fortune:
 * Recognizable rotated square with subtle vintage concave edges and 4-cut gemstone facets.
 */
export function DiamondPip({
  cx,
  cy,
  size,
  detail = "pip",
  fill = MONARCH_SUIT_PRINT.DIAMONDS.ink,
  stroke,
  strokeWidth = 0,
  rotate180 = false
}: SuitPipProps) {
  const scale = size / 24;
  const transform = `translate(${cx} ${cy})${rotate180 ? " rotate(180)" : ""} scale(${scale})`;

  return (
    <g transform={transform}>
      {/* Master Silhouette (gentle vintage bow, strictly recognizable diamond) */}
      <path
        d="M 0 -11.5 Q 4.1 -4.6 9.4 0 Q 4.1 4.6 0 11.5 Q -4.1 4.6 -9.4 0 Q -4.1 -4.6 0 -11.5 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />

      {detail !== "index" && (
        <>
          {/* Left-top lit gemstone facet */}
          <path
            d="M 0 -10.2 Q -3.5 -4.1 -8.1 0 L 0 0 Z"
            fill={
              detail === "hero"
                ? MONARCH_SUIT_PRINT.DIAMONDS.jewel
                : MONARCH_SUIT_PRINT.DIAMONDS.facetLight
            }
            fillOpacity={detail === "hero" ? "0.62" : "0.46"}
          />
          {/* Right-bottom counter-facet */}
          <path
            d="M 0 10.2 Q 3.5 4.1 8.1 0 L 0 0 Z"
            fill="#000000"
            fillOpacity="0.14"
          />
          {/* Inner brass prism pinpoint */}
          <polygon
            points="0,-2.6 2.1,0 0,2.6 -2.1,0"
            fill={MONARCH_PALETTE.brassBright}
            fillOpacity="0.92"
          />
        </>
      )}

      {detail === "hero" && (
        <path
          d="M 0 -7.6 L 5.8 0 L 0 7.6 L -5.8 0 Z"
          fill="none"
          stroke={MONARCH_PALETTE.brassBright}
          strokeWidth="0.6"
          strokeOpacity="0.85"
        />
      )}
    </g>
  );
}