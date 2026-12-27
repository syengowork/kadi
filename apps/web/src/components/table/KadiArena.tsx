"use client";

import {
  type GameAction,
  type GameModePresetId,
  type InternalGameState,
  type MatchTrace,
  type RequestableRank,
  type RulesConfig,
  type StartingPlayerPolicy,
  type Suit,
  GAME_MODE_PRESETS,
  appendMatchTraceEntry,
  applyAction,
  canArrangeAsWinningSequence,
  canPlayerDeclareKadiNow,
  createGame,
  createMatchTrace,
  createRecordingRandomSource,
  createWebCryptoRandomSource,
  getCurrentPlayer,
  getTopDiscard,
  isJokerCard,
  isRequestableRank,
  projectPrivateView,
  projectPublicView,
  replayMatchTrace,
  serializeMatchTrace,
  validatePlayMove
} from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import { resolveSeatSkins } from "@/components/characters/character-skins";
import {
  KadiCameraIcon,
  KadiGaugeIcon
} from "@/components/icons/KadiIcons";
import {
  PerfStatsHUD,
  type RenderPerfStats,
  type WebGLContextActions,
  detectWebGLSupport
} from "@/components/three/PerformanceMonitor3D";
import { useArenaFovGestures } from "@/hooks/useArenaFovGestures";
import { useArenaKeyboard } from "@/hooks/useArenaKeyboard";
import { useArenaPreferences } from "@/hooks/useArenaPreferences";
import { useArenaViewport } from "@/hooks/useArenaViewport";
import { useCharacterAnimation } from "@/hooks/useCharacterAnimation";
import { useMatchIntro } from "@/hooks/useMatchIntro";
import { useMobileOrientation } from "@/hooks/useMobileOrientation";
import {
  type ArenaCalloutCue,
  type FlyingCardCue,
  type TableShockwaveCue,
  buildPresentationDirective
} from "@/lib/animation-director";
import { audioDirector } from "@/lib/audio-director";
import {
  preloadCardTextures,
  resetCardTextureCacheForContextRestore,
  warmCardHttpCache
} from "@/lib/card-texture-cache";
import { HAND_SORT_ORDER, sortPlayerHand } from "@/lib/hand-sort";
import { computeLocalBotAction } from "@/lib/local-bot";
import { ArenaSetupBackdrop } from "./arena/components/ArenaSetupBackdrop";
import { usePageVisibility } from "./arena/hooks/usePageVisibility";
import { ArenaBottomConsole } from "./ArenaBottomConsole";
import {
  ArenaSettingsDrawer,
  type MatchTraceSummary
} from "./ArenaSettingsDrawer";
import { ArenaStageLayer } from "./ArenaStageLayer";
import { ArenaTopHud } from "./ArenaTopHud";
import { DirectionDiagnosticHud } from "./DirectionDiagnosticHud";
import { DynamicRulesModal } from "./DynamicRulesModal";
import {
  type ActivityFeedEntry,
  GameActivityFeed,
  buildActivityEntries
} from "./GameActivityFeed";
import { IOSFullscreenModal } from "./IOSFullscreenModal";
import { MatchIntroOverlay } from "./MatchIntroOverlay";
import { MobileOrientationPrompt } from "./MobileOrientationPrompt";
import {
  type ArenaPlayerCount,
  type IntroSpeedSetting,
  PreMatchSetupModal
} from "./PreMatchSetupModal";
import { RoundOverModal } from "./RoundOverModal";
import { SuitRequestPicker } from "./SuitRequestPicker";

const LOCAL_PLAYER_ID = "p1";
const liveCryptoRandom = createWebCryptoRandomSource();

const ARENA_ROSTER = [
  { id: "p1", nickname: "You" },
  { id: "p2", nickname: "Amina" },
  { id: "p3", nickname: "Brian" },
  { id: "p4", nickname: "Chidi" },
  { id: "p5", nickname: "Dora" },
  { id: "p6", nickname: "Eli" }
] as const;

interface ReactionBubble {
  readonly id: number;
  readonly playerId: string;
  readonly playerName: string;
  readonly emoji: string;
}

function createArenaRound(params: {
  readonly playerCount: ArenaPlayerCount;
  readonly rules: RulesConfig;
  readonly startingPolicy: StartingPlayerPolicy;
  readonly previousStartingPlayerIndex?: number;
}): InternalGameState {
  return createGame({
    players: ARENA_ROSTER.slice(0, params.playerCount),
    random: liveCryptoRandom,
    startingPlayerPolicy: params.startingPolicy,
    startingPlayerIndex: 0,
    previousStartingPlayerIndex: params.previousStartingPlayerIndex,
    rules: params.rules
  });
}

