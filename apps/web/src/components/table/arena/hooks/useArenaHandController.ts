"use client";

import {
  type Card,
  type GamePhase,
  type InternalGameState,
  type PlayerState,
  type PublicGameView,
  type RequestableRank,
  type Suit,
  canArrangeAsWinningSequence,
  isJokerCard,
  isRequestableRank,
  validatePlayMove
} from "@kadi/game-engine";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { audioDirector } from "@/lib/audio-director";
import { type HandSortMode, sortPlayerHand } from "@/lib/hand-sort";

export interface UseArenaHandControllerParams {
  readonly validationState: InternalGameState | null;
  readonly localPlayer: PlayerState | null;
  readonly localHand: readonly Card[];
  readonly publicView: PublicGameView | null;
  readonly isLocalTurn: boolean;
  readonly canLocalChooseSuit: boolean;
  readonly handSortMode: HandSortMode;
  readonly suitSymbol: string;
}

/**
 * Shared local hand interaction hook: card selection, live move validation,
 * playable card highlights, sorting, Kadi eligibility, draw hints, and
 * app-resume accidental-tap protection.
 */
export function useArenaHandController({
  validationState,
  localPlayer,
  localHand,
  publicView,
  isLocalTurn,
  canLocalChooseSuit,
  handSortMode,
  suitSymbol
}: UseArenaHandControllerParams) {
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [declareKadiOnPlay, setDeclareKadiOnPlay] = useState<boolean>(false);
  const [draftRequestSuit, setDraftRequestSuit] = useState<Suit>("SPADES");
  const [errorToast, setErrorToast] = useState<string | null>(null);

  const lastDrawTapRef = useRef<number>(0);
  const resumeGuardUntilRef = useRef<number>(0);

  // Guard against accidental play/draw on the first touch when returning from WhatsApp/calls
  useEffect(() => {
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

  const liveValidation = useMemo(() => {
    if (
      validationState === null ||
      localPlayer === null ||
      selectedCardIds.length === 0
    ) {
      return null;
    }
    return validatePlayMove(validationState, localPlayer, selectedCardIds);
  }, [validationState, localPlayer, selectedCardIds]);

  const remainingHandQualifiesKadi = useMemo(() => {
    if (validationState === null || !liveValidation || !liveValidation.ok) {
      return false;
    }
    const { sequence, remainingHand } = liveValidation.move;
    if (sequence.kind === "QUESTION_UNANSWERED" || remainingHand.length === 0) {
      return false;
    }
    return canArrangeAsWinningSequence(remainingHand, validationState.rules);
  }, [validationState, liveValidation]);

  const playableCardIds = useMemo<ReadonlySet<string> | undefined>(() => {
    if (
      validationState === null ||
      localPlayer === null ||
      !isLocalTurn ||
      validationState.phase === "CHOOSING_SUIT"
    ) {
      return undefined;
    }
    const set = new Set<string>();
    for (const card of localPlayer.hand) {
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
  }, [validationState, isLocalTurn, localPlayer, selectedCardIds]);

  const sortedLocalHand = useMemo(() => {
    if (localHand.length === 0) return [];
    return sortPlayerHand(localHand, handSortMode, playableCardIds);
  }, [localHand, handSortMode, playableCardIds]);

  const pendingBombCount = publicView?.pendingBomb?.drawCount ?? 0;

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
        return `No ${publicView.activeCardRequest.rank}${suitSymbol} or Ace/Joker — tap Draw`;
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
    suitSymbol
  ]);

  const toggleCard = useCallback((cardId: string) => {
    audioDirector.unlock();
    audioDirector.play("card-flick");
    setSelectedCardIds((prev) =>
      prev.includes(cardId)
        ? prev.filter((id) => id !== cardId)
        : [...prev, cardId]
    );
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedCardIds([]);
  }, []);

  const toggleDeclareKadiOnPlay = useCallback(() => {
    setDeclareKadiOnPlay((v) => !v);
  }, []);

  const isResumeGuarded = useCallback(() => {
    return performance.now() < resumeGuardUntilRef.current;
  }, []);

  const claimDrawTap = useCallback((): boolean => {
    const now = performance.now();
    if (now < resumeGuardUntilRef.current) return false;
    if (now - lastDrawTapRef.current < 260) return false;
    lastDrawTapRef.current = now;
    return true;
  }, []);

  const onLocalActionCommitted = useCallback(
    (nextPhase: GamePhase, nextActiveSuit: Suit) => {
      setSelectedCardIds([]);
      setDeclareKadiOnPlay(false);
      if (nextPhase === "CHOOSING_SUIT") {
        setDraftRequestSuit(nextActiveSuit);
      }
    },
    []
  );

  const resetHandState = useCallback(() => {
    setSelectedCardIds([]);
    setDeclareKadiOnPlay(false);
    setErrorToast(null);
  }, []);

  return {
    selectedCardIds,
    declareKadiOnPlay,
    draftRequestSuit,
    errorToast,
    requestableHandCards,
    liveValidation,
    remainingHandQualifiesKadi,
    playableCardIds,
    sortedLocalHand,
    mustDrawHint,
    setDraftRequestSuit,
    setErrorToast,
    toggleCard,
    clearSelection,
    toggleDeclareKadiOnPlay,
    isResumeGuarded,
    claimDrawTap,
    onLocalActionCommitted,
    resetHandState
  };
}