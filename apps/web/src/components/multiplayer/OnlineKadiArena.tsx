"use client";

import {
  type Card,
  type DomainEvent,
  type InternalGameState,
  type PlayerState,
  type PublicGameView,
  type PublicPlayerView,
  type RequestableRank,
  type Suit,
  GAME_MODE_PRESETS,
  canArrangeAsWinningSequence,
  createGame,
  isJokerCard,
  isRequestableRank,
  validatePlayMove
} from "@kadi/game-engine";
import type {
  LobbyStateMessage,
  PrivateHandSyncMessage,
  PublicStateSyncMessage,
  ReactionEmoji,
  SharedCharacterSkinId,
  TurnDeadline
} from "@kadi/shared";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Gauge, LogOut, PauseCircle, Smile, WifiOff } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import type { CharacterSkinId } from "@/components/characters/character-skins";
import { ArenaBottomConsole } from "@/components/table/ArenaBottomConsole";
import { ArenaSettingsDrawer } from "@/components/table/ArenaSettingsDrawer";
import { ArenaStageLayer } from "@/components/table/ArenaStageLayer";
import { ArenaTopHud } from "@/components/table/ArenaTopHud";
import { DirectionDiagnosticHud } from "@/components/table/DirectionDiagnosticHud";
import { DynamicRulesModal } from "@/components/table/DynamicRulesModal";
import {
  type ActivityFeedEntry,
  GameActivityFeed,
  buildActivityEntries
} from "@/components/table/GameActivityFeed";
import { MobileOrientationPrompt } from "@/components/table/MobileOrientationPrompt";
import { RoundOverModal } from "@/components/table/RoundOverModal";
import { SuitRequestPicker } from "@/components/table/SuitRequestPicker";
import {
  PerfStatsHUD,
  type RenderPerfStats,
  type WebGLContextActions,
  detectWebGLSupport
} from "@/components/three/PerformanceMonitor3D";
import { useArenaFovGestures } from "@/hooks/useArenaFovGestures";
import { useArenaKeyboard } from "@/hooks/useArenaKeyboard";
import { DEFAULT_FOV, useArenaPreferences } from "@/hooks/useArenaPreferences";
import { useArenaViewport } from "@/hooks/useArenaViewport";
import { useCharacterAnimation } from "@/hooks/useCharacterAnimation";
import { useMobileOrientation } from "@/hooks/useMobileOrientation";
import type {
  MultiplayerConnectionStatus,
  MultiplayerLiveEvent
} from "@/hooks/useMultiplayerRoom";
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
import { TurnTimerFuse } from "./TurnTimerFuse";

const MOBILE_REACTIONS: readonly ReactionEmoji[] = [
  "😂",
  "🔥",
  "💀",
  "👀",
  "💣",
  "👏"
];

interface ReactionBubble {
  readonly id: number;
  readonly playerId: string;
  readonly playerName: string;
  readonly emoji: string;
}

const BASE_VALIDATION_TEMPLATE: InternalGameState = createGame({
  players: [
    { id: "__tpl_1", nickname: "T1" },
    { id: "__tpl_2", nickname: "T2" }
  ],
  seed: "kadi-client-validation-template"
});

function mergeUniqueDiscards(
  previous: readonly Card[],
  incoming: readonly Card[]
): readonly Card[] {
  const ordered = new Map<string, Card>();
  for (const card of previous) {
    ordered.set(card.id, card);
  }
  for (const card of incoming) {
    ordered.delete(card.id);
    ordered.set(card.id, card);
  }
  return Array.from(ordered.values()).slice(-5);
}

function rotatePlayersForLocalSeat(
  players: readonly PublicPlayerView[],
  localPlayerId: string
): readonly PublicPlayerView[] {
  const localIdx = players.findIndex((p) => p.id === localPlayerId);
  if (localIdx <= 0) return players;
  return [...players.slice(localIdx), ...players.slice(0, localIdx)];
}

function buildClientValidationState(
  pub: PublicGameView,
  localHand: readonly Card[],
  localPlayerId: string
): { readonly state: InternalGameState; readonly localPlayer: PlayerState } {
  const players: PlayerState[] = pub.players.map((p) => ({
    id: p.id,
    nickname: p.nickname,
    hand: p.id === localPlayerId ? [...localHand] : [],
    isConnected: p.isConnected,
    isCardless: p.isCardless,
    hasDeclaredKadi: p.hasDeclaredKadi
  }));

  const currentIdx = Math.max(
    0,
    players.findIndex((p) => p.id === pub.currentPlayerId)
  );
  const localPlayer =
    players.find((p) => p.id === localPlayerId) ?? players[0]!;

  const state: InternalGameState = {
    ...BASE_VALIDATION_TEMPLATE,
    revision: pub.revision,
    phase: pub.phase,
    rules: pub.rules,
    drawPile: [],
    discardPile: [pub.topDiscard],
    deckCycle: pub.deckCycle,
    players,
    currentPlayerIndex: currentIdx,
    direction: pub.direction,
    activeSuit: pub.activeSuit,
    activeCardRequest: pub.activeCardRequest,
    openColor: pub.openColor,
    pendingBomb: pub.pendingBomb,
    pendingSuitChoice: pub.pendingSuitChoice,
    kadiWindow: null,
    winnerId: pub.winnerId,
    endReason: pub.endReason
  };

  return { state, localPlayer };
}

