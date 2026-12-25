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
  readonly disabled?: boolean;
  readonly reducedMotion?: boolean;
  readonly playableCardIds?: ReadonlySet<string>;
  readonly onToggleCard: (cardId: string) => void;
  readonly className?: string;
}

/** Minimum clickable left-edge slice (px) in the IN HAND pile so rank + suit stay crisp. */
const MIN_HAND_SLICE_PX: Readonly<Record<KadiCardSize, number>> = {
  xs: 30,
  sm: 38,
  md: 48,
  lg: 60
};

/**
 * Progressive compression slice (px) for the left TO PLAY stack:
 * preserves the far-left rank & suit column on every stacked card while keeping
 * the rightmost (trailing) staged card completely unobstructed.
 */
function getPlayStackSlicePx(count: number, size: KadiCardSize): number {
  const base = size === "xs" ? 24 : size === "sm" ? 30 : size === "md" ? 38 : 46;
  if (count <= 2) return base + 8;
  if (count <= 4) return base + 2;
  return Math.max(22, base - 4);
}

/**
 * Partitioned Two-Hand Kadi layout:
 * - Unselected state: balanced natural card fan (or sleek scrollable rail on large hands).
 * - Partitioned state (≥1 card selected):
 *     LEFT  ("TO PLAY"):  Pinned, tilted left, ordered by play sequence, compresses to keep
 *                         far-left rank/suit visible + last card 100% readable.
 *     GAP:                Tactile vertical brass hairline divider.
 *     RIGHT ("IN HAND"):  Tilted right, hover-to-part accordion spread, smooth wheel/chevron
 *                         horizontal rail with hidden native scrollbar.
 */
