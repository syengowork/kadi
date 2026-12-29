"use client";

import type { GameAction, InternalGameState } from "@kadi/game-engine";
import { type RefObject, useEffect } from "react";
import { computeLocalBotAction } from "@/lib/local-bot";

export interface UseLocalBotTurnsParams {
  readonly isPageVisible: boolean;
  readonly gameState: InternalGameState | null;
  readonly isIntroActive: boolean;
  readonly paused: boolean;
  readonly presentationBusyUntilRef: RefObject<number>;
  readonly onCommitAction: (action: GameAction) => void;
}

/**
 * Schedules local AI bot actions with presentation-aware pacing and automatically
 * suspends pending timers whenever the tab/app is backgrounded or WebGL is paused.
 */
export function useLocalBotTurns({
  isPageVisible,
  gameState,
  isIntroActive,
  paused,
  presentationBusyUntilRef,
  onCommitAction
}: UseLocalBotTurnsParams): void {
  useEffect(() => {
    if (
      !isPageVisible ||
      paused ||
      gameState === null ||
      isIntroActive ||
      gameState.phase === "ROUND_OVER"
    ) {
      return;
    }

    const botAction = computeLocalBotAction(gameState);
    if (!botAction) return;

    const remainingPresentation = Math.max(
      0,
      presentationBusyUntilRef.current - performance.now()
    );
    const baseDelay =
      botAction.type === "CHOOSE_SUIT"
        ? 950
        : botAction.type === "DECLARE_KADI"
          ? 650
          : 1200;
    const delayMs = Math.round(Math.max(baseDelay, remainingPresentation) + 150);

    const timer = window.setTimeout(() => onCommitAction(botAction), delayMs);
    return () => window.clearTimeout(timer);
  }, [
    isPageVisible,
    paused,
    gameState,
    isIntroActive,
    presentationBusyUntilRef,
    onCommitAction
  ]);
}