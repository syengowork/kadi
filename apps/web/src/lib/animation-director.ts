import type { Card, DomainEvent, Suit } from "@kadi/game-engine";
import { SUIT_THEMES } from "@/components/cards/card-tokens";

export interface CardFaceFlightCue {
  readonly id: string;
  readonly variant: "FACE";
  readonly card: Card;
  readonly from: readonly [number, number, number];
  readonly to: readonly [number, number, number];
  readonly delayMs: number;
  readonly durationMs: number;
  readonly startedAtMs: number;
}

/**
 * Pure face-down card flight used for draws and opening deals.
 * Requires only the shared card-back asset (never fabricates a fake card identity).
 */
export interface CardBackFlightCue {
  readonly id: string;
  readonly variant: "BACK";
  readonly from: readonly [number, number, number];
  readonly to: readonly [number, number, number];
  readonly delayMs: number;
  readonly durationMs: number;
  readonly startedAtMs: number;
}

export type FlyingCardCue = CardFaceFlightCue | CardBackFlightCue;

export interface TableShockwaveCue {
  readonly id: string;
  readonly color: string;
  readonly origin: readonly [number, number, number];
  readonly maxRadius: number;
  readonly startedAtMs: number;
  readonly durationMs: number;
}

export interface ArenaCalloutCue {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly tone: "gold" | "crimson" | "cyan" | "emerald";
  readonly createdAtMs: number;
}

export interface PresentationDirective {
  readonly flyingCards: readonly FlyingCardCue[];
  readonly shockwaves: readonly TableShockwaveCue[];
  readonly callout: ArenaCalloutCue | null;
  readonly cameraShake: number;
  /** Recommended minimum presentation window (ms) before the next bot acts. */
  readonly presentationDurationMs: number;
}

export interface SeatPlacement {
  readonly position: readonly [number, number, number];
  readonly label: string;
}

/**
 * Canonical clockwise seat layouts (viewed from overhead camera):
 * Index 0 = local player at Bottom (+Z).
 * Increasing index (+1) ALWAYS progresses clockwise: Bottom -> Left -> Top -> Right.
 */
export const SEAT_PLACEMENTS: Readonly<Record<number, readonly SeatPlacement[]>> = {
  2: [
    { position: [0, 0.04, 0.34], label: "Bottom" },
    { position: [0, 0.03, -0.32], label: "Top" }
  ],
  3: [
    { position: [0, 0.04, 0.34], label: "Bottom" },
    { position: [-0.35, 0.03, -0.23], label: "Top-Left" },
    { position: [0.35, 0.03, -0.23], label: "Top-Right" }
  ],
  4: [
    { position: [0, 0.04, 0.34], label: "Bottom" },
    { position: [-0.43, 0.03, -0.02], label: "Left" },
    { position: [0, 0.03, -0.32], label: "Top" },
    { position: [0.43, 0.03, -0.02], label: "Right" }
  ],
  5: [
    { position: [0, 0.04, 0.34], label: "Bottom" },
    { position: [-0.42, 0.03, 0.05], label: "Left" },
    { position: [-0.24, 0.03, -0.29], label: "Top-Left" },
    { position: [0.24, 0.03, -0.29], label: "Top-Right" },
    { position: [0.42, 0.03, 0.05], label: "Right" }
  ],
  6: [
    { position: [0, 0.04, 0.34], label: "Bottom" },
    { position: [-0.43, 0.03, 0.11], label: "Lower-Left" },
    { position: [-0.34, 0.03, -0.24], label: "Upper-Left" },
    { position: [0, 0.03, -0.33], label: "Top" },
    { position: [0.34, 0.03, -0.24], label: "Upper-Right" },
    { position: [0.43, 0.03, 0.11], label: "Lower-Right" }
  ]
};

export const DRAW_ORIGIN: readonly [number, number, number] = [-0.125, 0.024, 0.012];
export const DISCARD_TARGET: readonly [number, number, number] = [0.095, 0.022, 0.012];

export function getSeatWorldPosition(
  playerIndex: number,
  totalPlayers: number
): readonly [number, number, number] {
  const layout = SEAT_PLACEMENTS[totalPlayers] ?? SEAT_PLACEMENTS[3]!;
  return layout[playerIndex]?.position ?? [0, 0.03, -0.32];
}

export function getSeatPositionLabel(
  playerIndex: number,
  totalPlayers: number
): string {
  const layout = SEAT_PLACEMENTS[totalPlayers] ?? SEAT_PLACEMENTS[3]!;
  return layout[playerIndex]?.label ?? `Seat ${playerIndex + 1}`;
}

let cueCounter = 1;
function nextCueId(prefix: string): string {
  cueCounter += 1;
  return `${prefix}-${cueCounter}`;
}

