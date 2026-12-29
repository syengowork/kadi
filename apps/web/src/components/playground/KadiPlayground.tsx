"use client";

import {
  type BombAccumulationRule,
  type BombStackingRule,
  type DomainEvent,
  type GameAction,
  type GameModePresetId,
  type InternalGameState,
  type QuestionChainMode,
  type RequestableRank,
  type RulesConfig,
  type Suit,
  type WinConditionRule,
  GAME_MODE_PRESETS,
  NAIROBI_STREET_RULES,
  REQUESTABLE_RANKS,
  SUITS,
  applyAction,
  canArrangeAsWinningSequence,
  canPlayerDeclareKadiNow,
  formatCardShort,
  getCurrentPlayer,
  getTopDiscard,
  projectPrivateView,
  projectPublicView,
  resolveRulesConfig,
  validatePlayMove
} from "@kadi/game-engine";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  Layers,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Undo2
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { MiniCard } from "./MiniCard";
import { PLAYGROUND_PRESETS, createStandardRound } from "./presets";

interface LogEntry {
  readonly id: number;
  readonly revision: number;
  readonly actionType: GameAction["type"];
  readonly playerId: string;
  readonly status: "ACCEPTED" | "REPLAYED" | "REJECTED";
  readonly detail: string;
  readonly events?: readonly DomainEvent[];
}

const PRESET_MODE_ORDER: readonly GameModePresetId[] = [
  "NAIROBI_STREET",
  "CLASSIC_LOUNGE",
  "TOP_CARD_BLITZ",
  "SUDDEN_SINGLE"
];

const SUIT_DISPLAY: Readonly<
  Record<Suit, { label: string; symbol: string; color: string }>
> = {
  HEARTS: {
    label: "Hearts",
    symbol: "♥",
    color: "text-rose-300 border-rose-500/50 bg-rose-500/15"
  },
  DIAMONDS: {
    label: "Diamonds",
    symbol: "♦",
    color: "text-amber-300 border-amber-400/50 bg-amber-500/15"
  },
  CLUBS: {
    label: "Clubs",
    symbol: "♣",
    color: "text-emerald-300 border-emerald-500/50 bg-emerald-500/15"
  },
  SPADES: {
    label: "Spades",
    symbol: "♠",
    color: "text-sky-300 border-sky-500/50 bg-sky-500/15"
  }
};

function summarizeEvents(events: readonly DomainEvent[]): string {
  if (events.length === 0) return "No events";
  return events
    .map((evt) => {
      switch (evt.type) {
        case "CARDS_PLAYED":
          return `${evt.playerId} played [${evt.cards.map(formatCardShort).join(" -> ")}]`;
        case "CARDS_DRAWN":
          return `${evt.playerId} drew ${evt.count} (${evt.reason})`;
        case "BOMB_APPLIED":
          return `BOMB +${evt.drawCount} (${evt.lastRank}${evt.stacked ? ", stacked" : ""})`;
        case "BOMB_BLOCKED":
          return `${evt.playerId} blocked bomb with Ace`;
        case "BOMB_REDIRECTED":
          return `${evt.playerId} redirected bomb +${evt.drawCount} (${evt.method}) -> ${evt.targetPlayerId}`;
        case "REQUEST_COUNTERED":
          return `${evt.playerId} countered request (${evt.outcome})`;
        case "SUIT_CHANGED":
          return `${evt.playerId} set suit to ${evt.suit}${
            evt.requestedRank ? ` (${evt.requestedRank})` : ""
          } (${evt.reason})`;
        case "PLAYERS_SKIPPED":
          return `${evt.actorPlayerId} skipped [${evt.skippedPlayerIds.join(", ")}]`;
        case "DIRECTION_REVERSED":
          return `${evt.actorPlayerId} reversed x${evt.reverseCount} (dir ${
            evt.direction === 1 ? "CW" : "CCW"
          })`;
        case "KADI_DECLARED":
          return `${evt.playerId} called NIKO KADI!`;
        case "KADI_RESET":
          return `${evt.playerId} Kadi status reset`;
        case "PLAYER_BECAME_CARDLESS":
          return `${evt.playerId} became CARDLESS`;
        case "PLAYER_CLEARED_CARDLESS":
          return `${evt.playerId} cleared cardless`;
        case "PLAYER_PASSED_CARDLESS":
          return `${evt.playerId} passed (cardless, empty deck)`;
        case "LAST_DRAW_CARD_TAKEN":
          return `${evt.playerId} drew the final card in draw pile`;
        case "DECK_RESHUFFLED":
          return `Deck reshuffled (Cycle ${evt.deckCycle} · ${evt.cardsRecycled} cards recycled)`;
        case "DRAW_PILE_EXHAUSTED":
          return "Draw pile exhausted (no recyclable discards)";
        case "ROUND_WON":
          return `${evt.winnerId} WON THE ROUND!`;
        case "ROUND_STALLED":
          return `Round stalled (${evt.reason})`;
      }
    })
    .join(" · ");
}

