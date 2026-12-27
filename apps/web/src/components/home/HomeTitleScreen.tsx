"use client";

import { GAME_MODE_PRESETS, assertCardById } from "@kadi/game-engine";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useState } from "react";
import { CardBackSvg, CardFaceSvg } from "@/components/cards/CardArtwork";
import {
  KadiDeckDrawIcon,
  KadiPlayIcon,
  KadiRulesIcon
} from "@/components/icons/KadiIcons";
import { DynamicRulesModal } from "@/components/table/DynamicRulesModal";
import { IOSFullscreenModal } from "@/components/table/IOSFullscreenModal";
import { useBrowserDisplayCapabilities } from "@/hooks/useMobileOrientation";
import { audioDirector } from "@/lib/audio-director";

const IS_DEV = process.env.NODE_ENV !== "production";

const SHOWCASE_CARDS = {
  kingHearts: assertCardById("K_HEARTS"),
  aceSpades: assertCardById("A_SPADES"),
  queenDiamonds: assertCardById("Q_DIAMONDS"),
  fireJoker: assertCardById("JOKER_RED")
} as const;

/** Custom geometric twin-seat emblem for Play with Friends */
function FriendsTableIcon({ className }: { readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={className}
    >
      <polygon points="8.5,5.5 11.5,8.5 8.5,11.5 5.5,8.5" />
      <path d="M3.5 19V16.2L6.2 14H10.8L13.5 16.2V19" />
      <polygon points="16.5,6.5 19,9 16.5,11.5 14,9" />
      <path d="M15.2 14H18.2L20.5 16V19" />
    </svg>
  );
}

/** Custom geometric octagon-signal emblem for Join Public Server */
function PublicServerIcon({ className }: { readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={className}
    >
      <polygon points="12,3 18.4,5.6 21,12 18.4,18.4 12,21 5.6,18.4 3,12 5.6,5.6" />
      <path d="M3.8 12H20.2M12 3.5C14.8 6.2 14.8 17.8 12 20.5C9.2 17.8 9.2 6.2 12 3.5Z" />
    </svg>
  );
}

/** Minimal right chevron for tactical menu plates */
function MenuArrowIcon({ className }: { readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={className}
    >
      <path d="M9 6L15 12L9 18" />
    </svg>
  );
}

