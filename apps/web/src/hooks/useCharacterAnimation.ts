import type { DomainEvent } from "@kadi/game-engine";
import { useCallback, useState } from "react";

export type CharacterCueKind =
  | "PLAY_CARD"
  | "DRAW_CARD"
  | "BOMB_HIT"
  | "KADI"
  | "WIN";

export interface CharacterAnimationCue {
  readonly id: number;
  readonly kind: CharacterCueKind;
  readonly startedAtMs: number;
  readonly durationMs: number;
}

const CUE_DURATION_MS: Readonly<Record<CharacterCueKind, number>> = {
  PLAY_CARD: 460,
  DRAW_CARD: 400,
  BOMB_HIT: 820,
  KADI: 950,
  WIN: 4000
};

let cueSeq = 1;

/**
 * Presentation-only hook that maps already-committed `@kadi/game-engine` DomainEvents
 * into per-player transient 3D character impulses (arm flicks, bomb recoils, Kadi nods, celebrations).
 */
export function useCharacterAnimation() {
  const [cuesByPlayer, setCuesByPlayer] = useState<
    Readonly<Record<string, CharacterAnimationCue>>
  >({});

  const triggerFromEvents = useCallback((events: readonly DomainEvent[]) => {
    const now = performance.now();
    const updates: Record<string, CharacterAnimationCue> = {};

    const queue = (playerId: string, kind: CharacterCueKind) => {
      cueSeq += 1;
      updates[playerId] = {
        id: cueSeq,
        kind,
        startedAtMs: now,
        durationMs: CUE_DURATION_MS[kind]
      };
    };

    for (const evt of events) {
      switch (evt.type) {
        case "CARDS_PLAYED":
          queue(evt.playerId, "PLAY_CARD");
          break;
        case "CARDS_DRAWN":
          queue(evt.playerId, evt.reason === "BOMB" ? "BOMB_HIT" : "DRAW_CARD");
          break;
        case "KADI_DECLARED":
          queue(evt.playerId, "KADI");
          break;
        case "ROUND_WON":
          queue(evt.winnerId, "WIN");
          break;
        default:
          break;
      }
    }

    if (Object.keys(updates).length > 0) {
      setCuesByPlayer((prev) => ({ ...prev, ...updates }));
    }
  }, []);

  const clearCues = useCallback(() => {
    setCuesByPlayer({});
  }, []);

  return {
    cuesByPlayer,
    triggerFromEvents,
    clearCues
  };
}