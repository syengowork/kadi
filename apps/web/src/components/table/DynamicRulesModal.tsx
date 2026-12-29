"use client";

import type { RulesConfig } from "@kadi/game-engine";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Flame,
  HelpCircle,
  Keyboard,
  Shield,
  Sparkles,
  Trophy,
  X
} from "lucide-react";

export interface DynamicRulesModalProps {
  readonly open: boolean;
  readonly modeLabel: string;
  readonly rules: RulesConfig;
  readonly reducedMotion: boolean;
  readonly onClose: () => void;
}

/**
 * Live rules & card-abilities reference dynamically generated from the active `RulesConfig`
 * so players always see the exact rules enforced at this table.
 */
export function DynamicRulesModal({
  open,
  modeLabel,
  rules,
  reducedMotion,
  onClose
}: DynamicRulesModalProps) {
  const bombStackSummary =
    rules.bombStacking === "CROSS_STACK"
      ? "Bomb ni Bomb ON: Any bomb (2, 3, Joker) can stack on any other bomb in any order — even mixed in one turn as long as the first card matches the table."
      : "Same-Rank Stacking: 2 stacks only on 2, 3 only on 3, and Joker only on Joker.";

  const bombPenaltySummary =
    rules.bombAccumulation === "CUMULATIVE"
      ? "Cumulative: All stacked bombs add up (+2, +3, +5) into one massive draw penalty."
      : rules.bombAccumulation === "TOP_CARD_ONLY"
        ? "Top Card Only: Only the very last bomb card played sets the draw count (e.g. a 2 on top of a Joker means draw 2)."
        : "Pass Fixed: Only the latest player's bomb drop counts toward the draw.";

  const questionSummary =
    rules.questionChainMode === "FREE_MIXED"
      ? "Free Mixed Chains: Open with a Q or 8 matching the table suit (or any Q/8 on an unanswered Q/8), stack any Qs and 8s in any order, and finish with Plain card(s) matching the final question's suit."
      : rules.questionChainMode === "SAME_SUIT_MIXED"
        ? "Suit-Matched Mixed Chains: Q and 8 chain by same rank or matching suit, then answer with Plain card(s) matching the final question's suit."
        : "Same-Rank Only: Q chains only with Q and 8 only with 8, answered with a matching-suit Plain card.";

  const aceSummary = rules.aceOfSpadesSpecial
    ? "Special A♠ (= 2× Normal A) or 2+ Normal Aces lock BOTH Suit and Rank (2–K; no Aces/Jokers). Defending a lock: 1 normal A strips the rank & keeps the suit; 2 normal As cancel & pick a new Suit; 3 normal As override with a new Suit + Rank lock."
    : rules.allowMultiAceCombos
      ? "Single Ace requests a Suit; 2+ Aces grant a Suit + Rank card lock."
      : "Single Ace plays wild on any turn and lets you choose the next active Suit.";

  const bombDefenseItems: string[] = [];
  if (rules.allowBombKickback) {
    bombDefenseItems.push(
      rules.bombStacking === "CROSS_STACK"
        ? "K (Kickback): Any King reverses direction and sends the active bomb back to the previous player."
        : "K (Kickback): A suit/color-matching King reverses direction and returns the bomb."
    );
  }
  if (rules.allowBombJump) {
    bombDefenseItems.push(
      rules.bombStacking === "CROSS_STACK"
        ? "J (Self-Jump): Any Jack skips yourself out of the bomb so the next seat inherits it."
        : "J (Self-Jump): A suit/color-matching Jack forwards the bomb to the next seat."
    );
  }
  bombDefenseItems.push(
    rules.bombAceBlockBehavior === "POWER_REQUIRED_FOR_REQUEST"
      ? "A (Shield): 1 normal Ace cancels the bomb cleanly (no request); Special A♠ or 2+ Aces cancel AND grant a Suit request."
      : "A (Shield): Any Ace cancels the active bomb and lets you pick the next Suit."
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Table Rules for ${modeLabel}`}
          data-allow-scroll="true"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          onClick={onClose}
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4"
        >
          <motion.div
            initial={reducedMotion ? false : { scale: 0.96, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={reducedMotion ? undefined : { scale: 0.97, y: 6 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[86dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/12 border-t-2 border-t-[#C49A52] bg-[#0B0E14] text-xs shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E6C987]/45 bg-[#C49A52]/18 text-[#E6C987]">
                  <BookOpen className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#E6C987]">
                    LIVE TABLE RULES · {modeLabel.toUpperCase()}
                  </p>
                  <h2 className="font-serif text-base font-black text-white">
                    How to Play Kadi at This Table
                  </h2>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close rules guide"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-neutral-300 transition hover:border-[#E6C987] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex flex-col gap-3.5 overflow-y-auto p-5">
              {/* Active Specs Strip */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                  <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                    Starting Hand
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-white">
                    {rules.initialHandSize} Cards
                  </p>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                  <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                    Win Finish
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-emerald-300">
                    {rules.winCondition === "SINGLE_CARD_ONLY" ? "1 Card Only" : "Stacks OK"}
                  </p>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                  <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                    Bomb Mode
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-rose-300">
                    {rules.bombStacking === "CROSS_STACK" ? "Bomb ni Bomb" : "Same Rank"}
                  </p>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                  <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                    A♠ Ability
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-[#E6C987]">
                    {rules.aceOfSpadesSpecial ? "Special (2× A)" : "Normal Ace"}
                  </p>
                </div>
              </div>

              {/* 1. How to Win & Niko Kadi */}
              <section className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5">
                <h3 className="flex items-center gap-1.5 font-mono text-xs font-black uppercase tracking-wider text-[#E6C987]">
                  <Trophy className="h-3.5 w-3.5" />
                  1. Winning &amp; Calling &ldquo;Niko Kadi!&rdquo;
                </h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[11px] leading-relaxed text-neutral-200">
                  <li>
                    You can only win by clearing your hand on a{" "}
                    <strong>Plain card (4, 5, 6, 7, 9, 10)</strong>. Power cards (2, 3, J, K, A, Joker, unanswered Q/8) leave you{" "}
                    <strong>Cardless</strong> and force a draw next turn.
                  </li>
                  <li>
                    {rules.winCondition === "SINGLE_CARD_ONLY"
                      ? "Single-Card Win is ACTIVE: You cannot finish with a multi-card stack — you must be down to 1 Plain card to declare Niko Kadi and win."
                      : "Stack Finishes are ALLOWED: You can finish on a same-rank Plain set or an answered Question chain ending on a Plain card."}
                  </li>
                  <li>
                    You <strong>must</strong> declare <strong>Niko Kadi!</strong> one turn before winning (either toggle <em>★ +KADI</em> when dropping into a winning hand, or press the pulsing <em>NIKO KADI!</em> button before the next move).
                  </li>
                  {rules.cardlessBlocksWin && (
                    <li>
                      <strong>Cardless Win Lock:</strong> No player can win while any other player at the table is{" "}
                      <strong>Cardless</strong>. You may still play out your hand (becoming cardless) or draw as normal.
                    </li>
                  )}
                  {rules.requireAllPlayersPlayedToWin && (
                    <li>
                      <strong>First-Turn Rule:</strong> Every player must have played or drawn at least once before anyone can win (being skipped by a Jump or bypassed by a Kickback does not count). Until everyone has acted, clearing your hand leaves you cardless, or you may draw.
                    </li>
                  )}
                </ul>
              </section>

              {/* 2. Questions (Q & 8) */}
              <section className="rounded-xl border border-emerald-400/25 bg-emerald-950/25 p-3.5">
                <h3 className="flex items-center gap-1.5 font-mono text-xs font-black uppercase tracking-wider text-emerald-300">
                  <HelpCircle className="h-3.5 w-3.5" />
                  2. Question Chains (Q &amp; 8)
                </h3>
                <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-200">
                  {questionSummary}
                </p>
                <p className="mt-1 text-[11px] text-neutral-400">
                  Playing a Q or 8 without a matching Plain answer is allowed, but you immediately draw 1 penalty card.
                </p>
              </section>

              {/* 3. Bombs & Defenses */}
              <section className="rounded-xl border border-rose-400/30 bg-rose-950/25 p-3.5">
                <h3 className="flex items-center gap-1.5 font-mono text-xs font-black uppercase tracking-wider text-rose-300">
                  <Flame className="h-3.5 w-3.5" />
                  3. Bombs (2 = +2, 3 = +3, Joker = +5) &amp; Defenses
                </h3>
                <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-200">
                  {bombStackSummary}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-neutral-200">
                  {bombPenaltySummary}
                </p>
                {rules.allowAnyBombOnTopJoker && (
                  <p className="mt-1.5 rounded-lg border border-rose-400/35 bg-rose-500/12 px-2.5 py-1.5 text-[11px] leading-relaxed text-rose-100">
                    <strong>Top-Card Joker Bomb Rule:</strong> Because a Joker is a bomb card, whenever a Joker is on top of the table,{" "}
                    <strong>any other bomb (any 2, 3, or Joker of any suit/color)</strong> can be played directly on top of it.
                  </p>
                )}
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] text-neutral-300">
                  {bombDefenseItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>

              {/* 4. Aces & Joker Request Defense */}
              <section className="rounded-xl border border-sky-400/30 bg-sky-950/25 p-3.5">
                <h3 className="flex items-center gap-1.5 font-mono text-xs font-black uppercase tracking-wider text-sky-300">
                  <Shield className="h-3.5 w-3.5" />
                  4. Aces, Special A♠ &amp; Request Counters
                </h3>
                <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-200">
                  {aceSummary}
                </p>
                {rules.jokerDefendsAceRequest && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-sky-200">
                    <strong>Joker Counter ON (Pure Defense — No +5 Bomb):</strong> Drop{" "}
                    <strong>1 Joker</strong> to strip a Rank lock while keeping the requested suit, or{" "}
                    <strong>2 Jokers</strong> to nullify the entire lock and open the table to the last Joker&apos;s color (Red ♥/♦ or Black ♣/♠).
                  </p>
                )}
              </section>

              {/* 5. Action Cards & Controls */}
              <div className="grid gap-3 sm:grid-cols-2">
                <section className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                  <h3 className="flex items-center gap-1.5 font-mono text-xs font-black uppercase tracking-wider text-[#E6C987]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Jumps, Kickbacks &amp; Deck
                  </h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-neutral-300">
                    <li>
                      <strong>J (Jump):</strong> Skips 1 seat per Jack played.
                    </li>
                    <li>
                      <strong>K (Kickback):</strong> Reverses flow (CW ↔ CCW); odd count in 2P gives you an extra turn.
                    </li>
                    <li>
                      <strong>Reshuffle:</strong> Triggered immediately after the final card in the Draw pile is taken, keeping only the top discard on the table.
                    </li>
                  </ul>
                </section>

                <section className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                  <h3 className="flex items-center gap-1.5 font-mono text-xs font-black uppercase tracking-wider text-[#E6C987]">
                    <Keyboard className="h-3.5 w-3.5" />
                    Controls &amp; Shortcuts
                  </h3>
                  <ul className="mt-1.5 space-y-1 font-mono text-[10px] text-neutral-300">
                    <li>
                      <span className="text-white">Click cards in order</span> → builds combo
                    </li>
                    <li>
                      <span className="text-white">Enter</span> → Play selected cards
                    </li>
                    <li>
                      <span className="text-white">D</span> → Draw card / absorb bomb
                    </li>
                    <li>
                      <span className="text-white">K</span> → Call Niko Kadi (when open)
                    </li>
                    <li>
                      <span className="text-white">S</span> → Cycle hand sort (Dealt/Suit/Rank/Playable)
                    </li>
                    <li>
                      <span className="text-white">?</span> → Toggle this rules guide ·{" "}
                      <span className="text-white">Esc</span> → Clear / Close
                    </li>
                    <li>
                      <span className="text-white">2-Finger Pinch/Scroll</span> → Adjust FOV zoom
                    </li>
                  </ul>
                </section>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}