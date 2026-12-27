"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import { KadiCloseIcon } from "@/components/icons/KadiIcons";
import type { IOSBrowserKind } from "@/hooks/useMobileOrientation";

export interface IOSFullscreenModalProps {
  readonly open: boolean;
  readonly reducedMotion: boolean;
  readonly iosBrowser?: IOSBrowserKind;
  readonly inviteCode?: string;
  readonly onClose: () => void;
}

function ShareArrowIcon({ className }: { readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={className}
    >
      <path d="M12 15V4M8 7.5L12 3.5L16 7.5" />
      <path d="M5 12V20H19V12" />
    </svg>
  );
}

/**
 * Accessible, browser-aware iPhone Home Screen installation guide.
 * Promotes the standalone KADI web app (with "Open as Web App" enabled) without
 * relying on fragile Safari-only toolbar tricks or blocking in-browser play.
 */
export function IOSFullscreenModal({
  open,
  reducedMotion,
  iosBrowser = null,
  inviteCode,
  onClose
}: IOSFullscreenModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const shareHint =
    iosBrowser === "chrome"
      ? "Tap the Share icon in Chrome's top address bar."
      : iosBrowser === "safari"
        ? "Tap the Share icon in Safari's toolbar."
        : iosBrowser === "firefox"
          ? "Open the browser menu and tap Share."
          : iosBrowser === "edge"
            ? "Open Edge's bottom menu and tap Share."
            : "Tap the Share icon in your browser toolbar.";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="kadi-ios-install-title"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          onClick={onClose}
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={reducedMotion ? false : { scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={reducedMotion ? undefined : { scale: 0.96, y: 8 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-sm flex-col gap-4 overflow-y-auto rounded-xl border border-white/12 border-t-2 border-t-[#E6C987] bg-[#0B0E14]/96 p-5 text-xs text-neutral-200 shadow-2xl backdrop-blur-xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#C49A52]/45 bg-[#C49A52]/15 text-[#E6C987]">
                  <ShareArrowIcon className="h-4 w-4" />
                </span>
                <div className="leading-tight">
                  <p className="font-mono text-[9px] font-bold uppercase tracking-[0.22em] text-[#E6C987]">
                    RECOMMENDED EXPERIENCE
                  </p>
                  <h2
                    id="kadi-ios-install-title"
                    className="font-serif text-base font-black text-white"
                  >
                    Install KADI on iPhone
                  </h2>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close installation guide"
                onClick={onClose}
                className="flex h-6 w-6 items-center justify-center rounded-md border border-white/12 bg-white/5 text-neutral-300 transition hover:border-[#E6C987] hover:text-white"
              >
                <KadiCloseIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            <p className="text-[11px] leading-relaxed text-neutral-400">
              Launching <strong className="text-neutral-200">KADI</strong> from
              your Home Screen removes browser navigation and tab bars in both
              portrait and landscape.
            </p>

            {/* 3-Step Standalone Install Guide */}
            <ol className="flex flex-col gap-2">
              <li className="flex items-start gap-2.5 rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#C49A52] font-mono text-[10px] font-black text-neutral-950">
                  1
                </span>
                <div className="leading-snug">
                  <p className="font-bold text-white">Open the Share menu</p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    {shareHint}
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5 rounded-lg border border-emerald-400/35 bg-emerald-950/20 p-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-emerald-400 font-mono text-[10px] font-black text-neutral-950">
                  2
                </span>
                <div className="leading-snug">
                  <p className="font-bold text-white">Add to Home Screen</p>
                  <p className="mt-0.5 text-[11px] text-neutral-300">
                    Select <strong className="text-white">Add to Home Screen</strong>.
                    When the <strong className="text-emerald-200">Open as Web App</strong>{" "}
                    switch appears, leave it enabled.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5 rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#C49A52] font-mono text-[10px] font-black text-neutral-950">
                  3
                </span>
                <div className="leading-snug">
                  <p className="font-bold text-white">Launch KADI</p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    Open the new <strong className="text-neutral-200">KADI</strong>{" "}
                    icon from your Home Screen for an app-like table view.
                  </p>
                </div>
              </li>
            </ol>

            {inviteCode && (
              <p className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-2 font-mono text-[10px] text-amber-200">
                Active table code: <strong className="text-white">{inviteCode}</strong>{" "}
                — finish this round first or rejoin with this code after installing.
              </p>
            )}

            <div className="flex flex-col gap-2 pt-0.5">
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-lg bg-gradient-to-r from-[#C49A52] to-[#E6C987] py-2.5 text-xs font-black text-neutral-950 transition hover:brightness-110"
              >
                Continue Playing
              </button>
              <p className="text-center text-[10px] text-neutral-500">
                Installation is optional — you can always play directly in your browser.
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}