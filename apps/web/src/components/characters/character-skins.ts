export const CHARACTER_SKIN_IDS = [
  "nairobi_gold",
  "kitenge_crown",
  "westlands_neon",
  "savanna_brass"
] as const;

export type CharacterSkinId = (typeof CHARACTER_SKIN_IDS)[number];

export interface CharacterSkinPortraitPalette {
  readonly backdropTop: string;
  readonly backdropBottom: string;
  readonly skinBase: string;
  readonly skinLit: string;
  readonly skinShade: string;
  readonly hair: string;
  readonly outfit: string;
  readonly outfitTrim: string;
  readonly shirt: string;
}

export interface CharacterSkinMeta {
  readonly id: CharacterSkinId;
  readonly name: string;
  readonly roleTag: string;
  readonly vibe: string;
  readonly swatchPrimary: string;
  readonly swatchAccent: string;
  readonly badgeGlyph: string;
  /** Whether the character's emissive accent dynamically tints to active table suit/state. */
  readonly reactiveAccent: boolean;
  readonly portrait: CharacterSkinPortraitPalette;
}

export const CHARACTER_SKINS: Readonly<Record<CharacterSkinId, CharacterSkinMeta>> = {
  nairobi_gold: {
    id: "nairobi_gold",
    name: "Nairobi Strategist",
    roleTag: "Strategist",
    vibe: "High-top fade · Brass aviators",
    swatchPrimary: "#151820",
    swatchAccent: "#E6C987",
    badgeGlyph: "◆",
    reactiveAccent: false,
    portrait: {
      backdropTop: "#1A202C",
      backdropBottom: "#0B0E14",
      skinBase: "#8C593B",
      skinLit: "#A66F4F",
      skinShade: "#6E432A",
      hair: "#151820",
      outfit: "#151820",
      outfitTrim: "#E6C987",
      shirt: "#E8E0D1"
    }
  },
  kitenge_crown: {
    id: "kitenge_crown",
    name: "Kitenge Crown",
    roleTag: "Monarch",
    vibe: "Sculpted headwrap · Emerald blazer",
    swatchPrimary: "#123B32",
    swatchAccent: "#F5C451",
    badgeGlyph: "♛",
    reactiveAccent: false,
    portrait: {
      backdropTop: "#174B40",
      backdropBottom: "#0B241F",
      skinBase: "#7B4A2E",
      skinLit: "#945E3E",
      skinShade: "#5E351F",
      hair: "#123B32",
      outfit: "#123B32",
      outfitTrim: "#F5C451",
      shirt: "#F1E6D0"
    }
  },
  westlands_neon: {
    id: "westlands_neon",
    name: "Westlands Neon",
    roleTag: "Cyber",
    vibe: "Reactive cyber visor · Bomber",
    swatchPrimary: "#141923",
    swatchAccent: "#38BDF8",
    badgeGlyph: "⚡",
    reactiveAccent: true,
    portrait: {
      backdropTop: "#122136",
      backdropBottom: "#0A0E16",
      skinBase: "#966141",
      skinLit: "#B07755",
      skinShade: "#76492F",
      hair: "#171D29",
      outfit: "#141923",
      outfitTrim: "#38BDF8",
      shirt: "#0C1118"
    }
  },
  savanna_brass: {
    id: "savanna_brass",
    name: "Savanna Brass",
    roleTag: "Maverick",
    vibe: "Tilted trilby · Amber shades",
    swatchPrimary: "#2D2018",
    swatchAccent: "#FFB020",
    badgeGlyph: "✦",
    reactiveAccent: false,
    portrait: {
      backdropTop: "#3A281D",
      backdropBottom: "#17100C",
      skinBase: "#A36B49",
      skinLit: "#BD8360",
      skinShade: "#825236",
      hair: "#1C1410",
      outfit: "#2D2018",
      outfitTrim: "#FFB020",
      shirt: "#E8DCC7"
    }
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