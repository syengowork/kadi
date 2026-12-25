import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type GameAction,
  type InternalGameState,
  SUITS,
  applyAction,
  canArrangeAsWinningSequence,
  canPlayerDeclareKadiNow,
  classifySequence,
  createGame,
  createStandardDeck,
  findWinningArrangement,
  getCurrentPlayer,
  isPlainCard,
  validatePlayMove
} from "../src";
import { assertCoreInvariants } from "./test-helpers";

/**
 * Generates candidate actions (mostly legal, occasionally invalid) for the
 * active player so property tests exercise real gameplay branches and rejection paths.
 */
function buildCandidateActions(
  state: InternalGameState,
  stepIndex: number
): GameAction[] {
  const actions: GameAction[] = [];
  const current = getCurrentPlayer(state);
  const revision = state.revision;

  // Check if anyone has an open Kadi declaration window
  if (state.kadiWindow !== null && canPlayerDeclareKadiNow(state, state.kadiWindow.playerId)) {
    actions.push({
      type: "DECLARE_KADI",
      actionId: `step-${stepIndex}-kadi`,
      expectedRevision: revision,
      playerId: state.kadiWindow.playerId
    });
  }

  if (state.phase === "CHOOSING_SUIT" && state.pendingSuitChoice !== null) {
    for (const suit of SUITS) {
      actions.push({
        type: "CHOOSE_SUIT",
        actionId: `step-${stepIndex}-suit-${suit}`,
        expectedRevision: revision,
        playerId: state.pendingSuitChoice.playerId,
        suit
      });
    }
    return actions;
  }

  // Always include DRAW_CARD
  actions.push({
    type: "DRAW_CARD",
    actionId: `step-${stepIndex}-draw`,
    expectedRevision: revision,
    playerId: current.id
  });

  // Try a winning arrangement if the player holds one
  const winningArrangement = findWinningArrangement(current.hand, state.rules);
  if (winningArrangement !== null) {
    const winIds = winningArrangement.map((c) => c.id);
    if (validatePlayMove(state, current, winIds).ok) {
      actions.push({
        type: "PLAY_CARDS",
        actionId: `step-${stepIndex}-win-attempt`,
        expectedRevision: revision,
        playerId: current.id,
        cardIds: winIds
      });
    }
  }

  // Try single-card plays (and atomic declareKadi when remaining hand qualifies)
  for (const card of current.hand) {
    const check = validatePlayMove(state, current, [card.id]);
    if (check.ok) {
      const remainingCanWin =
        check.move.sequence.kind !== "QUESTION_UNANSWERED" &&
        check.move.remainingHand.length > 0 &&
        canArrangeAsWinningSequence(check.move.remainingHand, state.rules);

      actions.push({
        type: "PLAY_CARDS",
        actionId: `step-${stepIndex}-play-${card.id}`,
        expectedRevision: revision,
        playerId: current.id,
        cardIds: [card.id],
        declareKadi: remainingCanWin
      });
    }
  }

  // Try 2-card legal combinations (multi-plain, double J/K/bomb, Q+answer)
  const handLimit = Math.min(current.hand.length, 6);
  for (let i = 0; i < handLimit; i += 1) {
    for (let j = 0; j < handLimit; j += 1) {
      if (i === j) continue;
      const c1 = current.hand[i];
      const c2 = current.hand[j];
      if (c1 === undefined || c2 === undefined) continue;
      const ids = [c1.id, c2.id];
      if (validatePlayMove(state, current, ids).ok) {
        actions.push({
          type: "PLAY_CARDS",
          actionId: `step-${stepIndex}-pair-${c1.id}-${c2.id}`,
          expectedRevision: revision,
          playerId: current.id,
          cardIds: ids
        });
      }
    }
  }

  // Include one deliberately invalid action to verify rejected actions never mutate state
  actions.push({
    type: "PLAY_CARDS",
    actionId: `step-${stepIndex}-invalid`,
    expectedRevision: revision,
    playerId: current.id,
    cardIds: []
  });

  return actions;
}

