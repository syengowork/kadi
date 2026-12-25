import type {
  BombRank,
  Card,
  JokerColor,
  RequestableRank,
  Suit
} from "../cards/types";

export type DrawReason =
  | "VOLUNTARY"
  | "BOMB"
  | "UNANSWERED_QUESTION"
  | "CARDLESS";

export type SuitChangeReason = "NORMAL_ACE" | "BOMB_BLOCK" | "REQUEST_COUNTER";

export type RequestCounterOutcome =
  | "STRIP_RANK"
  | "NEW_SUIT_REQUEST"
  | "NEW_DOUBLE_REQUEST"
  | "JOKER_STRIP_RANK"
  | "JOKER_OPEN_COLOR";

export type DomainEvent =
  | {
      readonly type: "CARDS_PLAYED";
      readonly playerId: string;
      readonly cards: readonly Card[];
    }
  | {
      readonly type: "CARDS_DRAWN";
      readonly playerId: string;
      readonly count: number;
      readonly reason: DrawReason;
    }
  | {
      readonly type: "BOMB_APPLIED";
      readonly playerId: string;
      readonly drawCount: number;
      readonly lastRank: BombRank;
      readonly stacked: boolean;
    }
  | {
      readonly type: "BOMB_BLOCKED";
      readonly playerId: string;
    }
  | {
      readonly type: "BOMB_REDIRECTED";
      readonly playerId: string;
      readonly method: "KICKBACK" | "SELF_JUMP";
      readonly drawCount: number;
      readonly targetPlayerId: string;
    }
  | {
      readonly type: "SUIT_CHANGED";
      readonly playerId: string;
      readonly suit: Suit;
      readonly reason: SuitChangeReason;
      readonly requestedRank?: RequestableRank | null;
    }
  | {
      readonly type: "REQUEST_COUNTERED";
      readonly playerId: string;
      readonly outcome: RequestCounterOutcome;
      readonly retainedSuit?: Suit;
      readonly openColor?: JokerColor;
    }
  | {
      readonly type: "PLAYERS_SKIPPED";
      readonly actorPlayerId: string;
      readonly skippedPlayerIds: readonly string[];
    }
  | {
      readonly type: "DIRECTION_REVERSED";
      readonly actorPlayerId: string;
      readonly direction: 1 | -1;
      readonly reverseCount: number;
    }
  | {
      readonly type: "KADI_DECLARED";
      readonly playerId: string;
    }
  | {
      readonly type: "KADI_RESET";
      readonly playerId: string;
    }
  | {
      readonly type: "PLAYER_BECAME_CARDLESS";
      readonly playerId: string;
    }
  | {
      readonly type: "PLAYER_CLEARED_CARDLESS";
      readonly playerId: string;
    }
  | {
      readonly type: "PLAYER_PASSED_CARDLESS";
      readonly playerId: string;
    }
  | {
      readonly type: "LAST_DRAW_CARD_TAKEN";
      readonly playerId: string;
    }
  | {
      readonly type: "DECK_RESHUFFLED";
      readonly deckCycle: number;
      readonly cardsRecycled: number;
    }
  | {
      readonly type: "DRAW_PILE_EXHAUSTED";
    }
  | {
      readonly type: "ROUND_WON";
      readonly winnerId: string;
    }
  | {
      readonly type: "ROUND_STALLED";
      readonly reason: "EXHAUSTED_DECK_NO_PROGRESS";
    };