export function HomeTitleScreen() {
  const prefersReducedMotion = useReducedMotion();
  const reducedMotion = Boolean(prefersReducedMotion);
  const capabilities = useBrowserDisplayCapabilities();

  const [showRules, setShowRules] = useState<boolean>(false);
  const [showIosInstall, setShowIosInstall] = useState<boolean>(false);

  const playClickSound = () => {
    audioDirector.unlock();
    audioDirector.play("card-flick");
  };

  return (
    <div className="relative flex min-h-dvh w-full flex-col justify-between overflow-x-hidden bg-[#06080D] text-[#E8E0D1] select-none">
      {/* Atmospheric Nairobi Lounge Spotlight & Subtle Afro-Deco Lattice */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(ellipse 72% 54% at 50% 34%, rgba(18, 59, 50, 0.42) 0%, rgba(11, 22, 34, 0.36) 46%, rgba(6, 8, 13, 0.98) 100%)"
        }}
      />
      <div
        aria-hidden="true"
        className="bg-monarch-lattice pointer-events-none fixed inset-0 opacity-70"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C49A52]/55 to-transparent"
      />

      {/* Minimalist Top Launcher Bar */}
      <header className="relative z-10 flex w-full items-center justify-between px-4 pt-[max(0.85rem,env(safe-area-inset-top))] sm:px-7 sm:pt-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#C49A52]/55 bg-[#0B0E14]/85 font-serif text-xs font-black text-[#E6C987] shadow">
            K
          </span>
          <div className="leading-tight">
            <p className="font-mono text-[9px] font-bold uppercase tracking-[0.24em] text-[#E6C987]">
              NAIROBI MONARCH
            </p>
            <p className="text-[10px] font-medium text-neutral-400">
              Midnight Lounge
            </p>
          </div>
        </div>

        <nav className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playClickSound();
              setShowRules(true);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/12 bg-[#0B0E14]/75 px-2.5 text-[11px] font-bold text-neutral-200 backdrop-blur-sm transition hover:border-[#E6C987]/60 hover:text-[#E6C987]"
          >
            <KadiRulesIcon className="h-3.5 w-3.5 text-[#E6C987]" />
            <span>Rules</span>
          </button>

          <Link
            href="/cards-preview"
            onClick={playClickSound}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/12 bg-[#0B0E14]/75 px-2.5 text-[11px] font-bold text-neutral-200 backdrop-blur-sm transition hover:border-[#E6C987]/60 hover:text-[#E6C987]"
          >
            <KadiDeckDrawIcon className="h-3.5 w-3.5 text-[#E6C987]" />
            <span className="hidden sm:inline">Deck</span>
          </Link>

          {IS_DEV && (
            <Link
              href="/playground"
              className="hidden h-8 items-center rounded-md border border-amber-400/30 bg-amber-500/10 px-2.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-200 transition hover:border-amber-400/60 sm:inline-flex"
            >
              Dev Lab
            </Link>
          )}
        </nav>
      </header>

      {/* Main Title Centerpiece: Interactive Monarch Fan + Wordmark + 3 Game Buttons */}
      <main className="relative z-10 mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 py-6 sm:py-8">
        {/* Interactive Fanned Nairobi Monarch Showcase */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="relative mb-6 flex h-[156px] w-full max-w-[340px] items-end justify-center sm:mb-7 sm:h-[184px] sm:max-w-[420px]"
        >
          {/* Ambient Gold Glow Behind Sovereign Seal */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 h-36 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-35 blur-3xl"
            style={{
              background:
                "radial-gradient(circle, rgba(230, 201, 135, 0.55) 0%, rgba(18, 59, 50, 0.25) 65%, transparent 100%)"
            }}
          />

          {/* Far-Left: Heirloom 180° Card Back (Desktop / Tablet) */}
          <motion.div
            whileHover={reducedMotion ? undefined : { y: -12, rotate: -20 }}
            transition={{ type: "spring", stiffness: 360, damping: 24 }}
            onMouseEnter={playClickSound}
            className="relative -mr-10 hidden aspect-[63/88] w-[86px] origin-bottom -rotate-[22deg] translate-y-4 overflow-hidden rounded-[9%] shadow-[0_14px_30px_rgba(0,0,0,0.82)] sm:block sm:w-[96px]"
          >
            <CardBackSvg decorative idPrefix="home-back" />
          </motion.div>

          {/* Left: King of Hearts */}
          <motion.div
            whileHover={reducedMotion ? undefined : { y: -14, rotate: -11 }}
            transition={{ type: "spring", stiffness: 360, damping: 24 }}
            onMouseEnter={playClickSound}
            className="relative z-10 -mr-7 aspect-[63/88] w-[88px] origin-bottom -rotate-[13deg] translate-y-2 overflow-hidden rounded-[9%] shadow-[0_16px_34px_rgba(0,0,0,0.86)] sm:-mr-8 sm:w-[104px]"
          >
            <CardFaceSvg
              card={SHOWCASE_CARDS.kingHearts}
              decorative
              idPrefix="home-kh"
            />
          </motion.div>

          {/* Centerpiece: Ace of Spades — The Sovereign Seal */}
          <motion.div
            whileHover={reducedMotion ? undefined : { y: -14, scale: 1.04 }}
            transition={{ type: "spring", stiffness: 360, damping: 24 }}
            onMouseEnter={playClickSound}
            className="relative z-20 aspect-[63/88] w-[98px] origin-bottom overflow-hidden rounded-[9%] shadow-[0_22px_48px_rgba(0,0,0,0.94),0_0_24px_rgba(230,201,135,0.22)] sm:w-[116px]"
          >
            <CardFaceSvg
              card={SHOWCASE_CARDS.aceSpades}
              decorative
              idPrefix="home-as"
            />
          </motion.div>

          {/* Right: Queen of Diamonds */}
          <motion.div
            whileHover={reducedMotion ? undefined : { y: -14, rotate: 11 }}
            transition={{ type: "spring", stiffness: 360, damping: 24 }}
            onMouseEnter={playClickSound}
            className="relative z-10 -ml-7 aspect-[63/88] w-[88px] origin-bottom rotate-[13deg] translate-y-2 overflow-hidden rounded-[9%] shadow-[0_16px_34px_rgba(0,0,0,0.86)] sm:-ml-8 sm:w-[104px]"
          >
            <CardFaceSvg
              card={SHOWCASE_CARDS.queenDiamonds}
              decorative
              idPrefix="home-qd"
            />
          </motion.div>

          {/* Far-Right: Fire Joker +5 (Desktop / Tablet) */}
          <motion.div
            whileHover={reducedMotion ? undefined : { y: -12, rotate: 20 }}
            transition={{ type: "spring", stiffness: 360, damping: 24 }}
            onMouseEnter={playClickSound}
            className="relative -ml-10 hidden aspect-[63/88] w-[86px] origin-bottom rotate-[22deg] translate-y-4 overflow-hidden rounded-[9%] shadow-[0_14px_30px_rgba(0,0,0,0.82)] sm:block sm:w-[96px]"
          >
            <CardFaceSvg
              card={SHOWCASE_CARDS.fireJoker}
              decorative
              idPrefix="home-joker"
            />
          </motion.div>
        </motion.div>

        {/* Wordmark & Minimal Brass Divider */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.06 }}
          className="mb-7 flex flex-col items-center text-center sm:mb-8"
        >
          <div className="mb-1.5 flex items-center gap-3">
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#C49A52]/75 sm:w-12" />
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.28em] text-[#E6C987]">
              KENYAN CARD ARENA
            </span>
            <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#C49A52]/75 sm:w-12" />
          </div>

          <h1 className="bg-gradient-to-b from-[#FAF5EB] via-[#EFE3CC] to-[#C49A52] bg-clip-text font-serif text-5xl font-black tracking-[0.18em] text-transparent drop-shadow-[0_6px_24px_rgba(0,0,0,0.9)] sm:text-6xl">
            KADI
          </h1>

          <p className="mt-1.5 text-xs font-medium tracking-wide text-neutral-400 sm:text-sm">
            Choose your table and claim the crown.
          </p>
        </motion.div>

        {/* Three Primary Minimalist Game-Mode Buttons */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.12 }}
          className="flex w-full max-w-sm flex-col gap-2.5"
        >
          {/* 1. Play Solo (Primary Brushed-Brass Action) */}
          <Link
            href="/table"
            onClick={playClickSound}
            className="group relative flex items-center justify-between overflow-hidden rounded-lg border border-[#E6C987]/80 bg-gradient-to-r from-[#C49A52] via-[#D8B46E] to-[#E6C987] px-4 py-3.5 text-neutral-950 shadow-[0_14px_34px_rgba(196,154,82,0.22)] transition duration-150 hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-neutral-950/15 text-neutral-950">
                <KadiPlayIcon className="h-4 w-4" />
              </span>
              <div className="text-left leading-tight">
                <p className="text-sm font-black uppercase tracking-[0.1em]">
                  Play Solo
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-neutral-900/75">
                  Practice against AI · 2–6 Seats
                </p>
              </div>
            </div>
            <MenuArrowIcon className="h-4 w-4 shrink-0 text-neutral-950/80 transition-transform duration-150 group-hover:translate-x-1" />
          </Link>

          {/* 2. Play with Friends (Private Table) */}
          <Link
            href="/lobby?mode=friends"
            onClick={playClickSound}
            className="group flex items-center justify-between rounded-lg border border-white/12 border-l-2 border-l-emerald-400 bg-[#0B0E14]/82 px-4 py-3.5 text-[#E8E0D1] backdrop-blur-md transition duration-150 hover:-translate-y-0.5 hover:border-emerald-400/65 hover:bg-[#102420]/85 active:translate-y-0"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-emerald-400/35 bg-emerald-500/12 text-emerald-300">
                <FriendsTableIcon className="h-4 w-4" />
              </span>
              <div className="text-left leading-tight">
                <p className="text-sm font-extrabold uppercase tracking-[0.08em] text-white">
                  Play with Friends
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-neutral-400">
                  Create or join a private room code
                </p>
              </div>
            </div>
            <MenuArrowIcon className="h-4 w-4 shrink-0 text-emerald-300/80 transition-transform duration-150 group-hover:translate-x-1" />
          </Link>

          {/* 3. Join Public Server (Open Multiplayer) */}
          <Link
            href="/lobby?mode=public"
            onClick={playClickSound}
            className="group flex items-center justify-between rounded-lg border border-white/12 border-l-2 border-l-sky-400 bg-[#0B0E14]/82 px-4 py-3.5 text-[#E8E0D1] backdrop-blur-md transition duration-150 hover:-translate-y-0.5 hover:border-sky-400/65 hover:bg-[#0D1A2B]/85 active:translate-y-0"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-sky-400/35 bg-sky-500/12 text-sky-300">
                <PublicServerIcon className="h-4 w-4" />
              </span>
              <div className="text-left leading-tight">
                <p className="text-sm font-extrabold uppercase tracking-[0.08em] text-white">
                  Join Public Server
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-neutral-400">
                  Drop into live open Nairobi tables
                </p>
              </div>
            </div>
            <MenuArrowIcon className="h-4 w-4 shrink-0 text-sky-300/80 transition-transform duration-150 group-hover:translate-x-1" />
          </Link>

          {/* Non-Blocking iPhone Home Screen Installation Banner (iPhone Browser Tabs Only) */}
          {capabilities.shouldOfferInstallGuide && (
            <div className="mt-2 flex flex-col gap-2 rounded-lg border border-[#C49A52]/35 bg-[#0B0E14]/85 p-3.5 text-center backdrop-blur-md">
              <div className="leading-snug">
                <p className="font-serif text-xs font-black tracking-wide text-[#E6C987]">
                  Get the full KADI experience
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-400">
                  Add KADI to your Home Screen for an app-like table without browser
                  navigation bars.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setShowIosInstall(true);
                }}
                className="w-full rounded-md border border-[#E6C987]/55 bg-[#C49A52]/18 py-2 font-mono text-[10px] font-black uppercase tracking-[0.16em] text-[#E6C987] transition hover:bg-[#C49A52]/28"
              >
                Install KADI · How It Works
              </button>

              <p className="text-[10px] text-neutral-500">
                You can still play directly in your browser.
              </p>
            </div>
          )}
        </motion.div>
      </main>

      {/* Subtle Minimalist Footer */}
      <footer className="relative z-10 flex w-full items-center justify-center gap-2 px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))] font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-neutral-500 sm:pb-5">
        <span>54-CARD MONARCH DECK</span>
        <span className="text-white/20">·</span>
        <span>2D &amp; 3D ARENA</span>
        {IS_DEV && (
          <>
            <span className="text-white/20">·</span>
            <Link href="/card-3d" className="text-amber-300/80 hover:text-amber-200">
              3D CARD
            </Link>
          </>
        )}
      </footer>

      {/* iPhone Standalone Installation Guide */}
      <IOSFullscreenModal
        open={showIosInstall}
        reducedMotion={reducedMotion}
        iosBrowser={capabilities.iosBrowser}
        onClose={() => setShowIosInstall(false)}
      />

      {/* In-Place How to Play Modal */}
      <DynamicRulesModal
        open={showRules}
        modeLabel={GAME_MODE_PRESETS.NAIROBI_STREET.name}
        rules={GAME_MODE_PRESETS.NAIROBI_STREET.rules}
        reducedMotion={reducedMotion}
        onClose={() => setShowRules(false)}
      />
    </div>
  );
}