describe("Kadi Property-Based Invariants (fast-check)", () => {
  it("preserves all setup invariants and determinism across random player counts, rules, and seeds", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 6 }),
        fc.integer({ min: 3, max: 6 }),
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.constantFrom("SAME_RANK" as const, "CROSS_STACK" as const),
        fc.constantFrom("CUMULATIVE" as const, "PASS_FIXED" as const),
        fc.boolean(),
        fc.boolean(),
        (
          playerCount,
          initialHandSize,
          seed,
          bombStacking,
          bombAccumulation,
          allowMixedQuestions,
          cardlessBlocksWin
        ) => {
          const players = Array.from({ length: playerCount }, (_, idx) => ({
            id: `p${idx + 1}`,
            nickname: `Player ${idx + 1}`
          }));
          const rules = {
            initialHandSize,
            bombStacking,
            bombAccumulation,
            allowMixedQuestions,
            cardlessBlocksWin
          };

          const s1 = createGame({ players, seed, rules });
          const s2 = createGame({ players, seed, rules });

          assertCoreInvariants(s1);
          expect(s1).toEqual(s2);
          expect(s1.players.every((p) => p.hand.length === initialHandSize)).toBe(true);
          expect(isPlainCard(s1.discardPile[0]!)).toBe(true);
        }
      ),
      { numRuns: 75 }
    );
  });

  it("preserves 54-card conservation, revision monotonicity, immutability, and win invariants over random games", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 5 }),
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.constantFrom("SAME_RANK" as const, "CROSS_STACK" as const),
        fc.constantFrom("CUMULATIVE" as const, "PASS_FIXED" as const),
        fc.boolean(),
        fc.boolean(),
        fc.array(fc.integer({ min: 0, max: 10_000 }), { minLength: 15, maxLength: 60 }),
        (
          playerCount,
          seed,
          bombStacking,
          bombAccumulation,
          allowMixedQuestions,
          cardlessBlocksWin,
          choices
        ) => {
          const players = Array.from({ length: playerCount }, (_, idx) => ({
            id: `p${idx + 1}`,
            nickname: `Player ${idx + 1}`
          }));

          let state = createGame({
            players,
            seed,
            rules: {
              bombStacking,
              bombAccumulation,
              allowMixedQuestions,
              cardlessBlocksWin
            }
          });
          assertCoreInvariants(state);

          for (let step = 0; step < choices.length; step += 1) {
            if (state.phase === "ROUND_OVER") {
              break;
            }

            const candidates = buildCandidateActions(state, step);
            const pick = choices[step] ?? 0;
            const action = candidates[pick % candidates.length]!;
            const snapshotBefore = JSON.stringify(state);
            const prevRevision = state.revision;
            const actorBefore = state.players.find((p) => p.id === action.playerId);

            const result = applyAction(state, action);

            if (!result.ok) {
              // Rejected action MUST NOT mutate previous state
              expect(JSON.stringify(state)).toBe(snapshotBefore);
              continue;
            }

            // Accepted new action MUST increment revision by exactly 1
            expect(result.idempotentReplay).toBe(false);
            expect(result.state.revision).toBe(prevRevision + 1);
            expect(JSON.stringify(state)).toBe(snapshotBefore); // original state unmutated

            // Immediate idempotent replay MUST return cached result without bumping revision
            const replay = applyAction(result.state, action);
            expect(replay.ok).toBe(true);
            if (replay.ok) {
              expect(replay.idempotentReplay).toBe(true);
              expect(replay.state.revision).toBe(result.state.revision);
              expect(replay.committedRevision).toBe(result.committedRevision);
            }

            // If someone won, verify win invariants strictly
            if (result.state.phase === "ROUND_OVER" && result.state.endReason === "WIN") {
              const winner = result.state.players.find(
                (p) => p.id === result.state.winnerId
              );
              expect(winner).toBeDefined();
              expect(winner?.hand).toHaveLength(0);
              expect(actorBefore?.hasDeclaredKadi).toBe(true);
              const top = result.state.discardPile[result.state.discardPile.length - 1];
              expect(top).toBeDefined();
              expect(isPlainCard(top!)).toBe(true);
            }

            state = result.state;
            assertCoreInvariants(state);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it("ensures findWinningArrangement is always sound for any random hand subset", () => {
    const fullDeck = createStandardDeck();

    fc.assert(
      fc.property(
        fc.subarray(fullDeck, { minLength: 1, maxLength: 8 }),
        fc.boolean(),
        (hand, allowMixedQuestions) => {
          const rules = { allowMixedQuestions, bombStacking: "SAME_RANK" as const };
          const arrangement = findWinningArrangement(hand, rules);

          if (arrangement === null) {
            return;
          }

          // Arrangement must contain the exact same cards as hand
          expect(arrangement.map((c) => c.id).sort()).toEqual(
            hand.map((c) => c.id).sort()
          );

          // Arrangement must classify as a legal finishing sequence ending on a Plain card
          const classified = classifySequence(arrangement, rules);
          expect(classified.ok).toBe(true);
          if (classified.ok) {
            expect(
              classified.sequence.kind === "PLAIN_SET" ||
                classified.sequence.kind === "QUESTION_ANSWERED"
            ).toBe(true);
          }

          const lastCard = arrangement[arrangement.length - 1];
          expect(lastCard).toBeDefined();
          expect(isPlainCard(lastCard!)).toBe(true);
        }
      ),
      { numRuns: 300 }
    );
  });
});