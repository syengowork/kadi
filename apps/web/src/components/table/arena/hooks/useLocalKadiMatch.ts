"use client";

import {
  type DomainEvent,
  type GameAction,
  type GameModePresetId,
  type InternalGameState,
  type RulesConfig,
  type StartingPlayerPolicy,
  GAME_MODE_PRESETS,
  applyAction,
  createGame,
  createRecordingRandomSource,
  createWebCryptoRandomSource,
  getCurrentPlayer,
  getTopDiscard,
  projectPrivateView,
  projectPublicView
} from "@kadi/game-engine";
import { useCallback, useMemo, useRef, useState } from "react";
import type { ArenaPlayerCount } from "@/components/table/PreMatchSetupModal";

export const LOCAL_PLAYER_ID = "p1";

const liveCryptoRandom = createWebCryptoRandomSource();

const SOLO_ARENA_ROSTER = [
  { id: "p1", nickname: "You" },
  { id: "p2", nickname: "Amina" },
  { id: "p3", nickname: "Brian" },
  { id: "p4", nickname: "Chidi" },
  { id: "p5", nickname: "Dora" },
  { id: "p6", nickname: "Eli" }
] as const;

export type LocalCommitResult =
  | { readonly ok: false; readonly message: string }
  | {
      readonly ok: true;
      readonly state: InternalGameState;
      readonly committedRevision: number;
      readonly events: readonly DomainEvent[];
      readonly idempotentReplay: boolean;
      readonly randomRolls: readonly number[];
      readonly nowMs: number;
    };

export interface UseLocalKadiMatchParams {
  readonly initialPreset: GameModePresetId;
}

/**
 * Owns authoritative Solo match state, ruleset/preset configuration, round creation,
 * deterministic action commits, and round duration tracking.
 */
export function useLocalKadiMatch({ initialPreset }: UseLocalKadiMatchParams) {
  const [activePreset, setActivePreset] = useState<GameModePresetId | "CUSTOM">(
    () => initialPreset
  );
  const [rules, setRules] = useState<RulesConfig>(
    () => GAME_MODE_PRESETS[initialPreset].rules
  );
  const [gameState, setGameState] = useState<InternalGameState | null>(null);
  const [roundDurationSec, setRoundDurationSec] = useState<number>(0);

  const actionSeqRef = useRef<number>(1);
  const prevStarterIndexRef = useRef<number | undefined>(undefined);
  const roundStartedAtRef = useRef<number>(0);

  const nextLocalActionId = useCallback((prefix: string): string => {
    actionSeqRef.current += 1;
    return `local-${prefix}-${actionSeqRef.current}`;
  }, []);

  const markRoundStarted = useCallback(() => {
    roundStartedAtRef.current = performance.now();
  }, []);

  const startRound = useCallback(
    (params: {
      readonly playerCount: ArenaPlayerCount;
      readonly nextRules?: RulesConfig;
      readonly startingPolicy: StartingPlayerPolicy;
    }): InternalGameState => {
      const activeRules = params.nextRules ?? rules;
      const freshGame = createGame({
        players: SOLO_ARENA_ROSTER.slice(0, params.playerCount),
        random: liveCryptoRandom,
        startingPlayerPolicy: params.startingPolicy,
        startingPlayerIndex: 0,
        previousStartingPlayerIndex: prevStarterIndexRef.current,
        rules: activeRules
      });
      prevStarterIndexRef.current = freshGame.currentPlayerIndex;
      setGameState(freshGame);
      setRoundDurationSec(0);
      return freshGame;
    },
    [rules]
  );

  const clearMatch = useCallback(() => {
    setGameState(null);
    setRoundDurationSec(0);
  }, []);

  const commitAction = useCallback(
    (action: GameAction): LocalCommitResult | null => {
      if (gameState === null) return null;

      const recorder = createRecordingRandomSource(liveCryptoRandom);
      const result = applyAction(gameState, action, { random: recorder.source });

      if (!result.ok) {
        return { ok: false, message: result.message };
      }

      const nowMs = performance.now();
      setGameState(result.state);

      if (result.state.phase === "ROUND_OVER") {
        setRoundDurationSec(
          Math.max(1, Math.round((nowMs - roundStartedAtRef.current) / 1000))
        );
      }

      return {
        ok: true,
        state: result.state,
        committedRevision: result.committedRevision,
        events: result.events,
        idempotentReplay: result.idempotentReplay,
        randomRolls: recorder.drainRolls(),
        nowMs
      };
    },
    [gameState]
  );

  const selectPreset = useCallback((presetId: GameModePresetId): RulesConfig => {
    const nextRules = GAME_MODE_PRESETS[presetId].rules;
    setActivePreset(presetId);
    setRules(nextRules);
    return nextRules;
  }, []);

  const patchCustomRules = useCallback(
    (patch: Partial<RulesConfig>): RulesConfig => {
      const nextRules: RulesConfig = { ...rules, ...patch };
      setActivePreset("CUSTOM");
      setRules(nextRules);
      return nextRules;
    },
    [rules]
  );

  const publicView = useMemo(
    () => (gameState !== null ? projectPublicView(gameState) : null),
    [gameState]
  );
  const localPrivate = useMemo(
    () =>
      gameState !== null ? projectPrivateView(gameState, LOCAL_PLAYER_ID) : null,
    [gameState]
  );
  const localPlayer = useMemo(
    () => gameState?.players.find((p) => p.id === LOCAL_PLAYER_ID) ?? null,
    [gameState]
  );
  const currentPlayer = useMemo(
    () => (gameState !== null ? getCurrentPlayer(gameState) : null),
    [gameState]
  );
  const topDiscard = useMemo(
    () => (gameState !== null ? getTopDiscard(gameState) : null),
    [gameState]
  );
  const scenePlayers = useMemo(() => publicView?.players ?? [], [publicView]);

  const playerMaps = useMemo(() => {
    const idToIndex = new Map<string, number>();
    const idToName = new Map<string, string>();
    (gameState?.players ?? []).forEach((p, idx) => {
      idToIndex.set(p.id, idx);
      idToName.set(p.id, p.nickname);
    });
    return { idToIndex, idToName };
  }, [gameState]);

  const modeLabel =
    activePreset === "CUSTOM"
      ? "Custom Rules"
      : GAME_MODE_PRESETS[activePreset].name;

  return {
    activePreset,
    rules,
    gameState,
    hasActiveMatch: gameState !== null,
    roundDurationSec,
    publicView,
    localPrivate,
    localPlayer,
    currentPlayer,
    topDiscard,
    scenePlayers,
    playerMaps,
    modeLabel,
    nextLocalActionId,
    markRoundStarted,
    startRound,
    clearMatch,
    commitAction,
    selectPreset,
    patchCustomRules
  };
}