/**
 * Generates exact round-robin opening deal flights (`initialHandSize * playerCount`)
 * beginning at `startingPlayerIndex`, plus the exact total duration needed for every
 * card to land cleanly before `ACTIVE` begins.
 */
export function buildInitialDealCues(params: {
  readonly playerCount: number;
  readonly initialHandSize: number;
  readonly startingPlayerIndex: number;
  readonly nowMs: number;
  readonly quick?: boolean;
}): {
  readonly cues: readonly CardBackFlightCue[];
  readonly totalDurationMs: number;
  readonly staggerMs: number;
} {
  const { playerCount, initialHandSize, startingPlayerIndex, nowMs, quick = false } = params;
  const totalCards = playerCount * initialHandSize;
  const staggerMs = quick
    ? Math.max(24, Math.round(420 / Math.max(1, totalCards)))
    : playerCount >= 5
      ? 48
      : 62;
  const durationMs = quick ? 210 : 270;

  const cues: CardBackFlightCue[] = [];
  let dealIndex = 0;

  for (let round = 0; round < initialHandSize; round += 1) {
    for (let offset = 0; offset < playerCount; offset += 1) {
      const seat = (startingPlayerIndex + offset) % playerCount;
      cues.push({
        id: nextCueId("deal-back"),
        variant: "BACK",
        from: DRAW_ORIGIN,
        to: getSeatWorldPosition(seat, playerCount),
        delayMs: dealIndex * staggerMs,
        durationMs,
        startedAtMs: nowMs
      });
      dealIndex += 1;
    }
  }

  const totalDurationMs =
    totalCards > 0 ? (totalCards - 1) * staggerMs + durationMs + 220 : 200;

  return { cues, totalDurationMs, staggerMs };
}

/**
 * Pure event-to-presentation mapper: translates already-committed `@kadi/game-engine`
 * DomainEvents into non-blocking 3D flying cards, shockwaves, camera shake, HUD callouts,
 * and presentation pacing duration.
 */
