"use client";

import type { Suit } from "@kadi/game-engine";
import { ClubPip } from "./ClubPip";
import { DiamondPip } from "./DiamondPip";
import { HeartPip } from "./HeartPip";
import { SpadePip, type SuitGlyphDetail } from "./SpadePip";

export type { SuitGlyphDetail };

export interface MasterSuitGlyphProps {
  readonly suit: Suit;
  readonly cx: number;
  readonly cy: number;
  readonly size: number;
  readonly detail?: SuitGlyphDetail;
  readonly fill?: string;
  readonly stroke?: string;
  readonly strokeWidth?: number;
  readonly rotate180?: boolean;
}

export function MasterSuitGlyph({
  suit,
  cx,
  cy,
  size,
  detail = "pip",
  fill,
  stroke,
  strokeWidth,
  rotate180 = false
}: MasterSuitGlyphProps) {
  switch (suit) {
    case "SPADES":
      return (
        <SpadePip
          cx={cx}
          cy={cy}
          size={size}
          detail={detail}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          rotate180={rotate180}
        />
      );
    case "HEARTS":
      return (
        <HeartPip
          cx={cx}
          cy={cy}
          size={size}
          detail={detail}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          rotate180={rotate180}
        />
      );
    case "DIAMONDS":
      return (
        <DiamondPip
          cx={cx}
          cy={cy}
          size={size}
          detail={detail}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          rotate180={rotate180}
        />
      );
    case "CLUBS":
      return (
        <ClubPip
          cx={cx}
          cy={cy}
          size={size}
          detail={detail}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          rotate180={rotate180}
        />
      );
  }
}