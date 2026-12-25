import type { ProcessedAction } from "./types";

export const MAX_PROCESSED_ACTIONS = 64;

/**
 * Looks up a previously processed action scoped to (playerId, actionId)
 * so one player's actionId can never collide with or leak another player's result.
 */
export function findProcessedAction(
  history: readonly ProcessedAction[],
  playerId: string,
  actionId: string
): ProcessedAction | undefined {
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const entry = history[i];
    if (
      entry !== undefined &&
      entry.playerId === playerId &&
      entry.actionId === actionId
    ) {
      return entry;
    }
  }
  return undefined;
}

/**
 * Appends a ProcessedAction acknowledgement while keeping the history bounded
 * so InternalGameState remains small and serializable.
 */
export function recordProcessedAction(
  history: readonly ProcessedAction[],
  entry: ProcessedAction,
  maxEntries: number = MAX_PROCESSED_ACTIONS
): readonly ProcessedAction[] {
  const next = [...history, entry];
  if (next.length <= maxEntries) {
    return next;
  }
  return next.slice(next.length - maxEntries);
}