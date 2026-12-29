import {
  type GameAction,
  type InternalGameState,
  type RequestableRank,
  type Suit,
  SUITS,
  type WinBlockedReason,
  canArrangeAsWinningSequence,
  canPlayerDeclareKadiNow,
  findWinningArrangement,
  getCurrentPlayer,
  isAceCard,
  isBombCard,
  isJokerCard,
  isPlainCard,
  isQuestionCard,
  isRequestableRank,
  validatePlayMove
} from "@kadi/game-engine";

let botActionSeq = 1;
function nextBotActionId(prefix: string): string {
  botActionSeq += 1;
  return `bot-${prefix}-${botActionSeq}`;
}

function pickBestSuitAndRankForHand(
  state: InternalGameState,
  playerId: string,
  allowRankRequest: boolean
): { readonly suit: Suit; readonly rank: RequestableRank | null } {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    return { suit: "SPADES", rank: null };
  }

  if (allowRankRequest) {
    const winningPlain = player.hand.find(
      (c) => isPlainCard(c) && isRequestableRank(c.rank)
    );
    if (winningPlain && isPlainCard(winningPlain) && isRequestableRank(winningPlain.rank)) {
      return { suit: winningPlain.suit, rank: winningPlain.rank };
    }

    const anyRequestable = player.hand.find(
      (c) => !isJokerCard(c) && isRequestableRank(c.rank)
    );
    if (anyRequestable && !isJokerCard(anyRequestable) && isRequestableRank(anyRequestable.rank)) {
      return { suit: anyRequestable.suit, rank: anyRequestable.rank };
    }
  }

  const counts: Record<Suit, number> = {
    HEARTS: 0,
    DIAMONDS: 0,
    CLUBS: 0,
    SPADES: 0
  };
  for (const card of player.hand) {
    if (!isJokerCard(card)) {
      counts[card.suit] += 1;
    }
  }

  let best: Suit = "SPADES";
  let bestCount = -1;
  for (const suit of SUITS) {
    if (counts[suit] > bestCount) {
      best = suit;
      bestCount = counts[suit];
    }
  }

  return { suit: best, rank: null };
}

/**
 * Computes a 100% engine-validated tactical action for local AI opponents on `/table`.
 */
