"use client";

import { type Card, type Suit, isJokerCard } from "@kadi/game-engine";
import { useId } from "react";
import { AceArtwork } from "./artwork/aces/AceArtwork";
import { CardBackArtwork } from "./artwork/CardBackArtwork";
import {
  CARD_SVG_HEIGHT,
  CARD_SVG_WIDTH,
  CARD_VIEWBOX,
  CardFrame
} from "./artwork/CardFrame";
import { JackArtwork } from "./artwork/court/JackArtwork";
import { KingArtwork } from "./artwork/court/KingArtwork";
import { QueenArtwork } from "./artwork/court/QueenArtwork";
import { FireJokerArtwork } from "./artwork/jokers/FireJokerArtwork";
import { ShadowJokerArtwork } from "./artwork/jokers/ShadowJokerArtwork";
import { isNumberedRank } from "./artwork/pips/PipLayouts";
import { PowerPipArtwork } from "./artwork/pips/PowerPipArtwork";
import {
  MasterSuitGlyph,
  type SuitGlyphDetail
} from "./artwork/suits/MasterSuitGlyph";

export { CARD_VIEWBOX, CARD_SVG_WIDTH, CARD_SVG_HEIGHT };

interface SuitGlyphProps {
  readonly suit: Suit;
  readonly cx: number;
  readonly cy: number;
  readonly size: number;
  readonly fill?: string;
  readonly stroke?: string;
  readonly strokeWidth?: number;
  readonly rotate180?: boolean;
  readonly detail?: SuitGlyphDetail;
}

export function SuitGlyph({
  suit,
  cx,
  cy,
  size,
  fill,
  stroke,
  strokeWidth = 0,
  rotate180 = false,
  detail = "index"
}: SuitGlyphProps) {
  return (
    <MasterSuitGlyph
      suit={suit}
      cx={cx}
      cy={cy}
      size={size}
      detail={detail}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      rotate180={rotate180}
    />
  );
}

export interface CardFaceSvgProps {
  readonly card: Card;
  readonly className?: string;
  readonly showRoleTag?: boolean;
  readonly decorative?: boolean;
  readonly idPrefix?: string;
}

export function CardFaceSvg({
  card,
  className = "h-full w-full",
  decorative = false,
  idPrefix
}: CardFaceSvgProps) {
  const reactId = useId();
  const uid = idPrefix ?? reactId.replace(/:/g, "");

  return (
    <CardFrame
      card={card}
      uid={uid}
      className={className}
      decorative={decorative}
    >
      {isJokerCard(card) ? (
        card.jokerColor === "RED" ? (
          <FireJokerArtwork uid={uid} />
        ) : (
          <ShadowJokerArtwork uid={uid} />
        )
      ) : card.rank === "A" ? (
        <AceArtwork suit={card.suit} uid={uid} />
      ) : card.rank === "K" ? (
        <KingArtwork suit={card.suit} uid={uid} />
      ) : card.rank === "Q" ? (
        <QueenArtwork suit={card.suit} uid={uid} />
      ) : card.rank === "J" ? (
        <JackArtwork suit={card.suit} uid={uid} />
      ) : isNumberedRank(card.rank) ? (
        <PowerPipArtwork rank={card.rank} suit={card.suit} />
      ) : null}
    </CardFrame>
  );
}

export interface CardBackSvgProps {
  readonly className?: string;
  readonly decorative?: boolean;
  readonly idPrefix?: string;
}

export function CardBackSvg({
  className = "h-full w-full",
  decorative = false,
  idPrefix
}: CardBackSvgProps) {
  return (
    <CardBackArtwork
      className={className}
      decorative={decorative}
      idPrefix={idPrefix}
    />
  );
}