export interface OnlineKadiArenaProps {
  readonly connectionStatus: MultiplayerConnectionStatus;
  readonly localPlayerId: string;
  readonly lobbyState: LobbyStateMessage;
  readonly publicSync: PublicStateSyncMessage;
  readonly privateSync: PrivateHandSyncMessage;
  readonly turnDeadline: TurnDeadline | null;
  readonly serverClockOffsetMs: number;
  readonly subscribeLiveEvents: (
    listener: (event: MultiplayerLiveEvent) => void
  ) => () => void;
  readonly onPlayCards: (cardIds: readonly string[], declareKadi?: boolean) => void;
  readonly onDrawCard: () => void;
  readonly onChooseSuit: (suit: Suit, rank: RequestableRank | null) => void;
  readonly onDeclareKadi: () => void;
  readonly onSendReaction: (emoji: ReactionEmoji) => void;
  readonly onUpdateProfile: (patch: {
    nickname?: string;
    skinId?: SharedCharacterSkinId;
  }) => void;
  readonly onRequestRematch: () => void;
  readonly onStepAwayRoom: () => void;
  readonly onLeaveRoom: () => void;
}

export function OnlineKadiArena({
  connectionStatus,
  localPlayerId,
  lobbyState,
  publicSync,
  privateSync,
  turnDeadline,
  serverClockOffsetMs,
  subscribeLiveEvents,
  onPlayCards,
  onDrawCard,
  onChooseSuit,
  onDeclareKadi,
  onSendReaction,
  onUpdateProfile,
  onRequestRematch,
  onStepAwayRoom,
  onLeaveRoom
}: OnlineKadiArenaProps) {
  const { prefs, updatePrefs } = useArenaPreferences();
  const viewport = useArenaViewport();

  const [webglAvailable] = useState<boolean>(() => detectWebGLSupport());
  const [webglLost, setWebglLost] = useState<boolean>(false);
  const [canvasMountKey, setCanvasMountKey] = useState<number>(1);
  const [perfStats, setPerfStats] = useState<RenderPerfStats | null>(null);
  const [showLowFpsPrompt, setShowLowFpsPrompt] = useState<boolean>(false);

  const [rawSelectedCardIds, setRawSelectedCardIds] = useState<string[]>([]);
  const [declareKadiOnPlay, setDeclareKadiOnPlay] = useState<boolean>(false);
  const [draftRequestSuit, setDraftRequestSuit] = useState<Suit>(
    () => publicSync.publicView.activeSuit
  );
  const [errorToast, setErrorToast] = useState<string | null>(null);

  // Settings, camera, diagnostics, mobile reactions & exit modal state
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);
  const [showMobileReactions, setShowMobileReactions] = useState<boolean>(false);
  const [inspectCamera, setInspectCamera] = useState<boolean>(false);
  const [showDirectionDebug, setShowDirectionDebug] = useState<boolean>(false);

  const { cuesByPlayer, triggerFromEvents, clearCues } = useCharacterAnimation();
  const [discardState, setDiscardState] = useState<{
    readonly revision: number;
    readonly cards: readonly Card[];
  }>(() => ({
    revision: publicSync.publicView.revision,
    cards: [publicSync.publicView.topDiscard as unknown as Card]
  }));
  const [activityEntries, setActivityEntries] = useState<
    readonly ActivityFeedEntry[]
  >([]);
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
  const reactionSeqRef = useRef<number>(1);
  const reactionTimersRef = useRef<Set<number>>(new Set());
  const roundStartedAtRef = useRef<number>(0);
  const prevIsLocalTurnRef = useRef<boolean>(false);
  const lastDrawTapRef = useRef<number>(0);

  const use3DRenderer = webglAvailable && prefs.renderMode === "3D";
  const publicView = publicSync.publicView as unknown as PublicGameView;
  const localHand = privateSync.privateView.hand as unknown as readonly Card[];
  const isHost = lobbyState.hostPlayerId === localPlayerId;
  const otherConnectedHumans = lobbyState.seats.some(
    (s) =>
      !s.isBot &&
      s.playerId !== localPlayerId &&
      s.connectionStatus === "CONNECTED"
  );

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

  const selectedCardIds = useMemo(() => {
    if (rawSelectedCardIds.length === 0) return rawSelectedCardIds;
    const handIds = new Set(localHand.map((c) => c.id));
    const filtered = rawSelectedCardIds.filter((id) => handIds.has(id));
    return filtered.length === rawSelectedCardIds.length
      ? rawSelectedCardIds
      : filtered;
  }, [localHand, rawSelectedCardIds]);

  useEffect(() => {
    roundStartedAtRef.current = performance.now();
    warmCardHttpCache();
    const timers = reactionTimersRef.current;
    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
      timers.clear();
    };
  }, []);

  useArenaFovGestures({
    containerRef: arenaRootRef,
    enabled: use3DRenderer,
    currentFov: prefs.targetFov,
    onChangeFov: (nextFov) => updatePrefs({ targetFov: nextFov })
  });

  const rotatedPlayers = useMemo(
    () => rotatePlayersForLocalSeat(publicView.players, localPlayerId),
    [publicView.players, localPlayerId]
  );

  const playerMaps = useMemo(() => {
    const idToIndex = new Map<string, number>();
    const idToName = new Map<string, string>();
    rotatedPlayers.forEach((p, idx) => {
      idToIndex.set(p.id, idx);
      idToName.set(p.id, p.nickname);
    });
    return { idToIndex, idToName };
  }, [rotatedPlayers]);

  const playerSkins = useMemo<Readonly<Record<string, CharacterSkinId>>>(() => {
    const map: Record<string, CharacterSkinId> = {};
    for (const seat of lobbyState.seats) {
      map[seat.playerId] = seat.skinId as SharedCharacterSkinId;
    }
    return map;
  }, [lobbyState.seats]);

  const visibleDiscardCards = useMemo(() => {
    if (publicView.revision < discardState.revision) {
      return discardState.cards;
    }
    const last = discardState.cards[discardState.cards.length - 1];
    if (last?.id === publicView.topDiscard.id) {
      return discardState.cards;
    }
    return mergeUniqueDiscards(discardState.cards, [publicView.topDiscard]);
  }, [discardState, publicView.revision, publicView.topDiscard]);

  useEffect(() => {
    if (use3DRenderer) {
      preloadCardTextures([...visibleDiscardCards, ...localHand]);
    }
  }, [visibleDiscardCards, localHand, use3DRenderer]);

  const liveCtxRef = useRef({
    playerMaps,
    totalPlayers: rotatedPlayers.length,
    activeSuit: publicView.activeSuit,
    reducedMotion: prefs.reducedMotion,
    use3DRenderer,
    localPlayerId,
    triggerFromEvents,
    clearCues
  });

  useEffect(() => {
    liveCtxRef.current = {
      playerMaps,
      totalPlayers: rotatedPlayers.length,
      activeSuit: publicView.activeSuit,
      reducedMotion: prefs.reducedMotion,
      use3DRenderer,
      localPlayerId,
      triggerFromEvents,
      clearCues
    };
  }, [
    clearCues,
    localPlayerId,
    playerMaps,
    prefs.reducedMotion,
    publicView.activeSuit,
    rotatedPlayers.length,
    triggerFromEvents,
    use3DRenderer
  ]);

  useEffect(() => {
    return subscribeLiveEvents((liveEvent) => {
      const ctx = liveCtxRef.current;

      switch (liveEvent.type) {
        case "ROUND_RESET":
          roundStartedAtRef.current = performance.now();
          ctx.clearCues();
          setDiscardState({ revision: 0, cards: [liveEvent.topDiscard] });
          setActivityEntries([]);
          setRawSelectedCardIds([]);
          setDeclareKadiOnPlay(false);
          setFlyingCards([]);
          setShockwaves([]);
          setRoundDurationSec(0);
          setShowExitConfirm(false);
          break;

        case "GAME_EVENTS": {
          const msg = liveEvent.payload;
          const events = msg.events as unknown as readonly DomainEvent[];
          const now = performance.now();

          audioDirector.playFromEvents(events);
          ctx.triggerFromEvents(events);

          const newEntries = buildActivityEntries(events, ctx.playerMaps.idToName);
          if (newEntries.length > 0) {
            setActivityEntries((prev) => [...prev.slice(-16), ...newEntries]);
          }

          const playedCards: Card[] = [];
          let roundEnded = false;
          for (const evt of events) {
            if (evt.type === "CARDS_PLAYED") {
              playedCards.push(...evt.cards);
            } else if (evt.type === "ROUND_WON" || evt.type === "ROUND_STALLED") {
              roundEnded = true;
            }
          }

          if (playedCards.length > 0) {
            setDiscardState((prev) => ({
              revision: Math.max(prev.revision, msg.committedRevision),
              cards: mergeUniqueDiscards(prev.cards, playedCards)
            }));
          }

          if (roundEnded) {
            setRoundDurationSec(
              Math.max(1, Math.round((now - roundStartedAtRef.current) / 1000))
            );
            setShowSettings(false);
            setShowMobileReactions(false);
          }

          if (msg.actorPlayerId === ctx.localPlayerId) {
            setRawSelectedCardIds([]);
            setDeclareKadiOnPlay(false);
            setDraftRequestSuit(ctx.activeSuit);
          }

          const directive = buildPresentationDirective({
            events,
            playerIdToIndex: ctx.playerMaps.idToIndex,
            playerIdToName: ctx.playerMaps.idToName,
            totalPlayers: ctx.totalPlayers,
            activeSuit: ctx.activeSuit,
            reducedMotion: ctx.reducedMotion,
            nowMs: now
          });

          if (ctx.use3DRenderer && directive.flyingCards.length > 0) {
            setFlyingCards((prev) => [...prev.slice(-10), ...directive.flyingCards]);
          }
          if (ctx.use3DRenderer && directive.shockwaves.length > 0) {
            setShockwaves((prev) => [...prev.slice(-4), ...directive.shockwaves]);
          }
          if (directive.callout !== null) {
            setCallout(directive.callout);
          }
          if (ctx.use3DRenderer && directive.cameraShake > 0) {
            setShakeState((prev) => ({
              token: prev.token + 1,
              intensity: directive.cameraShake
            }));
          }
          break;
        }

        case "PLAYER_REACTION": {
          const msg = liveEvent.payload;
          reactionSeqRef.current += 1;
          const id = reactionSeqRef.current;
          const playerName = ctx.playerMaps.idToName.get(msg.playerId) ?? "Player";

          setReactions((prev) => [
            ...prev.slice(-4),
            { id, playerId: msg.playerId, playerName, emoji: msg.emoji }
          ]);
          audioDirector.play("card-flick");

          const timerId = window.setTimeout(() => {
            reactionTimersRef.current.delete(timerId);
            setReactions((prev) => prev.filter((r) => r.id !== id));
          }, 2100);
          reactionTimersRef.current.add(timerId);
          break;
        }

        case "TURN_TIMEOUT": {
          const msg = liveEvent.payload;
          const who = ctx.playerMaps.idToName.get(msg.playerId) ?? "Player";
          if (msg.playerId === ctx.localPlayerId) {
            setRawSelectedCardIds([]);
            setDeclareKadiOnPlay(false);
          }
          setCallout({
            id: `timeout-${msg.committedRevision}`,
            title: "TIME EXPIRED",
            subtitle: `${who} auto-${msg.autoAction === "CHOOSE_SUIT" ? "selected suit" : "drew"}`,
            tone: "crimson",
            createdAtMs: performance.now()
          });
          break;
        }

        case "ROOM_ERROR":
          audioDirector.play("error");
          setErrorToast(liveEvent.message);
          break;
      }
    });
  }, [subscribeLiveEvents]);

  useEffect(() => {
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
  }, [flyingCards, shockwaves]);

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

  const { state: validationState, localPlayer } = useMemo(
    () => buildClientValidationState(publicView, localHand, localPlayerId),
    [publicView, localHand, localPlayerId]
  );

  const isLocalTurn =
    publicView.phase !== "ROUND_OVER" && publicView.currentPlayerId === localPlayerId;
  const canLocalChooseSuit =
    publicView.phase === "CHOOSING_SUIT" &&
    publicView.pendingSuitChoice?.playerId === localPlayerId;
  const allowRankRequest =
    canLocalChooseSuit && publicView.pendingSuitChoice?.allowRankRequest === true;
  const canLocalDeclareNow = privateSync.privateView.canDeclareKadiNow;

  useEffect(() => {
    if (isLocalTurn && !prevIsLocalTurnRef.current && publicView.revision > 0) {
      audioDirector.play("intro-tick", 2);
    }
    prevIsLocalTurnRef.current = isLocalTurn;
  }, [isLocalTurn, publicView.revision]);

  const liveValidation = useMemo(() => {
    if (selectedCardIds.length === 0) return null;
    return validatePlayMove(validationState, localPlayer, selectedCardIds);
  }, [localPlayer, selectedCardIds, validationState]);

  const remainingHandQualifiesKadi = useMemo(() => {
    if (!liveValidation || !liveValidation.ok) return false;
    const { sequence, remainingHand } = liveValidation.move;
    if (sequence.kind === "QUESTION_UNANSWERED" || remainingHand.length === 0) {
      return false;
    }
    return canArrangeAsWinningSequence(remainingHand, publicView.rules);
  }, [liveValidation, publicView.rules]);

  const playableCardIds = useMemo<ReadonlySet<string> | undefined>(() => {
    if (!isLocalTurn || publicView.phase === "CHOOSING_SUIT") {
      return undefined;
    }
    const set = new Set<string>();
    for (const card of localHand) {
      if (selectedCardIds.includes(card.id)) {
        set.add(card.id);
        continue;
      }
      const ids =
        selectedCardIds.length > 0 ? [...selectedCardIds, card.id] : [card.id];
      if (validatePlayMove(validationState, localPlayer, ids).ok) {
        set.add(card.id);
      }
    }
    return set;
  }, [
    isLocalTurn,
    localHand,
    localPlayer,
    publicView.phase,
    selectedCardIds,
    validationState
  ]);

  const sortedLocalHand = useMemo(
    () => sortPlayerHand(localHand, prefs.handSortMode, playableCardIds),
    [localHand, playableCardIds, prefs.handSortMode]
  );

  const requestableHandCards = useMemo(() => {
    return localHand.filter(
      (card): card is typeof card & { readonly rank: RequestableRank; readonly suit: Suit } =>
        !isJokerCard(card) && isRequestableRank(card.rank)
    );
  }, [localHand]);

  const activeSuitDisplay = publicView.activeCardRequest?.suit ?? publicView.activeSuit;
  const suitTheme = SUIT_THEMES[activeSuitDisplay];
  const pendingBombCount = publicView.pendingBomb?.drawCount ?? 0;
  const accentColor =
    pendingBombCount > 0
      ? "#FF3B6B"
      : publicView.activeCardRequest !== null
        ? "#F5C451"
        : publicView.openColor === "RED"
          ? "#FF4D8D"
          : publicView.openColor === "BLACK"
            ? "#38BDF8"
            : suitTheme.accent;

  const mustDrawHint = useMemo(() => {
    if (!isLocalTurn || canLocalChooseSuit || selectedCardIds.length > 0) {
      return null;
    }
    if (localPlayer.isCardless) {
      return "You are Cardless — tap Draw Card to rejoin the round.";
    }
    if (playableCardIds !== undefined && playableCardIds.size === 0) {
      if (pendingBombCount > 0) {
        return `No bomb defense in hand — tap Draw +${pendingBombCount} to absorb the bomb.`;
      }
      if (publicView.activeCardRequest !== null) {
        return `No ${publicView.activeCardRequest.rank}${suitTheme.symbol} or Ace/Joker counter — tap Draw Card.`;
      }
      return "No playable card matches the table — tap Draw Card.";
    }
    return null;
  }, [
    canLocalChooseSuit,
    isLocalTurn,
    localPlayer.isCardless,
    pendingBombCount,
    playableCardIds,
    publicView.activeCardRequest,
    selectedCardIds.length,
    suitTheme.symbol
  ]);

  const handleToggleCard = (cardId: string) => {
    audioDirector.unlock();
    audioDirector.play("card-flick");
    setRawSelectedCardIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const handlePlaySelected = useCallback(() => {
    if (!isLocalTurn || canLocalChooseSuit || selectedCardIds.length === 0) return;
    audioDirector.unlock();
    onPlayCards(
      selectedCardIds,
      declareKadiOnPlay && remainingHandQualifiesKadi ? true : undefined
    );
  }, [
    canLocalChooseSuit,
    declareKadiOnPlay,
    isLocalTurn,
    onPlayCards,
    remainingHandQualifiesKadi,
    selectedCardIds
  ]);

  const handleDrawCard = useCallback(() => {
    if (!isLocalTurn || canLocalChooseSuit) return;
    const now = performance.now();
    if (now - lastDrawTapRef.current < 260) return;
    lastDrawTapRef.current = now;
    audioDirector.unlock();
    onDrawCard();
  }, [canLocalChooseSuit, isLocalTurn, onDrawCard]);

  const handleChooseSuit = useCallback(
    (suit: Suit, rank: RequestableRank | null) => {
      if (!canLocalChooseSuit) return;
      audioDirector.unlock();
      onChooseSuit(suit, rank);
    },
    [canLocalChooseSuit, onChooseSuit]
  );

  const handleDeclareKadi = useCallback(() => {
    audioDirector.unlock();
    onDeclareKadi();
  }, [onDeclareKadi]);

  const handleSendReaction = useCallback(
    (emoji: string) => {
      audioDirector.unlock();
      onSendReaction(emoji as ReactionEmoji);
      setShowMobileReactions(false);
    },
    [onSendReaction]
  );

  const handleCycleHandSort = useCallback(() => {
    audioDirector.unlock();
    audioDirector.play("card-flick");
    const idx = HAND_SORT_ORDER.indexOf(prefs.handSortMode);
    updatePrefs({
      handSortMode: HAND_SORT_ORDER[(idx + 1) % HAND_SORT_ORDER.length]!
    });
  }, [prefs.handSortMode, updatePrefs]);

  useArenaKeyboard({
    isSetupOpen: showExitConfirm,
    isIntroPlaying: false,
    isLocalTurn,
    canLocalChooseSuit,
    canLocalDeclareNow,
    canPlaySelected: selectedCardIds.length > 0 && liveValidation?.ok === true,
    hasSelectedCards: selectedCardIds.length > 0,
    showRulesModal,
    showSettings: showSettings || showExitConfirm || showMobileReactions,
    onCloseRulesModal: () => setShowRulesModal(false),
    onToggleRulesModal: () => setShowRulesModal((v) => !v),
    onCloseSettings: () => {
      if (showExitConfirm) {
        setShowExitConfirm(false);
      } else if (showMobileReactions) {
        setShowMobileReactions(false);
      } else {
        setShowSettings(false);
      }
    },
    onSkipIntro: () => {},
    onClearSelection: () => setRawSelectedCardIds([]),
    onPlaySelected: handlePlaySelected,
    onDraw: handleDrawCard,
    onDeclareKadi: handleDeclareKadi,
    onCycleHandSort: handleCycleHandSort
  });

  const opponents = rotatedPlayers.filter((p) => p.id !== localPlayerId);
  const currentPlayerName =
    playerMaps.idToName.get(publicView.currentPlayerId) ?? "Opponent";
  const modeLabel =
    lobbyState.preset === "CUSTOM"
      ? `Online ${lobbyState.inviteCode}`
      : `${GAME_MODE_PRESETS[lobbyState.preset].name} · ${lobbyState.inviteCode}`;

  const handleRetry3D = useCallback(() => {
    resetCardTextureCacheForContextRestore();
    setWebglLost(false);
    setPerfStats(null);
    updatePrefs({ renderMode: "3D" });
    setCanvasMountKey((k) => k + 1);
  }, [updatePrefs]);

  const handleToggleRenderer = useCallback(() => {
    if (!webglAvailable) return;
    const nextMode = prefs.renderMode === "3D" ? "2D" : "3D";
    updatePrefs({ renderMode: nextMode });
    setCallout({
      id: `renderer-${Date.now()}`,
      title: nextMode === "2D" ? "2D TABLE MODE" : "3D WEBGL ARENA",
      subtitle:
        nextMode === "2D"
          ? "Switched to lightweight 2D tabletop"
          : "Switched to 3D Nairobi Lounge",
      tone: "cyan",
      createdAtMs: performance.now()
    });
  }, [prefs.renderMode, updatePrefs, webglAvailable]);

  const handleSelectSkinOnline = useCallback(
    (skinId: CharacterSkinId) => {
      audioDirector.unlock();
      audioDirector.play("card-flick");
      updatePrefs({ localSkinId: skinId });
      onUpdateProfile({ skinId });
    },
    [onUpdateProfile, updatePrefs]
  );

  return (
    <div
      ref={arenaRootRef}
      className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#06080D] text-[#E8E0D1] select-none"
    >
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
        players={rotatedPlayers}
        playerSkins={playerSkins}
        characterCues={cuesByPlayer}
        localPlayerId={localPlayerId}
        visualActivePlayerId={publicView.currentPlayerId}
        winnerId={publicView.winnerId}
        phase={publicView.phase}
        discardCards={visibleDiscardCards}
        drawPileCount={publicView.drawPileCount}
        deckCycle={publicView.deckCycle}
        activeSuit={publicView.activeSuit}
        direction={publicView.direction}
        pendingBomb={publicView.pendingBomb}
        activeCardRequest={publicView.activeCardRequest}
        openColor={publicView.openColor}
        choosingSuit={publicView.phase === "CHOOSING_SUIT"}
        hideOpponentHands={false}
        isLocalTurn={isLocalTurn}
        canLocalSelectSuit={canLocalChooseSuit}
        flyingCards={flyingCards}
        shockwaves={shockwaves}
        onDrawClick={isLocalTurn && !canLocalChooseSuit ? handleDrawCard : undefined}
        onSelectSuit={(suit) =>
          allowRankRequest ? setDraftRequestSuit(suit) : handleChooseSuit(suit, null)
        }
        onContextLost={() => {
          setWebglLost(true);
          setPerfStats(null);
        }}
        onContextRestored={() => {
          setWebglLost(false);
          setCanvasMountKey((k) => k + 1);
        }}
        onStatsUpdate={setPerfStats}
        onAutoDowngradeQuality={() => setShowLowFpsPrompt(true)}
        onRetry3D={handleRetry3D}
        onRestore3D={() => {
          const restored = contextActionsRef.current?.simulateRestoreContext() ?? false;
          if (!restored) handleRetry3D();
        }}
        onSwitchTo2D={() => {
          setWebglLost(false);
          updatePrefs({ renderMode: "2D" });
        }}
      />

      {connectionStatus === "RECONNECTING" && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-40 flex justify-center px-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/60 bg-amber-950/90 px-4 py-1.5 text-xs font-bold text-amber-200 shadow-2xl backdrop-blur-md">
            <WifiOff className="h-3.5 w-3.5 animate-pulse" />
            Connection interrupted — reconnecting to your seat...
          </div>
        </div>
      )}

      <ArenaTopHud
        modeLabel={modeLabel}
        publicView={publicView}
        topDiscard={publicView.topDiscard}
        opponents={opponents}
        playerSkins={playerSkins}
        visualActivePlayerId={publicView.currentPlayerId}
        isIntroPlaying={false}
        accentColor={accentColor}
        use3DRenderer={use3DRenderer}
        webglAvailable={webglAvailable}
        targetFov={prefs.targetFov}
        muted={prefs.muted}
        settingsOpen={showSettings}
        isFullscreen={orientation.isFullscreen}
        canFullscreen={orientation.canFullscreen}
        onZoomIn={() => updatePrefs({ targetFov: prefs.targetFov - 4 })}
        onResetFov={() => updatePrefs({ targetFov: DEFAULT_FOV })}
        onZoomOut={() => updatePrefs({ targetFov: prefs.targetFov + 4 })}
        onOpenRules={() => setShowRulesModal(true)}
        onToggleMute={() => {
          const next = !prefs.muted;
          updatePrefs({ muted: next });
          if (!next) {
            audioDirector.unlock();
            audioDirector.play("card-flick");
          }
        }}
        onToggleRenderer={handleToggleRenderer}
        onToggleOrientation={() => void orientation.toggleOrientation()}
        onToggleFullscreen={() => void orientation.toggleFullscreen()}
        onRematch={
          isHost && publicView.phase === "ROUND_OVER"
            ? onRequestRematch
            : undefined
        }
        onToggleSettings={() => {
          setShowMobileReactions(false);
          setShowSettings((prev) => !prev);
        }}
        onLeaveRoom={() => {
          setShowSettings(false);
          setShowMobileReactions(false);
          setShowExitConfirm(true);
        }}
      />

      {/* Online Arena Settings Drawer */}
      <ArenaSettingsDrawer
        open={showSettings}
        mode="online"
        inviteCode={lobbyState.inviteCode}
        prefs={prefs}
        activePreset={lobbyState.preset}
        rules={publicView.rules}
        webglAvailable={webglAvailable}
        use3DRenderer={use3DRenderer}
        inspectCamera={inspectCamera}
        showDirectionDebug={showDirectionDebug}
        isFullscreen={orientation.isFullscreen}
        canFullscreen={orientation.canFullscreen}
        onClose={() => setShowSettings(false)}
        onUpdatePrefs={updatePrefs}
        onSelectSkin={handleSelectSkinOnline}
        onToggleInspectCamera={() => setInspectCamera((v) => !v)}
        onToggleDirectionDebug={() => setShowDirectionDebug((d) => !d)}
        onChangeOrientation={(mode) =>
          void orientation.applyOrientationPreference(mode)
        }
        onToggleFullscreen={() => void orientation.toggleFullscreen()}
      />

      <div
        className={[
          "pointer-events-none relative z-20 flex flex-1 flex-col items-center justify-start",
          viewport.isCompactLandscape
            ? "gap-1 px-2 pt-0.5"
            : "gap-1.5 px-3 pt-1 md:gap-2 md:px-4"
        ].join(" ")}
      >
        <GameActivityFeed
          entries={activityEntries}
          open={prefs.showActivityFeed}
          pendingBombCount={pendingBombCount}
          activeCardRequest={publicView.activeCardRequest}
          openColor={publicView.openColor}
          activeSuit={publicView.activeSuit}
          reducedMotion={prefs.reducedMotion}
          onToggle={() => updatePrefs({ showActivityFeed: !prefs.showActivityFeed })}
        />

        {use3DRenderer && prefs.showPerfMonitor && !showSettings && (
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
            onSimulateContextLoss={() => {
              contextActionsRef.current?.simulateLoseContext();
            }}
            onSwitchTo2D={() => updatePrefs({ renderMode: "2D" })}
          />
        )}

        <TurnTimerFuse
          deadline={turnDeadline}
          serverClockOffsetMs={serverClockOffsetMs}
          activePlayerName={currentPlayerName}
          isLocalTurn={isLocalTurn}
        />

        {/* Player-Choice Low-FPS Advisory Banner (never forces LOW-FX silently) */}
        <AnimatePresence>
          {use3DRenderer && prefs.highQuality && showLowFpsPrompt && (
            <motion.div
              role="status"
              initial={prefs.reducedMotion ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefs.reducedMotion ? undefined : { opacity: 0, y: -8 }}
              className="pointer-events-auto flex max-w-[92vw] flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-400/55 bg-[#12161E]/95 px-3.5 py-2 text-[11px] shadow-2xl backdrop-blur-md"
            >
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
                <Gauge className="h-3.5 w-3.5 text-amber-300" />
                Low frame rate detected on High Graphics.
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    updatePrefs({ highQuality: false });
                    setShowLowFpsPrompt(false);
                    setCallout({
                      id: `low-fx-${Date.now()}`,
                      title: "LOW-FX GRAPHICS ENABLED",
                      subtitle: "You can switch back to High anytime in Settings",
                      tone: "cyan",
                      createdAtMs: performance.now()
                    });
                  }}
                  className="rounded-lg bg-[#C49A52] px-2.5 py-1 text-[10px] font-black text-neutral-950 transition hover:bg-[#E6C987]"
                >
                  Switch to Low-FX
                </button>
                <button
                  type="button"
                  onClick={() => setShowLowFpsPrompt(false)}
                  className="rounded-lg border border-white/15 bg-black/45 px-2.5 py-1 text-[10px] font-bold text-neutral-200 transition hover:border-[#E6C987] hover:text-white"
                >
                  Keep High
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Non-Blocking Mobile Rotation Prompt */}
        <MobileOrientationPrompt
          open={orientation.needsManualRotate}
          targetOrientation={orientation.targetOrientation}
          reducedMotion={prefs.reducedMotion}
          onSwitchToAuto={() =>
            void orientation.applyOrientationPreference("AUTO")
          }
          onDismiss={orientation.dismissRotatePrompt}
        />

        {/* Quick 1-Tap Re-Lock Pill when Orbit Inspect Camera is active */}
        {use3DRenderer && inspectCamera && (
          <button
            type="button"
            onClick={() => setInspectCamera(false)}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-emerald-400/55 bg-emerald-950/85 px-3 py-1 text-[10px] font-bold text-emerald-200 shadow-lg backdrop-blur-md transition hover:bg-emerald-900"
          >
            <Camera className="h-3 w-3" />
            Orbit Inspect Active · Tap to Lock
          </button>
        )}

        <AnimatePresence>
          {callout && (
            <motion.div
              key={callout.id}
              initial={prefs.reducedMotion ? false : { opacity: 0, scale: 0.9, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefs.reducedMotion ? undefined : { opacity: 0, scale: 0.94, y: -10 }}
              className={[
                "flex max-w-[92vw] items-center gap-2 rounded-2xl border px-3.5 py-1.5 text-center shadow-2xl backdrop-blur-md md:gap-3 md:px-5 md:py-2",
                callout.tone === "crimson"
                  ? "border-rose-400/75 bg-rose-950/88 text-rose-100"
                  : callout.tone === "cyan"
                    ? "border-sky-400/75 bg-sky-950/88 text-sky-100"
                    : callout.tone === "emerald"
                      ? "border-emerald-400/75 bg-emerald-950/88 text-emerald-100"
                      : "border-[#E6C987]/80 bg-[#17191C]/90 text-[#F5EFE3]"
              ].join(" ")}
            >
              <span className="text-xs font-black tracking-wider md:text-sm">
                {callout.title}
              </span>
              {callout.subtitle && (
                <span className="border-l border-white/20 pl-2 text-[11px] text-white/85 md:pl-3 md:text-xs">
                  {callout.subtitle}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {showDirectionDebug && (
          <DirectionDiagnosticHud
            players={rotatedPlayers}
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
          onSubmitRequest={handleChooseSuit}
        />

        {/* Mobile-Only Quick Reactions Button & Tray */}
        <div className="pointer-events-auto absolute bottom-2 left-[max(0.625rem,env(safe-area-inset-left))] flex items-center gap-1.5 md:hidden">
          <button
            type="button"
            aria-label="Send reaction emoji"
            aria-expanded={showMobileReactions}
            onClick={() => setShowMobileReactions((v) => !v)}
            className={[
              "flex h-8 w-8 items-center justify-center rounded-full border shadow-xl backdrop-blur-md transition",
              showMobileReactions
                ? "border-[#E6C987] bg-[#C49A52]/25 text-[#E6C987]"
                : "border-white/15 bg-[#12151B]/88 text-neutral-200"
            ].join(" ")}
          >
            <Smile className="h-4 w-4" />
          </button>

          <AnimatePresence>
            {showMobileReactions && (
              <motion.div
                initial={prefs.reducedMotion ? false : { opacity: 0, x: -8, scale: 0.92 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={prefs.reducedMotion ? undefined : { opacity: 0, x: -8, scale: 0.92 }}
                className="flex items-center gap-1 rounded-full border border-[#C49A52]/45 bg-[#12151B]/95 px-2 py-1 shadow-2xl backdrop-blur-md"
              >
                {MOBILE_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleSendReaction(emoji)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-base transition active:scale-125 hover:bg-white/10"
                  >
                    {emoji}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Floating Live Reaction Bubbles */}
        <div className="pointer-events-none absolute right-[max(0.75rem,env(safe-area-inset-right))] bottom-2 flex flex-col items-end gap-1.5 md:right-5 md:bottom-4">
          <AnimatePresence>
            {reactions.map((r) => (
              <motion.div
                key={r.id}
                initial={prefs.reducedMotion ? false : { opacity: 0, y: 18, scale: 0.75 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefs.reducedMotion ? undefined : { opacity: 0, y: -24, scale: 1.08 }}
                className="flex items-center gap-2 rounded-full border border-[#C49A52]/45 bg-[#14171D]/92 px-3 py-1.5 shadow-xl backdrop-blur-md"
              >
                <span className="text-[10px] font-bold text-neutral-300">
                  {r.playerName}
                </span>
                <span className="text-xl leading-none">{r.emoji}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      <ArenaBottomConsole
        isIntroPlaying={false}
        reducedMotion={prefs.reducedMotion}
        localSkinId={playerSkins[localPlayerId] ?? prefs.localSkinId}
        localPlayer={localPlayer}
        currentPlayerName={currentPlayerName}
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
        onOpenSettings={() => setShowSettings(true)}
        onDeclareKadi={handleDeclareKadi}
        onToggleDeclareKadiOnPlay={() => setDeclareKadiOnPlay((v) => !v)}
        onDraw={handleDrawCard}
        onPlaySelected={handlePlaySelected}
        onClearSelection={() => setRawSelectedCardIds([])}
        onCycleHandSort={handleCycleHandSort}
        onSendReaction={handleSendReaction}
        onToggleCard={handleToggleCard}
      />

      {/* Safe Exit / Step-Away Confirmation Modal */}
      <AnimatePresence>
        {showExitConfirm && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Leave Kadi Table"
            initial={prefs.reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefs.reducedMotion ? undefined : { opacity: 0 }}
            onClick={() => setShowExitConfirm(false)}
            className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={prefs.reducedMotion ? false : { scale: 0.94, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={prefs.reducedMotion ? undefined : { scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="flex w-full max-w-sm flex-col gap-4 rounded-3xl border border-rose-500/45 bg-gradient-to-b from-[#161B23] to-[#0B0E14] p-6 text-center text-xs shadow-2xl"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-400/45 bg-rose-500/15 text-rose-300">
                <LogOut className="h-6 w-6" />
              </div>

              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-rose-300">
                  TABLE {lobbyState.inviteCode}
                </p>
                <h2 className="mt-1 text-lg font-black text-white">
                  Leave Online Match?
                </h2>
                <p className="mt-1.5 text-neutral-400">
                  Step away to keep your seat and cards reserved for 60 seconds, or leave
                  permanently to return to the lobby.
                </p>
                {isHost && otherConnectedHumans && (
                  <p className="mt-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-[11px] font-semibold text-amber-200">
                    You are the room host — leaving permanently transfers host to the next player.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                {publicView.phase !== "ROUND_OVER" && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowExitConfirm(false);
                      onStepAwayRoom();
                    }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 py-2.5 font-bold text-emerald-200 transition hover:bg-emerald-500/30"
                  >
                    <PauseCircle className="h-4 w-4" />
                    Step Away (Hold Seat 60s)
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowExitConfirm(false);
                    onLeaveRoom();
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/55 bg-rose-600/80 py-2.5 font-black text-white transition hover:bg-rose-500"
                >
                  <LogOut className="h-4 w-4" />
                  Leave Table Permanently
                </button>

                <button
                  type="button"
                  onClick={() => setShowExitConfirm(false)}
                  className="w-full rounded-xl border border-white/15 bg-black/45 py-2.5 font-bold text-neutral-200 transition hover:border-[#E6C987] hover:text-white"
                >
                  Stay at Table
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <RoundOverModal
        open={publicView.phase === "ROUND_OVER"}
        endReason={publicView.endReason}
        winnerId={publicView.winnerId}
        winnerName={
          publicView.winnerId !== null
            ? (playerMaps.idToName.get(publicView.winnerId) ?? publicView.winnerId)
            : null
        }
        localPlayerId={localPlayerId}
        roundDurationSec={roundDurationSec}
        turnCount={publicView.revision}
        players={rotatedPlayers}
        reducedMotion={prefs.reducedMotion}
        secondaryLabel="Leave Table"
        rematchLabel={isHost ? "Deal Rematch" : "Waiting for Host..."}
        rematchDisabled={!isHost}
        onReturnToSetup={onLeaveRoom}
        onRematch={() => {
          if (isHost) {
            onRequestRematch();
          } else {
            setErrorToast("Waiting for the room host to start a rematch.");
          }
        }}
      />

      <DynamicRulesModal
        open={showRulesModal}
        modeLabel={modeLabel}
        rules={publicView.rules}
        reducedMotion={prefs.reducedMotion}
        onClose={() => setShowRulesModal(false)}
      />
    </div>
  );
}