"use client";

import { AnimatePresence, motion } from "framer-motion";
import { KadiCloseIcon, KadiRotateIcon } from "@/components/icons/KadiIcons";

export interface MobileOrientationPromptProps {
  readonly open: boolean;
  readonly targetOrientation: "LANDSCAPE" | "PORTRAIT" | null;
  readonly reducedMotion: boolean;
  readonly onSwitchToAuto: () => void;
  readonly onDismiss: () => void;
}

/**
 * Minimalist non-blocking rotation notice shown only on devices where orientation lock
 * was requested by the player and requires a physical turn.
 */
export function MobileOrientationPrompt({
  open,
  targetOrientation,
  reducedMotion,
  onSwitchToAuto,
  onDismiss
}: MobileOrientationPromptProps) {
  const wantsLandscape = targetOrientation === "LANDSCAPE";

  return (
    <AnimatePresence>
      {open && targetOrientation !== null && (
        <motion.div
          role="status"
          initial={reducedMotion ? false : { opacity: 0, y: -8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0, y: -8, scale: 0.96 }}
          transition={{ duration: 0.16 }}
          className="pointer-events-auto z-30 flex max-w-[92vw] items-center gap-2.5 rounded-lg border border-white/12 border-l-2 border-l-[#E6C987] bg-[#0B0E14]/94 px-3 py-2 text-left text-[11px] shadow-2xl backdrop-blur-md"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#C49A52]/40 bg-[#C49A52]/15 text-[#E6C987]">
            <KadiRotateIcon
              className={`h-4 w-4 transition-transform duration-300 ${
                wantsLandscape ? "-rotate-90" : "rotate-0"
              }`}
            />
          </span>

          <div className="min-w-0 leading-tight">
            <p className="font-bold text-white">
              {wantsLandscape
                ? "Rotate sideways for widescreen"
                : "Rotate upright for portrait"}
            </p>
            <p className="mt-0.5 text-[10px] text-neutral-400">
              {wantsLandscape
                ? "Or switch back to Auto to play in either orientation."
                : "Turn your device vertically, or switch back to Auto."}
            </p>
          </div>

          <button
            type="button"
            onClick={onSwitchToAuto}
            className="shrink-0 rounded border border-[#C49A52]/45 bg-[#C49A52]/15 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#E6C987] transition hover:bg-[#C49A52]/25"
          >
            Auto
          </button>

          <button
            type="button"
            aria-label="Dismiss rotation prompt"
            onClick={onDismiss}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-white/10 bg-white/5 text-neutral-400 transition hover:border-[#E6C987]/60 hover:text-white"
          >
            <KadiCloseIcon className="h-3.5 w-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}