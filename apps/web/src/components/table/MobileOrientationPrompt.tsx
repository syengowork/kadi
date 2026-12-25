"use client";

import { AnimatePresence, motion } from "framer-motion";
import { RotateCw, Smartphone, X } from "lucide-react";

export interface MobileOrientationPromptProps {
  readonly open: boolean;
  readonly targetOrientation: "LANDSCAPE" | "PORTRAIT" | null;
  readonly reducedMotion: boolean;
  readonly onSwitchToAuto: () => void;
  readonly onDismiss: () => void;
}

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
          initial={reducedMotion ? false : { opacity: 0, y: -10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0, y: -10, scale: 0.96 }}
          className="pointer-events-auto z-30 flex max-w-[92vw] items-center gap-2.5 rounded-2xl border border-[#E6C987]/55 bg-[#12161E]/95 px-3.5 py-2 text-left text-[11px] shadow-2xl backdrop-blur-md"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#E6C987]/40 bg-[#C49A52]/20 text-[#E6C987]">
            <Smartphone
              className={`h-4 w-4 transition-transform duration-500 ${
                wantsLandscape ? "-rotate-90" : "rotate-0"
              }`}
            />
          </div>

          <div className="min-w-0 leading-tight">
            <p className="font-black text-white">
              {wantsLandscape
                ? "Rotate Phone for Widescreen Landscape"
                : "Rotate Phone Upright for Portrait"}
            </p>
            <p className="mt-0.5 text-[10px] text-neutral-400">
              {wantsLandscape
                ? "Unlock your phone's rotation lock for the full tabletop view."
                : "Turn your device vertically, or switch back to Auto."}
            </p>
          </div>

          <button
            type="button"
            onClick={onSwitchToAuto}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-black/45 px-2.5 py-1.5 text-[10px] font-bold text-[#E6C987] transition hover:border-[#E6C987]"
          >
            <RotateCw className="h-3 w-3" />
            Auto
          </button>

          <button
            type="button"
            aria-label="Dismiss rotation prompt"
            onClick={onDismiss}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}