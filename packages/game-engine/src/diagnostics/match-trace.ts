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
    }
  };
}

export function createReplayRandomSource(rolls: readonly number[]): RandomSource {
  let cursor = 0;
  return {
    int(maxExclusive: number): number {
      const value = rolls[cursor];
      cursor += 1;
      if (value === undefined || !Number.isInteger(value) || value < 0 || value >= maxExclusive) {
        throw new RangeError(
          `Replay random stream mismatch at index ${cursor - 1}: expected [0, ${maxExclusive - 1}], got ${String(value)}.`
        );
      }
      return value;
    }
  };
}

export function createMatchTrace(
  initialState: InternalGameState,
  matchId?: string
): MatchTrace {
  const resolvedId =
    matchId ??
    `kadi-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6)
      .toString(36)
      .padStart(4, "0")}`;

  return {
    schemaVersion: MATCH_TRACE_SCHEMA_VERSION,
    matchId: resolvedId,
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
 * Replays every recorded action from `trace.initialState` and verifies exact revision
 * and domain-event parity at every single step.
 */
export function replayMatchTrace(trace: MatchTrace): MatchTraceReplayResult {
  let current = trace.initialState;

  for (let i = 0; i < trace.entries.length; i += 1) {
    const entry = trace.entries[i]!;
    const randomOption =
      entry.randomRolls.length > 0
        ? { random: createReplayRandomSource(entry.randomRolls) }
        : undefined;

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

  return {
    ok: true,
    finalState: current,
    replayedActions: trace.entries.length
  };
}

export function serializeMatchTrace(trace: MatchTrace): string {
  return JSON.stringify(trace, null, 2);
}