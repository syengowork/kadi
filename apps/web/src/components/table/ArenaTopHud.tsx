"use client";

import {
  type Card,
  type PublicGameView,
  type PublicPlayerView,
  isJokerCard
} from "@kadi/game-engine";
import {
  BookOpen,
  Box,
  Layers,
  Lock,
  LogOut,
  Maximize2,
  Minimize2,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Smartphone,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut
} from "lucide-react";
import { SUIT_THEMES, getSpecialCardMeta } from "@/components/cards/card-tokens";
import {
  CHARACTER_SKINS,
  type CharacterSkinId
} from "@/components/characters/character-skins";
import { DEFAULT_FOV } from "@/hooks/useArenaPreferences";
import { useArenaViewport } from "@/hooks/useArenaViewport";

export interface ArenaTopHudProps {
  readonly modeLabel: string;
  readonly publicView: PublicGameView;
  readonly topDiscard: Card;
  readonly opponents: readonly PublicPlayerView[];
  readonly playerSkins: Readonly<Record<string, CharacterSkinId>>;
  readonly visualActivePlayerId: string;
  readonly isIntroPlaying: boolean;
  readonly accentColor: string;
  readonly use3DRenderer: boolean;
  readonly webglAvailable?: boolean;
  readonly targetFov: number;
  readonly muted: boolean;
  readonly settingsOpen?: boolean;
  readonly isFullscreen?: boolean;
  readonly canFullscreen?: boolean;
  readonly onZoomIn: () => void;
  readonly onResetFov: () => void;
  readonly onZoomOut: () => void;
  readonly onOpenRules: () => void;
  readonly onToggleMute: () => void;
  readonly onToggleRenderer?: () => void;
  readonly onToggleOrientation?: () => void;
  readonly onToggleFullscreen?: () => void;
  readonly onOpenSetup?: () => void;
  readonly onRematch?: () => void;
  readonly onToggleSettings: () => void;
  readonly onLeaveRoom?: () => void;
}

