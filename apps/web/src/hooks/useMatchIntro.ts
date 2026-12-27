import type { Card } from "@kadi/game-engine";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MatchIntroPhase } from "@/components/table/MatchIntroOverlay";
import type { IntroSpeedSetting } from "@/components/table/PreMatchSetupModal";
import {
  DRAW_ORIGIN,
  type FlyingCardCue,
  type TableShockwaveCue,
  buildInitialDealCues
} from "@/lib/animation-director";
import { audioDirector } from "@/lib/audio-director";

export interface RoundIntroMeta {
  readonly runId: number;
  readonly startingPlayerIndex: number;
  readonly playerCount: number;
  readonly initialHandSize: number;
  readonly openingCard: Card;
  readonly speed: IntroSpeedSetting;
}

export interface UseMatchIntroParams {
  readonly reducedMotion: boolean;
  readonly onSpawnShuffleWave: (wave: TableShockwaveCue) => void;
  readonly onSetDealFlights: (cues: readonly FlyingCardCue[]) => void;
  readonly onIntroComplete: () => void;
}

/**
 * Presentation-only sequential cancellable match opener:
 *   SHUFFLING -> REVEALING_FIRST (dynamic per playerCount) -> DEALING (exact initialHandSize) -> ACTIVE
 */
export function useMatchIntro({
  reducedMotion,
  onSpawnShuffleWave,
  onSetDealFlights,
  onIntroComplete
}: UseMatchIntroParams) {
  const [introMeta, setIntroMeta] = useState<RoundIntroMeta | null>(null);
  const [introPhase, setIntroPhase] = useState<MatchIntroPhase>("ACTIVE");
  const [spotlightIndex, setSpotlightIndex] = useState<number>(0);
  const [firstPlayerLocked, setFirstPlayerLocked] = useState<boolean>(false);

  const introPhaseRef = useRef<MatchIntroPhase>("ACTIVE");
  const runCounterRef = useRef<number>(0);
  const cancelRef = useRef<(() => void) | null>(null);

  const callbacksRef = useRef({
    onSpawnShuffleWave,
    onSetDealFlights,
    onIntroComplete
  });

  useEffect(() => {
    callbacksRef.current = {
      onSpawnShuffleWave,
      onSetDealFlights,
      onIntroComplete
    };
  }, [onSpawnShuffleWave, onSetDealFlights, onIntroComplete]);

  const setPhaseSync = useCallback((next: MatchIntroPhase) => {
    introPhaseRef.current = next;
    setIntroPhase(next);
  }, []);

  const cancelActiveIntro = useCallback(() => {
    cancelRef.current?.();
    cancelRef.current = null;
  }, []);

  const beginIntro = useCallback(
    (params: Omit<RoundIntroMeta, "runId">) => {
      cancelActiveIntro();
      runCounterRef.current += 1;
      const meta: RoundIntroMeta = {
        ...params,
        runId: runCounterRef.current
      };

      setIntroMeta(meta);
      if (meta.speed === "SKIP") {
        setSpotlightIndex(meta.startingPlayerIndex);
        setFirstPlayerLocked(true);
        setPhaseSync("ACTIVE");
        callbacksRef.current.onIntroComplete();
      } else {
        setSpotlightIndex(0);
        setFirstPlayerLocked(false);
        setPhaseSync("SHUFFLING");
      }
    },
    [cancelActiveIntro, setPhaseSync]
  );

  const skipIntro = useCallback(() => {
    if (introPhaseRef.current === "ACTIVE") return;
    audioDirector.unlock();
    cancelActiveIntro();
    if (introMeta !== null) {
      setSpotlightIndex(introMeta.startingPlayerIndex);
    }
    setFirstPlayerLocked(true);
    callbacksRef.current.onSetDealFlights([]);
    setPhaseSync("ACTIVE");
    callbacksRef.current.onIntroComplete();
  }, [cancelActiveIntro, introMeta, setPhaseSync]);

  const resetIntro = useCallback(() => {
    cancelActiveIntro();
    setIntroMeta(null);
    setPhaseSync("ACTIVE");
    setSpotlightIndex(0);
    setFirstPlayerLocked(false);
  }, [cancelActiveIntro, setPhaseSync]);

  useEffect(() => {
    if (introMeta === null || introMeta.speed === "SKIP") {
      return;
    }

    let cancelled = false;
    let activeTimer: number | null = null;
    const secondaryTimers: number[] = [];

    const waitThen = (ms: number, next: () => void) => {
      activeTimer = window.setTimeout(() => {
        activeTimer = null;
        if (!cancelled) {
          next();
        }
      }, ms);
    };

    const clearTimers = () => {
      if (activeTimer !== null) {
        window.clearTimeout(activeTimer);
        activeTimer = null;
      }
      for (const id of secondaryTimers) {
        window.clearTimeout(id);
      }
      secondaryTimers.length = 0;
    };

    // Fast-complete cleanly if user switches apps/tabs mid-intro so mid-air cards never stall
    const handleVisibility = () => {
      if (document.visibilityState === "hidden" && introPhaseRef.current !== "ACTIVE") {
        cancelled = true;
        clearTimers();
        setSpotlightIndex(introMeta.startingPlayerIndex);
        setFirstPlayerLocked(true);
        callbacksRef.current.onSetDealFlights([]);
        setPhaseSync("ACTIVE");
        callbacksRef.current.onIntroComplete();
      }
    };

    const cleanup = () => {
      cancelled = true;
      clearTimers();
      document.removeEventListener("visibilitychange", handleVisibility);
    };

    document.addEventListener("visibilitychange", handleVisibility);
    cancelRef.current = cleanup;
    const isQuick = introMeta.speed === "QUICK";

    if (reducedMotion) {
      waitThen(20, () => {
        setPhaseSync("REVEALING_FIRST");
        setSpotlightIndex(introMeta.startingPlayerIndex);
        setFirstPlayerLocked(true);
        audioDirector.play("intro-reveal");

        waitThen(isQuick ? 550 : 1000, () => {
          setPhaseSync("ACTIVE");
          callbacksRef.current.onIntroComplete();
        });
      });

      return cleanup;
    }

    waitThen(40, () => {
      audioDirector.play("deck-reshuffle");
      callbacksRef.current.onSpawnShuffleWave({
        id: `intro-shuffle-${introMeta.runId}`,
        color: "#E6C987",
        origin: DRAW_ORIGIN,
        maxRadius: 0.4,
        startedAtMs: performance.now(),
        durationMs: 620
      });

      waitThen(isQuick ? 380 : 720, () => {
        setPhaseSync("REVEALING_FIRST");
        setFirstPlayerLocked(false);

        const totalSteps = isQuick
          ? introMeta.playerCount + 1
          : Math.min(12, introMeta.playerCount * 2 + 2);
        const startOffset =
          (((introMeta.startingPlayerIndex - totalSteps) % introMeta.playerCount) +
            introMeta.playerCount) %
          introMeta.playerCount;

        let step = 0;
        const runRouletteStep = () => {
          step += 1;
          const seatIdx = (startOffset + step) % introMeta.playerCount;
          setSpotlightIndex(seatIdx);

          if (step >= totalSteps) {
            setFirstPlayerLocked(true);
            audioDirector.play("intro-reveal");

            waitThen(isQuick ? 420 : 720, () => {
              setPhaseSync("DEALING");
              const deal = buildInitialDealCues({
                playerCount: introMeta.playerCount,
                initialHandSize: introMeta.initialHandSize,
                startingPlayerIndex: introMeta.startingPlayerIndex,
                nowMs: performance.now(),
                quick: isQuick
              });

              callbacksRef.current.onSetDealFlights(deal.cues);
              audioDirector.play("card-draw");

              const waveCount = Math.min(4, introMeta.initialHandSize);
              for (let w = 1; w < waveCount; w += 1) {
                const waveId = window.setTimeout(() => {
                  if (!cancelled) audioDirector.play("card-draw");
                }, Math.round((deal.totalDurationMs * w) / (waveCount + 0.5)));
                secondaryTimers.push(waveId);
              }

              waitThen(deal.totalDurationMs, () => {
                callbacksRef.current.onSetDealFlights([]);
                setPhaseSync("ACTIVE");
                callbacksRef.current.onIntroComplete();
              });
            });
            return;
          }

          audioDirector.play("intro-tick", step);
          const nextStepDelay = isQuick ? 62 + step * 10 : 78 + step * 16;
          waitThen(nextStepDelay, runRouletteStep);
        };

        runRouletteStep();
      });
    });

    return cleanup;
  }, [introMeta, reducedMotion, setPhaseSync]);

  return {
    introMeta,
    introPhase,
    spotlightIndex,
    firstPlayerLocked,
    beginIntro,
    skipIntro,
    resetIntro
  };
}