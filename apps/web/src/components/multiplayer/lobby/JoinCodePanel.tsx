"use client";

import { motion } from "framer-motion";
import { ArrowRight, ClipboardPaste, KeyRound } from "lucide-react";
import { useRef, useState } from "react";
import { KadiCloseIcon } from "@/components/icons/KadiIcons";
import { InlineFieldError } from "./LobbyFeedback";

export interface JoinCodePanelProps {
  readonly inviteCodeInput: string;
  readonly joinError: string | null;
  readonly isNavigating: boolean;
  readonly reducedMotion: boolean;
  readonly onInputChange: (value: string) => void;
  readonly onClearInput: () => void;
  readonly onPasteInvite: () => void;
  readonly onJoinSubmit: () => void;
}

const SLOT_INDICES = [0, 1, 2, 3, 4, 5] as const;

export function JoinCodePanel({
  inviteCodeInput,
  joinError,
  isNavigating,
  reducedMotion,
  onInputChange,
  onClearInput,
  onPasteInvite,
  onJoinSubmit
}: JoinCodePanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [focused, setFocused] = useState<boolean>(false);

  const chars = inviteCodeInput.slice(0, 6).split("");
  const isComplete = chars.length === 6;
  const activeSlotIdx = Math.min(chars.length, 5);

  return (
    <div
      id="lobby-panel-code"
      role="tabpanel"
      aria-labelledby="lobby-tab-code"
      className="mx-auto flex w-full max-w-md flex-col items-center gap-5 rounded-xl border border-white/12 border-t-[#E6C987]/75 bg-[#0B0E14]/94 p-6 text-center shadow-2xl backdrop-blur-lg"
    >
      {/* Minimal Emblem Header */}
      <div className="flex flex-col items-center gap-1.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#C49A52]/45 bg-[#C49A52]/15 text-[#E6C987]">
          <KeyRound className="h-5 w-5" />
        </span>
        <p className="font-mono text-[9.5px] font-bold uppercase tracking-[0.24em] text-[#E6C987]">
          PRIVATE INVITE
        </p>
        <h2 className="font-serif text-lg font-black tracking-wide text-white">
          Enter Table Code
        </h2>
      </div>

      {/* Single Real Accessible Input Over 6 Visual Brass Slots */}
      <div className="relative w-full">
        <input
          ref={inputRef}
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-label="6-character invite code or KADI room link"
          value={inviteCodeInput}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && isComplete) {
              onJoinSubmit();
            }
          }}
          className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
        />

        <div
          aria-hidden="true"
          onClick={() => inputRef.current?.focus()}
          className="grid grid-cols-6 gap-2"
        >
          {SLOT_INDICES.map((idx) => {
            const ch = chars[idx] ?? "";
            const isSlotActive = focused && idx === activeSlotIdx && !isComplete;
            const isFilled = ch.length > 0;

            return (
              <motion.div
                key={idx}
                animate={
                  reducedMotion
                    ? undefined
                    : isFilled
                      ? { scale: [0.92, 1.04, 1] }
                      : { scale: 1 }
                }
                transition={{ duration: 0.16 }}
                className={[
                  "relative flex aspect-[4/5] items-center justify-center rounded-lg border font-mono text-2xl font-black transition-colors sm:text-3xl",
                  isComplete
                    ? "border-emerald-400/75 bg-emerald-950/30 text-[#FAF5EB] shadow-[0_0_16px_rgba(52,211,153,0.16)]"
                    : isSlotActive
                      ? "border-[#E6C987] bg-[#C49A52]/18 text-white shadow-[0_0_14px_rgba(230,201,135,0.2)]"
                      : isFilled
                        ? "border-[#C49A52]/65 bg-white/[0.06] text-[#E6C987]"
                        : "border-white/12 bg-black/50 text-neutral-600"
                ].join(" ")}
              >
                {ch || (isSlotActive ? (
                  <span
                    className={`h-6 w-0.5 bg-[#E6C987] ${
                      reducedMotion ? "" : "animate-pulse"
                    }`}
                  />
                ) : (
                  "·"
                ))}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Inline Error */}
      {joinError && (
        <div className="w-full text-left">
          <InlineFieldError message={joinError} />
        </div>
      )}

      {/* Utility Row: 1-Tap Paste + Clear */}
      <div className="flex w-full items-center justify-center gap-2">
        <button
          type="button"
          onClick={onPasteInvite}
          className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3.5 py-2 font-mono text-[10.5px] font-bold uppercase tracking-wider text-neutral-200 transition hover:border-[#E6C987] hover:text-[#E6C987]"
        >
          <ClipboardPaste className="h-3.5 w-3.5 text-[#E6C987]" />
          Paste Code or Link
        </button>

        {inviteCodeInput.length > 0 && (
          <button
            type="button"
            aria-label="Clear code"
            onClick={() => {
              onClearInput();
              inputRef.current?.focus();
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/12 bg-white/5 text-neutral-400 transition hover:border-rose-400/50 hover:text-white"
          >
            <KadiCloseIcon className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Primary Enter Table CTA */}
      <motion.button
        type="button"
        disabled={isNavigating || !isComplete}
        animate={
          reducedMotion
            ? undefined
            : isComplete
              ? { scale: [0.97, 1.02, 1] }
              : { scale: 1 }
        }
        transition={{ duration: 0.2 }}
        onClick={onJoinSubmit}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#C49A52] via-[#D8B46E] to-[#E6C987] py-3 text-sm font-black uppercase tracking-[0.12em] text-neutral-950 shadow-xl transition hover:brightness-110 disabled:opacity-35"
      >
        <span>{isNavigating ? "Joining Table..." : "Enter Table"}</span>
        <ArrowRight className="h-4 w-4" />
      </motion.button>
    </div>
  );
}