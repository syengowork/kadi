"use client";

import {
  CHARACTER_SKINS,
  CHARACTER_SKIN_IDS,
  type CharacterSkinId
} from "./character-skins";

export interface CharacterSelectorProps {
  readonly selectedSkinId: CharacterSkinId;
  readonly onSelectSkin: (skinId: CharacterSkinId) => void;
}

/**
 * Compact 4-skin Nairobi Lounge character picker for Settings & Lobby.
 */
export function CharacterSelector({
  selectedSkinId,
  onSelectSkin
}: CharacterSelectorProps) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {CHARACTER_SKIN_IDS.map((skinId) => {
        const skin = CHARACTER_SKINS[skinId];
        const active = selectedSkinId === skinId;

        return (
          <button
            key={skinId}
            type="button"
            onClick={() => onSelectSkin(skinId)}
            className={[
              "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition",
              active
                ? "border-[#E6C987] bg-[#C49A52]/25 text-white ring-1 ring-[#E6C987]/40"
                : "border-white/10 bg-black/35 text-neutral-300 hover:border-white/25"
            ].join(" ")}
          >
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-sm font-black"
              style={{
                backgroundColor: skin.swatchPrimary,
                borderColor: skin.swatchAccent,
                color: skin.swatchAccent
              }}
            >
              {skin.badgeGlyph}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[11px] font-bold text-white">
                {skin.name}
              </p>
              <p className="truncate text-[9px] text-neutral-400">{skin.vibe}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}