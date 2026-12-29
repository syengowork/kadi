"use client";

import {
  type GameAction,
  type GameModePresetId,
  type RequestableRank,
  type RulesConfig,
  type StartingPlayerPolicy,
  type Suit,
  canPlayerDeclareKadiNow,
  getTopDiscard
} from "@kadi/game-engine";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import { preloadCharacterModels } from "@/components/characters/OpponentCharacter3D";
import { resolveSeatSkins } from "@/components/characters/character-skins";
import { PerfStatsHUD } from "@/components/three/PerformanceMonitor3D";
import { useArenaFovGestures } from "@/hooks/useArenaFovGestures";
import { useArenaKeyboard } from "@/hooks/useArenaKeyboard";
import { useArenaPreferences } from "@/hooks/useArenaPreferences";
import { useArenaViewport } from "@/hooks/useArenaViewport";
import { useMatchIntro } from "@/hooks/useMatchIntro";
import { useMobileOrientation } from "@/hooks/useMobileOrientation";
import { audioDirector } from "@/lib/audio-director";
import {
  preloadCardTextures,
  warmCardHttpCache
} from "@/lib/card-texture-cache";
import { HAND_SORT_ORDER } from "@/lib/hand-sort";
import { ArenaCenterOverlays } from "./arena/components/ArenaCenterOverlays";
import { ArenaSetupBackdrop } from "./arena/components/ArenaSetupBackdrop";
import { useArenaHandController } from "./arena/hooks/useArenaHandController";
import { useArenaPresentation } from "./arena/hooks/useArenaPresentation";
import { useArenaStageLifecycle } from "./arena/hooks/useArenaStageLifecycle";
import { useLocalBotTurns } from "./arena/hooks/useLocalBotTurns";
import {
  LOCAL_PLAYER_ID,
  useLocalKadiMatch
} from "./arena/hooks/useLocalKadiMatch";
import { useMatchTrace } from "./arena/hooks/useMatchTrace";
import { usePageVisibility } from "./arena/hooks/usePageVisibility";
import { ArenaBottomConsole } from "./ArenaBottomConsole";
import { ArenaSettingsDrawer } from "./ArenaSettingsDrawer";
import { ArenaStageLayer } from "./ArenaStageLayer";
import { ArenaTopHud } from "./ArenaTopHud";
import { DynamicRulesModal } from "./DynamicRulesModal";
import { IOSFullscreenModal } from "./IOSFullscreenModal";
import { MatchIntroOverlay } from "./MatchIntroOverlay";
import {
  type ArenaPlayerCount,
  type IntroSpeedSetting,
  PreMatchSetupModal
} from "./PreMatchSetupModal";
import { RoundOverModal } from "./RoundOverModal";

const EMPTY_HAND = [] as const;

