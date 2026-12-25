import {
  getAceSequencePower,
  getBombPenalty,
  getTrailingSuit,
  isAceCard,
  isBombCard,
  isJokerCard,
  isJumpCard,
  isKickbackCard,
  isPlainCard,
  isQuestionCard
} from "../cards/helpers";
import type { BombRank, Card, Suit } from "../cards/types";
import type { RulesConfig } from "../rules/config";
import { canChainQuestionCards } from "../rules/winning-hand";

export type SequenceRulesSlice = Partial<
  Pick<
    RulesConfig,
    | "allowMixedQuestions"
    | "questionChainMode"
    | "bombStacking"
    | "aceOfSpadesSpecial"
    | "allowMultiAceCombos"
  >
>;

export type ValidatedSequence =
  | {
      readonly kind: "PLAIN_SET";
      readonly cards: readonly Card[];
      readonly endsOnSuit: Suit;
    }
  | {
      readonly kind: "QUESTION_ANSWERED";
      readonly cards: readonly Card[];
      readonly questionCount: number;
      readonly answerCount: number;
      readonly endsOnSuit: Suit;
    }
  | {
      readonly kind: "QUESTION_UNANSWERED";
      readonly cards: readonly Card[];
      readonly questionCount: number;
      readonly endsOnSuit: Suit;
    }
  | {
      readonly kind: "JUMP";
      readonly cards: readonly Card[];
      readonly skipCount: number;
      readonly endsOnSuit: Suit;
    }
  | {
      readonly kind: "KICKBACK";
      readonly cards: readonly Card[];
      readonly reverseCount: number;
      readonly endsOnSuit: Suit;
    }
  | {
      readonly kind: "BOMB";
      readonly cards: readonly Card[];
      readonly totalPenalty: number;
      readonly lastCardPenalty: number;
      readonly lastBombRank: BombRank;
      readonly allJokers: boolean;
      readonly endsOnSuit: Suit | null;
    }
  | {
      readonly kind: "ACE";
      readonly cards: readonly Card[];
      readonly acePower: number;
      readonly endsOnSuit: Suit;
    };

export type SequenceClassificationResult =
  | { readonly ok: true; readonly sequence: ValidatedSequence }
  | { readonly ok: false; readonly message: string };

/**
 * Checks whether a Bomb of `nextRank` can stack on top of a Bomb of `prevRank`
 * under the active `bombStacking` rule.
 */
export function canStackBombRank(
  prevRank: BombRank,
  nextRank: BombRank,
  rules: Pick<SequenceRulesSlice, "bombStacking">
): boolean {
  if (rules.bombStacking === "CROSS_STACK") {
    return true;
  }
  return prevRank === nextRank;
}

/**
 * Validates and classifies the internal grammar of an ordered `Card[]` play,
 * independent of table state (top discard, active suit, active request, or pending bomb).
 */
