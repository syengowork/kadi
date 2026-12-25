import type { GameAction } from "../actions/types";
import { applyAction } from "../engine";
import type { DomainEvent } from "../events/types";
import type { RandomSource } from "../randomness/random-source";
import {
  ENGINE_VERSION,
  RULESET_VERSION,
  type RulesConfig
} from "../rules/config";
import type { InternalGameState } from "../state/types";

export const MATCH_TRACE_SCHEMA_VERSION = 1;
const STANDARD_DECK_CARD_COUNT = 54;

export interface MatchTracePlayerSummary {
  readonly id: string;
  readonly nickname: string;
}

export interface MatchTraceEntry {
  readonly index: number;
  readonly action: GameAction;
  readonly committedRevision: number;
  readonly events: readonly DomainEvent[];
  /** Exact integer rolls consumed by `RandomSource` during this action (e.g. mid-game CSPRNG reshuffles). */
  readonly randomRolls: readonly number[];
}

/**
 * Private diagnostic match trace for deterministic bug reproduction and Vitest regression exports.
 * Contains `initialState` (including deck order & private hands) — NEVER expose to opponents in multiplayer.
 */
export interface MatchTrace {
  readonly schemaVersion: typeof MATCH_TRACE_SCHEMA_VERSION;
  readonly matchId: string;
  readonly createdAt: string;
  readonly engineVersion: string;
  readonly rulesetVersion: string;
  readonly rules: RulesConfig;
  readonly players: readonly MatchTracePlayerSummary[];
  readonly initialState: InternalGameState;
  readonly entries: readonly MatchTraceEntry[];
}

export interface RecordingRandomHandle {
  readonly source: RandomSource;
  readonly drainRolls: () => readonly number[];
  readonly peekRolls: () => readonly number[];
}

interface ReplayRandomHandle {
  readonly source: RandomSource;
  readonly remainingCount: () => number;
}

interface CryptoLike {
  readonly getRandomValues?: (array: Uint32Array) => Uint32Array;
}

function generateMatchTraceId(): string {
  const ts = Date.now().toString(36);
  const cryptoObj = (globalThis as { readonly crypto?: CryptoLike }).crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    const buf = new Uint32Array(1);
    cryptoObj.getRandomValues(buf);
    const suffix = (buf[0]! % 1_679_616).toString(36).padStart(4, "0");
    return `kadi-${ts}-${suffix}`;
  }
  const fallback = Math.floor(Math.random() * 1_679_616)
    .toString(36)
    .padStart(4, "0");
  return `kadi-${ts}-${fallback}`;
}

function createTrackedReplayRandomSource(
  rolls: readonly number[]
): ReplayRandomHandle {
  let cursor = 0;
  return {
    source: {
      int(maxExclusive: number): number {
        const value = rolls[cursor];
        cursor += 1;
        if (
          value === undefined ||
          !Number.isInteger(value) ||
          value < 0 ||
          value >= maxExclusive
        ) {
          throw new RangeError(
            `Replay random stream mismatch at index ${cursor - 1}: expected [0, ${maxExclusive - 1}], got ${String(value)}.`
          );
        }
        return value;
      }
    },
    remainingCount(): number {
      return Math.max(0, rolls.length - cursor);
    }
  };
}

function verifyDeckConservation(state: InternalGameState): string | null {
  const seen = new Set<string>();
  const allCards = [
    ...state.drawPile,
    ...state.discardPile,
    ...state.players.flatMap((p) => p.hand)
  ];

  for (const card of allCards) {
    if (seen.has(card.id)) {
      return `Duplicate card "${card.id}" detected during trace replay.`;
    }
    seen.add(card.id);
  }

  if (seen.size !== STANDARD_DECK_CARD_COUNT) {
    return `Card conservation violated: expected ${STANDARD_DECK_CARD_COUNT} unique cards, found ${seen.size}.`;
  }

  return null;
}

/**
 * Wraps any `RandomSource` (including Web Crypto CSPRNG) to capture every integer roll
 * without weakening randomness, enabling bit-exact deterministic replays.
 */
export function createRecordingRandomSource(
  base: RandomSource
): RecordingRandomHandle {
  const rolls: number[] = [];
  return {
    source: {
      int(maxExclusive: number): number {
        const value = base.int(maxExclusive);
        rolls.push(value);
        return value;
      }
    },
    drainRolls(): readonly number[] {
      return rolls.splice(0, rolls.length);
    },
    peekRolls(): readonly number[] {
      return rolls.slice();
    }
  };
}

export function createReplayRandomSource(rolls: readonly number[]): RandomSource {
  return createTrackedReplayRandomSource(rolls).source;
}

