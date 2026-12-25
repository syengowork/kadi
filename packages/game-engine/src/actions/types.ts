import type { RequestableRank, Suit } from "../cards/types";
import type { DomainEvent } from "../events/types";

export interface ActionEnvelope {
  readonly actionId: string;
  readonly expectedRevision: number;
  readonly playerId: string;
}

export interface PlayCardsAction extends ActionEnvelope {
  readonly type: "PLAY_CARDS";
  readonly cardIds: readonly string[];
  /** Optional atomic "Play & Niko Kadi" evaluated against the remaining hand after the play. */
  readonly declareKadi?: boolean;
}

export interface DrawCardAction extends ActionEnvelope {
  readonly type: "DRAW_CARD";
}

export interface ChooseSuitAction extends ActionEnvelope {
  readonly type: "CHOOSE_SUIT";
  readonly suit: Suit;
  /**
   * Optional rank lock for Special Ace (A♠) or Double/Triple Ace Double Requests.
   * Only accepted when `pendingSuitChoice.allowRankRequest === true` and rank is not A/JOKER.
   */
  readonly rank?: RequestableRank | null;
}

export interface DeclareKadiAction extends ActionEnvelope {
  readonly type: "DECLARE_KADI";
}

export type GameAction =
  | PlayCardsAction
  | DrawCardAction
  | ChooseSuitAction
  | DeclareKadiAction;

export type EngineErrorCode =
  | "INVALID_ACTION_ID"
  | "UNKNOWN_PLAYER"
  | "STALE_REVISION"
  | "ROUND_ALREADY_OVER"
  | "NOT_YOUR_TURN"
  | "INVALID_PHASE"
  | "EMPTY_PLAY"
  | "DUPLICATE_CARD_IN_PLAY"
  | "CARD_NOT_IN_HAND"
  | "CARDLESS_MUST_DRAW"
  | "MUST_RESPOND_TO_BOMB"
  | "INVALID_SEQUENCE"
  | "TABLE_MISMATCH"
  | "INVALID_REQUEST"
  | "KADI_WINDOW_CLOSED"
  | "INVALID_KADI_HAND";

export type ProcessedAction =
  | {
      readonly actionId: string;
      readonly playerId: string;
      readonly committedRevision: number;
      readonly result: "ACCEPTED";
      readonly events: readonly DomainEvent[];
    }
  | {
      readonly actionId: string;
      readonly playerId: string;
      readonly committedRevision: number;
      readonly result: "REJECTED";
      readonly errorCode: EngineErrorCode;
      readonly errorMessage: string;
    };