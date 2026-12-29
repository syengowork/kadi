"use client";

import type { DomainEvent, Suit } from "@kadi/game-engine";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  type ActivityFeedEntry,
  buildActivityEntries
} from "@/components/table/GameActivityFeed";
import { useCharacterAnimation } from "@/hooks/useCharacterAnimation";
import {
  type ArenaCalloutCue,
  type FlyingCardCue,
  type TableShockwaveCue,
  buildPresentationDirective
} from "@/lib/animation-director";
import { audioDirector } from "@/lib/audio-director";

export interface ReactionBubble {
  readonly id: number;
  readonly playerId: string;
  readonly playerName: string;
  readonly emoji: string;
}

export interface PresentEventsParams {
  readonly events: readonly DomainEvent[];
  readonly playerIdToIndex: ReadonlyMap<string, number>;
  readonly playerIdToName: ReadonlyMap<string, string>;
  readonly localPlayerId: string;
  readonly totalPlayers: number;
  readonly activeSuit: Suit;
  readonly use3DRenderer: boolean;
  readonly spawnBotReactions?: boolean;
  readonly nowMs?: number;
}

export interface UseArenaPresentationParams {
  readonly reducedMotion: boolean;
  readonly isIntroActive: boolean;
}

/**
 * Coordinates non-authoritative table presentation: character cues, activity feed,
 * flying cards, shockwaves, callouts, camera shake, floating reactions, and timer cleanup.
 */
