"use client";

import {
  type ActiveCardRequest,
  type DomainEvent,
  type JokerColor,
  type Suit,
  formatCardShort
} from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ChevronUp, History } from "lucide-react";
import { SUIT_THEMES } from "@/components/cards/card-tokens";

export interface ActivityFeedEntry {
  readonly id: number;
  readonly text: string;
  readonly tone: "default" | "gold" | "crimson" | "cyan" | "emerald";
}

let feedSeq = 1;

/**
 * Pure mapper turning committed `@kadi/game-engine` DomainEvents into concise,
 * human-readable Last-5-Plays lines.
 */
export function buildActivityEntries(
  events: readonly DomainEvent[],
  playerIdToName: ReadonlyMap<string, string>
): readonly ActivityFeedEntry[] {
  const entries: ActivityFeedEntry[] = [];
  const nameOf = (id: string) => playerIdToName.get(id) ?? id;

  const push = (text: string, tone: ActivityFeedEntry["tone"] = "default") => {
    feedSeq += 1;
    entries.push({ id: feedSeq, text, tone });
  };

  for (const evt of events) {
    switch (evt.type) {
      case "CARDS_PLAYED": {
        const cardsLabel = evt.cards.map(formatCardShort).join(" → ");
        push(`${nameOf(evt.playerId)} played ${cardsLabel}`);
        break;
      }
      case "CARDS_DRAWN":
        if (evt.reason === "BOMB") {
          push(`${nameOf(evt.playerId)} drew +${evt.count} (Bomb)`, "crimson");
        } else if (evt.reason === "UNANSWERED_QUESTION") {
          push(`${nameOf(evt.playerId)} drew +${evt.count} (Unanswered Q)`, "gold");
        } else if (evt.count > 0) {
          push(`${nameOf(evt.playerId)} drew ${evt.count}`);
        }
        break;
      case "BOMB_APPLIED":
        push(
          `${evt.stacked ? "Stacked" : "Armed"} Bomb → Pick +${evt.drawCount}`,
          "crimson"
        );
        break;
      case "BOMB_BLOCKED":
        push(`${nameOf(evt.playerId)} blocked the bomb with Ace`, "cyan");
        break;
      case "BOMB_REDIRECTED":
        push(
          `${nameOf(evt.playerId)} ${evt.method === "KICKBACK" ? "kicked back" : "self-jumped"} +${evt.drawCount} → ${nameOf(evt.targetPlayerId)}`,
          "crimson"
        );
        break;
      case "SUIT_CHANGED": {
        const theme = SUIT_THEMES[evt.suit];
        push(
          evt.requestedRank
            ? `${nameOf(evt.playerId)} locked ${evt.requestedRank}${theme.symbol}`
            : `${nameOf(evt.playerId)} set suit to ${theme.symbol} ${theme.label}`,
          evt.requestedRank ? "gold" : "cyan"
        );
        break;
      }
      case "REQUEST_COUNTERED":
        push(
          evt.outcome === "JOKER_OPEN_COLOR"
            ? `${nameOf(evt.playerId)} opened ${evt.openColor ?? ""} table (2 Jokers)`
            : evt.retainedSuit
              ? `${nameOf(evt.playerId)} stripped rank lock (kept ${SUIT_THEMES[evt.retainedSuit].symbol})`
              : `${nameOf(evt.playerId)} countered the Ace lock`,
          "cyan"
        );
        break;
      case "PLAYERS_SKIPPED":
        push(
          `${nameOf(evt.actorPlayerId)} jumped ${evt.skippedPlayerIds.map(nameOf).join(", ")}`,
          "emerald"
        );
        break;
      case "DIRECTION_REVERSED":
        push(
          `Flow reversed → ${evt.direction === 1 ? "Clockwise ↻" : "Counter-CW ↺"}`,
          "gold"
        );
        break;
      case "KADI_DECLARED":
        push(`${nameOf(evt.playerId)} called NIKO KADI!`, "gold");
        break;
      case "DECK_RESHUFFLED":
        push(
          `Deck reshuffled · Cycle ${evt.deckCycle} (${evt.cardsRecycled} cards)`,
          "gold"
        );
        break;
      case "ROUND_WON":
        push(`${nameOf(evt.winnerId)} won the round!`, "gold");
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
  readonly onToggle: () => void;
}

export function GameActivityFeed({
  entries,
  open,
  pendingBombCount,
  activeCardRequest,
  openColor,
  activeSuit,
  reducedMotion,
  onToggle
}: GameActivityFeedProps) {
  const recent = entries.slice(-5);
  const suitTheme = SUIT_THEMES[activeCardRequest?.suit ?? activeSuit];

  return (
    <div className="pointer-events-auto absolute top-2 left-3 z-20 hidden w-64 flex-col md:flex">
      <button
        type="button"
        onClick={onToggle}
        className="flex items-center justify-between rounded-xl border border-white/15 bg-[#12151B]/82 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#E6C987] shadow-lg backdrop-blur-md hover:border-[#C49A52]/60"
      >
        <span className="inline-flex items-center gap-1.5">
          <History className="h-3.5 w-3.5" />
          Game Activity ({recent.length})
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="mt-1.5 flex flex-col gap-1.5 rounded-2xl border border-white/12 bg-[#10141B]/86 p-2.5 text-[11px] shadow-2xl backdrop-blur-md"
          >
            {recent.length === 0 ? (
              <p className="py-1 text-center text-[10px] text-neutral-400">
                Waiting for opening move...
              </p>
            ) : (
              <ul className="flex flex-col gap-1">
                {recent.map((item, idx) => {
                  const isLatest = idx === recent.length - 1;
                  const toneClass =
                    item.tone === "crimson"
                      ? "text-rose-300"
                      : item.tone === "cyan"
                        ? "text-sky-300"
                        : item.tone === "emerald"
                          ? "text-emerald-300"
                          : item.tone === "gold"
                            ? "text-[#E6C987]"
                            : "text-neutral-200";
                  return (
                    <li
                      key={item.id}
                      className={[
                        "rounded-lg px-2 py-1 leading-snug",
                        isLatest ? "bg-white/8 font-semibold" : "opacity-75",
                        toneClass
                      ].join(" ")}
                    >
                      {item.text}
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Live Table Constraint Footer */}
            {(pendingBombCount > 0 || activeCardRequest !== null || openColor !== null) && (
              <div className="border-t border-white/10 pt-1.5 font-mono text-[10px] font-bold">
                {pendingBombCount > 0 ? (
                  <span className="text-rose-300">
                    CURRENT PENALTY: PICK +{pendingBombCount}
                  </span>
                ) : activeCardRequest !== null ? (
                  <span className="text-[#E6C987]">
                    CARD LOCK: {activeCardRequest.rank}
                    {suitTheme.symbol} (OR A / JOKER)
                  </span>
                ) : (
                  <span className="text-sky-300">
                    OPEN COLOR: {openColor} ({openColor === "RED" ? "♥/♦" : "♣/♠"})
                  </span>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}