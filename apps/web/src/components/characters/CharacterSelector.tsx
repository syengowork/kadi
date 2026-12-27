"use client";

import { Check } from "lucide-react";
import { CharacterFacePortrait } from "./CharacterFacePortrait";
import {
  CHARACTER_SKINS,
  CHARACTER_SKIN_IDS,
  type CharacterSkinId
} from "./character-skins";

export interface CharacterSelectorProps {
  readonly selectedSkinId: CharacterSkinId;
  readonly onSelectSkin: (skinId: CharacterSkinId) => void;
  /** Optional reactive visor tint override (e.g., active table suit). */
  readonly accentColor?: string;
  /** Tighter spacing for compact drawers or mobile sheets. */
  readonly compact?: boolean;
}

/**
 * 4-skin Nairobi Lounge character picker with faceted SVG face portraits
 * so players clearly see each character's look before and during selection.
 */
export function CharacterSelector({
  selectedSkinId,
  onSelectSkin,
  accentColor,
  compact = false
}: CharacterSelectorProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Choose character skin"
      className="grid grid-cols-2 gap-1.5"
    >
      {CHARACTER_SKIN_IDS.map((skinId) => {
        const skin = CHARACTER_SKINS[skinId];
        const active = selectedSkinId === skinId;

        return (
          <button
            key={skinId}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onSelectSkin(skinId)}
            className={[
              "group relative flex items-center gap-2 rounded-lg border text-left transition outline-none focus-visible:ring-1 focus-visible:ring-[#E6C987]",
              compact ? "p-1.5" : "p-2",
              active
                ? "border-[#E6C987]/85 border-l-2 border-l-[#E6C987] bg-[#C49A52]/18 text-white shadow-[0_0_18px_rgba(196,154,82,0.16)]"
                : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25 hover:bg-white/[0.055]"
            ].join(" ")}
          >
            <span
              className={[
                "relative shrink-0 overflow-hidden rounded-md border shadow-inner",
                compact ? "h-9 w-9" : "h-11 w-11",
                active ? "border-[#E6C987]/80" : "border-white/15"
              ].join(" ")}
            >
              <CharacterFacePortrait
                skinId={skinId}
                variant="bust"
                accentColor={accentColor}
                idPrefix={`sel-${skinId}`}
              />
            </span>

            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex items-center justify-between gap-1">
                <p className="truncate text-[11px] font-bold text-white">
                  {skin.name}
                </p>
                {active && (
                  <span
                    aria-hidden="true"
                    className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm bg-[#E6C987] text-neutral-950"
                  >
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate font-mono text-[8.5px] font-bold uppercase tracking-wider text-[#E6C987]/85">
                {skin.roleTag}
                {skin.reactiveAccent ? " · Reactive" : ""}
              </p>
              {!compact && (
                <p className="mt-0.5 truncate text-[9px] text-neutral-400">
                  {skin.vibe}
                </p>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}