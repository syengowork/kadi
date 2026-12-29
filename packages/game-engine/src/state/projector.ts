import { computeHandFingerprint } from "../cards/helpers";
import { canArrangeAsWinningSequence } from "../rules/winning-hand";
import { getCurrentPlayer, getTopDiscard } from "../validation/move";
import type {
  InternalGameState,
  PrivatePlayerView,
  PublicGameView
} from "./types";

export function projectPublicView(state: InternalGameState): PublicGameView {
  const topDiscard = getTopDiscard(state);
  const currentPlayer = getCurrentPlayer(state);

  return {
    revision: state.revision,
    phase: state.phase,
    rules: state.rules,
    topDiscard,
    discardCount: state.discardPile.length,
    drawPileCount: state.drawPile.length,
    deckCycle: state.deckCycle,
    currentPlayerId: currentPlayer.id,
    direction: state.direction,
    activeSuit: state.activeSuit,
    activeCardRequest: state.activeCardRequest,
    openColor: state.openColor,
    pendingBomb: state.pendingBomb,
    pendingSuitChoice: state.pendingSuitChoice,
    pendingSuitChoicePlayerId: state.pendingSuitChoice?.playerId ?? null,
    winnerId: state.winnerId,
    endReason: state.endReason,
    players: state.players.map((player) => ({
      id: player.id,
      nickname: player.nickname,
      cardCount: player.hand.length,
      isConnected: player.isConnected,
      isCardless: player.isCardless,
      hasDeclaredKadi: player.hasDeclaredKadi,
      hasTakenTurn: player.hasTakenTurn
    }))
  };
}

export function canPlayerDeclareKadiNow(
  state: InternalGameState,
  playerId: string
): boolean {
  if (state.phase === "ROUND_OVER" || state.kadiWindow === null) {
    return false;
  }

  if (state.kadiWindow.playerId !== playerId) {
    return false;
  }

  const player = state.players.find((p) => p.id === playerId);
  if (player === undefined || player.isCardless || player.hasDeclaredKadi) {
    return false;
  }

  if (computeHandFingerprint(player.hand) !== state.kadiWindow.handFingerprint) {
    return false;
  }

  return canArrangeAsWinningSequence(player.hand, state.rules);
}

export function projectPrivateView(
  state: InternalGameState,
  playerId: string
): PrivatePlayerView {
  const player = state.players.find((p) => p.id === playerId);
  if (player === undefined) {
    throw new Error(`Cannot project private view for unknown player "${playerId}".`);
  }

  const canArrangeWinningHand =
    !player.isCardless && canArrangeAsWinningSequence(player.hand, state.rules);

  return {
    playerId: player.id,
    hand: player.hand,
    canDeclareKadiNow: canPlayerDeclareKadiNow(state, player.id),
    canArrangeWinningHand
  };
}