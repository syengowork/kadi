# Kadi — Authoritative MVP Rulebook

This document is the source of truth for the Kadi game engine (`packages/game-engine`). Every rule below maps directly to deterministic validation logic, state transitions, and automated tests.

---

## 1. Setup
- **Deck:** 54 cards — 52 standard playing cards plus 2 Jokers (1 Red Joker, 1 Black Joker).
- **Players:** 2 to 6 players.
- **Initial Hand:** 4 cards dealt round-robin to each player.
- **Opening Discard:** Draw cards from the top of the draw pile until a **Plain Card** (`4, 5, 6, 7, 9, 10`) appears. Place that card face-up as the opening discard and set `activeSuit` to its suit. Return any skipped non-plain cards to the bottom of the draw pile in the order they were skipped.
- **Starting Direction:** Clockwise (`+1`).

---

## 2. Card Roles & Unified Joker Model

| Cards | Category | Function | Can Finish Round? |
| :--- | :--- | :--- | :--- |
| `4, 5, 6, 7, 9, 10` | **Plain (Answer)** | Standard play. Multiple cards of the same rank can be played together. | **Yes** |
| `Q, 8` | **Question** | Must be answered in the same turn by a matching-suit Plain card, or the actor draws 1 penalty card. | No |
| `2` | **Bomb (+2)** | Forces the next player to draw 2 cards (unless stacked or blocked). | No |
| `3` | **Bomb (+3)** | Forces the next player to draw 3 cards (unless stacked or blocked). | No |
| `Red / Black Joker` | **Bomb (+5)** | Forces the next player to draw 5 cards (unless stacked or blocked). | No |
| `J` | **Jump** | Skips the next player's turn. Multiple `J`s skip multiple players. | No |
| `K` | **Kickback** | Reverses turn direction. Each `K` flips direction once. | No |
| `A` | **Ace (Wild / Shield)** | Changes `activeSuit` on a normal turn; cancels an active bomb penalty and chooses the next `activeSuit`. | No |

### Joker Semantics
- Both Jokers share the unified rank **`JOKER`**, distinguished by `jokerColor: "RED" | "BLACK"`.
- **Suit-color matching:** Red Joker matches **Hearts (`♥`)** and **Diamonds (`♦`)**; Black Joker matches **Clubs (`♣`)** and **Spades (`♠`)**.
- **Rank matching:** Red Joker and Black Joker match each other by `JOKER` rank (allowing same-rank Joker stacking).
- **Active suit transition:** Because Jokers have no standard suit, playing a Joker **preserves the previous `activeSuit`**.

---

## 3. Core Turn Rules

On your turn (during `PLAYING`), you must do **one** of the following:
1. **Play a valid ordered card sequence** (`cardIds: string[]`) from your hand.
2. **Draw 1 card** voluntarily, ending your turn.

### Matching the Table (First Card of a Play)
During `PLAYING`, the **first card** in your sequence must satisfy at least one condition:
- Matches `activeSuit` (for Jokers: Red matches `♥`/`♦`, Black matches `♣`/`♠`).
- Matches `topDiscard.rank` (including `JOKER` on `JOKER`).
- Is an **Ace (`A`)**, which can be played on any non-bomb state.

### Ordered Multi-Card Sequences
Selection order matters: the **first card** validates against the table, and the **last standard card** sets the new `activeSuit` (a trailing Joker preserves the current `activeSuit`; an Ace enters `CHOOSING_SUIT`).

1. **Plain Set:** One or more Plain cards sharing the **same rank** (e.g., `7♥ → 7♠ → 7♦` sets `activeSuit = ♦`).
2. **Question + Answer Chain:**
   - Begins with one or more Question cards (`Q`, `8`).
   - Same-rank Questions always chain (`Q♥ → Q♣`, `8♠ → 8♦`).
   - If `allowMixedQuestions` is enabled (default), `Q` and `8` chain when they share the **same suit** (`Q♥ → 8♥`).
   - **Answered:** Follow the final Question with a **Plain card** (`4, 5, 6, 7, 9, 10`) matching that final Question's suit, optionally followed by additional Plain cards of that same rank (`Q♥ → 8♥ → 5♥ → 5♣`).
   - **Unanswered:** A player may submit a Question card (or chain) with no Plain answer (including deliberately while holding an answer, unless your group votes otherwise). The Question stays on top of the discard pile, `activeSuit` updates to the last Question's suit, the actor draws **1 penalty card**, and their turn ends.
3. **Jumps (`J`):** One or more `J` cards. Each `J` adds 1 skipped seat:
   - Next turn index = `mod(currentPlayerIndex + direction * (1 + skipCount), playerCount)`.
   - In a **2-player game**, 1 `J` skips the opponent and returns the turn to the actor; 2 `J`s pass the turn to the opponent.
   - Jack countering is disabled in MVP.
4. **Kickbacks (`K`):** One or more `K` cards. Each `K` flips `direction` (`+1` ↔ `-1`).
   - In a **3+ player game**, after flipping `direction` `reverseCount` times, advance 1 seat in the resulting direction.
   - In a **2-player game**, an odd number of `K`s keeps the turn on the actor; an even number passes the turn to the opponent.
