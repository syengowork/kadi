"use client";

import type { Card } from "@kadi/game-engine";
import { LayoutGroup, motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CARD_WIDTH_PX, KadiCard, type KadiCardSize } from "./KadiCard";

export interface PlayerHandProps {
  readonly cards: readonly Card[];
  readonly selectedCardIds: readonly string[];
  readonly size?: KadiCardSize;
  readonly compact?: boolean;
  readonly disabled?: boolean;
  readonly reducedMotion?: boolean;
  readonly playableCardIds?: ReadonlySet<string>;
  readonly onToggleCard: (cardId: string) => void;
  readonly className?: string;
}

function getMinHandSlicePx(size: KadiCardSize, cardCount: number): number {
  const base = size === "xs" ? 26 : size === "sm" ? 32 : size === "md" ? 44 : 56;
  if (cardCount >= 11) return Math.max(22, base - 5);
  if (cardCount >= 8) return Math.max(24, base - 2);
  return base;
}

function getPlayStackSlicePx(
  count: number,
  size: KadiCardSize,
  maxAllowedWidth: number
): number {
  const cardWidth = CARD_WIDTH_PX[size];
  const ideal =
    size === "xs" ? 22 : size === "sm" ? 28 : size === "md" ? 36 : 44;
  if (count <= 1) return ideal;
  const maxFitSlice = Math.floor((maxAllowedWidth - cardWidth) / (count - 1));
  return Math.max(18, Math.min(ideal, maxFitSlice));
}

/**
 * Clean, unclipped Partitioned Two-Hand Kadi layout:
 * - Turn-aware playability lift: legal cards gently rise with a subtle brass glow on your turn.
 * - Ample transparent headroom inside every scroll container so card tops & badges never clip.
 * - Strictly viewport-clamped width so large hands always scroll smoothly on mobile & 2D.
 */
