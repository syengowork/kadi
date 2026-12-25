import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CardBackSvg } from "../../apps/web/src/components/cards/CardArtwork";

export interface GeneratedCardBack {
  readonly filenameBase: string;
  readonly svg: string;
}

export function renderCardBackSvgString(): string {
  const markup = renderToStaticMarkup(
    createElement(CardBackSvg, {
      decorative: false,
      idPrefix: "kadi-back-main"
    })
  );

  return `<?xml version="1.0" encoding="UTF-8"?>\n${markup}`;
}

export function generateCardBackSvg(): GeneratedCardBack {
  return {
    filenameBase: "kadi_back",
    svg: renderCardBackSvgString()
  };
}