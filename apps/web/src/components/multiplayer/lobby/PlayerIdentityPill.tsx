"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import { type RefObject, useEffect } from "react";
import { CharacterFacePortrait } from "@/components/characters/CharacterFacePortrait";
import { CharacterSelector } from "@/components/characters/CharacterSelector";
import {
  CHARACTER_SKINS,
  type CharacterSkinId
} from "@/components/characters/character-skins";
import { KadiCloseIcon } from "@/components/icons/KadiIcons";
import { InlineFieldError } from "./LobbyFeedback";

export interface PlayerIdentityPillProps {
  readonly open: boolean;
  readonly nickname: string;
  readonly selectedSkinId: CharacterSkinId;
  readonly formError: string | null;
  readonly reducedMotion: boolean;
  readonly nicknameInputRef: RefObject<HTMLInputElement | null>;
  readonly onToggleOpen: () => void;
  readonly onClose: () => void;
  readonly onNicknameChange: (value: string) => void;
  readonly onSelectSkin: (skinId: CharacterSkinId) => void;
  readonly onSaveProfile: () => void;
}

export function PlayerIdentityPill({
  open,
  nickname,
  selectedSkinId,
  formError,
  reducedMotion,
  nicknameInputRef,
  onToggleOpen,
  onClose,
  onNicknameChange,
  onSelectSkin,
  onSaveProfile
}: PlayerIdentityPillProps) {
  const skin = CHARACTER_SKINS[selectedSkinId];
  const displayName = nickname.trim().length > 0 ? nickname.trim() : "Set Name";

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

  return (
    <div className="relative">
      {/* Compact Header Identity Trigger with Live Character Face */}
      <button
        type="button"
        aria-expanded={open}
        aria-label="Edit player nickname and character skin"
        onClick={onToggleOpen}
        className={[
          "inline-flex h-8 max-w-[172px] items-center gap-2 rounded-md border pr-2 pl-1 text-left transition sm:max-w-[208px]",
          formError
            ? "border-rose-400/75 bg-rose-950/55 text-rose-100"
            : open
              ? "border-[#E6C987] bg-[#C49A52]/20 text-white"
              : "border-white/12 bg-[#0B0E14]/80 text-[#E8E0D1] hover:border-[#E6C987]/60"
        ].join(" ")}
      >
        <span
          className="h-6 w-6 shrink-0 overflow-hidden rounded-sm border shadow-inner"
          style={{ borderColor: skin.swatchAccent }}
        >
          <CharacterFacePortrait
            skinId={selectedSkinId}
            variant="avatar"
            idPrefix="pill-trigger"
          />
        </span>

        <span className="truncate text-[11px] font-bold tracking-tight">
          {displayName}
        </span>

        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-neutral-400 transition-transform duration-200 ${
            open ? "rotate-180 text-[#E6C987]" : ""
          }`}
        />
      </button>

      {/* Desktop Popover / Mobile Bottom Sheet */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              aria-hidden="true"
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reducedMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.14 }}
              onClick={onClose}
              className="fixed inset-0 z-40 bg-black/65 backdrop-blur-[2px] sm:bg-black/25 sm:backdrop-blur-none"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Player Profile"
              initial={reducedMotion ? false : { opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-x-0 bottom-0 z-50 flex flex-col gap-3.5 rounded-t-2xl border-t-2 border-t-[#E6C987] border-white/12 bg-[#0B0E14]/95 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-xs shadow-2xl backdrop-blur-xl sm:absolute sm:inset-x-auto sm:top-10 sm:right-0 sm:bottom-auto sm:w-[24rem] sm:rounded-xl sm:border sm:border-t-2 sm:p-4"
            >
              {/* Mobile sheet drag handle */}
              <div className="mx-auto h-1 w-10 rounded-full bg-white/15 sm:hidden" />

              <div className="flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border shadow-md"
                    style={{ borderColor: skin.swatchAccent }}
                  >
                    <CharacterFacePortrait
                      skinId={selectedSkinId}
                      variant="bust"
                      idPrefix="pill-header"
                    />
                  </span>
                  <div className="min-w-0 leading-tight">
                    <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#E6C987]">
                      {skin.name}
                    </p>
                    <p className="mt-0.5 truncate font-serif text-sm font-black text-white">
                      {displayName}
                    </p>
                    <p className="mt-0.5 truncate text-[10px] text-neutral-400">
                      {skin.vibe}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Close profile drawer"
                  onClick={onClose}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/12 bg-white/5 text-neutral-300 transition hover:border-[#E6C987] hover:text-white"
                >
                  <KadiCloseIcon className="h-3.5 w-3.5" />
                </button>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                  Nickname
                </span>
                <input
                  ref={nicknameInputRef}
                  type="text"
                  maxLength={20}
                  autoComplete="nickname"
                  value={nickname}
                  onChange={(e) => onNicknameChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") onSaveProfile();
                  }}
                  placeholder="Enter your name"
                  className="rounded-md border border-white/15 bg-black/55 px-3 py-2 text-sm font-bold text-white outline-none transition focus:border-[#E6C987]"
                />
              </label>

              <InlineFieldError message={formError} />

              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                  Character Skin
                </span>
                <CharacterSelector
                  selectedSkinId={selectedSkinId}
                  onSelectSkin={onSelectSkin}
                  compact
                />
              </div>

              <button
                type="button"
                onClick={onSaveProfile}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-gradient-to-r from-[#C49A52] to-[#E6C987] py-2 font-mono text-[11px] font-black uppercase tracking-wider text-neutral-950 transition hover:brightness-110"
              >
                <Check className="h-3.5 w-3.5" />
                Save Profile
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}