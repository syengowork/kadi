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
import { PauseCircle, WifiOff } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import { preloadCharacterModels } from "@/components/characters/OpponentCharacter3D";
import {
  CHARACTER_SKINS,
  type CharacterSkinId
} from "@/components/characters/character-skins";
import { KadiExitIcon } from "@/components/icons/KadiIcons";
import { ArenaBottomConsole } from "@/components/table/ArenaBottomConsole";
import { ArenaSettingsDrawer } from "@/components/table/ArenaSettingsDrawer";
import { ArenaStageLayer } from "@/components/table/ArenaStageLayer";
import { ArenaTopHud } from "@/components/table/ArenaTopHud";
import { DynamicRulesModal } from "@/components/table/DynamicRulesModal";
import { IOSFullscreenModal } from "@/components/table/IOSFullscreenModal";
import { RoundOverModal } from "@/components/table/RoundOverModal";
import { ArenaCenterOverlays } from "@/components/table/arena/components/ArenaCenterOverlays";
import { useArenaPresentation } from "@/components/table/arena/hooks/useArenaPresentation";
import { useArenaStageLifecycle } from "@/components/table/arena/hooks/useArenaStageLifecycle";
import { PerfStatsHUD } from "@/components/three/PerformanceMonitor3D";
import { useArenaFovGestures } from "@/hooks/useArenaFovGestures";
import { useArenaKeyboard } from "@/hooks/useArenaKeyboard";
import {
  type ArenaRenderMode,
  useArenaPreferences
} from "@/hooks/useArenaPreferences";
import { useArenaViewport } from "@/hooks/useArenaViewport";
import { useMobileOrientation } from "@/hooks/useMobileOrientation";
import type {
  MultiplayerConnectionStatus,
  MultiplayerLiveEvent
} from "@/hooks/useMultiplayerRoom";
import { audioDirector } from "@/lib/audio-director";
import {
  preloadCardTextures,
  warmCardHttpCache
} from "@/lib/card-texture-cache";
import { HAND_SORT_ORDER, sortPlayerHand } from "@/lib/hand-sort";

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
    hasDeclaredKadi: p.hasDeclaredKadi,
    hasTakenTurn: p.hasTakenTurn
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

  const stage = useArenaStageLifecycle({
    renderMode: prefs.renderMode,
    onChangeRenderMode: useCallback(
      (renderMode: ArenaRenderMode) => updatePrefs({ renderMode }),
      [updatePrefs]
    )
  });

  const presentation = useArenaPresentation({
    reducedMotion: prefs.reducedMotion,
    isIntroActive: false
  });

  const [rawSelectedCardIds, setRawSelectedCardIds] = useState<string[]>([]);
  const [declareKadiOnPlay, setDeclareKadiOnPlay] = useState<boolean>(false);
  const [draftRequestSuit, setDraftRequestSuit] = useState<Suit>(
    () => publicSync.publicView.activeSuit
  );
  const [errorToast, setErrorToast] = useState<string | null>(null);

  // Settings, diagnostics & exit confirmation state
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);
  const [showDirectionDebug, setShowDirectionDebug] = useState<boolean>(false);

  const [discardState, setDiscardState] = useState<{
    readonly revision: number;
    readonly cards: readonly Card[];
  }>(() => ({
    revision: publicSync.publicView.revision,
    cards: [publicSync.publicView.topDiscard as unknown as Card]
  }));
  const [roundDurationSec, setRoundDurationSec] = useState<number>(0);

  const arenaRootRef = useRef<HTMLDivElement | null>(null);
  const roundStartedAtRef = useRef<number>(0);
  const prevIsLocalTurnRef = useRef<boolean>(false);
  const lastDrawTapRef = useRef<number>(0);
  const resumeGuardUntilRef = useRef<number>(0);

  const publicView = publicSync.publicView as unknown as PublicGameView;
  const localHand = privateSync.privateView.hand as unknown as readonly Card[];
  const isConnected = connectionStatus === "CONNECTED";
  const isHost = lobbyState.hostPlayerId === localPlayerId;
  const otherConnectedHumans = lobbyState.seats.some(
    (s) =>
      !s.isBot &&
      s.playerId !== localPlayerId &&
      s.connectionStatus === "CONNECTED"
  );

  const handleOrientationNotice = useCallback(
    (title: string, subtitle: string) => {
      presentation.showCallout({
        id: `orient-${Date.now()}`,
        title,
        subtitle,
        tone: "emerald",
        createdAtMs: performance.now()
      });
    },
    [presentation]
  );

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

  // Filter staged selections against authoritative server hand so reconnects never leave stale IDs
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

    // Prevent accidental card play/draw on the first tap right after returning from WhatsApp/calls
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        resumeGuardUntilRef.current = performance.now() + 350;
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (!errorToast) return;
    const timer = window.setTimeout(() => setErrorToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [errorToast]);

  useArenaFovGestures({
    containerRef: arenaRootRef,
    enabled:
      stage.use3DRenderer &&
      !showSettings &&
      !showRulesModal &&
      !showExitConfirm &&
      !orientation.showIosFullscreenGuide,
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
      map[seat.playerId] =
        seat.skinId in CHARACTER_SKINS
          ? (seat.skinId as CharacterSkinId)
          : "nairobi_gold";
    }
    return map;
  }, [lobbyState.seats]);

  const seatedSkinKey = useMemo(() => {
    const unique = Array.from(new Set(Object.values(playerSkins))).sort();
    return unique.join(",");
  }, [playerSkins]);

  // Lazy-preload only the GLB(s) actually equipped at this online table
  useEffect(() => {
    if (!stage.use3DRenderer) return;
    const skinIds = seatedSkinKey
      ? (seatedSkinKey.split(",") as CharacterSkinId[])
      : undefined;
    preloadCharacterModels(skinIds);
  }, [seatedSkinKey, stage.use3DRenderer]);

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
    if (stage.use3DRenderer) {
      preloadCardTextures([...visibleDiscardCards, ...localHand]);
    }
  }, [visibleDiscardCards, localHand, stage.use3DRenderer]);

  const liveCtxRef = useRef({
    playerMaps,
    totalPlayers: rotatedPlayers.length,
    activeSuit: publicView.activeSuit,
    use3DRenderer: stage.use3DRenderer,
    localPlayerId,
    presentEvents: presentation.presentEvents,
    pushReactionBubble: presentation.pushReactionBubble,
    showCallout: presentation.showCallout,
    resetPresentation: presentation.resetPresentation,
    resetForNewMatch: stage.resetForNewMatch
  });

  useEffect(() => {
    liveCtxRef.current = {
      playerMaps,
      totalPlayers: rotatedPlayers.length,
      activeSuit: publicView.activeSuit,
      use3DRenderer: stage.use3DRenderer,
      localPlayerId,
      presentEvents: presentation.presentEvents,
      pushReactionBubble: presentation.pushReactionBubble,
      showCallout: presentation.showCallout,
      resetPresentation: presentation.resetPresentation,
      resetForNewMatch: stage.resetForNewMatch
    };
  }, [
    localPlayerId,
    playerMaps,
    presentation.presentEvents,
    presentation.pushReactionBubble,
    presentation.resetPresentation,
    presentation.showCallout,
    publicView.activeSuit,
    rotatedPlayers.length,
    stage.resetForNewMatch,
    stage.use3DRenderer
  ]);

  useEffect(() => {
    return subscribeLiveEvents((liveEvent) => {
      const ctx = liveCtxRef.current;

      switch (liveEvent.type) {
        case "ROUND_RESET":
          roundStartedAtRef.current = performance.now();
          ctx.resetPresentation();
          ctx.resetForNewMatch();
          setDiscardState({ revision: 0, cards: [liveEvent.topDiscard] });
          setRawSelectedCardIds([]);
          setDeclareKadiOnPlay(false);
          setErrorToast(null);
          setRoundDurationSec(0);
          setShowExitConfirm(false);
          break;

        case "GAME_EVENTS": {
          const msg = liveEvent.payload;
          const events = msg.events as unknown as readonly DomainEvent[];
          const now = performance.now();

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
          }

          if (msg.actorPlayerId === ctx.localPlayerId) {
            setRawSelectedCardIds([]);
            setDeclareKadiOnPlay(false);
            const lastPlayed = playedCards[playedCards.length - 1];
            setDraftRequestSuit(
              lastPlayed !== undefined && !isJokerCard(lastPlayed)
                ? lastPlayed.suit
                : ctx.activeSuit
            );
          }

          ctx.presentEvents({
            events,
            playerIdToIndex: ctx.playerMaps.idToIndex,
            playerIdToName: ctx.playerMaps.idToName,
            localPlayerId: ctx.localPlayerId,
            totalPlayers: ctx.totalPlayers,
            activeSuit: ctx.activeSuit,
            use3DRenderer: ctx.use3DRenderer,
            spawnBotReactions: false,
            nowMs: now
          });
          break;
        }

        case "PLAYER_REACTION": {
          const msg = liveEvent.payload;
          const playerName = ctx.playerMaps.idToName.get(msg.playerId) ?? "Player";
          ctx.pushReactionBubble(msg.playerId, playerName, msg.emoji);
          audioDirector.play("card-flick");
          break;
        }

        case "TURN_TIMEOUT": {
          const msg = liveEvent.payload;
          const who = ctx.playerMaps.idToName.get(msg.playerId) ?? "Player";
          if (msg.playerId === ctx.localPlayerId) {
            setRawSelectedCardIds([]);
            setDeclareKadiOnPlay(false);
          }
          ctx.showCallout({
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
  const canLocalDeclareNow =
    isConnected && privateSync.privateView.canDeclareKadiNow;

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
      (
        card
      ): card is typeof card & {
        readonly rank: RequestableRank;
        readonly suit: Suit;
      } => !isJokerCard(card) && isRequestableRank(card.rank)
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
      return "Cardless — tap Draw to rejoin";
    }
    if (playableCardIds !== undefined && playableCardIds.size === 0) {
      if (pendingBombCount > 0) {
        return `No bomb defense — tap +${pendingBombCount}`;
      }
      if (publicView.activeCardRequest !== null) {
        return `No ${publicView.activeCardRequest.rank}${suitTheme.symbol} or Ace/Joker — tap Draw`;
      }
      return "No match — tap Draw";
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

  const handleToggleCard = useCallback((cardId: string) => {
    audioDirector.unlock();
    audioDirector.play("card-flick");
    setRawSelectedCardIds((prev) => {
      const next = prev.includes(cardId)
        ? prev.filter((id) => id !== cardId)
        : [...prev, cardId];
      if (next.length === 0) {
        setDeclareKadiOnPlay(false);
      }
      return next;
    });
  }, []);

  const handleClearSelection = useCallback(() => {
    setRawSelectedCardIds([]);
    setDeclareKadiOnPlay(false);
  }, []);

  const handlePlaySelected = useCallback(() => {
    const now = performance.now();
    if (now < resumeGuardUntilRef.current) return;
    if (!isConnected) {
      setErrorToast("Reconnecting to your seat...");
      return;
    }
    if (
      !isLocalTurn ||
      canLocalChooseSuit ||
      selectedCardIds.length === 0 ||
      (liveValidation !== null && !liveValidation.ok)
    ) {
      return;
    }
    audioDirector.unlock();
    onPlayCards(
      selectedCardIds,
      declareKadiOnPlay && remainingHandQualifiesKadi ? true : undefined
    );
  }, [
    canLocalChooseSuit,
    declareKadiOnPlay,
    isConnected,
    isLocalTurn,
    liveValidation,
    onPlayCards,
    remainingHandQualifiesKadi,
    selectedCardIds
  ]);

  const handleDrawCard = useCallback(() => {
    const now = performance.now();
    if (now < resumeGuardUntilRef.current) return;
    if (!isConnected) {
      setErrorToast("Reconnecting to your seat...");
      return;
    }
    if (!isLocalTurn || canLocalChooseSuit) return;
    if (now - lastDrawTapRef.current < 260) return;
    lastDrawTapRef.current = now;
    audioDirector.unlock();
    onDrawCard();
  }, [canLocalChooseSuit, isConnected, isLocalTurn, onDrawCard]);

  const handleChooseSuit = useCallback(
    (suit: Suit, rank: RequestableRank | null = null) => {
      if (!canLocalChooseSuit) return;
      if (!isConnected) {
        setErrorToast("Reconnecting to your seat...");
        return;
      }
      audioDirector.unlock();
      onChooseSuit(suit, rank);
    },
    [canLocalChooseSuit, isConnected, onChooseSuit]
  );

  const handleSelect3DTotem = useCallback(
    (suit: Suit) => {
      if (allowRankRequest) {
        audioDirector.unlock();
        audioDirector.play("card-flick");
        setDraftRequestSuit(suit);
      } else {
        handleChooseSuit(suit, null);
      }
    },
    [allowRankRequest, handleChooseSuit]
  );

  const handleDeclareKadi = useCallback(() => {
    if (!isConnected) {
      setErrorToast("Reconnecting to your seat...");
      return;
    }
    audioDirector.unlock();
    onDeclareKadi();
  }, [isConnected, onDeclareKadi]);

  const handleSendReaction = useCallback(
    (emoji: string) => {
      if (!isConnected) return;
      audioDirector.unlock();
      onSendReaction(emoji as ReactionEmoji);
    },
    [isConnected, onSendReaction]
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
    isSetupOpen: showExitConfirm || orientation.showIosFullscreenGuide,
    isIntroPlaying: false,
    isLocalTurn: isLocalTurn && isConnected,
    canLocalChooseSuit: canLocalChooseSuit && isConnected,
    canLocalDeclareNow,
    canPlaySelected:
      isConnected && selectedCardIds.length > 0 && liveValidation?.ok === true,
    hasSelectedCards: selectedCardIds.length > 0,
    showRulesModal,
    showSettings:
      showSettings || showExitConfirm || orientation.showIosFullscreenGuide,
    onCloseRulesModal: () => setShowRulesModal(false),
    onToggleRulesModal: () => setShowRulesModal((v) => !v),
    onCloseSettings: () => {
      if (orientation.showIosFullscreenGuide) {
        orientation.closeIosFullscreenGuide();
      } else if (showExitConfirm) {
        setShowExitConfirm(false);
      } else {
        setShowSettings(false);
      }
    },
    onSkipIntro: () => {},
    onClearSelection: handleClearSelection,
    onPlaySelected: handlePlaySelected,
    onDraw: handleDrawCard,
    onDeclareKadi: handleDeclareKadi,
    onCycleHandSort: handleCycleHandSort
  });

  const modeLabel =
    lobbyState.preset === "CUSTOM"
      ? `Online ${lobbyState.inviteCode}`
      : `${GAME_MODE_PRESETS[lobbyState.preset].name} · ${lobbyState.inviteCode}`;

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
      className="fixed inset-x-0 top-[var(--arena-top,0px)] flex h-[var(--arena-vh,100dvh)] w-full flex-col overflow-hidden bg-[#06080D] text-[#E8E0D1] select-none"
    >
      <ArenaStageLayer
        use3DRenderer={stage.use3DRenderer}
        webglAvailable={stage.webglAvailable}
        webglLost={stage.webglLost}
        canvasMountKey={stage.canvasMountKey}
        highQuality={prefs.highQuality}
        reducedMotion={prefs.reducedMotion}
        targetFov={prefs.targetFov}
        hologramMode={prefs.hologramMode}
        inspectCamera={stage.inspectCamera}
        monitorEnabled={prefs.showPerfMonitor}
        contextActionsRef={stage.contextActionsRef}
        shakeState={presentation.shakeState}
        accentColor={accentColor}
        players={rotatedPlayers}
        playerSkins={playerSkins}
        characterCues={presentation.cuesByPlayer}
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
        isLocalTurn={isLocalTurn && isConnected}
        canLocalSelectSuit={canLocalChooseSuit && isConnected}
        flyingCards={presentation.flyingCards}
        shockwaves={presentation.shockwaves}
        onDrawClick={
          isLocalTurn && !canLocalChooseSuit && isConnected
            ? handleDrawCard
            : undefined
        }
        onSelectSuit={handleSelect3DTotem}
        onContextLost={stage.handleWebGLContextLost}
        onContextRestored={stage.handleWebGLContextRestored}
        onStatsUpdate={stage.setPerfStats}
        onAutoDowngradeQuality={stage.handleLowFpsDetected}
        onRetry3D={stage.handleRetry3DEngine}
        onRestore3D={stage.handleRestoreOrRemount3D}
        onSwitchTo2D={stage.handleSwitchTo2D}
      />

      {connectionStatus === "RECONNECTING" && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-14 z-40 flex justify-center px-4"
        >
          <div className="inline-flex items-center gap-2 rounded-md border border-amber-400/60 bg-amber-950/92 px-3.5 py-1.5 text-xs font-bold text-amber-200 shadow-2xl">
            <WifiOff
              className={`h-3.5 w-3.5 ${prefs.reducedMotion ? "" : "animate-pulse"}`}
            />
            Connection interrupted — reconnecting to your seat...
          </div>
        </div>
      )}

      {/* Minimalist Top HUD (Top-Left Squad Roster + Top-Right Stopwatch & Controls) */}
      <ArenaTopHud
        players={rotatedPlayers}
        localPlayerId={localPlayerId}
        publicView={publicView}
        topDiscard={publicView.topDiscard}
        playerSkins={playerSkins}
        visualActivePlayerId={publicView.currentPlayerId}
        isIntroPlaying={false}
        settingsOpen={showSettings}
        displayMode={orientation.displayMode}
        canRequestFullscreen={orientation.canRequestFullscreen}
        shouldOfferInstallGuide={orientation.shouldOfferInstallGuide}
        canRequestOrientationLock={orientation.canRequestOrientationLock}
        showActivityFeed={prefs.showActivityFeed}
        turnDeadline={turnDeadline}
        serverClockOffsetMs={serverClockOffsetMs}
        isLocalTurn={isLocalTurn}
        perfMonitorSlot={
          stage.use3DRenderer && prefs.showPerfMonitor && !showSettings ? (
            <PerfStatsHUD
              stats={stage.perfStats}
              highQuality={prefs.highQuality}
              activeAnimations={
                presentation.flyingCards.length + presentation.shockwaves.length
              }
              onToggleQuality={() => {
                const nextQuality = !prefs.highQuality;
                updatePrefs({ highQuality: nextQuality });
                if (!nextQuality) {
                  stage.dismissLowFpsPrompt();
                }
              }}
              onSimulateContextLoss={() =>
                stage.handleSimulateContextLoss(setErrorToast)
              }
              onSwitchTo2D={stage.handleSwitchTo2D}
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
        onLeaveRoom={() => {
          setShowSettings(false);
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
        webglAvailable={stage.webglAvailable}
        use3DRenderer={stage.use3DRenderer}
        inspectCamera={stage.inspectCamera}
        showDirectionDebug={showDirectionDebug}
        isFullscreen={orientation.isFullscreenElement}
        canFullscreen={orientation.canRequestFullscreen}
        onClose={() => setShowSettings(false)}
        onOpenRules={() => setShowRulesModal(true)}
        onRematch={
          isHost && publicView.phase === "ROUND_OVER"
            ? onRequestRematch
            : undefined
        }
        onUpdatePrefs={updatePrefs}
        onSelectSkin={handleSelectSkinOnline}
        onToggleInspectCamera={stage.toggleInspectCamera}
        onToggleDirectionDebug={() => setShowDirectionDebug((d) => !d)}
        onChangeOrientation={
          orientation.canRequestOrientationLock
            ? (mode) => void orientation.applyOrientationPreference(mode)
            : undefined
        }
        onToggleFullscreen={() => void orientation.toggleFullscreen()}
      />

      {/* Shared Center Stage Overlays (Feed, Low-FPS, Orientation, Orbit Lock, Callouts, Suit Picker, Reactions) */}
      <ArenaCenterOverlays
        isIntroPlaying={false}
        isCompactLandscape={viewport.isCompactLandscape}
        isUltraCompactLandscape={viewport.isUltraCompactLandscape}
        reducedMotion={prefs.reducedMotion}
        showActivityFeed={prefs.showActivityFeed}
        activityEntries={presentation.activityEntries}
        publicView={publicView}
        players={rotatedPlayers}
        pendingBombCount={pendingBombCount}
        use3DRenderer={stage.use3DRenderer}
        highQuality={prefs.highQuality}
        showLowFpsPrompt={stage.showLowFpsPrompt}
        needsManualRotate={orientation.needsManualRotate}
        targetOrientation={orientation.targetOrientation}
        inspectCamera={stage.inspectCamera}
        showDirectionDebug={showDirectionDebug}
        callout={presentation.callout}
        canLocalChooseSuit={canLocalChooseSuit && isConnected}
        allowRankRequest={allowRankRequest}
        draftRequestSuit={draftRequestSuit}
        requestableHandCards={requestableHandCards}
        reactions={presentation.reactions}
        onEnableLowFx={() => {
          updatePrefs({ highQuality: false });
          stage.dismissLowFpsPrompt();
          presentation.showCallout({
            id: `low-fx-${Date.now()}`,
            title: "LOW-FX ENABLED",
            subtitle: "Switch back to High anytime in Settings",
            tone: "cyan",
            createdAtMs: performance.now()
          });
        }}
        onDismissLowFps={stage.dismissLowFpsPrompt}
        onSwitchOrientationAuto={() =>
          void orientation.applyOrientationPreference("AUTO")
        }
        onDismissRotatePrompt={orientation.dismissRotatePrompt}
        onLockCamera={stage.lockInspectCamera}
        onSelectDraftSuit={setDraftRequestSuit}
        onSubmitSuitRequest={handleChooseSuit}
      />

      <ArenaBottomConsole
        isIntroPlaying={false}
        reducedMotion={prefs.reducedMotion}
        localPlayer={localPlayer}
        isLocalTurn={isLocalTurn && isConnected}
        canLocalChooseSuit={canLocalChooseSuit && isConnected}
        canLocalDeclareNow={canLocalDeclareNow}
        remainingHandQualifiesKadi={remainingHandQualifiesKadi}
        declareKadiOnPlay={declareKadiOnPlay && remainingHandQualifiesKadi}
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
        onDraw={handleDrawCard}
        onPlaySelected={handlePlaySelected}
        onClearSelection={handleClearSelection}
        onCycleHandSort={handleCycleHandSort}
        onSendReaction={handleSendReaction}
        onToggleCard={handleToggleCard}
      />

      {/* Safe Exit / Step-Away Confirmation Modal (Zero compositor backdrop-blur tax) */}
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
            className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4"
          >
            <motion.div
              initial={prefs.reducedMotion ? false : { scale: 0.96, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={prefs.reducedMotion ? undefined : { scale: 0.97, y: 6 }}
              onClick={(e) => e.stopPropagation()}
              className="flex w-full max-w-sm flex-col gap-4 rounded-xl border border-rose-500/45 border-t-2 border-t-rose-400 bg-[#0B0E14] p-6 text-center text-xs shadow-2xl"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-rose-400/45 bg-rose-500/15 text-rose-300">
                <KadiExitIcon className="h-6 w-6" />
              </div>

              <div>
                <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.22em] text-rose-300">
                  TABLE {lobbyState.inviteCode}
                </p>
                <h2 className="mt-1 font-serif text-lg font-black text-white">
                  Leave Online Match?
                </h2>
                <p className="mt-1.5 text-neutral-400">
                  Step away to keep your seat and cards reserved for 60 seconds, or leave
                  permanently to return to the lobby.
                </p>
                {isHost && otherConnectedHumans && (
                  <p className="mt-2 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-[11px] font-semibold text-amber-200">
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
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/20 py-2.5 font-bold text-emerald-200 transition hover:bg-emerald-500/30"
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
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-500/55 bg-rose-600/80 py-2.5 font-black text-white transition hover:bg-rose-500"
                >
                  <KadiExitIcon className="h-4 w-4" />
                  Leave Table Permanently
                </button>

                <button
                  type="button"
                  onClick={() => setShowExitConfirm(false)}
                  className="w-full rounded-lg border border-white/15 bg-white/5 py-2.5 font-bold text-neutral-200 transition hover:border-[#E6C987] hover:text-white"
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

      <IOSFullscreenModal
        open={orientation.showIosFullscreenGuide}
        reducedMotion={prefs.reducedMotion}
        iosBrowser={orientation.iosBrowser}
        inviteCode={lobbyState.inviteCode}
        onClose={orientation.closeIosFullscreenGuide}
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