export function createMatchTrace(
  initialState: InternalGameState,
  matchId?: string
): MatchTrace {
  return {
    schemaVersion: MATCH_TRACE_SCHEMA_VERSION,
    matchId: matchId ?? generateMatchTraceId(),
    createdAt: new Date().toISOString(),
    engineVersion: ENGINE_VERSION,
    rulesetVersion: RULESET_VERSION,
    rules: initialState.rules,
    players: initialState.players.map((p) => ({
      id: p.id,
      nickname: p.nickname
    })),
    initialState,
    entries: []
  };
}

export function appendMatchTraceEntry(
  trace: MatchTrace,
  entry: Omit<MatchTraceEntry, "index">
): MatchTrace {
  return {
    ...trace,
    entries: [
      ...trace.entries,
      {
        ...entry,
        randomRolls: entry.randomRolls.slice(),
        index: trace.entries.length
      }
    ]
  };
}

export type MatchTraceReplayResult =
  | {
      readonly ok: true;
      readonly finalState: InternalGameState;
      readonly replayedActions: number;
    }
  | {
      readonly ok: false;
      readonly failedAtIndex: number;
      readonly reason: string;
    };

/**
 * Replays every recorded action from `trace.initialState` and verifies exact revision,
 * random-roll consumption, domain-event parity, and 54-card conservation at every step.
 */
export function replayMatchTrace(trace: MatchTrace): MatchTraceReplayResult {
  if (trace.schemaVersion !== MATCH_TRACE_SCHEMA_VERSION) {
    return {
      ok: false,
      failedAtIndex: -1,
      reason: `Unsupported trace schemaVersion ${String(trace.schemaVersion)} (expected ${MATCH_TRACE_SCHEMA_VERSION}).`
    };
  }

  let current = trace.initialState;
  const initialConservationError = verifyDeckConservation(current);
  if (initialConservationError !== null) {
    return {
      ok: false,
      failedAtIndex: -1,
      reason: initialConservationError
    };
  }

  for (let i = 0; i < trace.entries.length; i += 1) {
    const entry = trace.entries[i]!;
    const replayHandle =
      entry.randomRolls.length > 0
        ? createTrackedReplayRandomSource(entry.randomRolls)
        : null;
    const randomOption =
      replayHandle !== null ? { random: replayHandle.source } : undefined;

    let result: ReturnType<typeof applyAction>;
    try {
      result = applyAction(current, entry.action, randomOption);
    } catch (err) {
      return {
        ok: false,
        failedAtIndex: i,
        reason: err instanceof Error ? err.message : "Unexpected replay exception."
      };
    }

    if (!result.ok) {
      return {
        ok: false,
        failedAtIndex: i,
        reason: `Action rejected on replay (${result.code}): ${result.message}`
      };
    }

    if (replayHandle !== null && replayHandle.remainingCount() > 0) {
      return {
        ok: false,
        failedAtIndex: i,
        reason: `Random roll drift: ${replayHandle.remainingCount()} recorded roll(s) were not consumed.`
      };
    }

    if (result.committedRevision !== entry.committedRevision) {
      return {
        ok: false,
        failedAtIndex: i,
        reason: `Revision drift: expected ${entry.committedRevision}, got ${result.committedRevision}.`
      };
    }

    if (JSON.stringify(result.events) !== JSON.stringify(entry.events)) {
      return {
        ok: false,
        failedAtIndex: i,
        reason: `Event drift at step ${i} (action ${entry.action.type}).`
      };
    }

    current = result.state;
  }

  const finalConservationError = verifyDeckConservation(current);
  if (finalConservationError !== null) {
    return {
      ok: false,
      failedAtIndex: trace.entries.length - 1,
      reason: finalConservationError
    };
  }

  return {
    ok: true,
    finalState: current,
    replayedActions: trace.entries.length
  };
}

export function serializeMatchTrace(trace: MatchTrace): string {
  return JSON.stringify(trace, null, 2);
}

export function deserializeMatchTrace(raw: string): MatchTrace {
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("Invalid match trace payload: expected a JSON object.");
  }

  const record = parsed as Record<string, unknown>;
  if (record.schemaVersion !== MATCH_TRACE_SCHEMA_VERSION) {
    throw new Error(
      `Unsupported match trace schemaVersion "${String(record.schemaVersion)}".`
    );
  }
  if (
    typeof record.matchId !== "string" ||
    typeof record.initialState !== "object" ||
    record.initialState === null ||
    !Array.isArray(record.entries)
  ) {
    throw new Error("Invalid match trace payload: missing required trace fields.");
  }

  return parsed as MatchTrace;
}