export function KadiArena() {
  const { prefs, updatePrefs } = useArenaPreferences();
  const viewport = useArenaViewport();
  const isPageVisible = usePageVisibility();

  const [showDirectionDebug, setShowDirectionDebug] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);

  const arenaRootRef = useRef<HTMLDivElement | null>(null);

  const match = useLocalKadiMatch({ initialPreset: prefs.preset });
  const trace = useMatchTrace();
  const stage = useArenaStageLifecycle({
    renderMode: prefs.renderMode,
    onChangeRenderMode: useCallback(
      (renderMode) => updatePrefs({ renderMode }),
      [updatePrefs]
    )
  });

  // Match intro phase drives presentation pruning & bot/FOV gating
  const presentationRef = useRef<{
    readonly markIntroFinished: () => void;
    readonly spawnShuffleWave: Parameters<typeof useMatchIntro>[0]["onSpawnShuffleWave"];
    readonly setDealFlights: Parameters<typeof useMatchIntro>[0]["onSetDealFlights"];
  } | null>(null);

  const handleIntroComplete = useCallback(() => {
    match.markRoundStarted();
    presentationRef.current?.markIntroFinished();
  }, [match]);

  const handleSpawnShuffleWave = useCallback<
    Parameters<typeof useMatchIntro>[0]["onSpawnShuffleWave"]
  >((wave) => {
    presentationRef.current?.spawnShuffleWave(wave);
  }, []);

  const handleSetDealFlights = useCallback<
    Parameters<typeof useMatchIntro>[0]["onSetDealFlights"]
  >((cues) => {
    presentationRef.current?.setDealFlights(cues);
  }, []);

  const intro = useMatchIntro({
    reducedMotion: prefs.reducedMotion,
    onSpawnShuffleWave: handleSpawnShuffleWave,
    onSetDealFlights: handleSetDealFlights,
    onIntroComplete: handleIntroComplete
  });

  const isSetupOpen = !match.hasActiveMatch;
  const isIntroPlaying = match.hasActiveMatch && intro.introPhase !== "ACTIVE";

  const presentation = useArenaPresentation({
    reducedMotion: prefs.reducedMotion,
    isIntroActive: isIntroPlaying
  });

  useEffect(() => {
    presentationRef.current = {
      markIntroFinished: presentation.markIntroFinished,
      spawnShuffleWave: presentation.spawnShuffleWave,
      setDealFlights: presentation.setDealFlights
    };
  }, [
    presentation.markIntroFinished,
    presentation.setDealFlights,
    presentation.spawnShuffleWave
  ]);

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

  // Defer HTTP card warming and 3D character GLB loading until a match starts
  useEffect(() => {
    if (!match.hasActiveMatch) return;
    warmCardHttpCache();
    if (stage.use3DRenderer) {
      preloadCharacterModels();
    }
  }, [match.hasActiveMatch, stage.use3DRenderer]);

  useEffect(() => {
    if (
      stage.use3DRenderer &&
      match.gameState !== null &&
      match.localPrivate !== null
    ) {
      preloadCardTextures([
        ...match.gameState.discardPile.slice(-5),
        ...match.localPrivate.hand
      ]);
    }
  }, [match.gameState, match.localPrivate, stage.use3DRenderer]);

  useArenaFovGestures({
    containerRef: arenaRootRef,
    enabled:
      stage.use3DRenderer &&
      match.hasActiveMatch &&
      intro.introPhase === "ACTIVE" &&
      !showSettings &&
      !showRulesModal &&
      !orientation.showIosFullscreenGuide,
    currentFov: prefs.targetFov,
    onChangeFov: (nextFov) => updatePrefs({ targetFov: nextFov })
  });

  const playerSkins = useMemo(
    () =>
      resolveSeatSkins(
        match.scenePlayers.map((p) => p.id),
        LOCAL_PLAYER_ID,
        prefs.localSkinId
      ),
    [match.scenePlayers, prefs.localSkinId]
  );

  const isLocalTurn =
    match.gameState !== null &&
    !isIntroPlaying &&
    match.gameState.phase !== "ROUND_OVER" &&
    match.currentPlayer?.id === LOCAL_PLAYER_ID;
  const canLocalChooseSuit =
    match.gameState !== null &&
    !isIntroPlaying &&
    match.gameState.phase === "CHOOSING_SUIT" &&
    match.gameState.pendingSuitChoice?.playerId === LOCAL_PLAYER_ID;
  const allowRankRequest =
    canLocalChooseSuit &&
    match.gameState?.pendingSuitChoice?.allowRankRequest === true;
  const canLocalDeclareNow =
    match.gameState !== null &&
    !isIntroPlaying &&
    canPlayerDeclareKadiNow(match.gameState, LOCAL_PLAYER_ID);

  const activeSuitDisplay =
    match.publicView?.activeCardRequest?.suit ??
    match.publicView?.activeSuit ??
    "SPADES";
  const suitTheme = SUIT_THEMES[activeSuitDisplay];
  const pendingBombCount = match.publicView?.pendingBomb?.drawCount ?? 0;
  const accentColor =
    pendingBombCount > 0
      ? "#FF3B6B"
      : match.publicView?.activeCardRequest != null
        ? "#F5C451"
        : match.publicView?.openColor === "RED"
          ? "#FF4D8D"
          : match.publicView?.openColor === "BLACK"
            ? "#38BDF8"
            : suitTheme.accent;

  const hand = useArenaHandController({
    validationState: match.gameState,
    localPlayer: match.localPlayer,
    localHand: match.localPrivate?.hand ?? EMPTY_HAND,
    publicView: match.publicView,
    isLocalTurn,
    canLocalChooseSuit,
    handSortMode: prefs.handSortMode,
    suitSymbol: suitTheme.symbol
  });

  const handleCommitAction = useCallback(
    (action: GameAction) => {
      const result = match.commitAction(action);
      if (result === null) return;

      if (!result.ok) {
        if (action.playerId === LOCAL_PLAYER_ID) {
          audioDirector.play("error");
          hand.setErrorToast(result.message);
        }
        return;
      }

      hand.setErrorToast(null);

      if (!result.idempotentReplay) {
        trace.recordEntry({
          action,
          committedRevision: result.committedRevision,
          events: result.events,
          randomRolls: result.randomRolls
        });
      }

      if (action.playerId === LOCAL_PLAYER_ID) {
        hand.onLocalActionCommitted(result.state.phase, result.state.activeSuit);
      }

      if (result.state.phase === "ROUND_OVER") {
        setShowSettings(false);
      }

      presentation.presentEvents({
        events: result.events,
        playerIdToIndex: match.playerMaps.idToIndex,
        playerIdToName: match.playerMaps.idToName,
        localPlayerId: LOCAL_PLAYER_ID,
        totalPlayers: result.state.players.length,
        activeSuit: result.state.activeSuit,
        use3DRenderer: stage.use3DRenderer,
        nowMs: result.nowMs
      });
    },
    [hand, match, presentation, stage.use3DRenderer, trace]
  );

  useLocalBotTurns({
    isPageVisible,
    gameState: match.gameState,
    isIntroActive: isIntroPlaying,
    paused: stage.use3DRenderer && stage.webglLost,
    presentationBusyUntilRef: presentation.presentationBusyUntilRef,
    onCommitAction: handleCommitAction
  });

  const startFreshMatch = useCallback(
    (
      nextCount: ArenaPlayerCount = prefs.playerCount,
      nextRules: RulesConfig = match.rules,
      nextPolicy: StartingPlayerPolicy = prefs.startingPolicy,
      nextIntroSpeed: IntroSpeedSetting = prefs.introSpeed
    ) => {
      audioDirector.unlock();
      presentation.resetPresentation();
      hand.resetHandState();
      stage.resetForNewMatch();
      setShowSettings(false);

      const freshGame = match.startRound({
        playerCount: nextCount,
        nextRules,
        startingPolicy: nextPolicy
      });
      trace.initTrace(freshGame);

      intro.beginIntro({
        startingPlayerIndex: freshGame.currentPlayerIndex,
        playerCount: freshGame.players.length,
        initialHandSize: freshGame.rules.initialHandSize,
        openingCard: getTopDiscard(freshGame),
        speed: nextIntroSpeed
      });
    },
    [
      hand,
      intro,
      match,
      prefs.introSpeed,
      prefs.playerCount,
      prefs.startingPolicy,
      presentation,
      stage,
      trace
    ]
  );

  const handleReturnToSetup = useCallback(() => {
    intro.resetIntro();
    presentation.resetPresentation();
    hand.resetHandState();
    stage.resetForSetup();
    trace.clearTrace();
    match.clearMatch();
    setShowSettings(false);
  }, [hand, intro, match, presentation, stage, trace]);

  const handlePlaySelected = useCallback(() => {
    if (hand.isResumeGuarded()) return;
    if (
      match.gameState === null ||
      !isLocalTurn ||
      canLocalChooseSuit ||
      hand.selectedCardIds.length === 0
    ) {
      return;
    }
    audioDirector.unlock();
    handleCommitAction({
      type: "PLAY_CARDS",
      actionId: match.nextLocalActionId("play"),
      expectedRevision: match.gameState.revision,
      playerId: LOCAL_PLAYER_ID,
      cardIds: hand.selectedCardIds,
      declareKadi:
        hand.declareKadiOnPlay && hand.remainingHandQualifiesKadi
          ? true
          : undefined
    });
  }, [canLocalChooseSuit, hand, handleCommitAction, isLocalTurn, match]);

  const handleDraw = useCallback(() => {
    if (match.gameState === null || !isLocalTurn || canLocalChooseSuit) return;
    if (!hand.claimDrawTap()) return;
    audioDirector.unlock();
    handleCommitAction({
      type: "DRAW_CARD",
      actionId: match.nextLocalActionId("draw"),
      expectedRevision: match.gameState.revision,
      playerId: LOCAL_PLAYER_ID
    });
  }, [canLocalChooseSuit, hand, handleCommitAction, isLocalTurn, match]);

  const handleSubmitRequest = useCallback(
    (suit: Suit, rank: RequestableRank | null = null) => {
      if (match.gameState === null || !canLocalChooseSuit) return;
      audioDirector.unlock();
      handleCommitAction({
        type: "CHOOSE_SUIT",
        actionId: match.nextLocalActionId("suit"),
        expectedRevision: match.gameState.revision,
        playerId: LOCAL_PLAYER_ID,
        suit,
        rank
      });
    },
    [canLocalChooseSuit, handleCommitAction, match]
  );

  const handleSelect3DTotem = useCallback(
    (suit: Suit) => {
      if (allowRankRequest) {
        audioDirector.unlock();
        audioDirector.play("card-flick");
        hand.setDraftRequestSuit(suit);
      } else {
        handleSubmitRequest(suit, null);
      }
    },
    [allowRankRequest, hand, handleSubmitRequest]
  );

  const handleDeclareKadi = useCallback(() => {
    if (match.gameState === null) return;
    audioDirector.unlock();
    handleCommitAction({
      type: "DECLARE_KADI",
      actionId: match.nextLocalActionId("kadi"),
      expectedRevision: match.gameState.revision,
      playerId: LOCAL_PLAYER_ID
    });
  }, [handleCommitAction, match]);

  const handleCycleHandSort = useCallback(() => {
    audioDirector.unlock();
    audioDirector.play("card-flick");
    const idx = HAND_SORT_ORDER.indexOf(prefs.handSortMode);
    updatePrefs({
      handSortMode: HAND_SORT_ORDER[(idx + 1) % HAND_SORT_ORDER.length]!
    });
  }, [prefs.handSortMode, updatePrefs]);

  useArenaKeyboard({
    isSetupOpen: isSetupOpen || orientation.showIosFullscreenGuide,
    isIntroPlaying,
    isLocalTurn,
    canLocalChooseSuit,
    canLocalDeclareNow,
    canPlaySelected:
      hand.selectedCardIds.length > 0 && hand.liveValidation?.ok === true,
    hasSelectedCards: hand.selectedCardIds.length > 0,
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
    onSkipIntro: intro.skipIntro,
    onClearSelection: hand.clearSelection,
    onPlaySelected: handlePlaySelected,
    onDraw: handleDraw,
    onDeclareKadi: handleDeclareKadi,
    onCycleHandSort: handleCycleHandSort
  });

  const handleApplyPreset = (
    presetId: GameModePresetId,
    startIfActive = true
  ) => {
    const nextRules = match.selectPreset(presetId);
    updatePrefs({ preset: presetId });
    if (startIfActive && match.hasActiveMatch) {
      startFreshMatch(prefs.playerCount, nextRules);
    }
  };

  const handleUpdateCustomRule = (
    patch: Partial<RulesConfig>,
    startIfActive = true
  ) => {
    const nextRules = match.patchCustomRules(patch);
    if (startIfActive && match.hasActiveMatch) {
      startFreshMatch(prefs.playerCount, nextRules);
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

  const handleOpenInstallGuide = useCallback(() => {
    setShowSettings(false);
    orientation.openIosFullscreenGuide();
  }, [orientation]);

  const visualActivePlayerId =
    match.gameState === null
      ? ""
      : intro.introPhase === "REVEALING_FIRST"
        ? (match.scenePlayers[intro.spotlightIndex]?.id ?? "")
        : intro.introPhase === "SHUFFLING"
          ? ""
          : (match.publicView?.currentPlayerId ?? "");

  const visibleTableDiscards =
    match.gameState === null ||
    intro.introPhase === "SHUFFLING" ||
    intro.introPhase === "REVEALING_FIRST"
      ? []
      : match.gameState.discardPile;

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
          players={match.scenePlayers}
          playerSkins={playerSkins}
          characterCues={presentation.cuesByPlayer}
          localPlayerId={LOCAL_PLAYER_ID}
          visualActivePlayerId={visualActivePlayerId}
          winnerId={match.publicView?.winnerId ?? null}
          phase={match.publicView?.phase ?? "PLAYING"}
          discardCards={visibleTableDiscards}
          drawPileCount={match.publicView?.drawPileCount ?? 54}
          deckCycle={match.publicView?.deckCycle ?? 1}
          activeSuit={match.publicView?.activeSuit ?? "SPADES"}
          direction={match.publicView?.direction ?? 1}
          pendingBomb={match.publicView?.pendingBomb ?? null}
          activeCardRequest={match.publicView?.activeCardRequest ?? null}
          openColor={match.publicView?.openColor ?? null}
          choosingSuit={match.gameState?.phase === "CHOOSING_SUIT"}
          hideOpponentHands={intro.introPhase !== "ACTIVE"}
          isLocalTurn={isLocalTurn}
          canLocalSelectSuit={canLocalChooseSuit}
          flyingCards={presentation.flyingCards}
          shockwaves={presentation.shockwaves}
          onDrawClick={isLocalTurn && !canLocalChooseSuit ? handleDraw : undefined}
          onSelectSuit={handleSelect3DTotem}
          onContextLost={stage.handleWebGLContextLost}
          onContextRestored={stage.handleWebGLContextRestored}
          onStatsUpdate={stage.setPerfStats}
          onAutoDowngradeQuality={stage.handleLowFpsDetected}
          onRetry3D={stage.handleRetry3DEngine}
          onRestore3D={stage.handleRestoreOrRemount3D}
          onSwitchTo2D={stage.handleSwitchTo2D}
        />
      )}

      {/* PRE-MATCH SOLO LOUNGE */}
      {isSetupOpen && (
        <PreMatchSetupModal
          playerCount={prefs.playerCount}
          activePreset={match.activePreset}
          rules={match.rules}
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
          onChangeStartingPolicy={(policy) =>
            updatePrefs({ startingPolicy: policy })
          }
          onChangeIntroSpeed={(speed) => updatePrefs({ introSpeed: speed })}
          onToggleMute={handleToggleMute}
          onChangeVolume={(v) => updatePrefs({ volume: v })}
          onOpenRules={() => setShowRulesModal(true)}
          onDealMatch={() => startFreshMatch()}
        />
      )}

      {/* OPENING CEREMONY */}
      {match.gameState !== null && intro.introMeta !== null && (
        <MatchIntroOverlay
          phase={intro.introPhase}
          modeLabel={match.modeLabel}
          initialHandSize={intro.introMeta.initialHandSize}
          players={match.scenePlayers}
          playerSkins={playerSkins}
          localPlayerId={LOCAL_PLAYER_ID}
          spotlightIndex={intro.spotlightIndex}
          firstPlayerLocked={intro.firstPlayerLocked}
          startingPlayerIndex={intro.introMeta.startingPlayerIndex}
          openingCard={intro.introMeta.openingCard}
          reducedMotion={prefs.reducedMotion}
          onSkip={intro.skipIntro}
          onSkipFutureIntros={() => {
            updatePrefs({ introSpeed: "SKIP" });
            intro.skipIntro();
          }}
        />
      )}

      {/* LAYER 2: MINIMALIST MATCH HUD, SHARED CENTER STAGE & PLAYER HAND */}
      {match.gameState !== null &&
        match.publicView !== null &&
        match.localPrivate !== null &&
        match.localPlayer !== null &&
        match.topDiscard !== null && (
          <>
            <ArenaTopHud
              players={match.scenePlayers}
              localPlayerId={LOCAL_PLAYER_ID}
              publicView={match.publicView}
              topDiscard={match.topDiscard}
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
                stage.use3DRenderer && prefs.showPerfMonitor && !showSettings ? (
                  <PerfStatsHUD
                    stats={stage.perfStats}
                    highQuality={prefs.highQuality}
                    activeAnimations={
                      presentation.flyingCards.length +
                      presentation.shockwaves.length
                    }
                    onToggleQuality={() => {
                      const nextQuality = !prefs.highQuality;
                      updatePrefs({ highQuality: nextQuality });
                      if (!nextQuality) {
                        stage.dismissLowFpsPrompt();
                      }
                    }}
                    onSimulateContextLoss={() =>
                      stage.handleSimulateContextLoss(hand.setErrorToast)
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
            />

            <ArenaSettingsDrawer
              open={showSettings}
              prefs={prefs}
              activePreset={match.activePreset}
              rules={match.rules}
              webglAvailable={stage.webglAvailable}
              use3DRenderer={stage.use3DRenderer}
              inspectCamera={stage.inspectCamera}
              showDirectionDebug={showDirectionDebug}
              isFullscreen={orientation.isFullscreenElement}
              canFullscreen={orientation.canRequestFullscreen}
              traceMeta={trace.traceMeta}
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
                startFreshMatch(n, match.rules);
              }}
              onPatchRules={(patch) => handleUpdateCustomRule(patch, true)}
              onToggleInspectCamera={stage.toggleInspectCamera}
              onToggleDirectionDebug={() => setShowDirectionDebug((d) => !d)}
              onChangeOrientation={
                orientation.canRequestOrientationLock
                  ? (mode) => void orientation.applyOrientationPreference(mode)
                  : undefined
              }
              onToggleFullscreen={() => void orientation.toggleFullscreen()}
              onVerifyTrace={trace.verifyTrace}
              onCopyTrace={() => void trace.copyTrace(hand.setErrorToast)}
              onDownloadTrace={trace.downloadTrace}
            />

            <ArenaCenterOverlays
              isIntroPlaying={isIntroPlaying}
              isCompactLandscape={viewport.isCompactLandscape}
              isUltraCompactLandscape={viewport.isUltraCompactLandscape}
              reducedMotion={prefs.reducedMotion}
              showActivityFeed={prefs.showActivityFeed}
              activityEntries={presentation.activityEntries}
              publicView={match.publicView}
              players={match.scenePlayers}
              pendingBombCount={pendingBombCount}
              use3DRenderer={stage.use3DRenderer}
              highQuality={prefs.highQuality}
              showLowFpsPrompt={stage.showLowFpsPrompt}
              needsManualRotate={orientation.needsManualRotate}
              targetOrientation={orientation.targetOrientation}
              inspectCamera={stage.inspectCamera}
              showDirectionDebug={showDirectionDebug}
              callout={presentation.callout}
              canLocalChooseSuit={canLocalChooseSuit}
              allowRankRequest={allowRankRequest}
              draftRequestSuit={hand.draftRequestSuit}
              requestableHandCards={hand.requestableHandCards}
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
              onSelectDraftSuit={hand.setDraftRequestSuit}
              onSubmitSuitRequest={handleSubmitRequest}
            />

            <ArenaBottomConsole
              isIntroPlaying={isIntroPlaying}
              reducedMotion={prefs.reducedMotion}
              localPlayer={match.localPlayer}
              isLocalTurn={isLocalTurn}
              canLocalChooseSuit={canLocalChooseSuit}
              canLocalDeclareNow={canLocalDeclareNow}
              remainingHandQualifiesKadi={hand.remainingHandQualifiesKadi}
              declareKadiOnPlay={hand.declareKadiOnPlay}
              pendingBombCount={pendingBombCount}
              activeCardRequest={match.publicView.activeCardRequest}
              sortedLocalHand={hand.sortedLocalHand}
              selectedCardIds={hand.selectedCardIds}
              playableCardIds={hand.playableCardIds}
              liveValidation={hand.liveValidation}
              errorToast={hand.errorToast}
              mustDrawHint={hand.mustDrawHint}
              handSortMode={prefs.handSortMode}
              onDeclareKadi={handleDeclareKadi}
              onToggleDeclareKadiOnPlay={hand.toggleDeclareKadiOnPlay}
              onDraw={handleDraw}
              onPlaySelected={handlePlaySelected}
              onClearSelection={hand.clearSelection}
              onCycleHandSort={handleCycleHandSort}
              onSendReaction={(emoji) => {
                audioDirector.unlock();
                audioDirector.play("card-flick");
                presentation.pushReactionBubble(
                  LOCAL_PLAYER_ID,
                  match.playerMaps.idToName.get(LOCAL_PLAYER_ID) ?? "You",
                  emoji
                );
              }}
              onToggleCard={hand.toggleCard}
            />

            <RoundOverModal
              open={match.gameState.phase === "ROUND_OVER"}
              endReason={match.gameState.endReason}
              winnerId={match.gameState.winnerId}
              winnerName={
                match.gameState.winnerId !== null
                  ? (match.playerMaps.idToName.get(match.gameState.winnerId) ??
                    match.gameState.winnerId)
                  : null
              }
              localPlayerId={LOCAL_PLAYER_ID}
              roundDurationSec={match.roundDurationSec}
              turnCount={match.gameState.revision}
              players={match.publicView.players}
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
        modeLabel={match.modeLabel}
        rules={match.rules}
        reducedMotion={prefs.reducedMotion}
        onClose={() => setShowRulesModal(false)}
      />
    </div>
  );
}