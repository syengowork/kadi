import {
  type Card,
  type CardCategory,
  type Suit,
  getCardCategory,
  isJokerCard
} from "@kadi/game-engine";

export const ARENA_PALETTE = {
  obsidianDeep: "#0B0D10",
  obsidian: "#17191C",
  emerald: "#123B32",
  emeraldGlow: "#184F43",
  brass: "#C49A52",
  brassBright: "#E6C987",
  ivory: "#E8E0D1"
} as const;

/**
 * Nairobi Monarch — Afro-Deco Heirloom Print Palette.
 * Card faces use warm ivory stock + traditional 2-color ink (Crimson / Obsidian)
 * paired with brushed brass foil and restrained 4-color jewel accents.
 */
export const MONARCH_PALETTE = {
  ivoryPaper: "#F3EBDD",
  ivoryHighlight: "#FAF5EB",
  creamTint: "#E5D6B7",
  creamBorder: "#D6C3A0",
  inkObsidian: "#17212B",
  inkSlate: "#2B3A4A",
  inkCrimson: "#A62F45",
  inkCrimsonLight: "#C84A60",
  brass: "#B38B4E",
  brassBright: "#DFC184",
  brassDeep: "#7F5F2F",
  backMidnight: "#0B1622",
  backEmerald: "#10352E",
  backEmeraldBright: "#184E43",
  jewelSpades: "#2B7CB3",
  jewelHearts: "#C8324E",
  jewelDiamonds: "#D48A1E",
  jewelClubs: "#168A65",
  jokerViolet: "#4F3178",
  jokerCyan: "#2AB7CA"
} as const;

export const MONARCH_SUIT_PRINT: Readonly<
  Record<
    Suit,
    {
      readonly ink: string;
      readonly facetLight: string;
      readonly jewel: string;
    }
  >
> = {
  HEARTS: {
    ink: MONARCH_PALETTE.inkCrimson,
    facetLight: MONARCH_PALETTE.inkCrimsonLight,
    jewel: MONARCH_PALETTE.jewelHearts
  },
  DIAMONDS: {
    ink: MONARCH_PALETTE.inkCrimson,
    facetLight: "#D86A54",
    jewel: MONARCH_PALETTE.jewelDiamonds
  },
  CLUBS: {
    ink: MONARCH_PALETTE.inkObsidian,
    facetLight: "#28414C",
    jewel: MONARCH_PALETTE.jewelClubs
  },
  SPADES: {
    ink: MONARCH_PALETTE.inkObsidian,
    facetLight: MONARCH_PALETTE.inkSlate,
    jewel: MONARCH_PALETTE.jewelSpades
  }
};

export interface CardVisualTheme {
  readonly id: string;
  readonly label: string;
  readonly symbol: string;
  readonly bgTop: string;
  readonly bgBottom: string;
  readonly accent: string;
  readonly highlight: string;
  readonly border: string;
  readonly glowRgba: string;
  readonly badgeBg: string;
}

/** 4-Color Jewel Themes used across the 3D table hologram, suit totems, and arena HUD. */
export const SUIT_THEMES: Readonly<Record<Suit, CardVisualTheme>> = {
  HEARTS: {
    id: "hearts",
    label: "Hearts",
    symbol: "♥",
    bgTop: "#42101D",
    bgBottom: "#1A080E",
    accent: "#FF3B6B",
    highlight: "#F7B2C4",
    border: "#D96682",
    glowRgba: "rgba(255, 59, 107, 0.45)",
    badgeBg: "rgba(255, 59, 107, 0.18)"
  },
  DIAMONDS: {
    id: "diamonds",
    label: "Diamonds",
    symbol: "♦",
    bgTop: "#44280B",
    bgBottom: "#1B1107",
    accent: "#FFB020",
    highlight: "#FCE0A2",
    border: "#D89A3C",
    glowRgba: "rgba(255, 176, 32, 0.45)",
    badgeBg: "rgba(255, 176, 32, 0.18)"
  },
  CLUBS: {
    id: "clubs",
    label: "Clubs",
    symbol: "♣",
    bgTop: "#0D3B2E",
    bgBottom: "#071B15",
    accent: "#1AD196",
    highlight: "#A7F7DC",
    border: "#2EA87E",
    glowRgba: "rgba(26, 209, 150, 0.45)",
    badgeBg: "rgba(26, 209, 150, 0.18)"
  },
  SPADES: {
    id: "spades",
    label: "Spades",
    symbol: "♠",
    bgTop: "#112247",
    bgBottom: "#080F21",
    accent: "#38BDF8",
    highlight: "#C2ECFE",
    border: "#4A90C2",
    glowRgba: "rgba(56, 189, 248, 0.45)",
    badgeBg: "rgba(56, 189, 248, 0.18)"
  }
};

export const RED_JOKER_THEME: CardVisualTheme = {
  id: "joker-red",
  label: "Fire Joker",
  symbol: "★",
  bgTop: "#471134",
  bgBottom: "#180814",
  accent: "#FF4D8D",
  highlight: "#FDE68A",
  border: "#F59E0B",
  glowRgba: "rgba(255, 77, 141, 0.55)",
  badgeBg: "rgba(245, 158, 11, 0.22)"
};

export const BLACK_JOKER_THEME: CardVisualTheme = {
  id: "joker-black",
  label: "Shadow Joker",
  symbol: "★",
  bgTop: "#1E163D",
  bgBottom: "#0A0917",
  accent: "#A855F7",
  highlight: "#67E8F9",
  border: "#8B5CF6",
  glowRgba: "rgba(168, 85, 247, 0.55)",
  badgeBg: "rgba(103, 232, 249, 0.18)"
};

export function getCardTheme(card: Card): CardVisualTheme {
  if (isJokerCard(card)) {
    return card.jokerColor === "RED" ? RED_JOKER_THEME : BLACK_JOKER_THEME;
  }
  return SUIT_THEMES[card.suit];
}

export interface SpecialCardMeta {
  readonly isPower: boolean;
  readonly category: CardCategory;
  readonly roleTag: string;
  readonly cornerHint: string | null;
}

export function getSpecialCardMeta(card: Card): SpecialCardMeta {
  const category = getCardCategory(card);
  switch (card.rank) {
    case "2":
      return { isPower: true, category, roleTag: "PICK +2", cornerHint: "+2" };
    case "3":
      return { isPower: true, category, roleTag: "PICK +3", cornerHint: "+3" };
    case "JOKER":
      return {
        isPower: true,
        category,
        roleTag: card.jokerColor === "RED" ? "FIRE +5" : "SHADOW +5",
        cornerHint: "+5"
      };
    case "Q":
    case "8":
      return { isPower: true, category, roleTag: "QUESTION", cornerHint: "?" };
    case "J":
      return { isPower: true, category, roleTag: "JUMP", cornerHint: "»" };
    case "K":
      return { isPower: true, category, roleTag: "KICKBACK", cornerHint: "↺" };
    case "A":
      return { isPower: true, category, roleTag: "SHIELD · WILD", cornerHint: "◆" };
    default:
      return { isPower: false, category, roleTag: "PLAIN", cornerHint: null };
  }
}

export function getCardAccessibleLabel(card: Card): string {
  if (isJokerCard(card)) {
    return card.jokerColor === "RED"
      ? "Fire Joker (+5 Bomb)"
      : "Shadow Joker (+5 Bomb)";
  }
  const suitLabel = SUIT_THEMES[card.suit].label;
  const meta = getSpecialCardMeta(card);
  return meta.isPower
    ? `${card.rank} of ${suitLabel} (${meta.roleTag})`
    : `${card.rank} of ${suitLabel}`;
}