export function useArenaPresentation({
  reducedMotion,
  isIntroActive
}: UseArenaPresentationParams) {
  const { cuesByPlayer, triggerFromEvents, clearCues } = useCharacterAnimation();

  const [activityEntries, setActivityEntries] = useState<
    readonly ActivityFeedEntry[]
  >([]);
  const [flyingCards, setFlyingCards] = useState<readonly FlyingCardCue[]>([]);
  const [shockwaves, setShockwaves] = useState<readonly TableShockwaveCue[]>([]);
  const [callout, setCallout] = useState<ArenaCalloutCue | null>(null);
  const [shakeState, setShakeState] = useState<{
    readonly token: number;
    readonly intensity: number;
  }>({
    token: 0,
    intensity: 0
  });
  const [reactions, setReactions] = useState<readonly ReactionBubble[]>([]);

  const reactionSeqRef = useRef<number>(1);
  const reactionTimersRef = useRef<Set<number>>(new Set());
  const presentationBusyUntilRef = useRef<number>(0);

  const clearReactionTimers = useCallback(() => {
    const timers = reactionTimersRef.current;
    for (const id of timers) {
      window.clearTimeout(id);
    }
    timers.clear();
  }, []);

  useEffect(() => {
    return () => {
      clearReactionTimers();
    };
  }, [clearReactionTimers]);

  useEffect(() => {
    if (!callout) return;
    const timer = window.setTimeout(() => setCallout(null), 1950);
    return () => window.clearTimeout(timer);
  }, [callout]);

  useEffect(() => {
    if (isIntroActive) return;
    if (flyingCards.length === 0 && shockwaves.length === 0) return;

    const timer = window.setTimeout(() => {
      const now = performance.now();
      setFlyingCards((prev) =>
        prev.filter((c) => now - c.startedAtMs < c.delayMs + c.durationMs + 150)
      );
      setShockwaves((prev) =>
        prev.filter((w) => now - w.startedAtMs < w.durationMs + 150)
      );
    }, 900);
    return () => window.clearTimeout(timer);
  }, [isIntroActive, flyingCards, shockwaves]);

  const showCallout = useCallback((cue: ArenaCalloutCue) => {
    setCallout(cue);
  }, []);

  const spawnShuffleWave = useCallback((wave: TableShockwaveCue) => {
    setShockwaves((prev) => [...prev.slice(-3), wave]);
  }, []);

  const pushReactionBubble = useCallback(
    (playerId: string, playerName: string, emoji: string) => {
      reactionSeqRef.current += 1;
      const id = reactionSeqRef.current;
      setReactions((prev) => [
        ...prev.slice(-4),
        { id, playerId, playerName, emoji }
      ]);

      const timerId = window.setTimeout(() => {
        reactionTimersRef.current.delete(timerId);
        setReactions((prev) => prev.filter((r) => r.id !== id));
      }, 2100);
      reactionTimersRef.current.add(timerId);
    },
    []
  );

  const presentEvents = useCallback(
    ({
      events,
      playerIdToIndex,
      playerIdToName,
      localPlayerId,
      totalPlayers,
      activeSuit,
      use3DRenderer,
      spawnBotReactions = true,
      nowMs = performance.now()
    }: PresentEventsParams) => {
      audioDirector.playFromEvents(events);
      triggerFromEvents(events);

      const newFeedEntries = buildActivityEntries(
        events,
        playerIdToName,
        playerIdToIndex
      );
      if (newFeedEntries.length > 0) {
        setActivityEntries((prev) => [...prev.slice(-16), ...newFeedEntries]);
      }

      if (spawnBotReactions) {
        for (const evt of events) {
          if (evt.type === "BOMB_APPLIED" && evt.playerId !== localPlayerId) {
            pushReactionBubble(
              evt.playerId,
              playerIdToName.get(evt.playerId) ?? evt.playerId,
              "💣"
            );
          } else if (
            evt.type === "CARDS_DRAWN" &&
            evt.reason === "BOMB" &&
            evt.playerId !== localPlayerId
          ) {
            pushReactionBubble(
              evt.playerId,
              playerIdToName.get(evt.playerId) ?? evt.playerId,
              "💀"
            );
          } else if (
            evt.type === "KADI_DECLARED" &&
            evt.playerId !== localPlayerId
          ) {
            pushReactionBubble(
              evt.playerId,
              playerIdToName.get(evt.playerId) ?? evt.playerId,
              "🔥"
            );
          }
        }
      }

      const directive = buildPresentationDirective({
        events,
        playerIdToIndex,
        playerIdToName,
        totalPlayers,
        activeSuit,
        reducedMotion,
        nowMs
      });

      presentationBusyUntilRef.current = Math.max(
        presentationBusyUntilRef.current,
        nowMs + directive.presentationDurationMs
      );

      if (use3DRenderer && directive.flyingCards.length > 0) {
        setFlyingCards((prev) => [...prev.slice(-10), ...directive.flyingCards]);
      }
      if (use3DRenderer && directive.shockwaves.length > 0) {
        setShockwaves((prev) => [...prev.slice(-4), ...directive.shockwaves]);
      }
      if (directive.callout !== null) {
        setCallout(directive.callout);
      }
      if (use3DRenderer && directive.cameraShake > 0) {
        setShakeState((prev) => ({
          token: prev.token + 1,
          intensity: directive.cameraShake
        }));
      }
    },
    [pushReactionBubble, reducedMotion, triggerFromEvents]
  );

  const markIntroFinished = useCallback(() => {
    presentationBusyUntilRef.current = performance.now() + 380;
  }, []);

  const resetPresentation = useCallback(() => {
    presentationBusyUntilRef.current = 0;
    clearCues();
    clearReactionTimers();
    setActivityEntries([]);
    setFlyingCards([]);
    setShockwaves([]);
    setCallout(null);
    setReactions([]);
  }, [clearCues, clearReactionTimers]);

  return {
    cuesByPlayer,
    activityEntries,
    flyingCards,
    shockwaves,
    callout,
    shakeState,
    reactions,
    presentationBusyUntilRef,
    setDealFlights: setFlyingCards,
    showCallout,
    spawnShuffleWave,
    pushReactionBubble,
    presentEvents,
    markIntroFinished,
    resetPresentation
  };
}