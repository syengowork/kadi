import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  NAIROBI_STREET_RULES,
  SUITS,
  applyAction,
  createGame,
  getCurrentPlayer,
  isPlainCard,
  validatePlayMove
} from "../src";
import { assertCoreInvariants } from "./test-helpers";

describe("Randomness, Opening Deal & Reshuffle Property Invariants (fast-check)", () => {
  it("always guarantees a Plain opening card and 54-card conservation across 2–6 players and 3–6 initial cards", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 6 }),
        fc.integer({ min: 3, max: 6 }),
        fc.integer({ min: 0, max: 10_000_000 }),
        fc.constantFrom("RANDOM" as const, "ROTATE" as const, "FIXED" as const),
        (playerCount, initialHandSize, seed, startingPlayerPolicy) => {
          const players = Array.from({ length: playerCount }, (_, idx) => ({
            id: `p${idx + 1}`,
            nickname: `Player ${idx + 1}`
          }));

          const state = createGame({
            players,
            seed,
            startingPlayerPolicy,
            rules: { ...NAIROBI_STREET_RULES, initialHandSize }
          });

          assertCoreInvariants(state);
          expect(state.deckCycle).toBe(1);
          expect(state.discardPile).toHaveLength(1);
          expect(isPlainCard(state.discardPile[0]!)).toBe(true);
          expect(state.players.every((p) => p.hand.length === initialHandSize)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("enforces monotonic deckCycle, top-discard preservation, and exact last-card reshuffling across long games", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 5 }),
        fc.integer({ min: 0, max: 10_000_000 }),
        fc.array(fc.integer({ min: 0, max: 500 }), { minLength: 40, maxLength: 90 }),
        (playerCount, seed, steps) => {
          const players = Array.from({ length: playerCount }, (_, idx) => ({
            id: `p${idx + 1}`,
            nickname: `Player ${idx + 1}`
          }));

          let state = createGame({
            players,
            seed,
            rules: NAIROBI_STREET_RULES
          });

          for (let i = 0; i < steps.length; i += 1) {
            if (state.phase === "ROUND_OVER") break;

            const current = getCurrentPlayer(state);
            const pick = steps[i] ?? 0;

            let action: Parameters<typeof applyAction>[1];
            if (state.phase === "CHOOSING_SUIT" && state.pendingSuitChoice !== null) {
              action = {
                type: "CHOOSE_SUIT",
                actionId: `s-${i}`,
                expectedRevision: state.revision,
                playerId: state.pendingSuitChoice.playerId,
                suit: SUITS[pick % SUITS.length]!
              };
            } else {
              // Mix plays and draws heavily so drawPile exhausts and triggers reshuffles
              const playable = current.hand.filter(
                (c) => validatePlayMove(state, current, [c.id]).ok
              );
              if (playable.length > 0 && pick % 3 !== 0) {
                const chosen = playable[pick % playable.length]!;
                action = {
                  type: "PLAY_CARDS",
                  actionId: `s-${i}`,
                  expectedRevision: state.revision,
                  playerId: current.id,
                  cardIds: [chosen.id]
                };
              } else {
                action = {
                  type: "DRAW_CARD",
                  actionId: `s-${i}`,
                  expectedRevision: state.revision,
                  playerId: current.id
                };
              }
            }

            const prevTopId = state.discardPile[state.discardPile.length - 1]!.id;
            const prevCycle = state.deckCycle;
            const res = applyAction(state, action);
            if (!res.ok) continue;

            // deckCycle never decreases
            expect(res.state.deckCycle).toBeGreaterThanOrEqual(prevCycle);

            // Every DECK_RESHUFFLED event preserves the top discard card untouched
            const reshuffledEvents = res.events.filter(
              (e) => e.type === "DECK_RESHUFFLED"
            );
            if (reshuffledEvents.length > 0 && action.type === "DRAW_CARD") {
              expect(res.state.discardPile.map((c) => c.id)).toEqual([prevTopId]);
              expect(res.state.drawPile.map((c) => c.id)).not.toContain(prevTopId);
            }

            // Whenever drawPile is empty after a DRAW_CARD, discardPile must have <= 1 card
            // (proving no recyclable cards were ever left behind unshuffled!)
            if (action.type === "DRAW_CARD" && res.state.drawPile.length === 0) {
              expect(res.state.discardPile.length).toBeLessThanOrEqual(1);
            }

            state = res.state;
            assertCoreInvariants(state);
          }
        }
      ),
      { numRuns: 75 }
    );
  });
});