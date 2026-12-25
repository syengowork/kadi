"use client";

import type { Card } from "@kadi/game-engine";
import { motion, useReducedMotion } from "framer-motion";
import { CardBackSvg, CardFaceSvg } from "./CardArtwork";
import {
  getCardAccessibleLabel,
  getCardTheme,
  getSpecialCardMeta
} from "./card-tokens";

export type KadiCardSize = "xs" | "sm" | "md" | "lg";

export const CARD_WIDTH_PX: Readonly<Record<KadiCardSize, number>> = {
  xs: 58,
  sm: 78,
  md: 104,
  lg: 138
};

const SIZE_CLASSES: Readonly<Record<KadiCardSize, string>> = {
  xs: "w-[58px] aspect-[63/88]",
  sm: "w-[78px] aspect-[63/88]",
  md: "w-[104px] aspect-[63/88]",
  lg: "w-[138px] aspect-[63/88]"
};

export interface KadiCardProps {
  readonly card: Card;
  readonly size?: KadiCardSize;
  readonly faceDown?: boolean;
  readonly selectionOrder?: number | null;
  readonly playable?: boolean;
  readonly disabled?: boolean;
  readonly reducedMotion?: boolean;
  readonly rotationDeg?: number;
  readonly onClick?: () => void;
  readonly className?: string;
}

/**
 * Tactile 2.5D Kadi card for the interactive player hand and HUD.
 * Single animation owner: Framer Motion.
 */
export function KadiCard({
  card,
  size = "md",
  faceDown = false,
  selectionOrder = null,
  playable = true,
  disabled = false,
  reducedMotion = false,
  rotationDeg = 0,
  onClick,
  className = ""
}: KadiCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const effectiveReducedMotion = Boolean(reducedMotion || prefersReducedMotion);

  const isSelected = selectionOrder !== null;
  const theme = getCardTheme(card);
  const meta = getSpecialCardMeta(card);
  const showRoleTag = size === "md" || size === "lg";
  const label = faceDown ? "Face-down Kadi card" : getCardAccessibleLabel(card);

  return (
    <motion.button
      type="button"
      aria-label={label}
      aria-pressed={isSelected}
      disabled={disabled}
      onClick={onClick}
      initial={false}
      animate={{
        y: effectiveReducedMotion ? 0 : isSelected ? -18 : 0,
        rotate: effectiveReducedMotion ? 0 : rotationDeg,
        scale: effectiveReducedMotion ? 1 : isSelected ? 1.05 : 1
      }}
      whileHover={
        disabled || effectiveReducedMotion
          ? undefined
          : {
              y: isSelected ? -22 : -10,
              scale: isSelected ? 1.07 : 1.04
            }
      }
      whileTap={disabled || effectiveReducedMotion ? undefined : { scale: 0.97 }}
      transition={
        effectiveReducedMotion
          ? { duration: 0 }
          : { type: "spring", stiffness: 420, damping: 28, mass: 0.7 }
      }
      style={{
        boxShadow: isSelected
          ? `0 14px 28px -6px ${theme.glowRgba}, 0 0 0 2.5px #E6C987`
          : "0 10px 22px -8px rgba(0, 0, 0, 0.75)"
      }}
      className={[
        "group relative shrink-0 overflow-visible rounded-[10%] select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300",
        SIZE_CLASSES[size],
        disabled ? "cursor-default" : "cursor-pointer",
        !playable && !isSelected ? "opacity-60 saturate-75" : "",
        className
      ].join(" ")}
    >
      {/* Decorative Artwork Surface (accessibility handled by outer button) */}
      <div
        aria-hidden="true"
        className="relative h-full w-full overflow-hidden rounded-[10%]"
      >
        {faceDown ? (
          <CardBackSvg decorative />
        ) : (
          <CardFaceSvg card={card} showRoleTag={showRoleTag} decorative />
        )}

        {/* Holographic Sheen on Hover (disabled under reduced motion) */}
        {!faceDown && meta.isPower && !effectiveReducedMotion && (
          <div
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            style={{
              background:
                "linear-gradient(125deg, transparent 20%, rgba(255,255,255,0.22) 48%, rgba(230,201,135,0.18) 54%, transparent 78%)"
            }}
          />
        )}
      </div>

      {/* Play-Order Selection Badge (static when reduced motion is active) */}
      {isSelected && (
        <motion.span
          aria-hidden="true"
          initial={effectiveReducedMotion ? false : { scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={effectiveReducedMotion ? { duration: 0 } : { duration: 0.16 }}
          className="pointer-events-none absolute -top-2.5 -right-2.5 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-amber-100 bg-gradient-to-br from-amber-300 to-amber-500 text-xs font-black text-neutral-950 shadow-lg"
        >
          {selectionOrder}
        </motion.span>
      )}
    </motion.button>
  );
}