export function PlayerHand({
  cards,
  selectedCardIds,
  size = "sm",
  disabled = false,
  reducedMotion = false,
  playableCardIds,
  onToggleCard,
  className = ""
}: PlayerHandProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handScrollRef = useRef<HTMLDivElement | null>(null);

  const [availableWidth, setAvailableWidth] = useState<number>(640);
  const [hoveredPlayId, setHoveredPlayId] = useState<string | null>(null);
  const [hoveredHandIndex, setHoveredHandIndex] = useState<number | null>(null);
  const [scrollEdges, setScrollEdges] = useState<{
    readonly canLeft: boolean;
    readonly canRight: boolean;
  }>({ canLeft: false, canRight: false });

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && entry.contentRect.width > 0) {
        setAvailableWidth(entry.contentRect.width);
      }
    });

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Partition into ordered Left ("To Play") stack and Right ("In Hand") remaining cards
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

  // Compute compressed left-stack geometry
  const playStackLayout = useMemo(() => {
    const count = stagedCards.length;
    if (count === 0) {
      return { marginLeft: 0, totalWidth: 0 };
    }
    if (count === 1) {
      return { marginLeft: 0, totalWidth: cardWidth };
    }

    const slice = getPlayStackSlicePx(count, size);
    const totalWidth = cardWidth + (count - 1) * slice;
    return {
      marginLeft: slice - cardWidth,
      totalWidth
    };
  }, [stagedCards.length, cardWidth, size]);

  // Compute remaining right-hand geometry within the remaining viewport width
  const remainingLayout = useMemo(() => {
    const count = remainingCards.length;
    const minSlice = MIN_HAND_SLICE_PX[size];
    const maxGap = 8;

    if (count <= 1) {
      return { marginLeft: 0, needsScroll: false, maxFanDeg: 0 };
    }

    const dividerAndGap = isPartitioned ? 44 : 0;
    const leftBudget = isPartitioned
      ? Math.min(playStackLayout.totalWidth + 16, availableWidth * 0.44)
      : 0;
    const rightAvailable = Math.max(
      cardWidth + 32,
      availableWidth - leftBudget - dividerAndGap - 28
    );

    const neededSlice = (rightAvailable - cardWidth) / (count - 1);

    if (neededSlice >= cardWidth + maxGap) {
      return { marginLeft: maxGap, needsScroll: false, maxFanDeg: 3.2 };
    }

    if (neededSlice >= minSlice) {
      const marginLeft = Math.floor(neededSlice - cardWidth);
      const maxFanDeg = Math.min(3.8, 20 / count);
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

  // Convert vertical mouse-wheel scrolling over a large hand into smooth horizontal card browsing
  // (Ctrl+wheel still passes through for 3D arena FOV zooming)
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
        className={`flex min-h-[112px] w-full items-center justify-center text-xs italic text-neutral-400 ${className}`}
      >
        No cards in hand
      </div>
    );
  }

  const remainingMid = (remainingCards.length - 1) / 2;
  const springTransition = reducedMotion
    ? { duration: 0.01 }
    : { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.75 };

  return (
    <LayoutGroup>
      <div ref={containerRef} className={`relative w-full ${className}`}>
        <div
          className={[
            "flex w-full items-end pt-5 pb-2",
            isPartitioned ? "justify-center gap-3 sm:gap-5" : "justify-center"
          ].join(" ")}
        >
          {/* ===============================================================
              LEFT PARTITION: "TO PLAY" STACK (Pinned, Tilted Left, Compressed)
             =============================================================== */}
          {isPartitioned && (
            <div className="flex max-w-[44%] shrink-0 flex-col items-center">
              <div
                onMouseLeave={() => setHoveredPlayId(null)}
                className="flex max-w-full items-end overflow-x-auto px-2 pt-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {stagedCards.map((card, idx) => {
                  const isLast = idx === stagedCards.length - 1;
                  const isHovered = hoveredPlayId === card.id;
                  // Natural leftward lean: leftmost card leans -6°, smoothing toward -2° at the right edge
                  const ratio =
                    stagedCards.length <= 1 ? 0.5 : idx / (stagedCards.length - 1);
                  const tiltDeg = reducedMotion ? 0 : -5.5 + ratio * 3.5;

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
                        isHovered && !isLast ? "-translate-y-2.5" : ""
                      ].join(" ")}
                    >
                      <KadiCard
                        card={card}
                        size={size}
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
              <span className="mt-0.5 rounded-full border border-[#E6C987]/40 bg-[#C49A52]/20 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#E6C987]">
                To Play · {stagedCards.length}
              </span>
            </div>
          )}

          {/* Tactile Brass Partition Divider */}
          {isPartitioned && remainingCards.length > 0 && (
            <div
              aria-hidden="true"
              className="mb-7 hidden h-20 w-px shrink-0 bg-gradient-to-b from-transparent via-[#E6C987]/65 to-transparent sm:block"
            />
          )}

          {/* ===============================================================
              RIGHT PARTITION: "IN HAND" PILE (Tilted Right + Accordion Spread)
             =============================================================== */}
          {remainingCards.length > 0 && (
            <div
              className={[
                "relative flex flex-col items-center",
                remainingLayout.needsScroll ? "min-w-0 flex-1" : "shrink-0"
              ].join(" ")}
            >
              {/* Sleek Left Scroll Chevron */}
              {remainingLayout.needsScroll && scrollEdges.canLeft && (
                <button
                  type="button"
                  aria-label="Scroll hand left"
                  onClick={() => scrollHandBy(-180)}
                  className="absolute top-1/2 left-0 z-50 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#E6C987]/55 bg-[#12161E]/95 text-[#E6C987] shadow-xl backdrop-blur-md transition hover:scale-110 hover:bg-[#1B222D]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}

              {/* Sleek Right Scroll Chevron */}
              {remainingLayout.needsScroll && scrollEdges.canRight && (
                <button
                  type="button"
                  aria-label="Scroll hand right"
                  onClick={() => scrollHandBy(180)}
                  className="absolute top-1/2 right-0 z-50 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#E6C987]/55 bg-[#12161E]/95 text-[#E6C987] shadow-xl backdrop-blur-md transition hover:scale-110 hover:bg-[#1B222D]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}

              <div
                ref={handScrollRef}
                onMouseLeave={() => setHoveredHandIndex(null)}
                className={[
                  "flex w-full items-end px-3 pt-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                  remainingLayout.needsScroll
                    ? "justify-start overflow-x-auto scroll-smooth px-9"
                    : "justify-center overflow-visible"
                ].join(" ")}
              >
                {remainingCards.map((card, index) => {
                  const playable =
                    playableCardIds === undefined || playableCardIds.has(card.id);
                  const isHovered = hoveredHandIndex === index;
                  // Accordion spread: hovering any card in an overlapping hand parts cards to its right
                  const isPushedRight =
                    !reducedMotion &&
                    hoveredHandIndex !== null &&
                    index > hoveredHandIndex &&
                    remainingLayout.marginLeft < -10;

                  // Opposite rightward tilt when partitioned; balanced fan when unpartitioned
                  let tiltDeg = 0;
                  if (!reducedMotion) {
                    if (isPartitioned) {
                      if (remainingLayout.needsScroll) {
                        tiltDeg = 2.6;
                      } else {
                        const ratio =
                          remainingCards.length <= 1
                            ? 0.5
                            : index / (remainingCards.length - 1);
                        tiltDeg = 2.0 + ratio * 3.5;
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
                        "shrink-0 transition-transform duration-150",
                        isHovered ? "-translate-y-2" : "",
                        isPushedRight ? "translate-x-5" : ""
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

              {(isPartitioned || remainingLayout.needsScroll) && (
                <span className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                  {remainingLayout.needsScroll
                    ? `In Hand · ${remainingCards.length} Cards · Scroll or Use Arrows`
                    : `In Hand · ${remainingCards.length}`}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </LayoutGroup>
  );
}