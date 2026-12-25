export const CHARACTER_SKIN_IDS = [
  "nairobi_gold",
  "kitenge_crown",
  "westlands_neon",
  "savanna_brass"
] as const;

export type CharacterSkinId = (typeof CHARACTER_SKIN_IDS)[number];

export interface CharacterSkinMeta {
  readonly id: CharacterSkinId;
  readonly name: string;
  readonly vibe: string;
  readonly swatchPrimary: string;
  readonly swatchAccent: string;
  readonly badgeGlyph: string;
  /** Whether the character's emissive accent dynamically tints to active table suit/state. */
  readonly reactiveAccent: boolean;
}

export const CHARACTER_SKINS: Readonly<Record<CharacterSkinId, CharacterSkinMeta>> = {
  nairobi_gold: {
    id: "nairobi_gold",
    name: "Nairobi Strategist",
    vibe: "High-top fade · Brass aviators",
    swatchPrimary: "#151820",
    swatchAccent: "#E6C987",
    badgeGlyph: "◆",
    reactiveAccent: false
  },
  kitenge_crown: {
    id: "kitenge_crown",
    name: "Kitenge Crown",
    vibe: "Sculpted headwrap · Emerald blazer",
    swatchPrimary: "#123B32",
    swatchAccent: "#F5C451",
    badgeGlyph: "♛",
    reactiveAccent: false
  },
  westlands_neon: {
    id: "westlands_neon",
    name: "Westlands Neon",
    vibe: "Reactive cyber visor · Bomber",
    swatchPrimary: "#141923",
    swatchAccent: "#38BDF8",
    badgeGlyph: "⚡",
    reactiveAccent: true
  },
  savanna_brass: {
    id: "savanna_brass",
    name: "Savanna Brass",
    vibe: "Tilted trilby · Amber shades",
    swatchPrimary: "#2D2018",
    swatchAccent: "#FFB020",
    badgeGlyph: "✦",
    reactiveAccent: false
  }
};

export const CHARACTER_MODELS_URL = "/models/player_characters.glb";

/**
 * Assigns distinct non-colliding skins to opponents based on the local player's chosen skin.
 */
export function resolveSeatSkins(
  playerIds: readonly string[],
  localPlayerId: string,
  localSkinId: CharacterSkinId
): Readonly<Record<string, CharacterSkinId>> {
  const others = CHARACTER_SKIN_IDS.filter((id) => id !== localSkinId);
  const result: Record<string, CharacterSkinId> = {};
  let oppCursor = 0;

  for (const playerId of playerIds) {
    if (playerId === localPlayerId) {
      result[playerId] = localSkinId;
    } else {
      result[playerId] = others[oppCursor % others.length] ?? "nairobi_gold";
      oppCursor += 1;
    }
  }

  return result;
}