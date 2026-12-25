import { isPlainCard, isQuestionCard } from "../cards/helpers";
import type { Card, PlainRank, QuestionRank, StandardCard, Suit } from "../cards/types";
import type { QuestionChainMode, RulesConfig } from "./config";

type QuestionCard = StandardCard & { readonly rank: QuestionRank };
type PlainCard = StandardCard & { readonly rank: PlainRank };

export type QuestionRulesSlice = Partial<
  Pick<RulesConfig, "allowMixedQuestions" | "questionChainMode">
>;

export type WinningHandRulesSlice = Partial<
  Pick<RulesConfig, "allowMixedQuestions" | "questionChainMode" | "winCondition">
>;

export function getEffectiveQuestionChainMode(
  rules: QuestionRulesSlice
): QuestionChainMode {
  if (rules.questionChainMode !== undefined) {
    return rules.questionChainMode;
  }
  return rules.allowMixedQuestions === false ? "SAME_RANK_ONLY" : "SAME_SUIT_MIXED";
}

/**
 * Determines whether `next` can legally follow `prev` inside a Question chain:
 * - `FREE_MIXED`: any Q or 8 chains onto any Q or 8 regardless of suit/rank.
 * - `SAME_SUIT_MIXED`: same rank OR same suit.
 * - `SAME_RANK_ONLY`: same rank only (Q -> Q, 8 -> 8).
 */
export function canChainQuestionCards(
  prev: QuestionCard,
  next: QuestionCard,
  rules: QuestionRulesSlice
): boolean {
  const mode = getEffectiveQuestionChainMode(rules);
  if (mode === "FREE_MIXED") {
    return true;
  }
  if (prev.rank === next.rank) {
    return true;
  }
  return mode === "SAME_SUIT_MIXED" && prev.suit === next.suit;
}

/**
 * Attempts to arrange ALL cards in `hand` into a single internally valid Kadi
 * finishing sequence (ending on a Plain card).
 * Under `SINGLE_CARD_ONLY` win mode, only a single Plain card qualifies.
 */
export function findWinningArrangement(
  hand: readonly Card[],
  rules: WinningHandRulesSlice
): Card[] | null {
  if (hand.length === 0) {
    return null;
  }

  if (rules.winCondition === "SINGLE_CARD_ONLY") {
    if (hand.length !== 1) {
      return null;
    }
    const only = hand[0];
    return only !== undefined && isPlainCard(only) ? [only] : null;
  }

  const questions: QuestionCard[] = [];
  const plains: PlainCard[] = [];

  for (const card of hand) {
    if (isPlainCard(card)) {
      plains.push(card);
    } else if (isQuestionCard(card)) {
      questions.push(card);
    } else {
      return null;
    }
  }

  const firstPlain = plains[0];
  if (firstPlain === undefined) {
    return null;
  }

  for (let i = 1; i < plains.length; i += 1) {
    const plain = plains[i];
    if (plain === undefined || plain.rank !== firstPlain.rank) {
      return null;
    }
  }

  if (questions.length === 0) {
    return plains.slice();
  }

  const plainSuits = new Set<Suit>(plains.map((card) => card.suit));
  const orderedQuestions = findQuestionChainEndingInSuits(questions, plainSuits, rules);
  if (orderedQuestions === null) {
    return null;
  }

  const lastQuestion = orderedQuestions[orderedQuestions.length - 1];
  if (lastQuestion === undefined) {
    return null;
  }

  const matchingPlainIndex = plains.findIndex((card) => card.suit === lastQuestion.suit);
  if (matchingPlainIndex === -1) {
    return null;
  }

  const firstAnswer = plains[matchingPlainIndex] as PlainCard;
  const remainingPlains = plains.filter((_, idx) => idx !== matchingPlainIndex);

  return [...orderedQuestions, firstAnswer, ...remainingPlains];
}

export function canArrangeAsWinningSequence(
  hand: readonly Card[],
  rules: WinningHandRulesSlice
): boolean {
  return findWinningArrangement(hand, rules) !== null;
}

function findQuestionChainEndingInSuits(
  questions: readonly QuestionCard[],
  targetSuits: ReadonlySet<Suit>,
  rules: QuestionRulesSlice
): QuestionCard[] | null {
  const n = questions.length;
  if (n === 0) {
    return null;
  }

  // Fast path under FREE_MIXED: any Question whose suit matches a target Plain can go last!
  if (getEffectiveQuestionChainMode(rules) === "FREE_MIXED") {
    const endIdx = questions.findIndex((q) => targetSuits.has(q.suit));
    if (endIdx === -1) {
      return null;
    }
    const endCard = questions[endIdx] as QuestionCard;
    return [...questions.filter((_, idx) => idx !== endIdx), endCard];
  }

  const fullMask = (1 << n) - 1;
  const failedMemo = new Set<string>();
  const path: QuestionCard[] = [];

  const dfs = (mask: number, lastIndex: number): boolean => {
    const lastCard = questions[lastIndex];
    if (lastCard === undefined) {
      return false;
    }

    if (mask === fullMask) {
      return targetSuits.has(lastCard.suit);
    }

    const memoKey = `${mask}:${lastIndex}`;
    if (failedMemo.has(memoKey)) {
      return false;
    }

    for (let nextIndex = 0; nextIndex < n; nextIndex += 1) {
      if ((mask & (1 << nextIndex)) !== 0) {
        continue;
      }

      const nextCard = questions[nextIndex];
      if (nextCard === undefined || !canChainQuestionCards(lastCard, nextCard, rules)) {
        continue;
      }

      path.push(nextCard);
      if (dfs(mask | (1 << nextIndex), nextIndex)) {
        return true;
      }
      path.pop();
    }

    failedMemo.add(memoKey);
    return false;
  };

  for (let startIndex = 0; startIndex < n; startIndex += 1) {
    const startCard = questions[startIndex];
    if (startCard === undefined) {
      continue;
    }

    path.push(startCard);
    if (dfs(1 << startIndex, startIndex)) {
      return path.slice();
    }
    path.pop();
  }

  return null;
}