export function classifySequence(
  cards: readonly Card[],
  rules: SequenceRulesSlice
): SequenceClassificationResult {
  const first = cards[0];
  if (first === undefined) {
    return { ok: false, message: "A play must contain at least one card." };
  }

  // 1. Plain Set (e.g., 7♥ -> 7♠ -> 7♦)
  if (isPlainCard(first)) {
    let lastSuit: Suit = first.suit;
    for (let i = 1; i < cards.length; i += 1) {
      const card = cards[i];
      if (card === undefined || !isPlainCard(card) || card.rank !== first.rank) {
        return {
          ok: false,
          message: "All cards in a plain set must be plain cards of the same rank."
        };
      }
      lastSuit = card.suit;
    }

    return {
      ok: true,
      sequence: {
        kind: "PLAIN_SET",
        cards,
        endsOnSuit: lastSuit
      }
    };
  }

  // 2. Question Chain (answered with matching-suit Plain set, or unanswered)
  if (isQuestionCard(first)) {
    let index = 1;
    let lastQuestion = first;

    while (index < cards.length) {
      const current = cards[index];
      if (current === undefined || !isQuestionCard(current)) {
        break;
      }
      if (!canChainQuestionCards(lastQuestion, current, rules)) {
        return {
          ok: false,
          message:
            "Question cards can only chain according to the active Question chain rule."
        };
      }
      lastQuestion = current;
      index += 1;
    }

    const questionCount = index;

    if (index === cards.length) {
      return {
        ok: true,
        sequence: {
          kind: "QUESTION_UNANSWERED",
          cards,
          questionCount,
          endsOnSuit: lastQuestion.suit
        }
      };
    }

    const firstAnswer = cards[index];
    if (firstAnswer === undefined || !isPlainCard(firstAnswer)) {
      return {
        ok: false,
        message: "Questions can only be answered with plain cards (4, 5, 6, 7, 9, 10)."
      };
    }

    if (firstAnswer.suit !== lastQuestion.suit) {
      return {
        ok: false,
        message: "The first answer card must match the suit of the final question card."
      };
    }

    let lastSuit: Suit = firstAnswer.suit;
    for (let i = index + 1; i < cards.length; i += 1) {
      const card = cards[i];
      if (card === undefined || !isPlainCard(card) || card.rank !== firstAnswer.rank) {
        return {
          ok: false,
          message: "Additional answer cards must be plain cards matching the first answer's rank."
        };
      }
      lastSuit = card.suit;
    }

    return {
      ok: true,
      sequence: {
        kind: "QUESTION_ANSWERED",
        cards,
        questionCount,
        answerCount: cards.length - questionCount,
        endsOnSuit: lastSuit
      }
    };
  }

  // 3. Jump Set (one or more Jacks)
  if (isJumpCard(first)) {
    let lastSuit: Suit = first.suit;
    for (let i = 1; i < cards.length; i += 1) {
      const card = cards[i];
      if (card === undefined || !isJumpCard(card)) {
        return { ok: false, message: "A Jump play may only contain Jack (J) cards." };
      }
      lastSuit = card.suit;
    }

    return {
      ok: true,
      sequence: {
        kind: "JUMP",
        cards,
        skipCount: cards.length,
        endsOnSuit: lastSuit
      }
    };
  }

  // 4. Kickback Set (one or more Kings)
  if (isKickbackCard(first)) {
    let lastSuit: Suit = first.suit;
    for (let i = 1; i < cards.length; i += 1) {
      const card = cards[i];
      if (card === undefined || !isKickbackCard(card)) {
        return { ok: false, message: "A Kickback play may only contain King (K) cards." };
      }
      lastSuit = card.suit;
    }

    return {
      ok: true,
      sequence: {
        kind: "KICKBACK",
        cards,
        reverseCount: cards.length,
        endsOnSuit: lastSuit
      }
    };
  }

  // 5. Bomb Set (2, 3, JOKER obeying bombStacking — mixed single-turn bombs allowed in CROSS_STACK)
  if (isBombCard(first)) {
    let prevRank: BombRank = first.rank;
    let totalPenalty = getBombPenalty(first);
    let lastCardPenalty = totalPenalty;
    let allJokers = isJokerCard(first);

    for (let i = 1; i < cards.length; i += 1) {
      const card = cards[i];
      if (card === undefined || !isBombCard(card)) {
        return { ok: false, message: "A Bomb play may only contain bomb cards (2, 3, Joker)." };
      }
      if (!canStackBombRank(prevRank, card.rank, rules)) {
        return {
          ok: false,
          message: `Cannot stack ${card.rank} on ${prevRank} under ${rules.bombStacking ?? "SAME_RANK"} bomb rules.`
        };
      }
      prevRank = card.rank;
      lastCardPenalty = getBombPenalty(card);
      totalPenalty += lastCardPenalty;
      if (!isJokerCard(card)) {
        allJokers = false;
      }
    }

    return {
      ok: true,
      sequence: {
        kind: "BOMB",
        cards,
        totalPenalty,
        lastCardPenalty,
        lastBombRank: prevRank,
        allJokers,
        endsOnSuit: getTrailingSuit(cards)
      }
    };
  }

  // 6. Ace (single Ace in Classic Lounge; multi-Ace combos when allowMultiAceCombos is enabled)
  if (isAceCard(first)) {
    const allowMulti = rules.allowMultiAceCombos === true;
    if (!allowMulti && cards.length !== 1) {
      return {
        ok: false,
        message: "Only a single Ace (A) may be played at a time under current rules."
      };
    }

    let lastSuit: Suit = first.suit;
    for (let i = 1; i < cards.length; i += 1) {
      const card = cards[i];
      if (card === undefined || !isAceCard(card)) {
        return { ok: false, message: "An Ace play may only contain Ace (A) cards." };
      }
      lastSuit = card.suit;
    }

    const acePower = getAceSequencePower(cards, rules.aceOfSpadesSpecial === true);
    return {
      ok: true,
      sequence: {
        kind: "ACE",
        cards,
        acePower,
        endsOnSuit: lastSuit
      }
    };
  }

  return { ok: false, message: "Unrecognized card sequence." };
}