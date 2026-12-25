import { useEffect } from "react";

export interface UseArenaKeyboardParams {
  readonly isSetupOpen: boolean;
  readonly isIntroPlaying: boolean;
  readonly isLocalTurn: boolean;
  readonly canLocalChooseSuit: boolean;
  readonly canLocalDeclareNow: boolean;
  readonly canPlaySelected: boolean;
  readonly hasSelectedCards: boolean;
  readonly showRulesModal: boolean;
  readonly showSettings: boolean;
  readonly onCloseRulesModal: () => void;
  readonly onToggleRulesModal: () => void;
  readonly onCloseSettings: () => void;
  readonly onSkipIntro: () => void;
  readonly onClearSelection: () => void;
  readonly onPlaySelected: () => void;
  readonly onDraw: () => void;
  readonly onDeclareKadi: () => void;
  readonly onCycleHandSort: () => void;
}

/**
 * Accessible keyboard shortcut handler for desktop Kadi play:
 *   Enter = Play | D = Draw | K = Niko Kadi | S = Cycle Sort | ? = Rules | Esc = Close/Clear | Space = Skip Intro
 */
export function useArenaKeyboard(params: UseArenaKeyboardParams): void {
  const {
    isSetupOpen,
    isIntroPlaying,
    isLocalTurn,
    canLocalChooseSuit,
    canLocalDeclareNow,
    canPlaySelected,
    hasSelectedCards,
    showRulesModal,
    showSettings,
    onCloseRulesModal,
    onToggleRulesModal,
    onCloseSettings,
    onSkipIntro,
    onClearSelection,
    onPlaySelected,
    onDraw,
    onDeclareKadi,
    onCycleHandSort
  } = params;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        return;
      }

      if (event.key === "Escape") {
        if (showRulesModal) {
          onCloseRulesModal();
        } else if (showSettings) {
          onCloseSettings();
        } else if (isIntroPlaying) {
          onSkipIntro();
        } else if (hasSelectedCards) {
          onClearSelection();
        }
        return;
      }

      if (event.key === "?") {
        event.preventDefault();
        onToggleRulesModal();
        return;
      }

      if (showRulesModal || isSetupOpen) {
        return;
      }

      if (isIntroPlaying) {
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          onSkipIntro();
        }
        return;
      }

      const lower = event.key.toLowerCase();
      if (event.key === "Enter") {
        if (isLocalTurn && !canLocalChooseSuit && canPlaySelected) {
          event.preventDefault();
          onPlaySelected();
        }
      } else if (lower === "d") {
        if (isLocalTurn && !canLocalChooseSuit) {
          event.preventDefault();
          onDraw();
        }
      } else if (lower === "k") {
        if (canLocalDeclareNow) {
          event.preventDefault();
          onDeclareKadi();
        }
      } else if (lower === "s") {
        event.preventDefault();
        onCycleHandSort();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    canLocalChooseSuit,
    canLocalDeclareNow,
    canPlaySelected,
    hasSelectedCards,
    isIntroPlaying,
    isLocalTurn,
    isSetupOpen,
    onClearSelection,
    onCloseRulesModal,
    onCloseSettings,
    onCycleHandSort,
    onDeclareKadi,
    onDraw,
    onPlaySelected,
    onSkipIntro,
    onToggleRulesModal,
    showRulesModal,
    showSettings
  ]);
}