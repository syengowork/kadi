"use client";

import { MONARCH_PALETTE, MONARCH_SUIT_PRINT } from "../../card-tokens";
import type { SuitPipProps } from "./SpadePip";

/**
 * Clubs — The Alliance:
 * Classic 3-lobed trefoil silhouette, tapered pedestal stem, and brass central keystone.
 */
export function ClubPip({
  cx,
  cy,
  size,
  detail = "pip",
  fill = MONARCH_SUIT_PRINT.CLUBS.ink,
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
        d="M 0 -10.8 C 2.9 -10.8 5.1 -8.6 5.1 -5.8 C 5.1 -4.4 4.5 -3.2 3.7 -2.3 C 4.3 -2.5 4.9 -2.6 5.5 -2.6 C 8.3 -2.6 10.4 -0.4 10.4 2.2 C 10.4 5.0 8.1 7.2 5.2 7.2 C 3.4 7.2 1.9 6.3 1.1 5.0 L 2.2 9.7 L 3.8 11.2 L -3.8 11.2 L -2.2 9.7 L -1.1 5.0 C -1.9 6.3 -3.4 7.2 -5.2 7.2 C -8.1 7.2 -10.4 5.0 -10.4 2.2 C -10.4 -0.4 -8.3 -2.6 -5.5 -2.6 C -4.9 -2.6 -4.3 -2.5 -3.7 -2.3 C -4.5 -3.2 -5.1 -4.4 -5.1 -5.8 C -5.1 -8.6 -2.9 -10.8 0 -10.8 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />

      {detail !== "index" && (
        <>
          <circle
            cx="-0.8"
            cy="-6.2"
            r="2.4"
            fill={
              detail === "hero"
                ? MONARCH_SUIT_PRINT.CLUBS.jewel
                : MONARCH_SUIT_PRINT.CLUBS.facetLight
            }
            fillOpacity={detail === "hero" ? "0.48" : "0.55"}
          />
          <circle
            cx="-5.5"
            cy="1.7"
            r="2.4"
            fill={
              detail === "hero"
                ? MONARCH_SUIT_PRINT.CLUBS.jewel
                : MONARCH_SUIT_PRINT.CLUBS.facetLight
            }
            fillOpacity={detail === "hero" ? "0.42" : "0.5"}
          />
          {/* Central brass diamond keystone uniting the 3 lobes */}
          <polygon
            points="0,-2.0 1.8,0.2 0,2.4 -1.8,0.2"
            fill={MONARCH_PALETTE.brassBright}
          />
        </>
      )}

      {detail === "hero" && (
        <>
          <circle
            cx="5.5"
            cy="1.7"
            r="2.2"
            fill={MONARCH_SUIT_PRINT.CLUBS.jewel}
            fillOpacity="0.32"
          />
          <line
            x1="-2.3"
            y1="10.2"
            x2="2.3"
            y2="10.2"
            stroke={MONARCH_PALETTE.brassBright}
            strokeWidth="0.6"
          />
        </>
      )}
    </g>
  );
}