"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  KadiCloseIcon,
  KadiFullscreenEnterIcon
} from "@/components/icons/KadiIcons";

export interface IOSFullscreenModalProps {
  readonly open: boolean;
  readonly reducedMotion: boolean;
  readonly inviteCode?: string;
  readonly onClose: () => void;
}

export function IOSFullscreenModal({
  open,
  reducedMotion,
  inviteCode,
  onClose
}: IOSFullscreenModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="iPhone Fullscreen Guide"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          onClick={onClose}
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={reducedMotion ? false : { scale: 0.94, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={reducedMotion ? undefined : { scale: 0.96, y: 8 }}
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-sm flex-col gap-3.5 rounded-xl border border-white/12 border-t-2 border-t-[#E6C987] bg-[#0B0E14]/96 p-5 text-xs text-neutral-200 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#C49A52]/45 bg-[#C49A52]/15 text-[#E6C987]">
                  <KadiFullscreenEnterIcon className="h-4 w-4" />
                </span>
                <div className="leading-tight">
                  <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#E6C987]">
                    IPHONE FULLSCREEN
                  </p>
                  <h2 className="text-sm font-black text-white">
                    Hide Safari Bars
                  </h2>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close fullscreen guide"
                onClick={onClose}
                className="flex h-6 w-6 items-center justify-center rounded-md border border-white/12 bg-white/5 text-neutral-300 hover:border-[#E6C987] hover:text-white"
              >
                <KadiCloseIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            <p className="text-[11px] leading-relaxed text-neutral-400">
              iPhone Safari blocks automatic fullscreen buttons, so use either
              option below for full tabletop visibility:
            </p>

            {/* Option 1: Instant In-Safari Toolbar Collapse */}
            <div className="flex flex-col gap-1 rounded-lg border border-emerald-400/35 bg-emerald-950/25 p-3">
              <p className="font-mono text-[10px] font-black uppercase tracking-wider text-emerald-300">
                1. Instant (Stay in Current Match)
              </p>
              <p className="text-[11px] leading-snug text-neutral-200">
                Tap the <span className="font-mono font-bold text-white">≡</span>{" "}
                (or <span className="font-mono font-bold text-white">aA</span>)
                menu on the left of Safari&apos;s address bar, then tap{" "}
                <strong className="text-white">Hide Toolbar</strong>.
              </p>
            </div>

            {/* Option 2: Permanent Standalone Home Screen App */}
            <div className="flex flex-col gap-1 rounded-lg border border-white/12 bg-white/[0.03] p-3">
              <p className="font-mono text-[10px] font-black uppercase tracking-wider text-[#E6C987]">
                2. Permanent Edge-to-Edge App
              </p>
              <p className="text-[11px] leading-snug text-neutral-300">
                Tap Safari&apos;s <strong className="text-white">Share</strong>{" "}
                button → <strong className="text-white">Add to Home Screen</strong>,
                then open <strong className="text-white">Kadi</strong> from your
                Home Screen for zero browser bars.
              </p>
              {inviteCode && (
                <p className="mt-1 font-mono text-[10px] text-amber-200/90">
                  Tip: Finish this round first or save table code{" "}
                  <strong className="text-white">{inviteCode}</strong>.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg bg-gradient-to-r from-[#C49A52] to-[#E6C987] py-2 text-xs font-black text-neutral-950 transition hover:brightness-110"
            >
              Got It
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}