5. **Bombs (`2`, `3`, `JOKER`):**
   - A player may open a bomb turn with one or more Bombs obeying `bombStacking` between consecutive cards, transitioning the game to `AWAITING_BOMB_RESPONSE`.
   - While in `AWAITING_BOMB_RESPONSE`, the next player may only:
     - **Draw** the full `pendingBomb.drawCount` (clears `pendingBomb`, returns to `PLAYING`, ends their turn).
     - **Stack** one or more Bombs obeying `bombStacking` against `pendingBomb.lastRank`.
     - **Block** with a single **Ace (`A`)**, clearing `pendingBomb` to `null` and entering `CHOOSING_SUIT`.
6. **Aces (`A`) & Explicit Turn Resolution:**
   - Only a single `A` is valid in MVP (double-Ace and specific-card demands are deferred).
   - Playing an `A` (normal play or bomb block) transitions the phase to `CHOOSING_SUIT` with `pendingSuitChoice = { playerId, reason: "NORMAL_ACE" | "BOMB_BLOCK", afterSelection: "ADVANCE_TURN" }`.
   - Submitting `CHOOSE_SUIT` updates `activeSuit`, clears `pendingSuitChoice`, returns to `PLAYING`, and **advances the turn** to the next player. Choosing a suit never grants an extra turn.

### Bomb Stacking vs. Bomb Accumulation
These are independent configuration settings:
- **`bombStacking`** controls *which bombs can be played on top of each other*:
  - `"SAME_RANK"` (default): `2` on `2`, `3` on `3`, `JOKER` on `JOKER`.
  - `"CROSS_STACK"`: any combination of `2`, `3`, and `JOKER`.
- **`bombAccumulation`** controls *how `pendingBomb.drawCount` updates when a bomb is stacked*:
  - `"CUMULATIVE"` (default): adds the newly played bombs' total value to the existing `pendingBomb.drawCount`.
  - `"PASS_FIXED"`: replaces `pendingBomb.drawCount` with the total value of the latest submitted bomb combination.

| Turn Sequence (under `CROSS_STACK`) | `CUMULATIVE` | `PASS_FIXED` |
| :--- | :--- | :--- |
| Player 1 plays `[2♥]` | `+2` | `+2` |
| Player 2 plays `[3♠]` | `+5` | `+3` |
| Player 3 plays `[3♦, 3♣]` | `+11` | `+6` |

---

## 4. "Niko Kadi!", Declaration Window & Winning

### Arrangement vs. Table Legality
The engine strictly separates two checks:
1. **Hand Arrangement (`canArrangeAsWinningSequence`):** Can *all* cards remaining in a player's hand be ordered into a single internally valid Kadi sequence ending on a Plain card? (Used to validate Kadi declaration eligibility.)
2. **Winning Move Legality (`validateWinningMove`):** On the player's turn, can that sequence legally be played against the *current* table (`activeSuit`, `topDiscard.rank`, `phase`, `pendingBomb`)? Declaring Kadi does not guarantee the table will still allow that play when your next turn arrives.

### Non-Blocking Kadi Declaration
- Declaring Kadi never pauses the table in a blocking phase (which would leak hidden hand information).
- A player may declare Kadi in two ways:
  1. Atomically on their move via `PLAY_CARDS` with `declareKadi: true` (validated against the hand *remaining* after that play).
  2. Via an independent `DECLARE_KADI` action while their `KadiDeclarationWindow` is open.
- **Window Expiry:** A `KadiDeclarationWindow` opens after a player's non-winning turn if their remaining hand passes `canArrangeAsWinningSequence`. It immediately expires as soon as **any subsequent gameplay action** (`PLAY_CARDS`, `DRAW_CARD`, `CHOOSE_SUIT`) is committed—including if the same player acts again immediately after a 2-player `J` or `K` extra turn.
- **False Declaration:** Submitting `DECLARE_KADI` when ineligible (wrong hand, expired window, or hand changed) is rejected with `INVALID_KADI_HAND` and does not mutate game state.
- **Reset:** If a player who declared Kadi draws cards (voluntarily, via bomb, or via unanswered question), `hasDeclaredKadi` resets to `false`.

### Winning the Round
A player immediately wins (`phase = "ROUND_OVER"`, `winnerId = player.id`) when **all** of the following hold:
1. `player.hasDeclaredKadi === true` at the start of their turn.
2. They legally play **every remaining card** in their hand in one move.
3. The play is a valid finishing kind (`PLAIN_SET` or `QUESTION_ANSWERED` — ending on a Plain card).
4. No `pendingBomb` or unanswered Question penalty applies.
5. If `cardlessBlocksWin` is enabled, no other player is currently `isCardless`.

---

## 5. Cardless State & Exhausted-Deck Lifecycle

### Core Invariant
While `phase !== "ROUND_OVER"`, every player strictly obeys:
```text
player.isCardless === (player.hand.length === 0)