import type { EngineErrorCode, ProcessedAction } from "../actions/types";
import type {
  BombRank,
  Card,
  JokerColor,
  RequestableRank,
  Suit
} from "../cards/types";
import type { DomainEvent, SuitChangeReason } from "../events/types";
import type { RulesConfig } from "../rules/config";
import type { PrngState } from "./prng";

export type GamePhase =
  | "PLAYING"
  | "AWAITING_BOMB_RESPONSE"
  | "CHOOSING_SUIT"
  | "ROUND_OVER";

export type TurnDirection = 1 | -1;

export type RoundEndReason = "WIN" | "STALLED";

export interface PendingBomb {
  readonly drawCount: number;
  readonly lastRank: BombRank;
  readonly sourcePlayerId: string;
}

export interface PendingSuitChoice {
  readonly playerId: string;
  readonly reason: SuitChangeReason;
  readonly allowRankRequest: boolean;
  readonly afterSelection: "ADVANCE_TURN";
}

export interface ActiveCardRequest {
  readonly kind: "SUIT_AND_RANK";
  readonly suit: Suit;
  readonly rank: RequestableRank;
  readonly sourcePlayerId: string;
}

export interface KadiDeclarationWindow {
  readonly playerId: string;
  readonly openedAtRevision: number;
  readonly handFingerprint: string;
}

export interface PlayerState {
  readonly id: string;
  readonly nickname: string;
  readonly hand: readonly Card[];
  readonly isConnected: boolean;
  readonly isCardless: boolean;
  readonly hasDeclaredKadi: boolean;
  /** True once the player has played or drawn at least once in the current round. */
  readonly hasTakenTurn: boolean;
}

export interface InternalGameState {
  readonly revision: number;
  readonly prng: PrngState;
  readonly processedActions: readonly ProcessedAction[];
  readonly phase: GamePhase;
  readonly rules: RulesConfig;

  readonly drawPile: readonly Card[];
  readonly discardPile: readonly Card[];
  /** Starts at 1 and increments each time played cards beneath topDiscard are recycled. */
  readonly deckCycle: number;
  readonly players: readonly PlayerState[];

  readonly currentPlayerIndex: number;
  readonly direction: TurnDirection;
  readonly activeSuit: Suit;
  readonly activeCardRequest: ActiveCardRequest | null;
  readonly openColor: JokerColor | null;
  readonly pendingBomb: PendingBomb | null;
  readonly pendingSuitChoice: PendingSuitChoice | null;
  readonly kadiWindow: KadiDeclarationWindow | null;

  readonly consecutiveForcedPasses: number;
  readonly winnerId: string | null;
  readonly endReason: RoundEndReason | null;
}

export interface PublicPlayerView {
  readonly id: string;
  readonly nickname: string;
  readonly cardCount: number;
  readonly isConnected: boolean;
  readonly isCardless: boolean;
  readonly hasDeclaredKadi: boolean;
  /** True once the player has played or drawn at least once in the current round. */
  readonly hasTakenTurn: boolean;
}

export interface PublicGameView {
  readonly revision: number;
  readonly phase: GamePhase;
  readonly rules: RulesConfig;
  readonly topDiscard: Card;
  readonly discardCount: number;
  readonly drawPileCount: number;
  readonly deckCycle: number;
  readonly currentPlayerId: string;
  readonly direction: TurnDirection;
  readonly activeSuit: Suit;
  readonly activeCardRequest: ActiveCardRequest | null;
  readonly openColor: JokerColor | null;
  readonly pendingBomb: PendingBomb | null;
  readonly pendingSuitChoice: PendingSuitChoice | null;
  readonly pendingSuitChoicePlayerId: string | null;
  readonly winnerId: string | null;
  readonly endReason: RoundEndReason | null;
  readonly players: readonly PublicPlayerView[];
}

export interface PrivatePlayerView {
  readonly playerId: string;
  readonly hand: readonly Card[];
  readonly canDeclareKadiNow: boolean;
  readonly canArrangeWinningHand: boolean;
}

export interface EngineSuccessResult {
  readonly ok: true;
  readonly state: InternalGameState;
  readonly events: readonly DomainEvent[];
  readonly committedRevision: number;
  readonly idempotentReplay: boolean;
}

export interface EngineErrorResult {
  readonly ok: false;
  readonly code: EngineErrorCode;
  readonly message: string;
  readonly idempotentReplay: boolean;
}

export type EngineResult = EngineSuccessResult | EngineErrorResult;