export function buildPresentationDirective(params: {
  readonly events: readonly DomainEvent[];
  readonly playerIdToIndex: ReadonlyMap<string, number>;
  readonly playerIdToName: ReadonlyMap<string, string>;
  readonly totalPlayers: number;
  readonly activeSuit: Suit;
  readonly reducedMotion: boolean;
  readonly nowMs: number;
}): PresentationDirective {
  const {
    events,
    playerIdToIndex,
    playerIdToName,
    totalPlayers,
    activeSuit,
    reducedMotion,
    nowMs
  } = params;

  const flyingCards: FlyingCardCue[] = [];
  const shockwaves: TableShockwaveCue[] = [];
  let callout: ArenaCalloutCue | null = null;
  let cameraShake = 0;
  let dramaticDurationMs = 1150;

  const nameOf = (id: string) => playerIdToName.get(id) ?? id;
  const seatOf = (id: string) =>
    getSeatWorldPosition(playerIdToIndex.get(id) ?? 0, totalPlayers);

  for (const evt of events) {
    switch (evt.type) {
      case "CARDS_PLAYED": {
        const from = seatOf(evt.playerId);
        if (!reducedMotion) {
          evt.cards.forEach((card, idx) => {
            flyingCards.push({
              id: nextCueId("fly-play"),
              variant: "FACE",
              card,
              from,
              to: [
                DISCARD_TARGET[0] + idx * 0.002,
                DISCARD_TARGET[1] + idx * 0.002,
                DISCARD_TARGET[2]
              ],
              delayMs: idx * 85,
              durationMs: 320,
              startedAtMs: nowMs
            });
          });
        }
        if (evt.cards.length >= 2) {
          callout = {
            id: nextCueId("callout"),
            title: `${evt.cards.length}× COMBO!`,
            subtitle: `${nameOf(evt.playerId)} dropped a ${evt.cards.length}-card sequence`,
            tone: "gold",
            createdAtMs: nowMs
          };
          cameraShake = Math.max(cameraShake, 0.16);
          dramaticDurationMs = Math.max(dramaticDurationMs, 1500);
        }
        break;
      }

      case "CARDS_DRAWN": {
        if (!reducedMotion && evt.count > 0) {
          const to = seatOf(evt.playerId);
          const visualCards = Math.min(5, evt.count);
          for (let i = 0; i < visualCards; i += 1) {
            flyingCards.push({
              id: nextCueId("fly-draw"),
              variant: "BACK",
              from: DRAW_ORIGIN,
              to,
              delayMs: i * 65,
              durationMs: 280,
              startedAtMs: nowMs
            });
          }
        }
        if (evt.reason === "UNANSWERED_QUESTION") {
          callout = {
            id: nextCueId("callout"),
            title: "UNANSWERED QUESTION",
            subtitle: `${nameOf(evt.playerId)} drew +${evt.count} penalty`,
            tone: "gold",
            createdAtMs: nowMs
          };
          dramaticDurationMs = Math.max(dramaticDurationMs, 1450);
        } else if (evt.reason === "BOMB") {
          callout = {
            id: nextCueId("callout"),
            title: `DETONATED +${evt.count}!`,
            subtitle: `${nameOf(evt.playerId)} absorbed the bomb`,
            tone: "crimson",
            createdAtMs: nowMs
          };
          cameraShake = Math.max(cameraShake, 0.34);
          dramaticDurationMs = Math.max(dramaticDurationMs, 1850);
        }
        break;
      }

      case "DECK_RESHUFFLED": {
        dramaticDurationMs = Math.max(dramaticDurationMs, 1550);
        if (!reducedMotion) {
          shockwaves.push({
            id: nextCueId("wave-reshuffle"),
            color: "#E6C987",
            origin: DRAW_ORIGIN,
            maxRadius: 0.42,
            startedAtMs: nowMs,
            durationMs: 620
          });
        }
        callout = {
          id: nextCueId("callout"),
          title: `DECK RESHUFFLED · CYCLE ${evt.deckCycle}`,
          subtitle: `${evt.cardsRecycled} played cards recycled into draw pile`,
          tone: "gold",
          createdAtMs: nowMs
        };
        break;
      }

      case "BOMB_APPLIED": {
        cameraShake = Math.max(cameraShake, evt.stacked ? 0.52 : 0.36);
        dramaticDurationMs = Math.max(dramaticDurationMs, 1850);
        if (!reducedMotion) {
          shockwaves.push({
            id: nextCueId("wave-bomb"),
            color: "#FF3B6B",
            origin: DISCARD_TARGET,
            maxRadius: 0.44,
            startedAtMs: nowMs,
            durationMs: 650
          });
        }
        callout = {
          id: nextCueId("callout"),
          title: evt.stacked
            ? `BOMB STACKED · +${evt.drawCount}!`
            : `BOMB ARMED · +${evt.drawCount}!`,
          subtitle: `${nameOf(evt.playerId)} armed ${evt.lastRank}`,
          tone: "crimson",
          createdAtMs: nowMs
        };
        break;
      }

      case "BOMB_BLOCKED": {
        cameraShake = Math.max(cameraShake, 0.28);
        dramaticDurationMs = Math.max(dramaticDurationMs, 1650);
        if (!reducedMotion) {
          shockwaves.push({
            id: nextCueId("wave-shield"),
            color: "#38BDF8",
            origin: DISCARD_TARGET,
            maxRadius: 0.42,
            startedAtMs: nowMs,
            durationMs: 560
          });
        }
        callout = {
          id: nextCueId("callout"),
          title: "ACE SHIELD BLOCK!",
          subtitle: `${nameOf(evt.playerId)} neutralized the bomb`,
          tone: "cyan",
          createdAtMs: nowMs
        };
        break;
      }

      case "BOMB_REDIRECTED": {
        cameraShake = Math.max(cameraShake, 0.26);
        dramaticDurationMs = Math.max(dramaticDurationMs, 1750);
        if (!reducedMotion) {
          shockwaves.push({
            id: nextCueId("wave-redirect"),
            color: "#F5C451",
            origin: DISCARD_TARGET,
            maxRadius: 0.44,
            startedAtMs: nowMs,
            durationMs: 580
          });
        }
        callout = {
          id: nextCueId("callout"),
          title:
            evt.method === "KICKBACK"
              ? `KICKBACK REDIRECT · +${evt.drawCount}!`
              : `SELF-JUMP FORWARD · +${evt.drawCount}!`,
          subtitle: `${nameOf(evt.playerId)} sent the bomb to ${nameOf(evt.targetPlayerId)}`,
          tone: "crimson",
          createdAtMs: nowMs
        };
        break;
      }

      case "SUIT_CHANGED": {
        const suitInfo = SUIT_THEMES[evt.suit];
        dramaticDurationMs = Math.max(dramaticDurationMs, 1650);
        if (!reducedMotion) {
          shockwaves.push({
            id: nextCueId("wave-suit"),
            color: evt.requestedRank ? "#F5C451" : suitInfo.accent,
            origin: DISCARD_TARGET,
            maxRadius: 0.42,
            startedAtMs: nowMs,
            durationMs: 560
          });
        }
        callout = {
          id: nextCueId("callout"),
          title: evt.requestedRank
            ? `CARD LOCKED → ${evt.requestedRank}${suitInfo.symbol}!`
            : `SUIT → ${suitInfo.symbol} ${suitInfo.label.toUpperCase()}`,
          subtitle: evt.requestedRank
            ? `${nameOf(evt.playerId)} requested ${evt.requestedRank} of ${suitInfo.label}`
            : `Chosen by ${nameOf(evt.playerId)}`,
          tone: evt.requestedRank ? "gold" : "cyan",
          createdAtMs: nowMs
        };
        break;
      }

      case "REQUEST_COUNTERED": {
        cameraShake = Math.max(cameraShake, 0.25);
        dramaticDurationMs = Math.max(dramaticDurationMs, 1750);
        if (!reducedMotion) {
          shockwaves.push({
            id: nextCueId("wave-counter"),
            color: "#38BDF8",
            origin: DISCARD_TARGET,
            maxRadius: 0.46,
            startedAtMs: nowMs,
            durationMs: 600
          });
        }
        const suitLabel = evt.retainedSuit
          ? `${SUIT_THEMES[evt.retainedSuit].symbol} ${SUIT_THEMES[evt.retainedSuit].label}`
          : "";
        callout = {
          id: nextCueId("callout"),
          title:
            evt.outcome === "JOKER_OPEN_COLOR"
              ? `JOKERS OPEN ${evt.openColor ?? ""} TABLE!`
              : evt.outcome === "NEW_DOUBLE_REQUEST"
                ? "TRIPLE ACE OVERRIDE!"
                : evt.outcome === "NEW_SUIT_REQUEST"
                  ? "LOCK CANCELLED!"
                  : evt.outcome === "JOKER_STRIP_RANK"
                    ? "JOKER SHIELD!"
                    : "RANK LOCK STRIPPED!",
          subtitle:
            evt.outcome === "JOKER_OPEN_COLOR"
              ? `${nameOf(evt.playerId)} nullified the lock`
              : evt.retainedSuit
                ? `${nameOf(evt.playerId)} kept suit ${suitLabel}`
                : `${nameOf(evt.playerId)} countered the Ace lock`,
          tone: "cyan",
          createdAtMs: nowMs
        };
        break;
      }

      case "PLAYERS_SKIPPED": {
        dramaticDurationMs = Math.max(dramaticDurationMs, 1550);
        callout = {
          id: nextCueId("callout"),
          title: "JUMP!",
          subtitle: `${evt.skippedPlayerIds.map(nameOf).join(", ")} skipped`,
          tone: "emerald",
          createdAtMs: nowMs
        };
        break;
      }

      case "DIRECTION_REVERSED": {
        dramaticDurationMs = Math.max(dramaticDurationMs, 1500);
        callout = {
          id: nextCueId("callout"),
          title: "KICKBACK!",
          subtitle:
            evt.direction === 1
              ? "Flow reversed → Clockwise"
              : "Flow reversed → Counter-Clockwise",
          tone: "gold",
          createdAtMs: nowMs
        };
        break;
      }

      case "KADI_DECLARED": {
        cameraShake = Math.max(cameraShake, 0.42);
        dramaticDurationMs = Math.max(dramaticDurationMs, 1950);
        if (!reducedMotion) {
          shockwaves.push({
            id: nextCueId("wave-kadi"),
            color: "#F5C451",
            origin: seatOf(evt.playerId),
            maxRadius: 0.58,
            startedAtMs: nowMs,
            durationMs: 820
          });
        }
        callout = {
          id: nextCueId("callout"),
          title: "NIKO KADI!",
          subtitle: `${nameOf(evt.playerId)} is one turn from victory`,
          tone: "gold",
          createdAtMs: nowMs
        };
        break;
      }

      case "PLAYER_BECAME_CARDLESS": {
        callout = {
          id: nextCueId("callout"),
          title: "CARDLESS!",
          subtitle: `${nameOf(evt.playerId)} must draw next turn`,
          tone: "crimson",
          createdAtMs: nowMs
        };
        break;
      }

      case "ROUND_WON": {
        cameraShake = Math.max(cameraShake, 0.45);
        dramaticDurationMs = Math.max(dramaticDurationMs, 2500);
        if (!reducedMotion) {
          shockwaves.push({
            id: nextCueId("wave-win"),
            color: SUIT_THEMES[activeSuit].accent,
            origin: [0, 0.01, 0],
            maxRadius: 0.66,
            startedAtMs: nowMs,
            durationMs: 1100
          });
        }
        callout = {
          id: nextCueId("callout"),
          title: `${nameOf(evt.winnerId).toUpperCase()} WINS!`,
          subtitle: "Nairobi Card Arena Champion",
          tone: "gold",
          createdAtMs: nowMs
        };
        break;
      }

      default:
        break;
    }
  }

  const maxFlightDuration = flyingCards.reduce(
    (max, item) => Math.max(max, item.delayMs + item.durationMs),
    0
  );

  return {
    flyingCards,
    shockwaves,
    callout,
    cameraShake: reducedMotion ? 0 : cameraShake,
    presentationDurationMs: Math.max(maxFlightDuration + 250, dramaticDurationMs)
  };
}