export function ArenaTopHud({
  modeLabel,
  publicView,
  topDiscard,
  opponents,
  playerSkins,
  visualActivePlayerId,
  isIntroPlaying,
  accentColor,
  use3DRenderer,
  webglAvailable = true,
  targetFov,
  muted,
  settingsOpen = false,
  isFullscreen = false,
  canFullscreen = false,
  onZoomIn,
  onResetFov,
  onZoomOut,
  onOpenRules,
  onToggleMute,
  onToggleRenderer,
  onToggleOrientation,
  onToggleFullscreen,
  onOpenSetup,
  onRematch,
  onToggleSettings,
  onLeaveRoom
}: ArenaTopHudProps) {
  const { isCompactLandscape, isMobile, isPortrait } = useArenaViewport();

  const activeSuitDisplay = publicView.activeCardRequest?.suit ?? publicView.activeSuit;
  const suitTheme = SUIT_THEMES[activeSuitDisplay];
  const pendingBombCount = publicView.pendingBomb?.drawCount ?? 0;
  const topMeta = getSpecialCardMeta(topDiscard);

  const iconBtnClass = isCompactLandscape
    ? "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#12151B]/85 text-neutral-200 backdrop-blur-md transition hover:border-[#C49A52]/60"
    : "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#12151B]/85 text-neutral-200 backdrop-blur-md transition hover:border-[#C49A52]/60 md:h-9 md:w-9";

  const iconSize = "h-3.5 w-3.5 md:h-4 md:w-4";

  const statusPill = (
    <div
      className={[
        "pointer-events-auto flex min-w-0 items-center gap-2 rounded-2xl border bg-[#12151B]/88 shadow-xl backdrop-blur-md",
        isCompactLandscape ? "px-2.5 py-1" : "px-2.5 py-1.5 md:gap-2.5 md:px-3.5 md:py-2"
      ].join(" ")}
      style={{ borderColor: `${accentColor}55` }}
    >
      <div
        className={[
          "flex shrink-0 items-center justify-center rounded-xl font-black",
          isCompactLandscape ? "h-6 w-6 text-sm" : "h-7 w-7 text-base md:h-8 md:w-8 md:text-lg"
        ].join(" ")}
        style={{ backgroundColor: `${accentColor}26`, color: accentColor }}
      >
        {publicView.activeCardRequest !== null ? (
          <Lock className="h-3.5 w-3.5 md:h-4 md:w-4" />
        ) : publicView.openColor !== null ? (
          "★"
        ) : isJokerCard(topDiscard) ? (
          "★"
        ) : (
          suitTheme.symbol
        )}
      </div>

      <div className="min-w-0 leading-tight">
        <p className="truncate text-[8px] font-bold tracking-[0.14em] text-[#E6C987] md:text-[9px] md:tracking-[0.18em]">
          <span className="hidden sm:inline">{modeLabel.toUpperCase()} · </span>
          DECK {publicView.drawPileCount}
          {publicView.deckCycle > 1 ? ` · C${publicView.deckCycle}` : ""} ·{" "}
          {publicView.direction === 1 ? "↻ CW" : "↺ CCW"}
        </p>
        <p className="truncate text-[11px] font-black text-white md:text-xs">
          {publicView.activeCardRequest !== null ? (
            <>
              LOCK {publicView.activeCardRequest.rank}
              {suitTheme.symbol}
            </>
          ) : publicView.openColor !== null ? (
            <>OPEN {publicView.openColor}</>
          ) : isJokerCard(topDiscard) ? (
            `${topDiscard.jokerColor} JOKER`
          ) : (
            <>
              {topDiscard.rank} of {suitTheme.label}
            </>
          )}
          <span
            className="ml-1.5 font-mono text-[9px] md:text-[10px]"
            style={{ color: accentColor }}
          >
            {pendingBombCount > 0
              ? `BOMB +${pendingBombCount}`
              : publicView.activeCardRequest !== null
                ? "COUNTER"
                : topMeta.roleTag}
          </span>
        </p>
      </div>
    </div>
  );

  const controlsCluster = (
    <div className="pointer-events-auto flex shrink-0 items-center gap-1 md:gap-1.5">
      {use3DRenderer && (
        <div className="hidden items-center overflow-hidden rounded-xl border border-white/15 bg-[#12151B]/85 backdrop-blur-md lg:flex">
          <button
            type="button"
            aria-label="Zoom in (narrow FOV)"
            title="Zoom in (two-finger pinch or scroll)"
            onClick={onZoomIn}
            className="flex h-9 w-8 items-center justify-center text-neutral-200 hover:bg-white/10"
          >
            <ZoomIn className="h-3.5 w-3.5 text-[#E6C987]" />
          </button>
          <button
            type="button"
            aria-label="Reset field of view"
            title={`Reset FOV to ${DEFAULT_FOV}°`}
            onClick={onResetFov}
            className="h-9 px-1.5 font-mono text-[10px] font-bold text-neutral-300 hover:bg-white/10 hover:text-white"
          >
            {Math.round(targetFov)}°
          </button>
          <button
            type="button"
            aria-label="Zoom out (widen FOV)"
            title="Zoom out (two-finger pinch or scroll)"
            onClick={onZoomOut}
            className="flex h-9 w-8 items-center justify-center text-neutral-200 hover:bg-white/10"
          >
            <ZoomOut className="h-3.5 w-3.5 text-[#E6C987]" />
          </button>
        </div>
      )}

      {/* 1. Table Rules */}
      <button
        type="button"
        title="Table Rules & Shortcuts (?)"
        aria-label="Open dynamic rules guide"
        onClick={onOpenRules}
        className={[
          iconBtnClass,
          "border-[#C49A52]/40 text-[#E6C987] hover:border-[#E6C987]"
        ].join(" ")}
      >
        <BookOpen className={iconSize} />
      </button>

      {/* 2. Audio Mute */}
      <button
        type="button"
        title={muted ? "Unmute sound" : "Mute sound"}
        aria-label={muted ? "Unmute sound" : "Mute sound"}
        onClick={onToggleMute}
        className={iconBtnClass}
      >
        {muted ? (
          <VolumeX className={`${iconSize} text-neutral-400`} />
        ) : (
          <Volume2 className={`${iconSize} text-[#E6C987]`} />
        )}
      </button>

      {/* 3. Quick 3D <-> 2D Renderer Toggle */}
      {onToggleRenderer && webglAvailable && (
        <button
          type="button"
          title={use3DRenderer ? "Switch to 2D Table" : "Switch to 3D Arena"}
          aria-label={use3DRenderer ? "Switch to 2D Table" : "Switch to 3D Arena"}
          onClick={onToggleRenderer}
          className={[
            iconBtnClass,
            "border-sky-400/35 text-sky-300 hover:border-sky-400"
          ].join(" ")}
        >
          {use3DRenderer ? (
            <Layers className={iconSize} />
          ) : (
            <Box className={iconSize} />
          )}
        </button>
      )}

      {/* 4. Mobile 1-Tap Orientation Switcher (Portrait <-> Landscape) */}
      {isMobile && onToggleOrientation && (
        <button
          type="button"
          title={
            isPortrait
              ? "Switch to Widescreen Landscape"
              : "Switch to Portrait View"
          }
          aria-label={
            isPortrait
              ? "Switch to Widescreen Landscape"
              : "Switch to Portrait View"
          }
          onClick={onToggleOrientation}
          className={[
            iconBtnClass,
            "border-emerald-400/40 bg-emerald-950/45 text-emerald-300 hover:border-emerald-400"
          ].join(" ")}
        >
          <Smartphone
            className={`${iconSize} transition-transform duration-300 ${
              isPortrait ? "-rotate-90" : "rotate-0"
            }`}
          />
        </button>
      )}

      {/* 5. Fullscreen Toggle */}
      {canFullscreen && onToggleFullscreen && (
        <button
          type="button"
          title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
          aria-label={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
          onClick={onToggleFullscreen}
          className={iconBtnClass}
        >
          {isFullscreen ? (
            <Minimize2 className={`${iconSize} text-[#E6C987]`} />
          ) : (
            <Maximize2 className={`${iconSize} text-[#E6C987]`} />
          )}
        </button>
      )}

      {/* 6. Solo Table Setup */}
      {onOpenSetup && (
        <button
          type="button"
          title="Table Setup & House Rules"
          aria-label="Open pre-match table setup"
          onClick={onOpenSetup}
          className={iconBtnClass}
        >
          <SlidersHorizontal className={`${iconSize} text-[#E6C987]`} />
        </button>
      )}

      {/* 7. Rematch */}
      {onRematch && (
        <button
          type="button"
          title="Deal Rematch"
          aria-label="Deal rematch"
          onClick={onRematch}
          className={iconBtnClass}
        >
          <RotateCcw className={`${iconSize} text-[#E6C987]`} />
        </button>
      )}

      {/* 8. Settings Gear */}
      <button
        type="button"
        title="Arena Settings (Graphics, Camera, Hologram, Orientation & Skin)"
        aria-label="Open arena settings"
        aria-expanded={settingsOpen}
        onClick={onToggleSettings}
        className={[
          iconBtnClass,
          settingsOpen
            ? "border-[#E6C987] bg-[#C49A52]/25 text-[#E6C987] ring-1 ring-[#E6C987]/50"
            : "text-[#E6C987]"
        ].join(" ")}
      >
        <Settings
          className={`${iconSize} transition-transform duration-300 ${
            settingsOpen ? "rotate-90" : ""
          }`}
        />
      </button>

      {/* 9. Exit / Leave Table */}
      {onLeaveRoom && (
        <button
          type="button"
          title="Exit / Leave Table"
          aria-label="Exit or leave table"
          onClick={onLeaveRoom}
          className={[
            iconBtnClass,
            "border-rose-500/45 bg-rose-950/55 text-rose-300 hover:border-rose-400 hover:bg-rose-900/70 hover:text-rose-100"
          ].join(" ")}
        >
          <LogOut className={iconSize} />
        </button>
      )}
    </div>
  );

  const opponentStrip = use3DRenderer ? (
    <div
      data-allow-scroll="true"
      className="pointer-events-auto flex w-full items-center justify-start gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:w-auto md:flex-wrap md:justify-center md:overflow-visible"
    >
      {opponents.map((opp) => {
        const isTurn =
          visualActivePlayerId === opp.id && publicView.phase !== "ROUND_OVER";
        const skin = CHARACTER_SKINS[playerSkins[opp.id] ?? "nairobi_gold"];

        return (
          <div
            key={opp.id}
            className={[
              "flex shrink-0 items-center gap-1.5 rounded-xl border shadow-lg backdrop-blur-md transition md:gap-2 md:rounded-2xl",
              isCompactLandscape ? "px-2 py-0.5" : "px-2 py-1 md:px-2.5 md:py-1.5",
              !opp.isConnected ? "opacity-60" : "",
              isTurn
                ? "border-emerald-400/80 bg-[#123B32]/88 ring-1 ring-emerald-400/40 md:ring-2"
                : "border-white/15 bg-[#12151B]/82"
            ].join(" ")}
          >
            <span
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-black md:h-6 md:w-6 md:text-[11px]"
              style={{
                backgroundColor: skin.swatchPrimary,
                borderColor: skin.swatchAccent,
                color: skin.swatchAccent
              }}
            >
              {skin.badgeGlyph}
            </span>
            <div className="flex items-center gap-1.5 leading-tight md:block">
              <div className="flex items-center gap-1">
                <span className="max-w-[78px] truncate text-[11px] font-bold text-white md:max-w-none">
                  {opp.nickname}
                </span>
                {opp.hasDeclaredKadi && (
                  <span className="rounded bg-amber-400 px-1 py-0.5 text-[8px] font-black text-neutral-950">
                    KADI!
                  </span>
                )}
                {opp.isCardless && (
                  <span className="rounded bg-rose-500 px-1 py-0.5 text-[8px] font-black text-white">
                    0
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium text-neutral-300">
                <span className="md:hidden">· {opp.cardCount}</span>
                <span className="hidden md:inline">
                  {opp.cardCount} {opp.cardCount === 1 ? "card" : "cards"}
                  {!opp.isConnected ? " · offline" : isTurn && !isIntroPlaying ? " · …" : ""}
                </span>
              </span>
            </div>
          </div>
        );
      })}
    </div>
  ) : null;

  if (isCompactLandscape) {
    return (
      <header className="pointer-events-none relative z-20 flex w-full items-center justify-between gap-2 pt-[max(0.375rem,env(safe-area-inset-top))] pr-[max(0.625rem,env(safe-area-inset-right))] pb-1 pl-[max(0.625rem,env(safe-area-inset-left))]">
        {statusPill}
        <div className="min-w-0 flex-1">{opponentStrip}</div>
        {controlsCluster}
      </header>
    );
  }

  return (
    <header className="pointer-events-none relative z-20 flex w-full flex-col gap-1.5 pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.625rem,env(safe-area-inset-right))] pb-1 pl-[max(0.625rem,env(safe-area-inset-left))] md:flex-row md:items-start md:justify-between md:gap-2 md:p-4">
      <div className="flex w-full items-center justify-between gap-2 md:contents">
        {statusPill}
        <div className="hidden md:flex md:items-center md:justify-center">
          {opponentStrip}
        </div>
        {controlsCluster}
      </div>

      {opponentStrip && <div className="w-full md:hidden">{opponentStrip}</div>}
    </header>
  );
}