export function PlayerHand({
  cards,
  selectedCardIds,
  size = "sm",
  compact = false,
  disabled = false,
  reducedMotion = false,
  playableCardIds,
  onToggleCard,
  className = ""
}: PlayerHandProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handScrollRef = useRef<HTMLDivElement | null>(null);

  const [availableWidth, setAvailableWidth] = useState<number>(() =>
    typeof window !== "undefined" ? Math.min(window.innerWidth - 16, 1024) : 360
  );
  const [hoveredPlayId, setHoveredPlayId] = useState<string | null>(null);
  const [hoveredHandIndex, setHoveredHandIndex] = useState<number | null>(null);
  const [scrollEdges, setScrollEdges] = useState<{
    readonly canLeft: boolean;
    readonly canRight: boolean;
  }>({ canLeft: false, canRight: false });

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const measure = () => {
      const w = node.clientWidth;
      if (w > 0) {
        setAvailableWidth((prev) => (Math.abs(prev - w) > 1 ? w : prev));
      }
    };

    const observer = new ResizeObserver(measure);
    observer.observe(node);
    const rafId = window.requestAnimationFrame(measure);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  const { stagedCards, remainingCards } = useMemo(() => {
    if (selectedCardIds.length === 0) {
      return { stagedCards: [] as Card[], remainingCards: cards };
    }

    const byId = new Map<string, Card>(cards.map((c) => [c.id, c]));
    const selectedSet = new Set<string>(selectedCardIds);

    const staged = selectedCardIds
      .map((id) => byId.get(id))
      .filter((c): c is Card => c !== undefined);

    const remaining = cards.filter((c) => !selectedSet.has(c.id));
    return { stagedCards: staged, remainingCards: remaining };
  }, [cards, selectedCardIds]);

  const isPartitioned = stagedCards.length > 0;
  const cardWidth = CARD_WIDTH_PX[size];

  const maxLeftBudget = Math.max(
    cardWidth + 16,
    Math.floor(availableWidth * (remainingCards.length === 0 ? 0.92 : 0.42))
  );

  const playStackLayout = useMemo(() => {
    const count = stagedCards.length;
    if (count === 0) {
      return { marginLeft: 0, totalWidth: 0, needsScroll: false };
    }
    if (count === 1) {
      return { marginLeft: 0, totalWidth: cardWidth + 12, needsScroll: false };
    }

    const slice = getPlayStackSlicePx(count, size, maxLeftBudget - 16);
    const totalWidth = cardWidth + (count - 1) * slice + 12;
    return {
      marginLeft: slice - cardWidth,
      totalWidth: Math.min(totalWidth, maxLeftBudget),
      needsScroll: totalWidth > maxLeftBudget
    };
  }, [stagedCards.length, cardWidth, size, maxLeftBudget]);

  const remainingLayout = useMemo(() => {
    const count = remainingCards.length;
    const minSlice = getMinHandSlicePx(size, count);
    const maxGap = 6;

    if (count <= 1) {
      return { marginLeft: 0, needsScroll: false, maxFanDeg: 0 };
    }

    const dividerAndGap = isPartitioned ? 24 : 0;
    const leftBudget = isPartitioned ? playStackLayout.totalWidth : 0;
    const rightAvailable = Math.max(
      cardWidth + 24,
      availableWidth - leftBudget - dividerAndGap - 24
    );

    const neededSlice = (rightAvailable - cardWidth) / (count - 1);

    if (neededSlice >= cardWidth + maxGap) {
      return { marginLeft: maxGap, needsScroll: false, maxFanDeg: compact ? 1.8 : 2.8 };
    }

    if (neededSlice >= minSlice) {
      const marginLeft = Math.floor(neededSlice - cardWidth);
      const maxFanDeg = Math.min(compact ? 2.2 : 3.2, 18 / count);
      return { marginLeft, needsScroll: false, maxFanDeg };
    }

    return {
      marginLeft: minSlice - cardWidth,
      needsScroll: true,
      maxFanDeg: 0
    };
  }, [
    availableWidth,
    cardWidth,
    compact,
    isPartitioned,
    playStackLayout.totalWidth,
    remainingCards.length,
    size
  ]);

  const updateScrollIndicators = useCallback(() => {
    const el = handScrollRef.current;
    if (!el) return;
    const canLeft = el.scrollLeft > 4;
    const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setScrollEdges((prev) =>
      prev.canLeft === canLeft && prev.canRight === canRight
        ? prev
        : { canLeft, canRight }
    );
  }, []);

  useEffect(() => {
    const el = handScrollRef.current;
    if (!el) return;

    const rafId = window.requestAnimationFrame(updateScrollIndicators);
    el.addEventListener("scroll", updateScrollIndicators, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", updateScrollIndicators);
    };
  }, [remainingCards.length, remainingLayout.needsScroll, availableWidth, updateScrollIndicators]);

  useEffect(() => {
    const el = handScrollRef.current;
    if (!el || !remainingLayout.needsScroll) return;

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        event.preventDefault();
        el.scrollLeft += event.deltaY * 1.15;
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [remainingLayout.needsScroll]);

  const scrollHandBy = (deltaPx: number) => {
    handScrollRef.current?.scrollBy({ left: deltaPx, behavior: "smooth" });
  };

  if (cards.length === 0) {
    return (
      <div
        ref={containerRef}
        className={`flex ${compact ? "min-h-[68px]" : "min-h-[92px]"} w-full items-center justify-center text-xs italic text-neutral-400 ${className}`}
      >
        No cards in hand
      </div>
    );
  }

  const remainingMid = (remainingCards.length - 1) / 2;
  const springTransition = reducedMotion
    ? { duration: 0.01 }
    : { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.75 };

  // Generous internal top headroom paired with negative outer margin keeps lifted cards & badges 100% unclipped
  const railPadding = compact ? "pt-6 pb-1" : "pt-7 pb-1.5";
  const showTurnPlayabilityLift = !disabled && playableCardIds !== undefined;

  return (
    <LayoutGroup>
      <div ref={containerRef} className={`relative w-full max-w-full ${className}`}>
        <div
          className={[
            "flex w-full max-w-full items-end -mt-4",
            isPartitioned ? "justify-center gap-2 sm:gap-4" : "justify-center"
          ].join(" ")}
        >
          {/* LEFT PARTITION: STAGED CARDS TO PLAY */}
          {isPartitioned && (
            <div
              style={{ maxWidth: maxLeftBudget }}
              className="flex shrink-0 items-end"
            >
              <div
                onMouseLeave={() => setHoveredPlayId(null)}
                className={[
                  "flex max-w-full items-end px-2 touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                  railPadding,
                  playStackLayout.needsScroll ? "overflow-x-auto" : "overflow-visible"
                ].join(" ")}
              >
                {stagedCards.map((card, idx) => {
                  const isLast = idx === stagedCards.length - 1;
                  const isHovered = hoveredPlayId === card.id;
                  const ratio =
                    stagedCards.length <= 1 ? 0.5 : idx / (stagedCards.length - 1);
                  const tiltDeg = reducedMotion ? 0 : -4.5 + ratio * 2.8;

                  return (
                    <motion.div
                      key={card.id}
                      layout={!reducedMotion}
                      transition={springTransition}
                      onMouseEnter={() => setHoveredPlayId(card.id)}
                      style={{
                        marginLeft: idx === 0 ? 0 : playStackLayout.marginLeft,
                        zIndex: isHovered ? 80 : 30 + idx
                      }}
                      className={[
                        "shrink-0 transition-transform duration-150",
                        isHovered && !isLast ? "-translate-y-1.5" : ""
                      ].join(" ")}
                    >
                      <KadiCard
                        card={card}
                        size={size}
                        staged={true}
                        disabled={disabled}
                        playable={true}
                        reducedMotion={reducedMotion}
                        rotationDeg={tiltDeg}
                        selectionOrder={idx + 1}
                        onClick={() => onToggleCard(card.id)}
                      />
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Hairline Brass Partition Divider */}
          {isPartitioned && remainingCards.length > 0 && (
            <div
              aria-hidden="true"
              className={[
                "mb-3 w-px shrink-0 bg-gradient-to-b from-transparent via-[#E6C987]/65 to-transparent",
                compact ? "h-12" : "h-16"
              ].join(" ")}
            />
          )}

          {/* RIGHT PARTITION: REMAINING HAND (Viewport-clamped, touch-swipe scroll on large hands) */}
          {remainingCards.length > 0 && (
            <div
              className={[
                "relative flex items-end",
                remainingLayout.needsScroll ? "min-w-0 flex-1" : "max-w-full shrink-0"
              ].join(" ")}
            >
              {remainingLayout.needsScroll && scrollEdges.canLeft && (
                <button
                  type="button"
                  aria-label="Scroll hand left"
                  onClick={() => scrollHandBy(-160)}
                  className="absolute top-1/2 left-0.5 z-50 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-[#E6C987]/65 bg-[#0B0E14]/94 text-[#E6C987] shadow-xl transition hover:scale-110"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}

              {remainingLayout.needsScroll && scrollEdges.canRight && (
                <button
                  type="button"
                  aria-label="Scroll hand right"
                  onClick={() => scrollHandBy(160)}
                  className="absolute top-1/2 right-0.5 z-50 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-[#E6C987]/65 bg-[#0B0E14]/94 text-[#E6C987] shadow-xl transition hover:scale-110"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}

              <div
                ref={handScrollRef}
                onMouseLeave={() => setHoveredHandIndex(null)}
                className={[
                  "flex w-full items-end touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                  railPadding,
                  remainingLayout.needsScroll
                    ? "justify-start overflow-x-auto scroll-smooth px-8"
                    : "justify-center overflow-visible px-2"
                ].join(" ")}
              >
                {remainingCards.map((card, index) => {
                  const playable =
                    playableCardIds === undefined || playableCardIds.has(card.id);
                  const isActivelyPlayable = showTurnPlayabilityLift && playable;
                  const isActivelyUnplayable = showTurnPlayabilityLift && !playable;
                  const isHovered = hoveredHandIndex === index;
                  const isPushedRight =
                    !reducedMotion &&
                    hoveredHandIndex !== null &&
                    index > hoveredHandIndex &&
                    remainingLayout.marginLeft < -10;

                  let tiltDeg = 0;
                  if (!reducedMotion) {
                    if (isPartitioned) {
                      if (remainingLayout.needsScroll) {
                        tiltDeg = 2.0;
                      } else {
                        const ratio =
                          remainingCards.length <= 1
                            ? 0.5
                            : index / (remainingCards.length - 1);
                        tiltDeg = 1.6 + ratio * 2.8;
                      }
                    } else {
                      const offset = index - remainingMid;
                      tiltDeg = offset * remainingLayout.maxFanDeg;
                    }
                  }

                  return (
                    <motion.div
                      key={card.id}
                      layout={!reducedMotion}
                      transition={springTransition}
                      onMouseEnter={() => setHoveredHandIndex(index)}
                      style={{
                        marginLeft: index === 0 ? 0 : remainingLayout.marginLeft,
                        zIndex: isHovered ? 60 : index + 1
                      }}
                      className={[
                        "shrink-0 transition-all duration-150",
                        isHovered
                          ? "-translate-y-2.5"
                          : isActivelyPlayable
                            ? "-translate-y-1.5 drop-shadow-[0_6px_12px_rgba(230,201,135,0.22)]"
                            : "",
                        isActivelyUnplayable ? "opacity-75" : "",
                        isPushedRight ? "translate-x-4" : ""
                      ].join(" ")}
                    >
                      <KadiCard
                        card={card}
                        size={size}
                        disabled={disabled}
                        playable={playable}
                        reducedMotion={reducedMotion}
                        rotationDeg={tiltDeg}
                        selectionOrder={null}
                        onClick={() => onToggleCard(card.id)}
                      />
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </LayoutGroup>
  );
}