export function computeLocalBotAction(state: InternalGameState): GameAction | null {
  if (state.phase === "ROUND_OVER") {
    return null;
  }

  // 1. Open Kadi declaration window
  if (
    state.kadiWindow !== null &&
    state.kadiWindow.playerId !== "p1" &&
    canPlayerDeclareKadiNow(state, state.kadiWindow.playerId)
  ) {
    return {
      type: "DECLARE_KADI",
      actionId: nextBotActionId("kadi"),
      expectedRevision: state.revision,
      playerId: state.kadiWindow.playerId
    };
  }

  // 2. Suit / Double Request selection after Ace
  if (state.phase === "CHOOSING_SUIT" && state.pendingSuitChoice !== null) {
    const actorId = state.pendingSuitChoice.playerId;
    if (actorId === "p1") return null;

    const choice = pickBestSuitAndRankForHand(
      state,
      actorId,
      state.pendingSuitChoice.allowRankRequest
    );
    return {
      type: "CHOOSE_SUIT",
      actionId: nextBotActionId("suit"),
      expectedRevision: state.revision,
      playerId: actorId,
      suit: choice.suit,
      rank: choice.rank
    };
  }

  const current = getCurrentPlayer(state);
  if (current.id === "p1") {
    return null;
  }

  if (current.isCardless) {
    return {
      type: "DRAW_CARD",
      actionId: nextBotActionId("cardless-draw"),
      expectedRevision: state.revision,
      playerId: current.id
    };
  }

  // 3. Immediate winning move if already declared Kadi and no win gate blocks finishing
  if (current.hasDeclaredKadi) {
    const arrangement = findWinningArrangement(current.hand, state.rules);
    if (arrangement !== null) {
      const ids = arrangement.map((c) => c.id);
      const check = validatePlayMove(state, current, ids);
      if (check.ok && check.move.wouldWin) {
        return {
          type: "PLAY_CARDS",
          actionId: nextBotActionId("win"),
          expectedRevision: state.revision,
          playerId: current.id,
          cardIds: ids
        };
      }
    }
  }

  // 4. Generate & tactically score candidate sequences
  const candidates: Array<{
    cardIds: string[];
    score: number;
    declareKadi: boolean;
    winBlockedReason: WinBlockedReason | null;
    emptiesHand: boolean;
  }> = [];
  const seenKeys = new Set<string>();

  const evaluateCandidate = (cardIds: string[], bonus: number) => {
    const key = cardIds.join("|");
    if (seenKeys.has(key)) return;
    seenKeys.add(key);

    const res = validatePlayMove(state, current, cardIds);
    if (!res.ok) return;

    const {
      sequence,
      remainingHand,
      isBombBlock,
      bombRedirect,
      isRequestCounter,
      isJokerRequestDefense,
      wouldWin,
      winBlockedReason
    } = res.move;

    let score = bonus + cardIds.length * 10;
    if (wouldWin) {
      score += 250;
    } else if (remainingHand.length === 0) {
      score -= winBlockedReason !== null ? 65 : 42;
    }
    if (sequence.kind === "QUESTION_ANSWERED") score += 30;
    if (sequence.kind === "BOMB" && !isJokerRequestDefense) score += 22;
    if (sequence.kind === "JUMP" || sequence.kind === "KICKBACK") score += 16;
    if (sequence.kind === "QUESTION_UNANSWERED") score -= 18;
    if (sequence.kind === "ACE" && !isBombBlock && !isRequestCounter) score -= 4;
    if (isBombBlock) score += 38;
    if (bombRedirect !== null) score += 42;
    if (isRequestCounter) score += isJokerRequestDefense ? 30 : 34;

    const canKadiAfter =
      sequence.kind !== "QUESTION_UNANSWERED" &&
      remainingHand.length > 0 &&
      canArrangeAsWinningSequence(remainingHand, state.rules);

    if (canKadiAfter) {
      score += sequence.kind === "ACE" && sequence.acePower >= 2 ? 75 : 48;
    }

    candidates.push({
      cardIds,
      score,
      declareKadi: canKadiAfter,
      winBlockedReason,
      emptiesHand: remainingHand.length === 0
    });
  };

  for (const card of current.hand) {
    evaluateCandidate([card.id], 0);
  }

  const byRank = new Map<string, string[]>();
  for (const card of current.hand) {
    const list = byRank.get(card.rank) ?? [];
    list.push(card.id);
    byRank.set(card.rank, list);
  }
  for (const ids of byRank.values()) {
    if (ids.length >= 2) {
      for (let i = 0; i < ids.length; i += 1) {
        const reordered = [ids[i]!, ...ids.filter((_, idx) => idx !== i)];
        evaluateCandidate(reordered, 12);
      }
    }
  }

  const aces = current.hand.filter(isAceCard);
  if (state.rules.allowMultiAceCombos && aces.length >= 2) {
    evaluateCandidate(aces.slice(0, 2).map((c) => c.id), 14);
    if (aces.length >= 3) {
      evaluateCandidate(aces.slice(0, 3).map((c) => c.id), 20);
    }
  }

  if (state.rules.bombStacking === "CROSS_STACK") {
    const bombs = current.hand.filter(isBombCard);
    if (bombs.length >= 2) {
      for (let i = 0; i < bombs.length; i += 1) {
        const opener = bombs[i]!;
        const rest = bombs.filter((_, idx) => idx !== i);
        evaluateCandidate([opener.id, ...rest.map((c) => c.id)], 16);
      }
    }
  }

  const questions = current.hand.filter(isQuestionCard);
  const plains = current.hand.filter(isPlainCard);
  for (const q of questions) {
    for (const p of plains) {
      if (p.suit === q.suit) {
        evaluateCandidate([q.id, p.id], 18);
      }
    }
  }
  if (questions.length >= 2 && plains.length >= 1) {
    for (const opener of questions) {
      for (const closer of questions) {
        if (opener.id === closer.id) continue;
        const matchingAnswer = plains.find((p) => p.suit === closer.suit);
        if (matchingAnswer) {
          evaluateCandidate([opener.id, closer.id, matchingAnswer.id], 24);
        }
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0]!;

    // If the only legal play would dump a Kadi hand into cardless while a win gate is active,
    // prefer drawing 1 card when cards exist so the bot stays active on its next turn.
    const canDrawSafely =
      state.drawPile.length + Math.max(0, state.discardPile.length - 1) > 0;
    if (
      state.phase === "PLAYING" &&
      best.emptiesHand &&
      best.winBlockedReason !== null &&
      canDrawSafely
    ) {
      return {
        type: "DRAW_CARD",
        actionId: nextBotActionId("draw-wait-win-gate"),
        expectedRevision: state.revision,
        playerId: current.id
      };
    }

    return {
      type: "PLAY_CARDS",
      actionId: nextBotActionId("play"),
      expectedRevision: state.revision,
      playerId: current.id,
      cardIds: best.cardIds,
      declareKadi: best.declareKadi ? true : undefined
    };
  }

  return {
    type: "DRAW_CARD",
    actionId: nextBotActionId("draw"),
    expectedRevision: state.revision,
    playerId: current.id
  };
}