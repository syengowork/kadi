"use client";

import {
  type ActiveCardRequest,
  type DomainEvent,
  type JokerColor,
  type Suit,
  formatCardShort
} from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import { SUIT_THEMES } from "@/components/cards/card-tokens";

const PLAYER_NAME_COLORS = [
  "#F5C451", // Seat 1 Gold
  "#38BDF8", // Seat 2 Cyan
  "#34D399", // Seat 3 Emerald
  "#C084FC", // Seat 4 Violet
  "#FB7185", // Seat 5 Coral
  "#FBBF24"  // Seat 6 Amber
] as const;

export interface ActivityFeedEntry {
  readonly id: number;
  readonly actorName?: string;
  readonly actorColor?: string;
  readonly text: string;
  readonly tone: "default" | "gold" | "crimson" | "cyan" | "emerald";
}

let feedSeq = 1;

function colorForPlayer(
  playerId: string,
  playerIdToIndex?: ReadonlyMap<string, number>
): string {
  const idx = playerIdToIndex?.get(playerId);
  if (idx !== undefined) {
    return PLAYER_NAME_COLORS[idx % PLAYER_NAME_COLORS.length]!;
  }
  let hash = 0;
  for (let i = 0; i < playerId.length; i += 1) {
    hash = (hash * 31 + playerId.charCodeAt(i)) >>> 0;
  }
  return PLAYER_NAME_COLORS[hash % PLAYER_NAME_COLORS.length]!;
}

/**
 * Maps committed `@kadi/game-engine` DomainEvents into concise Twitch-chat-style lines.
 */
export function buildActivityEntries(
  events: readonly DomainEvent[],
  playerIdToName: ReadonlyMap<string, string>,
  playerIdToIndex?: ReadonlyMap<string, number>
): readonly ActivityFeedEntry[] {
  const entries: ActivityFeedEntry[] = [];
  const nameOf = (id: string) => playerIdToName.get(id) ?? id;

  const push = (
    text: string,
    tone: ActivityFeedEntry["tone"] = "default",
    actorId?: string
  ) => {
    feedSeq += 1;
    entries.push({
      id: feedSeq,
      actorName: actorId ? nameOf(actorId) : undefined,
      actorColor: actorId ? colorForPlayer(actorId, playerIdToIndex) : undefined,
      text,
      tone
    });
  };

  for (const evt of events) {
    switch (evt.type) {
      case "CARDS_PLAYED": {
        const cardsLabel = evt.cards.map(formatCardShort).join(" ");
        push(`played ${cardsLabel}`, "default", evt.playerId);
        break;
      }
      case "CARDS_DRAWN":
        if (evt.reason === "BOMB") {
          push(`drew +${evt.count} (bomb)`, "crimson", evt.playerId);
        } else if (evt.reason === "UNANSWERED_QUESTION") {
          push(`drew +${evt.count} (unanswered Q)`, "gold", evt.playerId);
        } else if (evt.count > 0) {
          push(`drew ${evt.count}`, "default", evt.playerId);
        }
        break;
      case "BOMB_APPLIED":
        push(
          `${evt.stacked ? "stacked" : "armed"} bomb → +${evt.drawCount}`,
          "crimson",
          evt.playerId
        );
        break;
      case "BOMB_BLOCKED":
        push("blocked bomb with Ace", "cyan", evt.playerId);
        break;
      case "BOMB_REDIRECTED":
        push(
          `${evt.method === "KICKBACK" ? "kicked" : "jumped"} +${evt.drawCount} → ${nameOf(evt.targetPlayerId)}`,
          "crimson",
          evt.playerId
        );
        break;
      case "SUIT_CHANGED": {
        const theme = SUIT_THEMES[evt.suit];
        push(
          evt.requestedRank
            ? `locked ${evt.requestedRank}${theme.symbol}`
            : `set suit ${theme.symbol} ${theme.label}`,
          evt.requestedRank ? "gold" : "cyan",
          evt.playerId
        );
        break;
      }
      case "REQUEST_COUNTERED":
        push(
          evt.outcome === "JOKER_OPEN_COLOR"
            ? `opened ${evt.openColor ?? ""} table`
            : evt.retainedSuit
              ? `stripped rank lock (${SUIT_THEMES[evt.retainedSuit].symbol})`
              : "countered Ace lock",
          "cyan",
          evt.playerId
        );
        break;
      case "PLAYERS_SKIPPED":
        push(
          `jumped ${evt.skippedPlayerIds.map(nameOf).join(", ")}`,
          "emerald",
          evt.actorPlayerId
        );
        break;
      case "DIRECTION_REVERSED":
        push(
          `reversed → ${evt.direction === 1 ? "CW ↻" : "CCW ↺"}`,
          "gold",
          evt.actorPlayerId
        );
        break;
      case "KADI_DECLARED":
        push("called NIKO KADI!", "gold", evt.playerId);
        break;
      case "DECK_RESHUFFLED":
        push(`Deck reshuffled · C${evt.deckCycle} (${evt.cardsRecycled})`, "gold");
        break;
      case "ROUND_WON":
        push("won the round!", "gold", evt.winnerId);
        break;
      default:
        break;
    }
  }

  return entries;
}

