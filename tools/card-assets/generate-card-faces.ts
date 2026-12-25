import { type Card, createStandardDeck } from "@kadi/game-engine";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CardFaceSvg } from "../../apps/web/src/components/cards/CardArtwork";

export interface GeneratedCardFace {
  readonly card: Card;
  readonly filenameBase: string;
  readonly svg: string;
}

export function getCardFaceFilenameBase(card: Card): string {
  return card.id.toLowerCase();
}

export function renderCardFaceSvgString(card: Card): string {
  const filenameBase = getCardFaceFilenameBase(card);
  const markup = renderToStaticMarkup(
    createElement(CardFaceSvg, {
      card,
      showRoleTag: true,
      decorative: false,
      idPrefix: `face-${filenameBase}`
    })
  );

  return `<?xml version="1.0" encoding="UTF-8"?>\n${markup}`;
}

export function generateAllCardFaceSvgs(): GeneratedCardFace[] {
  return createStandardDeck().map((card) => ({
    card,
    filenameBase: getCardFaceFilenameBase(card),
    svg: renderCardFaceSvgString(card)
  }));
}