export function KadiPlayground() {
  const [activeMode, setActiveMode] = useState<GameModePresetId | "CUSTOM">(
    "NAIROBI_STREET"
  );
  const [playerCount, setPlayerCount] = useState<number>(3);
  const [seed, setSeed] = useState<string>("kadi-mvp-1");
  const [rules, setRules] = useState<RulesConfig>(NAIROBI_STREET_RULES);
  const [state, setState] = useState<InternalGameState>(() =>
    createStandardRound(3, "kadi-mvp-1", NAIROBI_STREET_RULES)
  );
  const [history, setHistory] = useState<InternalGameState[]>([]);
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [declareKadiOnPlay, setDeclareKadiOnPlay] = useState<boolean>(false);
  const [draftRequestRank, setDraftRequestRank] = useState<RequestableRank | "">(
    ""
  );
  const [actorOverride, setActorOverride] = useState<string>("AUTO");
  const [peekAllHands, setPeekAllHands] = useState<boolean>(true);
  const [inspectorTab, setInspectorTab] = useState<
    "events" | "public" | "private" | "internal"
  >("events");
  const [actionSeq, setActionSeq] = useState<number>(1);
  const [lastAction, setLastAction] = useState<GameAction | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const currentPlayer = getCurrentPlayer(state);
  const topDiscard = getTopDiscard(state);
  const activeActorId =
    actorOverride === "AUTO" ? currentPlayer.id : actorOverride;
  const activeActor =
    state.players.find((p) => p.id === activeActorId) ?? currentPlayer;

  const publicView = useMemo(() => projectPublicView(state), [state]);
  const privateView = useMemo(
    () => projectPrivateView(state, activeActor.id),
    [state, activeActor.id]
  );

  const liveValidation = useMemo(() => {
    if (selectedCardIds.length === 0) {
      return null;
    }
    return validatePlayMove(state, activeActor, selectedCardIds);
  }, [state, activeActor, selectedCardIds]);

  const playableCardIds = useMemo<ReadonlySet<string>>(() => {
    const set = new Set<string>();
    if (
      state.phase === "ROUND_OVER" ||
      state.phase === "CHOOSING_SUIT" ||
      activeActor.id !== currentPlayer.id
    ) {
      return set;
    }
    for (const card of activeActor.hand) {
      if (selectedCardIds.includes(card.id)) {
        set.add(card.id);
        continue;
      }
      const ids =
        selectedCardIds.length > 0 ? [...selectedCardIds, card.id] : [card.id];
      if (validatePlayMove(state, activeActor, ids).ok) {
        set.add(card.id);
      }
    }
    return set;
  }, [activeActor, currentPlayer.id, selectedCardIds, state]);

  const remainingCanWin = useMemo(() => {
    if (liveValidation === null || !liveValidation.ok) {
      return false;
    }
    const { sequence, remainingHand } = liveValidation.move;
    if (sequence.kind === "QUESTION_UNANSWERED" || remainingHand.length === 0) {
      return false;
    }
    return canArrangeAsWinningSequence(remainingHand, state.rules);
  }, [liveValidation, state.rules]);

  const resetWithState = (nextState: InternalGameState, label: string) => {
    setState(nextState);
    setPlayerCount(nextState.players.length);
    setRules(nextState.rules);
    setHistory([]);
    setSelectedCardIds([]);
    setDeclareKadiOnPlay(false);
    setDraftRequestRank("");
    setActorOverride("AUTO");
    setLastAction(null);
    setLogs([
      {
        id: 0,
        revision: 0,
        actionType: "DRAW_CARD",
        playerId: "SYSTEM",
        status: "ACCEPTED",
        detail: `Initialized: ${label}`
      }
    ]);
    setActionSeq(1);
  };

  const handleStartNewRound = (
    nextPlayerCount: number = playerCount,
    nextSeed: string = seed,
    nextRules: RulesConfig = rules
  ) => {
    const fresh = createStandardRound(nextPlayerCount, nextSeed, nextRules);
    resetWithState(
      fresh,
      `${nextPlayerCount}P standard round (seed: "${nextSeed}")`
    );
  };

  const handleApplyModePreset = (modeId: GameModePresetId) => {
    const nextRules = GAME_MODE_PRESETS[modeId].rules;
    setActiveMode(modeId);
    setRules(nextRules);
    handleStartNewRound(playerCount, seed, nextRules);
  };

  const handlePatchRules = (patch: Partial<RulesConfig>) => {
    const nextRules = resolveRulesConfig({ ...rules, ...patch });
    setActiveMode("CUSTOM");
    setRules(nextRules);
    handleStartNewRound(playerCount, seed, nextRules);
  };

  const handleLoadPreset = (presetId: string) => {
    const preset = PLAYGROUND_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const targetRules = preset.recommendedMode
      ? GAME_MODE_PRESETS[preset.recommendedMode].rules
      : rules;
    if (preset.recommendedMode) {
      setActiveMode(preset.recommendedMode);
    }
    const fresh = preset.build(targetRules, seed);
    resetWithState(fresh, `Preset "${preset.label}"`);
  };

  const dispatchAction = (action: GameAction) => {
    const result = applyAction(state, action);
    setLastAction(action);
    const nextLogId = actionSeq;
    setActionSeq((prev) => prev + 1);

    if (result.ok) {
      if (!result.idempotentReplay) {
        setHistory((prev) => [...prev, state]);
        setState(result.state);
        setSelectedCardIds([]);
        setDeclareKadiOnPlay(false);
        setDraftRequestRank("");
      }

      setLogs((prev) => [
        {
          id: nextLogId,
          revision: result.committedRevision,
          actionType: action.type,
          playerId: action.playerId,
          status: result.idempotentReplay ? "REPLAYED" : "ACCEPTED",
          detail: result.idempotentReplay
            ? `Idempotent replay (rev ${result.committedRevision}): ${summarizeEvents(result.events)}`
            : summarizeEvents(result.events),
          events: result.events
        },
        ...prev
      ]);
    } else {
      setLogs((prev) => [
        {
          id: nextLogId,
          revision: state.revision,
          actionType: action.type,
          playerId: action.playerId,
          status: "REJECTED",
          detail: `${result.code}: ${result.message}`
        },
        ...prev
      ]);
    }
  };

  const nextActionId = (prefix: string) => `${prefix}-${actionSeq}`;

  const handleToggleCard = (cardId: string) => {
    setSelectedCardIds((prev) =>
      prev.includes(cardId)
        ? prev.filter((id) => id !== cardId)
        : [...prev, cardId]
    );
  };

  const handlePlaySelected = () => {
    dispatchAction({
      type: "PLAY_CARDS",
      actionId: nextActionId("play"),
      expectedRevision: state.revision,
      playerId: activeActor.id,
      cardIds: selectedCardIds,
      declareKadi: declareKadiOnPlay ? true : undefined
    });
  };

  const handleDraw = () => {
    dispatchAction({
      type: "DRAW_CARD",
      actionId: nextActionId("draw"),
      expectedRevision: state.revision,
      playerId: activeActor.id
    });
  };

  const handleChooseSuit = (suit: Suit) => {
    const rank =
      state.pendingSuitChoice?.allowRankRequest && draftRequestRank !== ""
        ? draftRequestRank
        : null;
    dispatchAction({
      type: "CHOOSE_SUIT",
      actionId: nextActionId("suit"),
      expectedRevision: state.revision,
      playerId: state.pendingSuitChoice?.playerId ?? activeActor.id,
      suit,
      rank
    });
  };

  const handleDeclareKadi = (playerId: string) => {
    dispatchAction({
      type: "DECLARE_KADI",
      actionId: nextActionId("kadi"),
      expectedRevision: state.revision,
      playerId
    });
  };

  const handleReplayLastAction = () => {
    if (!lastAction) return;
    dispatchAction(lastAction);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    if (!previous) return;
    setHistory((prev) => prev.slice(0, -1));
    setState(previous);
    setSelectedCardIds([]);
    setDeclareKadiOnPlay(false);
    setDraftRequestRank("");
  };

  const suitStyle = SUIT_DISPLAY[state.activeSuit];

  return (
    <div className="min-h-dvh bg-[#06080D] text-[#E8E0D1]">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 p-4 md:p-6">
        {/* Header & Top Controls */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/12 border-t-2 border-t-[#C49A52] bg-[#0B0E14]/95 p-4 shadow-xl">
          <div className="flex items-start gap-3">
            <Link
              href="/"
              aria-label="Back to Home"
              className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/12 bg-white/5 text-neutral-300 transition hover:border-[#E6C987]/65 hover:text-[#E6C987]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-serif text-lg font-black tracking-wide text-white sm:text-xl">
                  Kadi Engine Playground
                </h1>
                <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                  rev {state.revision}
                </span>
                <span className="rounded border border-white/12 bg-white/5 px-2 py-0.5 font-mono text-[11px] text-neutral-300">
                  {state.phase}
                </span>
                <span className="rounded border border-[#C49A52]/45 bg-[#C49A52]/15 px-2 py-0.5 font-mono text-[11px] text-[#E6C987]">
                  cycle {state.deckCycle}
                </span>
              </div>
              <p className="mt-1 text-xs text-neutral-400">
                Deterministic harness over{" "}
                <code className="text-[#E6C987]">@kadi/game-engine</code> — test
                sequences, win gates, Joker bombs, Kadi windows, and projections.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href="/table"
              className="rounded-md border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-neutral-300 transition hover:border-[#E6C987]/60 hover:text-white"
            >
              Solo Table
            </Link>
            <Link
              href="/lobby"
              className="rounded-md border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-neutral-300 transition hover:border-[#E6C987]/60 hover:text-white"
            >
              Lobby
            </Link>

            <button
              type="button"
              onClick={() => setPeekAllHands((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-neutral-200 transition hover:border-[#E6C987]/55"
            >
              {peekAllHands ? (
                <Eye className="h-3.5 w-3.5 text-[#E6C987]" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
              {peekAllHands ? "All Hands" : "Active Only"}
            </button>

            <button
              type="button"
              disabled={history.length === 0}
              onClick={handleUndo}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-neutral-200 transition hover:border-white/30 disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo ({history.length})
            </button>

            <button
              type="button"
              disabled={lastAction === null}
              onClick={handleReplayLastAction}
              className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-500/15 px-2.5 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/25 disabled:opacity-40"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Replay
            </button>

            <button
              type="button"
              onClick={() => handleStartNewRound()}
              className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-[#C49A52] to-[#E6C987] px-3 py-1.5 text-xs font-black text-neutral-950 transition hover:brightness-110"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Round
            </button>
          </div>
        </header>

        {/* Scenario Presets & Mode/Rules Matrix */}
        <section className="grid gap-4 rounded-xl border border-white/12 bg-[#0B0E14]/90 p-4 lg:grid-cols-12">
          <div className="flex flex-col gap-3 lg:col-span-5">
            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#E6C987]">
                Game Mode Preset
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {PRESET_MODE_ORDER.map((modeId) => {
                  const active = activeMode === modeId;
                  return (
                    <button
                      key={modeId}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleApplyModePreset(modeId)}
                      className={[
                        "rounded-md border px-2.5 py-1.5 text-left text-xs font-bold transition",
                        active
                          ? "border-[#E6C987] bg-[#C49A52]/20 text-white"
                          : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25"
                      ].join(" ")}
                    >
                      {GAME_MODE_PRESETS[modeId].name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-400">
                Scenario Fixtures
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PLAYGROUND_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.description}
                    onClick={() => handleLoadPreset(preset.id)}
                    className="rounded-md border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-neutral-200 transition hover:border-[#E6C987]/65 hover:text-[#E6C987]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:col-span-7">
            <label className="flex flex-col gap-1 text-[11px] text-neutral-400">
              Players
              <select
                value={playerCount}
                onChange={(e) => {
                  const count = Number(e.target.value);
                  setPlayerCount(count);
                  handleStartNewRound(count, seed, rules);
                }}
                className="rounded-md border border-white/15 bg-black/55 px-2 py-1.5 text-xs text-neutral-100"
              >
                {[2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} Players
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-neutral-400">
              Seed
              <input
                type="text"
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                className="rounded-md border border-white/15 bg-black/55 px-2 py-1.5 font-mono text-xs text-neutral-100"
              />
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-neutral-400">
              Bomb Stacking
              <select
                value={rules.bombStacking}
                onChange={(e) =>
                  handlePatchRules({
                    bombStacking: e.target.value as BombStackingRule
                  })
                }
                className="rounded-md border border-white/15 bg-black/55 px-2 py-1.5 text-xs text-neutral-100"
              >
                <option value="SAME_RANK">SAME_RANK</option>
                <option value="CROSS_STACK">CROSS_STACK</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-neutral-400">
              Bomb Accumulation
              <select
                value={rules.bombAccumulation}
                onChange={(e) =>
                  handlePatchRules({
                    bombAccumulation: e.target.value as BombAccumulationRule
                  })
                }
                className="rounded-md border border-white/15 bg-black/55 px-2 py-1.5 text-xs text-neutral-100"
              >
                <option value="CUMULATIVE">CUMULATIVE</option>
                <option value="TOP_CARD_ONLY">TOP_CARD_ONLY</option>
                <option value="PASS_FIXED">PASS_FIXED</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-neutral-400">
              Question Chains
              <select
                value={rules.questionChainMode}
                onChange={(e) =>
                  handlePatchRules({
                    questionChainMode: e.target.value as QuestionChainMode
                  })
                }
                className="rounded-md border border-white/15 bg-black/55 px-2 py-1.5 text-xs text-neutral-100"
              >
                <option value="FREE_MIXED">FREE_MIXED</option>
                <option value="SAME_SUIT_MIXED">SAME_SUIT_MIXED</option>
                <option value="SAME_RANK_ONLY">SAME_RANK_ONLY</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-neutral-400">
              Win Condition
              <select
                value={rules.winCondition}
                onChange={(e) =>
                  handlePatchRules({
                    winCondition: e.target.value as WinConditionRule
                  })
                }
                className="rounded-md border border-white/15 bg-black/55 px-2 py-1.5 text-xs text-neutral-100"
              >
                <option value="STACK_ALLOWED">STACK_ALLOWED</option>
                <option value="SINGLE_CARD_ONLY">SINGLE_CARD_ONLY</option>
              </select>
            </label>

            <label className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-neutral-200">
              <input
                type="checkbox"
                checked={rules.cardlessBlocksWin}
                onChange={(e) =>
                  handlePatchRules({ cardlessBlocksWin: e.target.checked })
                }
              />
              Cardless Blocks Win
            </label>

            <label className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-neutral-200">
              <input
                type="checkbox"
                checked={rules.requireAllPlayersPlayedToWin}
                onChange={(e) =>
                  handlePatchRules({
                    requireAllPlayersPlayedToWin: e.target.checked
                  })
                }
              />
              All Played to Win
            </label>

            <label className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-neutral-200">
              <input
                type="checkbox"
                checked={rules.allowAnyBombOnTopJoker}
                onChange={(e) =>
                  handlePatchRules({ allowAnyBombOnTopJoker: e.target.checked })
                }
              />
              Any Bomb on Joker
            </label>
          </div>
        </section>

        {/* Main Grid: Table & Hands (Left) + Inspector (Right) */}
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-7">
            {/* Table State Card */}
            <section className="rounded-xl border border-white/12 bg-[#0B0E14]/92 p-5 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-5">
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Top Discard
                    </span>
                    <MiniCard card={topDiscard} disabled />
                  </div>

                  <div className="flex flex-col gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-neutral-400">Active Suit:</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-semibold ${suitStyle.color}`}
                      >
                        {suitStyle.symbol} {suitStyle.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-neutral-300">
                      <ArrowLeftRight className="h-3.5 w-3.5 text-neutral-400" />
                      <span>
                        Direction:{" "}
                        <strong>
                          {state.direction === 1
                            ? "Clockwise (+1)"
                            : "Counter-CW (-1)"}
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-neutral-300 tabular-nums">
                      <Layers className="h-3.5 w-3.5 text-neutral-400" />
                      <span>
                        Draw: <strong>{state.drawPile.length}</strong> · Discard:{" "}
                        <strong>{state.discardPile.length}</strong> · Cycle:{" "}
                        <strong>{state.deckCycle}</strong>
                      </span>
                    </div>

                    <div className="text-neutral-300">
                      Current Turn:{" "}
                      <strong className="text-[#E6C987]">
                        {currentPlayer.nickname} ({currentPlayer.id})
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Active Pending Banners */}
                <div className="flex flex-col items-end gap-2">
                  {state.pendingBomb !== null && (
                    <div className="flex items-center gap-2 rounded-lg border border-rose-500/60 bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-200">
                      <Flame className="h-4 w-4 text-rose-400" />
                      PICK +{state.pendingBomb.drawCount} ({state.pendingBomb.lastRank})
                    </div>
                  )}

                  {state.activeCardRequest !== null && (
                    <div className="flex items-center gap-1.5 rounded-lg border border-[#E6C987]/60 bg-[#C49A52]/20 px-3 py-1.5 font-mono text-xs font-bold text-[#F5E4BE]">
                      <Lock className="h-3.5 w-3.5 text-[#E6C987]" />
                      LOCK: {state.activeCardRequest.rank}
                      {SUIT_DISPLAY[state.activeCardRequest.suit].symbol}
                    </div>
                  )}

                  {state.openColor !== null && (
                    <div
                      className={[
                        "rounded-lg border px-3 py-1.5 font-mono text-xs font-bold",
                        state.openColor === "RED"
                          ? "border-rose-400/60 bg-rose-500/18 text-rose-200"
                          : "border-sky-400/60 bg-sky-500/18 text-sky-200"
                      ].join(" ")}
                    >
                      OPEN COLOR: {state.openColor}
                    </div>
                  )}

                  {state.phase === "ROUND_OVER" && (
                    <div className="flex items-center gap-2 rounded-lg border border-emerald-400/60 bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-200">
                      <Sparkles className="h-4 w-4 text-emerald-300" />
                      {state.endReason === "WIN"
                        ? `WINNER: ${state.winnerId}`
                        : "ROUND STALLED (EXHAUSTED DECK)"}
                    </div>
                  )}

                  {state.kadiWindow !== null && (
                    <div className="rounded-md border border-amber-400/50 bg-amber-400/15 px-2.5 py-1 text-xs font-medium text-amber-200">
                      Kadi Window Open: <strong>{state.kadiWindow.playerId}</strong>
                    </div>
                  )}
                </div>
              </div>

              {/* Suit + Optional Double-Request Rank Picker */}
              {state.phase === "CHOOSING_SUIT" && state.pendingSuitChoice !== null && (
                <div className="mt-4 rounded-lg border border-[#C49A52]/55 bg-[#C49A52]/10 p-3">
                  <p className="text-xs font-semibold text-[#F5E4BE]">
                    {state.pendingSuitChoice.playerId} must choose the next active suit
                    {state.pendingSuitChoice.allowRankRequest
                      ? " (optional Rank Lock available)"
                      : ""}{" "}
                    — {state.pendingSuitChoice.reason}:
                  </p>

                  {state.pendingSuitChoice.allowRankRequest && (
                    <div className="mt-2 flex flex-wrap items-center gap-1">
                      <span className="mr-1 font-mono text-[10px] uppercase text-neutral-400">
                        Rank Lock:
                      </span>
                      <button
                        type="button"
                        onClick={() => setDraftRequestRank("")}
                        className={[
                          "rounded px-2 py-0.5 font-mono text-[10px] font-bold",
                          draftRequestRank === ""
                            ? "bg-[#C49A52] text-neutral-950"
                            : "bg-white/5 text-neutral-300 hover:bg-white/10"
                        ].join(" ")}
                      >
                        Suit Only
                      </button>
                      {REQUESTABLE_RANKS.map((rank) => (
                        <button
                          key={rank}
                          type="button"
                          onClick={() => setDraftRequestRank(rank)}
                          className={[
                            "rounded px-2 py-0.5 font-mono text-[10px] font-bold",
                            draftRequestRank === rank
                              ? "bg-[#C49A52] text-neutral-950"
                              : "bg-white/5 text-neutral-300 hover:bg-white/10"
                          ].join(" ")}
                        >
                          {rank}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {SUITS.map((suit) => {
                      const meta = SUIT_DISPLAY[suit];
                      return (
                        <button
                          key={suit}
                          type="button"
                          onClick={() => handleChooseSuit(suit)}
                          className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition hover:brightness-125 ${meta.color}`}
                        >
                          {meta.symbol} {meta.label}
                          {state.pendingSuitChoice?.allowRankRequest &&
                          draftRequestRank !== ""
                            ? ` (${draftRequestRank})`
                            : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Action Bar + Live Validation */}
              <div className="mt-5 flex flex-col gap-3 border-t border-white/10 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-neutral-400">
                    <span>Act As:</span>
                    <select
                      value={actorOverride}
                      onChange={(e) => {
                        setActorOverride(e.target.value);
                        setSelectedCardIds([]);
                      }}
                      className="rounded-md border border-white/15 bg-black/55 px-2 py-1 text-xs text-neutral-100"
                    >
                      <option value="AUTO">
                        AUTO ({currentPlayer.nickname} · {currentPlayer.id})
                      </option>
                      {state.players.map((p) => (
                        <option key={p.id} value={p.id}>
                          Force {p.nickname} ({p.id})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-black/45 px-2.5 py-1.5 text-xs text-neutral-200">
                      <input
                        type="checkbox"
                        checked={declareKadiOnPlay}
                        onChange={(e) => setDeclareKadiOnPlay(e.target.checked)}
                      />
                      Play &amp; Niko Kadi
                      {remainingCanWin && (
                        <span className="rounded bg-[#C49A52]/25 px-1 font-mono text-[10px] font-bold text-[#E6C987]">
                          ELIGIBLE
                        </span>
                      )}
                    </label>

                    <button
                      type="button"
                      onClick={() => setSelectedCardIds([])}
                      disabled={selectedCardIds.length === 0}
                      className="rounded-md border border-white/12 px-3 py-1.5 text-xs font-medium text-neutral-300 hover:bg-white/10 disabled:opacity-40"
                    >
                      Clear
                    </button>

                    <button
                      type="button"
                      onClick={handleDraw}
                      className="rounded-md border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-semibold text-white hover:border-[#E6C987]/60"
                    >
                      {state.pendingBomb !== null
                        ? `Draw Bomb (+${state.pendingBomb.drawCount})`
                        : "Draw Card"}
                    </button>

                    <button
                      type="button"
                      onClick={handlePlaySelected}
                      className={[
                        "inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-black transition",
                        liveValidation?.ok &&
                        liveValidation.move.winBlockedReason !== null
                          ? "border border-amber-400/70 bg-amber-950/80 text-amber-200 hover:bg-amber-900/80"
                          : "bg-emerald-400 text-neutral-950 hover:bg-emerald-300"
                      ].join(" ")}
                    >
                      <Play className="h-3.5 w-3.5" />
                      {liveValidation?.ok && liveValidation.move.wouldWin
                        ? "Win"
                        : liveValidation?.ok &&
                            liveValidation.move.winBlockedReason !== null
                          ? "Go Cardless"
                          : `Play (${selectedCardIds.length})`}
                    </button>
                  </div>
                </div>

                {/* Live Sequence / Move Validator Preview */}
                {liveValidation !== null && (
                  <div
                    className={[
                      "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs",
                      liveValidation.ok
                        ? liveValidation.move.winBlockedReason !== null
                          ? "border-amber-400/50 bg-amber-500/12 text-amber-200"
                          : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                        : "border-rose-500/40 bg-rose-500/10 text-rose-200"
                    ].join(" ")}
                  >
                    {liveValidation.ok ? (
                      liveValidation.move.winBlockedReason !== null ? (
                        <>
                          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
                          <span>
                            Valid <strong>{liveValidation.move.sequence.kind}</strong> ·{" "}
                            <strong>
                              WIN LOCKED ({liveValidation.move.winBlockedReason})
                            </strong>{" "}
                            — playing out leaves {activeActor.nickname} CARDLESS (or
                            draw instead).
                          </span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                          <span>
                            Valid <strong>{liveValidation.move.sequence.kind}</strong>
                            {liveValidation.move.sequence.endsOnSuit
                              ? ` -> suit ${liveValidation.move.sequence.endsOnSuit}`
                              : " (preserves/chooses suit)"}
                            {liveValidation.move.wouldWin ? " · WINNING FINISH!" : ""}
                          </span>
                        </>
                      )
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                        <span>
                          <strong>{liveValidation.code}</strong>:{" "}
                          {liveValidation.message} (You can still click Play to test
                          engine rejection.)
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* Players & Hands */}
            <section className="flex flex-col gap-3">
              {state.players.map((player, index) => {
                const isTurn = index === state.currentPlayerIndex;
                const isActor = player.id === activeActor.id;
                const canDeclareNow = canPlayerDeclareKadiNow(state, player.id);
                const showCards = peekAllHands || isActor;

                return (
                  <div
                    key={player.id}
                    className={[
                      "rounded-xl border p-4 transition",
                      isTurn
                        ? "border-[#E6C987]/65 bg-[#0E131D]"
                        : "border-white/10 bg-[#0B0E14]/80"
                    ].join(" ")}
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-white">
                          {player.nickname}
                        </span>
                        <span className="font-mono text-xs text-neutral-400">
                          ({player.id})
                        </span>
                        <span className="rounded bg-white/8 px-2 py-0.5 font-mono text-[11px] font-medium text-neutral-300 tabular-nums">
                          {player.hand.length} cards
                        </span>
                        {isTurn && (
                          <span className="rounded bg-[#C49A52]/25 px-2 py-0.5 font-mono text-[10px] font-bold text-[#E6C987]">
                            TURN
                          </span>
                        )}
                        {!player.hasTakenTurn && (
                          <span
                            title="Has not played or drawn yet — blocks round wins"
                            className="rounded border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-300"
                          >
                            UNPLAYED
                          </span>
                        )}
                        {player.hasDeclaredKadi && (
                          <span className="rounded bg-fuchsia-500/25 px-2 py-0.5 font-mono text-[10px] font-bold text-fuchsia-200">
                            NIKO KADI!
                          </span>
                        )}
                        {player.isCardless && (
                          <span className="rounded bg-rose-500/25 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-200">
                            CARDLESS
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {canDeclareNow && (
                          <button
                            type="button"
                            onClick={() => handleDeclareKadi(player.id)}
                            className="animate-pulse rounded-md bg-fuchsia-500 px-3 py-1 text-xs font-bold text-white hover:bg-fuchsia-400"
                          >
                            Call NIKO KADI!
                          </button>
                        )}
                        {!canDeclareNow && !player.hasDeclaredKadi && (
                          <button
                            type="button"
                            onClick={() => handleDeclareKadi(player.id)}
                            className="rounded-md border border-white/12 px-2 py-1 text-[11px] text-neutral-400 transition hover:border-white/30 hover:text-neutral-200"
                          >
                            Test False Kadi
                          </button>
                        )}
                      </div>
                    </div>

                    {player.hand.length === 0 ? (
                      <p className="text-xs italic text-neutral-500">
                        Empty hand (
                        {player.isCardless
                          ? "Cardless — must draw on turn"
                          : "Finished"}
                        )
                      </p>
                    ) : showCards ? (
                      <div className="flex flex-wrap gap-2">
                        {player.hand.map((card) => {
                          const orderIdx = isActor
                            ? selectedCardIds.indexOf(card.id)
                            : -1;
                          return (
                            <MiniCard
                              key={card.id}
                              card={card}
                              compact={player.hand.length > 10}
                              disabled={!isActor}
                              playable={isActor && playableCardIds.has(card.id)}
                              selectionOrder={orderIdx >= 0 ? orderIdx + 1 : null}
                              onClick={() => handleToggleCard(card.id)}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {player.hand.map((card) => (
                          <div
                            key={card.id}
                            className="flex h-14 w-10 items-center justify-center rounded-lg border border-white/12 bg-white/5 font-mono text-xs font-bold text-neutral-500"
                          >
                            ?
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          </div>

          {/* Right Column: Events & State Inspector */}
          <aside className="flex flex-col overflow-hidden rounded-xl border border-white/12 bg-[#0B0E14]/92 shadow-xl lg:col-span-5">
            <div className="flex flex-wrap gap-1 border-b border-white/10 bg-black/40 p-2 text-xs">
              {(
                [
                  { id: "events", label: `Event Log (${logs.length})` },
                  { id: "public", label: "PublicView" },
                  { id: "private", label: `Private (${activeActor.id})` },
                  { id: "internal", label: "InternalState" }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInspectorTab(tab.id)}
                  className={[
                    "rounded-md px-2.5 py-1.5 font-medium transition",
                    inspectorTab === tab.id
                      ? "bg-[#C49A52] font-bold text-neutral-950"
                      : "text-neutral-400 hover:text-neutral-200"
                  ].join(" ")}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="max-h-[760px] flex-1 overflow-auto p-4">
              {inspectorTab === "events" ? (
                logs.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    Execute a play, draw, or Kadi action to inspect domain events and
                    engine errors.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {logs.map((entry) => (
                      <li
                        key={entry.id}
                        className="rounded-lg border border-white/10 bg-black/40 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-neutral-200">
                            rev {entry.revision} · {entry.playerId} ·{" "}
                            {entry.actionType}
                          </span>
                          <span
                            className={[
                              "rounded px-1.5 py-0.5 font-mono text-[10px] font-bold",
                              entry.status === "ACCEPTED"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : entry.status === "REPLAYED"
                                  ? "bg-sky-500/20 text-sky-300"
                                  : "bg-rose-500/20 text-rose-300"
                            ].join(" ")}
                          >
                            {entry.status}
                          </span>
                        </div>
                        <p className="mt-1.5 text-neutral-300">{entry.detail}</p>
                      </li>
                    ))}
                  </ul>
                )
              ) : (
                <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-neutral-300">
                  {JSON.stringify(
                    inspectorTab === "public"
                      ? publicView
                      : inspectorTab === "private"
                        ? privateView
                        : state,
                    null,
                    2
                  )}
                </pre>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}