export interface GameActivityFeedProps {
  readonly entries: readonly ActivityFeedEntry[];
  readonly open: boolean;
  readonly pendingBombCount: number;
  readonly activeCardRequest: ActiveCardRequest | null;
  readonly openColor: JokerColor | null;
  readonly activeSuit: Suit;
  readonly reducedMotion: boolean;
  readonly compact?: boolean;
  readonly ultraCompact?: boolean;
}

/**
 * Twitch-chat-style borderless live activity overlay tucked cleanly at the bottom-left.
 * Pure shadowed text with soft top fade, pointer-events-none, and height-clamped
 * `ultraCompact` mode so it never collides with the top-left squad list on iPhone Safari landscape.
 */
export function GameActivityFeed({
  entries,
  open,
  pendingBombCount,
  activeCardRequest,
  openColor,
  activeSuit,
  reducedMotion,
  compact = false,
  ultraCompact = false
}: GameActivityFeedProps) {
  if (!open) return null;

  const hasStatusLine =
    pendingBombCount > 0 || activeCardRequest !== null || openColor !== null;

  const maxLines = ultraCompact ? (hasStatusLine ? 1 : 2) : compact ? 3 : 5;
  const recent = entries.slice(-maxLines);
  const suitTheme = SUIT_THEMES[activeCardRequest?.suit ?? activeSuit];

  if (recent.length === 0 && !hasStatusLine) {
    return null;
  }

  const useTopFade = !ultraCompact && recent.length >= 4;

  return (
    <div
      aria-live="polite"
      className={[
        "pointer-events-none absolute bottom-1 left-[max(0.625rem,env(safe-area-inset-left))] z-20 flex max-h-full flex-col justify-end overflow-hidden select-none",
        ultraCompact
          ? "max-w-[175px] gap-0"
          : compact
            ? "max-w-[200px] gap-0.5"
            : "max-w-[240px] gap-0.5 sm:max-w-[270px]"
      ].join(" ")}
      style={
        useTopFade
          ? {
              maskImage:
                "linear-gradient(to bottom, rgba(0,0,0,0.35) 0%, rgba(0,0,0,1) 34%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, rgba(0,0,0,0.35) 0%, rgba(0,0,0,1) 34%)"
            }
          : undefined
      }
    >
      <AnimatePresence initial={false}>
        {recent.map((item, idx) => {
          const isLatest = idx === recent.length - 1;
          const toneClass =
            item.tone === "crimson"
              ? "text-rose-300"
              : item.tone === "cyan"
                ? "text-sky-200"
                : item.tone === "emerald"
                  ? "text-emerald-200"
                  : item.tone === "gold"
                    ? "text-[#F5D68E]"
                    : "text-neutral-200";

          return (
            <motion.p
              key={item.id}
              initial={reducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: isLatest ? 1 : 0.78, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.16 }}
              className={[
                "truncate drop-shadow-[0_1.5px_3px_rgba(0,0,0,0.95)]",
                ultraCompact
                  ? "text-[9.5px] leading-tight"
                  : "text-[10px] leading-snug sm:text-[11px]"
              ].join(" ")}
            >
              {item.actorName && (
                <span
                  className="mr-1 font-extrabold"
                  style={{ color: item.actorColor ?? "#E6C987" }}
                >
                  {item.actorName}
                </span>
              )}
              <span className={toneClass}>{item.text}</span>
            </motion.p>
          );
        })}
      </AnimatePresence>

      {hasStatusLine && (
        <p
          className={[
            "font-mono font-black tracking-wide drop-shadow-[0_1.5px_4px_rgba(0,0,0,0.95)]",
            ultraCompact ? "text-[9px] leading-tight" : "mt-0.5 text-[10px]"
          ].join(" ")}
        >
          {pendingBombCount > 0 ? (
            <span className="text-rose-400">
              ACTIVE BOMB · PICK +{pendingBombCount}
            </span>
          ) : activeCardRequest !== null ? (
            <span className="text-[#F5C451]">
              LOCKED {activeCardRequest.rank}
              {suitTheme.symbol}
            </span>
          ) : (
            <span className="text-sky-300">OPEN {openColor} TABLE</span>
          )}
        </p>
      )}
    </div>
  );
}