export function KadiArena() {
  const { prefs, updatePrefs } = useArenaPreferences();
  const viewport = useArenaViewport();
  const isPageVisible = usePageVisibility();

  // Renderer resilience & telemetry
  const [webglAvailable] = useState<boolean>(() => detectWebGLSupport());
  const [webglLost, setWebglLost] = useState<boolean>(false);
  const [canvasMountKey, setCanvasMountKey] = useState<number>(1);
  const [perfStats, setPerfStats] = useState<RenderPerfStats | null>(null);
  const [showLowFpsPrompt, setShowLowFpsPrompt] = useState<boolean>(false);

  // Match & rule state (`gameState === null` => Pre-Match Setup)
  const [activePreset, setActivePreset] = useState<GameModePresetId | "CUSTOM">(
    () => prefs.preset
  );
  const [rules, setRules] = useState<RulesConfig>(
    () => GAME_MODE_PRESETS[prefs.preset].rules
  );
  const [gameState, setGameState] = useState<InternalGameState | null>(null);
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [declareKadiOnPlay, setDeclareKadiOnPlay] = useState<boolean>(false);
  const [draftRequestSuit, setDraftRequestSuit] = useState<Suit>("SPADES");
  const [errorToast, setErrorToast] = useState<string | null>(null);

  // UI overlays & diagnostics
  const [inspectCamera, setInspectCamera] = useState<boolean>(false);
  const [showDirectionDebug, setShowDirectionDebug] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [traceMeta, setTraceMeta] = useState<MatchTraceSummary | null>(null);

  // Presentation state
  const { cuesByPlayer, triggerFromEvents, clearCues } = useCharacterAnimation();
  const [activityEntries, setActivityEntries] = useState<readonly ActivityFeedEntry[]>(
    []
  );
  const [flyingCards, setFlyingCards] = useState<readonly FlyingCardCue[]>([]);
  const [shockwaves, setShockwaves] = useState<readonly TableShockwaveCue[]>([]);
  const [callout, setCallout] = useState<ArenaCalloutCue | null>(null);
  const [shakeState, setShakeState] = useState<{ token: number; intensity: number }>({
    token: 0,
    intensity: 0
  });
  const [reactions, setReactions] = useState<readonly ReactionBubble[]>([]);
  const [roundDurationSec, setRoundDurationSec] = useState<number>(0);

  const arenaRootRef = useRef<HTMLDivElement | null>(null);
  const contextActionsRef = useRef<WebGLContextActions | null>(null);
  const matchTraceRef = useRef<MatchTrace | null>(null);
  const actionSeqRef = useRef<number>(1);
  const reactionSeqRef = useRef<number>(1);
  const reactionTimersRef = useRef<Set<number>>(new Set());
  const prevStarterIndexRef = useRef<number | undefined>(undefined);
  const roundStartedAtRef = useRef<number>(0);
  const presentationBusyUntilRef = useRef<number>(0);
  const lastDrawTapRef = useRef<number>(0);
  const resumeGuardUntilRef = useRef<number>(0);

  const hasActiveMatch = gameState !== null;
  const use3DRenderer = webglAvailable && prefs.renderMode === "3D";

  const handleOrientationNotice = useCallback((title: string, subtitle: string) => {
    setCallout({
      id: `orient-${Date.now()}`,
      title,
      subtitle,
      tone: "emerald",
      createdAtMs: performance.now()
    });
  }, []);

  const orientation = useMobileOrientation({
    preference: prefs.mobileOrientation,
    viewport,
    onChangePreference: (mobileOrientation) => updatePrefs({ mobileOrientation }),
    onNotice: handleOrientationNotice
  });

  const handleOpenInstallGuide = useCallback(() => {
    setShowSettings(false);
    orientation.openIosFullscreenGuide();
  }, [orientation]);

  // Prevent accidental card play/draw on the first tap right after returning from another app
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        resumeGuardUntilRef.current = performance.now() + 350;
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    const timers = reactionTimersRef.current;
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      for (const id of timers) {
        window.clearTimeout(id);
      }
      timers.clear();
    };
  }, []);

  // Defer HTTP card deck warming until the player actually deals a match
  useEffect(() => {
    if (hasActiveMatch) {
      warmCardHttpCache();
    }
  }, [hasActiveMatch]);

  const handleIntroComplete = useCallback(() => {
    roundStartedAtRef.current = performance.now();
    presentationBusyUntilRef.current = performance.now() + 380;
  }, []);

  const handleSpawnShuffleWave = useCallback((wave: TableShockwaveCue) => {
    setShockwaves((prev) => [...prev.slice(-3), wave]);
  }, []);

  const {
    introMeta,
    introPhase,
    spotlightIndex,
    firstPlayerLocked,
    beginIntro,
    skipIntro,
    resetIntro
  } = useMatchIntro({
    reducedMotion: prefs.reducedMotion,
    onSpawnShuffleWave: handleSpawnShuffleWave,
    onSetDealFlights: setFlyingCards,
    onIntroComplete: handleIntroComplete
  });

  useArenaFovGestures({
    containerRef: arenaRootRef,
    enabled:
      use3DRenderer &&
      hasActiveMatch &&
      introPhase === "ACTIVE" &&
      !showSettings &&
      !showRulesModal &&
      !orientation.showIosFullscreenGuide,
    currentFov: prefs.targetFov,
    onChangeFov: (nextFov) => updatePrefs({ targetFov: nextFov })
  });

  const handleWebGLContextLost = useCallback(() => {
    setWebglLost(true);
    setPerfStats(null);
  }, []);

  const handleWebGLContextRestored = useCallback(() => {
    setWebglLost(false);
    setCanvasMountKey((k) => k + 1);
  }, []);

  const handleRetry3DEngine = useCallback(() => {
    resetCardTextureCacheForContextRestore();
    setWebglLost(false);
    setPerfStats(null);
    updatePrefs({ renderMode: "3D" });
    setCanvasMountKey((k) => k + 1);
  }, [updatePrefs]);

  const handleRestoreOrRemount3D = useCallback(() => {
    const restoredViaExt = contextActionsRef.current?.simulateRestoreContext() ?? false;
    if (!restoredViaExt) {
      handleRetry3DEngine();
    }
  }, [handleRetry3DEngine]);

  const handleSimulateContextLoss = useCallback(() => {
    const ok = contextActionsRef.current?.simulateLoseContext() ?? false;
    if (!ok) {
      setErrorToast("WEBGL_lose_context extension is not available in this browser.");
    }
  }, []);

  const handleLowFpsDetected = useCallback(() => {
    setShowLowFpsPrompt(true);
  }, []);

  const publicView = useMemo(
    () => (gameState !== null ? projectPublicView(gameState) : null),
    [gameState]
  );
  const localPrivate = useMemo(
    () => (gameState !== null ? projectPrivateView(gameState, LOCAL_PLAYER_ID) : null),
    [gameState]
  );
  const localPlayer = useMemo(
    () => gameState?.players.find((p) => p.id === LOCAL_PLAYER_ID) ?? null,
    [gameState]
  );

  const scenePlayers = useMemo(
    () => publicView?.players ?? [],
    [publicView]
  );

  const playerSkins = useMemo(
    () =>
      resolveSeatSkins(
        scenePlayers.map((p) => p.id),
        LOCAL_PLAYER_ID,
        prefs.localSkinId
      ),
    [scenePlayers, prefs.localSkinId]
  );

  useEffect(() => {
    if (use3DRenderer && gameState !== null && localPrivate !== null) {
      preloadCardTextures([...gameState.discardPile.slice(-5), ...localPrivate.hand]);
    }
  }, [gameState, localPrivate, use3DRenderer]);

  const isSetupOpen = gameState === null;
  const isIntroPlaying = gameState !== null && introPhase !== "ACTIVE";
  const currentPlayer = gameState !== null ? getCurrentPlayer(gameState) : null;
  const topDiscard = gameState !== null ? getTopDiscard(gameState) : null;

  const isLocalTurn =
    gameState !== null &&
    !isIntroPlaying &&
    gameState.phase !== "ROUND_OVER" &&
    currentPlayer?.id === LOCAL_PLAYER_ID;
  const canLocalChooseSuit =
    gameState !== null &&
    !isIntroPlaying &&
    gameState.phase === "CHOOSING_SUIT" &&
    gameState.pendingSuitChoice?.playerId === LOCAL_PLAYER_ID;
  const allowRankRequest =
    canLocalChooseSuit && gameState?.pendingSuitChoice?.allowRankRequest === true;
  const canLocalDeclareNow =
    gameState !== null &&
    !isIntroPlaying &&
    canPlayerDeclareKadiNow(gameState, LOCAL_PLAYER_ID);

  const requestableHandCards = useMemo(() => {
    if (localPrivate === null) return [];
    return localPrivate.hand.filter(
      (card): card is typeof card & { readonly rank: RequestableRank; readonly suit: Suit } =>
        !isJokerCard(card) && isRequestableRank(card.rank)
    );
  }, [localPrivate]);

  const activeSuitDisplay =
    publicView?.activeCardRequest?.suit ?? publicView?.activeSuit ?? "SPADES";
  const suitTheme = SUIT_THEMES[activeSuitDisplay];
  const pendingBombCount = publicView?.pendingBomb?.drawCount ?? 0;
  const accentColor =
    pendingBombCount > 0
      ? "#FF3B6B"
      : publicView?.activeCardRequest != null
        ? "#F5C451"
        : publicView?.openColor === "RED"
          ? "#FF4D8D"
          : publicView?.openColor === "BLACK"
            ? "#38BDF8"
            : suitTheme.accent;

  const liveValidation = useMemo(() => {
    if (gameState === null || localPlayer === null || selectedCardIds.length === 0) {
      return null;
    }
    return validatePlayMove(gameState, localPlayer, selectedCardIds);
  }, [gameState, localPlayer, selectedCardIds]);

  const remainingHandQualifiesKadi = useMemo(() => {
    if (gameState === null || !liveValidation || !liveValidation.ok) return false;
    const { sequence, remainingHand } = liveValidation.move;
    if (sequence.kind === "QUESTION_UNANSWERED" || remainingHand.length === 0) {
      return false;
    }
    return canArrangeAsWinningSequence(remainingHand, gameState.rules);
  }, [gameState, liveValidation]);

  const playableCardIds = useMemo<ReadonlySet<string> | undefined>(() => {
    if (
      gameState === null ||
      localPlayer === null ||
      !isLocalTurn ||
      gameState.phase === "CHOOSING_SUIT"
    ) {
      return undefined;
    }
    const set = new Set<string>();
    for (const card of localPlayer.hand) {
      if (selectedCardIds.includes(card.id)) {
        set.add(card.id);
        continue;
      }
      const ids = selectedCardIds.length > 0 ? [...selectedCardIds, card.id] : [card.id];
      if (validatePlayMove(gameState, localPlayer, ids).ok) {
        set.add(card.id);
      }
    }
    return set;
  }, [gameState, isLocalTurn, localPlayer, selectedCardIds]);

  const sortedLocalHand = useMemo(() => {
    if (localPrivate === null) return [];
    return sortPlayerHand(localPrivate.hand, prefs.handSortMode, playableCardIds);
  }, [localPrivate, prefs.handSortMode, playableCardIds]);

  const playerMaps = useMemo(() => {
    const idToIndex = new Map<string, number>();
    const idToName = new Map<string, string>();
    (gameState?.players ?? []).forEach((p, idx) => {
      idToIndex.set(p.id, idx);
      idToName.set(p.id, p.nickname);
    });
    return { idToIndex, idToName };
  }, [gameState]);

  const pushReactionBubble = useCallback(
    (playerId: string, emoji: string) => {
      reactionSeqRef.current += 1;
      const id = reactionSeqRef.current;
      const playerName = playerMaps.idToName.get(playerId) ?? playerId;
      setReactions((prev) => [...prev.slice(-4), { id, playerId, playerName, emoji }]);
      const timerId = window.setTimeout(() => {
        reactionTimersRef.current.delete(timerId);
        setReactions((prev) => prev.filter((r) => r.id !== id));
      }, 2100);
      reactionTimersRef.current.add(timerId);
    },
    [playerMaps.idToName]
  );

  const commitGameAction = useCallback(
    (action: GameAction) => {
      if (gameState === null) return;
      const recorder = createRecordingRandomSource(liveCryptoRandom);
      const result = applyAction(gameState, action, { random: recorder.source });

      if (!result.ok) {
        if (action.playerId === LOCAL_PLAYER_ID) {
          audioDirector.play("error");
          setErrorToast(result.message);
        }
        return;
      }

      setErrorToast(null);
      setGameState(result.state);

      if (!result.idempotentReplay && matchTraceRef.current !== null) {
        const nextTrace = appendMatchTraceEntry(matchTraceRef.current, {
          action,
          committedRevision: result.committedRevision,
          events: result.events,
          randomRolls: recorder.drainRolls()
        });
        matchTraceRef.current = nextTrace;
        setTraceMeta((prev) => ({
          matchId: nextTrace.matchId,
          actionCount: nextTrace.entries.length,
          status: prev?.status ?? null
        }));
      }

      if (action.playerId === LOCAL_PLAYER_ID) {
        setSelectedCardIds([]);
        setDeclareKadiOnPlay(false);
        if (result.state.phase === "CHOOSING_SUIT") {
          setDraftRequestSuit(result.state.activeSuit);
        }
      }

      const now = performance.now();
      if (result.state.phase === "ROUND_OVER") {
        setRoundDurationSec(
          Math.max(1, Math.round((now - roundStartedAtRef.current) / 1000))
        );
        setShowSettings(false);
      }

      audioDirector.playFromEvents(result.events);
      triggerFromEvents(result.events);

      const newFeedEntries = buildActivityEntries(
        result.events,
        playerMaps.idToName,
        playerMaps.idToIndex
      );
      if (newFeedEntries.length > 0) {
        setActivityEntries((prev) => [...prev.slice(-16), ...newFeedEntries]);
      }

      for (const evt of result.events) {
        if (evt.type === "BOMB_APPLIED" && evt.playerId !== LOCAL_PLAYER_ID) {
          pushReactionBubble(evt.playerId, "💣");
        } else if (
          evt.type === "CARDS_DRAWN" &&
          evt.reason === "BOMB" &&
          evt.playerId !== LOCAL_PLAYER_ID
        ) {
          pushReactionBubble(evt.playerId, "💀");
        } else if (evt.type === "KADI_DECLARED" && evt.playerId !== LOCAL_PLAYER_ID) {
          pushReactionBubble(evt.playerId, "🔥");
        }
      }

      const directive = buildPresentationDirective({
        events: result.events,
        playerIdToIndex: playerMaps.idToIndex,
        playerIdToName: playerMaps.idToName,
        totalPlayers: result.state.players.length,
        activeSuit: result.state.activeSuit,
        reducedMotion: prefs.reducedMotion,
        nowMs: now
      });

      presentationBusyUntilRef.current = Math.max(
        presentationBusyUntilRef.current,
        now + directive.presentationDurationMs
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
    [
      gameState,
      playerMaps,
      prefs.reducedMotion,
      pushReactionBubble,
      triggerFromEvents,
      use3DRenderer
    ]
  );

  // Schedule local bot turns only while the page is visible so backgrounding pauses AI cleanly
  useEffect(() => {
    if (
      !isPageVisible ||
      gameState === null ||
      introPhase !== "ACTIVE" ||
      gameState.phase === "ROUND_OVER" ||
      (use3DRenderer && webglLost)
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

    const timer = window.setTimeout(() => commitGameAction(botAction), delayMs);
    return () => window.clearTimeout(timer);
  }, [isPageVisible, introPhase, gameState, commitGameAction, use3DRenderer, webglLost]);

  useEffect(() => {
    if (!callout) return;
    const timer = window.setTimeout(() => setCallout(null), 1950);
    return () => window.clearTimeout(timer);
  }, [callout]);

  useEffect(() => {
    if (!errorToast) return;
    const timer = window.setTimeout(() => setErrorToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [errorToast]);

  useEffect(() => {
    if (introPhase !== "ACTIVE") return;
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
  }, [introPhase, flyingCards, shockwaves]);

  const startFreshMatch = useCallback(
    (
      nextCount: ArenaPlayerCount = prefs.playerCount,
      nextRules: RulesConfig = rules,
      nextPolicy: StartingPlayerPolicy = prefs.startingPolicy,
      nextIntroSpeed: IntroSpeedSetting = prefs.introSpeed
    ) => {
      audioDirector.unlock();
      presentationBusyUntilRef.current = 0;
      clearCues();

      const freshGame = createArenaRound({
        playerCount: nextCount,
        rules: nextRules,
        startingPolicy: nextPolicy,
        previousStartingPlayerIndex: prevStarterIndexRef.current
      });
      prevStarterIndexRef.current = freshGame.currentPlayerIndex;

      const freshTrace = createMatchTrace(freshGame);
      matchTraceRef.current = freshTrace;
      setTraceMeta({
        matchId: freshTrace.matchId,
        actionCount: 0,
        status: null
      });

      setGameState(freshGame);
      setShowSettings(false);
      setShowLowFpsPrompt(false);
      setInspectCamera(false);
      setSelectedCardIds([]);
      setDeclareKadiOnPlay(false);
      setErrorToast(null);
      setCallout(null);
      setActivityEntries([]);
      setFlyingCards([]);
      setShockwaves([]);
      setReactions([]);
      setRoundDurationSec(0);

      beginIntro({
        startingPlayerIndex: freshGame.currentPlayerIndex,
        playerCount: freshGame.players.length,
        initialHandSize: freshGame.rules.initialHandSize,
        openingCard: getTopDiscard(freshGame),
        speed: nextIntroSpeed
      });
    },
    [
      beginIntro,
      clearCues,
      prefs.introSpeed,
      prefs.playerCount,
      prefs.startingPolicy,
      rules
    ]
  );

  const handleReturnToSetup = useCallback(() => {
    resetIntro();
    clearCues();
    matchTraceRef.current = null;
    setTraceMeta(null);
    setGameState(null);
    setWebglLost(false);
    setPerfStats(null);
    setShowLowFpsPrompt(false);
    setInspectCamera(false);
    setShowSettings(false);
    setActivityEntries([]);
    setFlyingCards([]);
    setShockwaves([]);
    setCallout(null);
    setReactions([]);
    setSelectedCardIds([]);
  }, [clearCues, resetIntro]);

  const nextLocalActionId = (prefix: string) => {
    actionSeqRef.current += 1;
    return `local-${prefix}-${actionSeqRef.current}`;
  };

  const handleToggleCard = (cardId: string) => {
    audioDirector.unlock();
    audioDirector.play("card-flick");
    setSelectedCardIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const handlePlaySelected = useCallback(() => {
    const now = performance.now();
    if (now < resumeGuardUntilRef.current) return;
    if (
      gameState === null ||
      !isLocalTurn ||
      canLocalChooseSuit ||
      selectedCardIds.length === 0
    ) {
      return;
    }
    audioDirector.unlock();
    commitGameAction({
      type: "PLAY_CARDS",
      actionId: nextLocalActionId("play"),
      expectedRevision: gameState.revision,
      playerId: LOCAL_PLAYER_ID,
      cardIds: selectedCardIds,
      declareKadi:
        declareKadiOnPlay && remainingHandQualifiesKadi ? true : undefined
    });
  }, [
    canLocalChooseSuit,
    commitGameAction,
    declareKadiOnPlay,
    gameState,
    isLocalTurn,
    remainingHandQualifiesKadi,
    selectedCardIds
  ]);

  const handleDraw = useCallback(() => {
    const now = performance.now();
    if (now < resumeGuardUntilRef.current) return;
    if (gameState === null || !isLocalTurn || canLocalChooseSuit) return;
    if (now - lastDrawTapRef.current < 260) return;
    lastDrawTapRef.current = now;
    audioDirector.unlock();
    commitGameAction({
      type: "DRAW_CARD",
      actionId: nextLocalActionId("draw"),
      expectedRevision: gameState.revision,
      playerId: LOCAL_PLAYER_ID
    });
  }, [canLocalChooseSuit, commitGameAction, gameState, isLocalTurn]);

  const handleSubmitRequest = (suit: Suit, rank: RequestableRank | null = null) => {
    if (gameState === null || !canLocalChooseSuit) return;
    audioDirector.unlock();
    commitGameAction({
      type: "CHOOSE_SUIT",
      actionId: nextLocalActionId("suit"),
      expectedRevision: gameState.revision,
      playerId: LOCAL_PLAYER_ID,
      suit,
      rank
    });
  };

  const handleSelect3DTotem = (suit: Suit) => {
    if (allowRankRequest) {
      audioDirector.unlock();
      audioDirector.play("card-flick");
      setDraftRequestSuit(suit);
    } else {
      handleSubmitRequest(suit, null);
    }
  };

  const handleDeclareKadi = useCallback(() => {
    if (gameState === null) return;
    audioDirector.unlock();
    commitGameAction({
      type: "DECLARE_KADI",
      actionId: nextLocalActionId("kadi"),
      expectedRevision: gameState.revision,
      playerId: LOCAL_PLAYER_ID
    });
  }, [commitGameAction, gameState]);

  const handleCycleHandSort = useCallback(() => {
    audioDirector.unlock();
    audioDirector.play("card-flick");
    const idx = HAND_SORT_ORDER.indexOf(prefs.handSortMode);
    updatePrefs({ handSortMode: HAND_SORT_ORDER[(idx + 1) % HAND_SORT_ORDER.length]! });
  }, [prefs.handSortMode, updatePrefs]);

  useArenaKeyboard({
    isSetupOpen: isSetupOpen || orientation.showIosFullscreenGuide,
    isIntroPlaying,
    isLocalTurn,
    canLocalChooseSuit,
    canLocalDeclareNow,
    canPlaySelected: selectedCardIds.length > 0 && liveValidation?.ok === true,
    hasSelectedCards: selectedCardIds.length > 0,
    showRulesModal,
    showSettings: showSettings || orientation.showIosFullscreenGuide,
    onCloseRulesModal: () => setShowRulesModal(false),
    onToggleRulesModal: () => setShowRulesModal((v) => !v),
    onCloseSettings: () => {
      if (orientation.showIosFullscreenGuide) {
        orientation.closeIosFullscreenGuide();
      } else {
        setShowSettings(false);
      }
    },
    onSkipIntro: skipIntro,
    onClearSelection: () => setSelectedCardIds([]),
    onPlaySelected: handlePlaySelected,
    onDraw: handleDraw,
    onDeclareKadi: handleDeclareKadi,
    onCycleHandSort: handleCycleHandSort
  });

  const handleApplyPreset = (presetId: GameModePresetId, startIfActive = true) => {
    const preset = GAME_MODE_PRESETS[presetId];
    setActivePreset(presetId);
    setRules(preset.rules);
    updatePrefs({ preset: presetId });
    if (startIfActive && gameState !== null) {
      startFreshMatch(prefs.playerCount, preset.rules);
    }
  };

  const handleUpdateCustomRule = (
    patch: Partial<RulesConfig>,
    startIfActive = true
  ) => {
    const next: RulesConfig = { ...rules, ...patch };
    setActivePreset("CUSTOM");
    setRules(next);
    if (startIfActive && gameState !== null) {
      startFreshMatch(prefs.playerCount, next);
    }
  };

  const handleToggleMute = () => {
    const next = !prefs.muted;
    updatePrefs({ muted: next });
    if (!next) {
      audioDirector.unlock();
      audioDirector.play("card-flick");
    }
  };

  const handleVerifyMatchTrace = () => {
    const trace = matchTraceRef.current;
    if (!trace) return;
    const check = replayMatchTrace(trace);
    setTraceMeta({
      matchId: trace.matchId,
      actionCount: trace.entries.length,
      status: check.ok
        ? `Verified ${check.replayedActions} actions · 0 drift`
        : `Drift @ #${check.failedAtIndex}: ${check.reason}`
    });
  };

  const handleCopyMatchTrace = async () => {
    const trace = matchTraceRef.current;
    if (!trace || typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(serializeMatchTrace(trace));
      setTraceMeta({
        matchId: trace.matchId,
        actionCount: trace.entries.length,
        status: "Trace JSON copied to clipboard"
      });
    } catch {
      setErrorToast("Clipboard permission denied — use Download JSON instead.");
    }
  };

  const handleDownloadMatchTrace = () => {
    const trace = matchTraceRef.current;
    if (!trace) return;
    const blob = new Blob([serializeMatchTrace(trace)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${trace.matchId}.trace.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setTraceMeta({
      matchId: trace.matchId,
      actionCount: trace.entries.length,
      status: "Downloaded trace JSON"
    });
  };

  const modeLabel =
    activePreset === "CUSTOM"
      ? "Custom Rules"
      : GAME_MODE_PRESETS[activePreset].name;

  const visualActivePlayerId =
    gameState === null
      ? ""
      : introPhase === "REVEALING_FIRST"
        ? (scenePlayers[spotlightIndex]?.id ?? "")
        : introPhase === "SHUFFLING"
          ? ""
          : (publicView?.currentPlayerId ?? "");

  const visibleTableDiscards =
    gameState === null || introPhase === "SHUFFLING" || introPhase === "REVEALING_FIRST"
      ? []
      : gameState.discardPile;

  const mustDrawHint = useMemo(() => {
    if (
      !isLocalTurn ||
      canLocalChooseSuit ||
      localPlayer === null ||
      selectedCardIds.length > 0
    ) {
      return null;
    }
    if (localPlayer.isCardless) {
      return "Cardless — tap Draw to rejoin";
    }
    if (playableCardIds !== undefined && playableCardIds.size === 0) {
      if (pendingBombCount > 0) {
        return `No bomb defense — tap +${pendingBombCount}`;
      }
      if (publicView?.activeCardRequest != null) {
        return `No ${publicView.activeCardRequest.rank}${suitTheme.symbol} or Ace/Joker — tap Draw`;
      }
      return "No match — tap Draw";
    }
    return null;
  }, [
    canLocalChooseSuit,
    isLocalTurn,
    localPlayer,
    pendingBombCount,
    playableCardIds,
    publicView?.activeCardRequest,
    selectedCardIds.length,
    suitTheme.symbol
  ]);

  return (
    <div
      ref={arenaRootRef}
      className="fixed inset-x-0 top-[var(--arena-top,0px)] flex h-[var(--arena-vh,100dvh)] w-full flex-col overflow-hidden bg-[#06080D] text-[#E8E0D1] select-none"
    >
      {/* LAYER 1: Static Nairobi Lounge during setup; 3D/2D arena mounts only once a match starts */}
      {isSetupOpen ? (
        <ArenaSetupBackdrop />
      ) : (
        <ArenaStageLayer
          use3DRenderer={use3DRenderer}
          webglAvailable={webglAvailable}
          webglLost={webglLost}
          canvasMountKey={canvasMountKey}
          highQuality={prefs.highQuality}
          reducedMotion={prefs.reducedMotion}
          targetFov={prefs.targetFov}
          hologramMode={prefs.hologramMode}
          inspectCamera={inspectCamera}
          monitorEnabled={prefs.showPerfMonitor}
          contextActionsRef={contextActionsRef}
          shakeState={shakeState}
          accentColor={accentColor}
          players={scenePlayers}
          playerSkins={playerSkins}
          characterCues={cuesByPlayer}
          localPlayerId={LOCAL_PLAYER_ID}
          visualActivePlayerId={visualActivePlayerId}
          winnerId={publicView?.winnerId ?? null}
          phase={publicView?.phase ?? "PLAYING"}
          discardCards={visibleTableDiscards}
          drawPileCount={publicView?.drawPileCount ?? 54}
          deckCycle={publicView?.deckCycle ?? 1}
          activeSuit={publicView?.activeSuit ?? "SPADES"}
          direction={publicView?.direction ?? 1}
          pendingBomb={publicView?.pendingBomb ?? null}
          activeCardRequest={publicView?.activeCardRequest ?? null}
          openColor={publicView?.openColor ?? null}
          choosingSuit={gameState.phase === "CHOOSING_SUIT"}
          hideOpponentHands={introPhase !== "ACTIVE"}
          isLocalTurn={isLocalTurn}
          canLocalSelectSuit={canLocalChooseSuit}
          flyingCards={flyingCards}
          shockwaves={shockwaves}
          onDrawClick={isLocalTurn && !canLocalChooseSuit ? handleDraw : undefined}
          onSelectSuit={handleSelect3DTotem}
          onContextLost={handleWebGLContextLost}
          onContextRestored={handleWebGLContextRestored}
          onStatsUpdate={setPerfStats}
          onAutoDowngradeQuality={handleLowFpsDetected}
          onRetry3D={handleRetry3DEngine}
          onRestore3D={handleRestoreOrRemount3D}
          onSwitchTo2D={() => {
            setWebglLost(false);
            setShowLowFpsPrompt(false);
            updatePrefs({ renderMode: "2D" });
          }}
        />
      )}

      {/* PRE-MATCH SETUP */}
      {isSetupOpen && (
        <PreMatchSetupModal
          playerCount={prefs.playerCount}
          activePreset={activePreset}
          rules={rules}
          localSkinId={prefs.localSkinId}
          startingPolicy={prefs.startingPolicy}
          introSpeed={prefs.introSpeed}
          muted={prefs.muted}
          volume={prefs.volume}
          reducedMotion={prefs.reducedMotion}
          onChangePlayerCount={(count) => updatePrefs({ playerCount: count })}
          onSelectPreset={(presetId) => handleApplyPreset(presetId, false)}
          onPatchRules={(patch) => handleUpdateCustomRule(patch, false)}
          onSelectSkin={(skin) => {
            audioDirector.unlock();
            audioDirector.play("card-flick");
            updatePrefs({ localSkinId: skin });
          }}
          onChangeStartingPolicy={(policy) => updatePrefs({ startingPolicy: policy })}
          onChangeIntroSpeed={(speed) => updatePrefs({ introSpeed: speed })}
          onToggleMute={handleToggleMute}
          onChangeVolume={(v) => updatePrefs({ volume: v })}
          onOpenRules={() => setShowRulesModal(true)}
          onDealMatch={() => startFreshMatch()}
        />
      )}

      {/* OPENING CEREMONY */}
      {gameState !== null && introMeta !== null && (
        <MatchIntroOverlay
          phase={introPhase}
          modeLabel={modeLabel}
          initialHandSize={introMeta.initialHandSize}
          players={scenePlayers}
          playerSkins={playerSkins}
          localPlayerId={LOCAL_PLAYER_ID}
          spotlightIndex={spotlightIndex}
          firstPlayerLocked={firstPlayerLocked}
          startingPlayerIndex={introMeta.startingPlayerIndex}
          openingCard={introMeta.openingCard}
          reducedMotion={prefs.reducedMotion}
          onSkip={skipIntro}
          onSkipFutureIntros={() => {
            updatePrefs({ introSpeed: "SKIP" });
            skipIntro();
          }}
        />
      )}

      {/* LAYER 2: MINIMALIST MATCH HUD, TWITCH-STYLE FEED, PERF HUD & PLAYER HAND */}
      {gameState !== null &&
        publicView !== null &&
        localPrivate !== null &&
        localPlayer !== null &&
        topDiscard !== null && (
          <>
            <ArenaTopHud
              players={scenePlayers}
              localPlayerId={LOCAL_PLAYER_ID}
              publicView={publicView}
              topDiscard={topDiscard}
              playerSkins={playerSkins}
              visualActivePlayerId={visualActivePlayerId}
              isIntroPlaying={isIntroPlaying}
              settingsOpen={showSettings}
              displayMode={orientation.displayMode}
              canRequestFullscreen={orientation.canRequestFullscreen}
              shouldOfferInstallGuide={orientation.shouldOfferInstallGuide}
              canRequestOrientationLock={orientation.canRequestOrientationLock}
              showActivityFeed={prefs.showActivityFeed}
              perfMonitorSlot={
                use3DRenderer && prefs.showPerfMonitor && !showSettings ? (
                  <PerfStatsHUD
                    stats={perfStats}
                    highQuality={prefs.highQuality}
                    activeAnimations={flyingCards.length + shockwaves.length}
                    onToggleQuality={() => {
                      const nextQuality = !prefs.highQuality;
                      updatePrefs({ highQuality: nextQuality });
                      if (!nextQuality) {
                        setShowLowFpsPrompt(false);
                      }
                    }}
                    onSimulateContextLoss={handleSimulateContextLoss}
                    onSwitchTo2D={() => {
                      setShowLowFpsPrompt(false);
                      updatePrefs({ renderMode: "2D" });
                    }}
                  />
                ) : null
              }
              onToggleActivityFeed={() =>
                updatePrefs({ showActivityFeed: !prefs.showActivityFeed })
              }
              onToggleOrientation={() => void orientation.toggleOrientation()}
              onToggleFullscreen={() => void orientation.toggleFullscreen()}
              onOpenInstallGuide={handleOpenInstallGuide}
              onToggleSettings={() => setShowSettings((prev) => !prev)}
            />

            <ArenaSettingsDrawer
              open={showSettings}
              prefs={prefs}
              activePreset={activePreset}
              rules={rules}
              webglAvailable={webglAvailable}
              use3DRenderer={use3DRenderer}
              inspectCamera={inspectCamera}
              showDirectionDebug={showDirectionDebug}
              isFullscreen={orientation.isFullscreenElement}
              canFullscreen={orientation.canRequestFullscreen}
              traceMeta={traceMeta}
              onClose={() => setShowSettings(false)}
              onOpenRules={() => setShowRulesModal(true)}
              onOpenSetup={handleReturnToSetup}
              onRematch={() => startFreshMatch()}
              onUpdatePrefs={updatePrefs}
              onSelectSkin={(skin) => {
                audioDirector.unlock();
                audioDirector.play("card-flick");
                updatePrefs({ localSkinId: skin });
              }}
              onApplyPreset={(presetId) => handleApplyPreset(presetId, true)}
              onChangePlayerCount={(n) => {
                updatePrefs({ playerCount: n });
                startFreshMatch(n, rules);
              }}
              onPatchRules={(patch) => handleUpdateCustomRule(patch, true)}
              onToggleInspectCamera={() => setInspectCamera((v) => !v)}
              onToggleDirectionDebug={() => setShowDirectionDebug((d) => !d)}
              onChangeOrientation={
                orientation.canRequestOrientationLock
                  ? (mode) => void orientation.applyOrientationPreference(mode)
                  : undefined
              }
              onToggleFullscreen={() => void orientation.toggleFullscreen()}
              onVerifyTrace={handleVerifyMatchTrace}
              onCopyTrace={() => void handleCopyMatchTrace()}
              onDownloadTrace={handleDownloadMatchTrace}
            />

            {/* Open Center Stage */}
            <div
              className={[
                "pointer-events-none relative z-20 flex flex-1 flex-col items-center justify-start",
                viewport.isCompactLandscape ? "gap-1 px-2" : "gap-1.5 px-3 md:px-4"
              ].join(" ")}
            >
              {!isIntroPlaying && (
                <GameActivityFeed
                  entries={activityEntries}
                  open={prefs.showActivityFeed}
                  pendingBombCount={pendingBombCount}
                  activeCardRequest={publicView.activeCardRequest}
                  openColor={publicView.openColor}
                  activeSuit={publicView.activeSuit}
                  reducedMotion={prefs.reducedMotion}
                  compact={viewport.isCompactLandscape}
                  ultraCompact={viewport.isUltraCompactLandscape}
                />
              )}

              {/* Player-Choice Low-FPS Advisory Banner */}
              <AnimatePresence>
                {!isIntroPlaying &&
                  use3DRenderer &&
                  prefs.highQuality &&
                  showLowFpsPrompt && (
                    <motion.div
                      role="status"
                      initial={prefs.reducedMotion ? false : { opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefs.reducedMotion ? undefined : { opacity: 0, y: -8 }}
                      className="pointer-events-auto flex max-w-[92vw] flex-wrap items-center justify-center gap-2 rounded-lg border border-amber-400/50 bg-[#0E1219]/92 px-3 py-1.5 text-[11px] shadow-2xl backdrop-blur-md"
                    >
                      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
                        <KadiGaugeIcon className="h-3.5 w-3.5 text-amber-300" />
                        Low FPS on High Graphics.
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            updatePrefs({ highQuality: false });
                            setShowLowFpsPrompt(false);
                            setCallout({
                              id: `low-fx-${Date.now()}`,
                              title: "LOW-FX ENABLED",
                              subtitle: "Switch back to High anytime in Settings",
                              tone: "cyan",
                              createdAtMs: performance.now()
                            });
                          }}
                          className="rounded bg-[#C49A52] px-2 py-0.5 text-[10px] font-black text-neutral-950 transition hover:bg-[#E6C987]"
                        >
                          Low-FX
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowLowFpsPrompt(false)}
                          className="rounded border border-white/15 bg-black/45 px-2 py-0.5 text-[10px] font-bold text-neutral-200 transition hover:border-[#E6C987] hover:text-white"
                        >
                          Keep High
                        </button>
                      </div>
                    </motion.div>
                  )}
              </AnimatePresence>

              {/* Non-Blocking Mobile Rotation Prompt */}
              <MobileOrientationPrompt
                open={!isIntroPlaying && orientation.needsManualRotate}
                targetOrientation={orientation.targetOrientation}
                reducedMotion={prefs.reducedMotion}
                onSwitchToAuto={() =>
                  void orientation.applyOrientationPreference("AUTO")
                }
                onDismiss={orientation.dismissRotatePrompt}
              />

              {/* Quick 1-Tap Re-Lock Control when Orbit Inspect Camera is active */}
              {use3DRenderer && inspectCamera && !isIntroPlaying && (
                <button
                  type="button"
                  onClick={() => setInspectCamera(false)}
                  className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-emerald-400/55 bg-emerald-950/80 px-2.5 py-1 text-[10px] font-bold text-emerald-200 shadow-lg backdrop-blur-sm transition hover:bg-emerald-900"
                >
                  <KadiCameraIcon className="h-3.5 w-3.5" />
                  Orbit Active · Lock
                </button>
              )}

              {/* Clean Borderless Cinematic Callout Typography */}
              <AnimatePresence>
                {!isIntroPlaying && callout && (
                  <motion.div
                    key={callout.id}
                    initial={prefs.reducedMotion ? false : { opacity: 0, scale: 0.92, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={prefs.reducedMotion ? undefined : { opacity: 0, scale: 0.96, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="flex max-w-[90vw] flex-col items-center text-center drop-shadow-[0_3px_10px_rgba(0,0,0,0.98)]"
                  >
                    <span
                      className={[
                        "text-sm font-black tracking-[0.16em] uppercase md:text-base",
                        callout.tone === "crimson"
                          ? "text-rose-400"
                          : callout.tone === "cyan"
                            ? "text-sky-300"
                            : callout.tone === "emerald"
                              ? "text-emerald-300"
                              : "text-[#F5D68E]"
                      ].join(" ")}
                    >
                      {callout.title}
                    </span>
                    {callout.subtitle && (
                      <span className="text-[11px] font-semibold text-white/90">
                        {callout.subtitle}
                      </span>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {showDirectionDebug && (
                <DirectionDiagnosticHud
                  players={scenePlayers}
                  currentPlayerId={publicView.currentPlayerId}
                  direction={publicView.direction}
                />
              )}

              <SuitRequestPicker
                open={canLocalChooseSuit}
                allowRankRequest={allowRankRequest}
                draftSuit={draftRequestSuit}
                requestableHandCards={requestableHandCards}
                reducedMotion={prefs.reducedMotion}
                onSelectDraftSuit={setDraftRequestSuit}
                onSubmitRequest={handleSubmitRequest}
              />

              {/* Floating Live Reaction Stream */}
              <div className="pointer-events-none absolute right-[max(0.75rem,env(safe-area-inset-right))] bottom-1 flex flex-col items-end gap-1 md:right-5">
                <AnimatePresence>
                  {reactions.map((r) => (
                    <motion.div
                      key={r.id}
                      initial={prefs.reducedMotion ? false : { opacity: 0, y: 14, scale: 0.8 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={prefs.reducedMotion ? undefined : { opacity: 0, y: -20, scale: 1.08 }}
                      className="flex items-center gap-1.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
                    >
                      <span className="text-[10px] font-extrabold text-neutral-200">
                        {r.playerName}
                      </span>
                      <span className="text-xl leading-none">{r.emoji}</span>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>

            <ArenaBottomConsole
              isIntroPlaying={isIntroPlaying}
              reducedMotion={prefs.reducedMotion}
              localPlayer={localPlayer}
              isLocalTurn={isLocalTurn}
              canLocalChooseSuit={canLocalChooseSuit}
              canLocalDeclareNow={canLocalDeclareNow}
              remainingHandQualifiesKadi={remainingHandQualifiesKadi}
              declareKadiOnPlay={declareKadiOnPlay}
              pendingBombCount={pendingBombCount}
              activeCardRequest={publicView.activeCardRequest}
              sortedLocalHand={sortedLocalHand}
              selectedCardIds={selectedCardIds}
              playableCardIds={playableCardIds}
              liveValidation={liveValidation}
              errorToast={errorToast}
              mustDrawHint={mustDrawHint}
              handSortMode={prefs.handSortMode}
              onDeclareKadi={handleDeclareKadi}
              onToggleDeclareKadiOnPlay={() => setDeclareKadiOnPlay((v) => !v)}
              onDraw={handleDraw}
              onPlaySelected={handlePlaySelected}
              onClearSelection={() => setSelectedCardIds([])}
              onCycleHandSort={handleCycleHandSort}
              onSendReaction={(emoji) => {
                audioDirector.unlock();
                audioDirector.play("card-flick");
                pushReactionBubble(LOCAL_PLAYER_ID, emoji);
              }}
              onToggleCard={handleToggleCard}
            />

            <RoundOverModal
              open={gameState.phase === "ROUND_OVER"}
              endReason={gameState.endReason}
              winnerId={gameState.winnerId}
              winnerName={
                gameState.winnerId !== null
                  ? (playerMaps.idToName.get(gameState.winnerId) ?? gameState.winnerId)
                  : null
              }
              localPlayerId={LOCAL_PLAYER_ID}
              roundDurationSec={roundDurationSec}
              turnCount={gameState.revision}
              players={publicView.players}
              reducedMotion={prefs.reducedMotion}
              onReturnToSetup={handleReturnToSetup}
              onRematch={() => startFreshMatch()}
            />
          </>
        )}

      <IOSFullscreenModal
        open={orientation.showIosFullscreenGuide}
        reducedMotion={prefs.reducedMotion}
        iosBrowser={orientation.iosBrowser}
        onClose={orientation.closeIosFullscreenGuide}
      />

      <DynamicRulesModal
        open={showRulesModal}
        modeLabel={modeLabel}
        rules={rules}
        reducedMotion={prefs.reducedMotion}
        onClose={() => setShowRulesModal(false)}
      />
    </div>
  );
}