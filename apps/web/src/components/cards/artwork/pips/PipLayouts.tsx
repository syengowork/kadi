import type { Rank } from "@kadi/game-engine";

export type NumberedRank = "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10";

export interface PipPlacement {
  readonly x: number;
  readonly y: number;
  readonly flip?: boolean;
}

export interface RankPipSpec {
  readonly pipSize: number;
  readonly coords: readonly PipPlacement[];
}

export function isNumberedRank(rank: Rank): rank is NumberedRank {
  return (
    rank === "2" ||
    rank === "3" ||
    rank === "4" ||
    rank === "5" ||
    rank === "6" ||
    rank === "7" ||
    rank === "8" ||
    rank === "9" ||
    rank === "10"
  );
}

/**
 * Traditional French-deck symmetrical pip layouts calibrated to the 252×352
 * Nairobi Monarch safe field (x: 58..194, y: 48..304) with zero index overlap.
 */
export const TRADITIONAL_PIP_LAYOUTS: Readonly<Record<NumberedRank, RankPipSpec>> = {
  "2": {
    pipSize: 42,
    coords: [
      { x: 126, y: 86 },
      { x: 126, y: 266, flip: true }
    ]
  },
  "3": {
    pipSize: 38,
    coords: [
      { x: 126, y: 82 },
      { x: 126, y: 176 },
      { x: 126, y: 270, flip: true }
    ]
  },
  "4": {
    pipSize: 38,
    coords: [
      { x: 86, y: 86 },
      { x: 166, y: 86 },
      { x: 86, y: 266, flip: true },
      { x: 166, y: 266, flip: true }
    ]
  },
  "5": {
    pipSize: 37,
    coords: [
      { x: 86, y: 86 },
      { x: 166, y: 86 },
      { x: 126, y: 176 },
      { x: 86, y: 266, flip: true },
      { x: 166, y: 266, flip: true }
    ]
  },
  "6": {
    pipSize: 36,
    coords: [
      { x: 86, y: 84 },
      { x: 166, y: 84 },
      { x: 86, y: 176 },
      { x: 166, y: 176 },
      { x: 86, y: 268, flip: true },
      { x: 166, y: 268, flip: true }
    ]
  },
  "7": {
    pipSize: 35,
    coords: [
      { x: 86, y: 84 },
      { x: 166, y: 84 },
      { x: 126, y: 130 },
      { x: 86, y: 176 },
      { x: 166, y: 176 },
      { x: 86, y: 268, flip: true },
      { x: 166, y: 268, flip: true }
    ]
  },
  "8": {
    pipSize: 33,
    coords: [
      { x: 86, y: 84 },
      { x: 166, y: 84 },
      { x: 126, y: 130 },
      { x: 86, y: 176 },
      { x: 166, y: 176 },
      { x: 126, y: 222, flip: true },
      { x: 86, y: 268, flip: true },
      { x: 166, y: 268, flip: true }
    ]
  },
  "9": {
    pipSize: 31,
    coords: [
      { x: 86, y: 78 },
      { x: 166, y: 78 },
      { x: 86, y: 143 },
      { x: 166, y: 143 },
      { x: 126, y: 176 },
      { x: 86, y: 209, flip: true },
      { x: 166, y: 209, flip: true },
      { x: 86, y: 274, flip: true },
      { x: 166, y: 274, flip: true }
    ]
  },
  "10": {
    pipSize: 30,
    coords: [
      { x: 86, y: 76 },
      { x: 166, y: 76 },
      { x: 126, y: 109 },
      { x: 86, y: 142 },
      { x: 166, y: 142 },
      { x: 86, y: 210, flip: true },
      { x: 166, y: 210, flip: true },
      { x: 126, y: 243, flip: true },
      { x: 86, y: 276, flip: true },
      { x: 166, y: 276, flip: true }
    ]
  }
};