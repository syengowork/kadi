"use client";

import type {
  Card,
  PublicGameView,
  PublicPlayerView
} from "@kadi/game-engine";
import type { TurnDeadline } from "@kadi/shared";
import type { ReactNode } from "react";
import { SUIT_THEMES } from "@/components/cards/card-tokens";
import { CharacterFacePortrait } from "@/components/characters/CharacterFacePortrait";
import {
  CHARACTER_SKINS,
  type CharacterSkinId
} from "@/components/characters/character-skins";
import {
  KadiChatIcon,
  KadiExitIcon,
  KadiFullscreenEnterIcon,
  KadiFullscreenExitIcon,
  KadiGearIcon,
  KadiRotateIcon
} from "@/components/icons/KadiIcons";
import { TurnTimerFuse } from "@/components/multiplayer/TurnTimerFuse";
import { useArenaViewport } from "@/hooks/useArenaViewport";
import type { DisplayMode } from "@/hooks/useMobileOrientation";

const SQUAD_NUMBER_COLORS = [
  "#F5C451", // 1 - Gold (Local)
  "#38BDF8", // 2 - Cyan
  "#34D399", // 3 - Emerald
  "#C084FC", // 4 - Violet
  "#FB7185", // 5 - Coral
  "#FBBF24"  // 6 - Amber
] as const;

/** Custom minimalist Home-Screen Install glyph (distinct from native Fullscreen API toggle) */
function InstallAppIcon({ className }: { readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={className}
    >
      <path d="M12 14V4M8.5 7.5L12 4L15.5 7.5" />
      <path d="M5 13V19.5H19V13" />
    </svg>
  );
}

export interface ArenaTopHudProps {
  readonly players: readonly PublicPlayerView[];
  readonly localPlayerId: string;
  readonly publicView: PublicGameView;
  readonly topDiscard?: Card;
  readonly playerSkins: Readonly<Record<string, CharacterSkinId>>;
  readonly visualActivePlayerId: string;
  readonly isIntroPlaying: boolean;
  readonly settingsOpen?: boolean;
  readonly displayMode?: DisplayMode;
  readonly canRequestFullscreen?: boolean;
  readonly shouldOfferInstallGuide?: boolean;
  readonly canRequestOrientationLock?: boolean;
  readonly showActivityFeed?: boolean;
  readonly turnDeadline?: TurnDeadline | null;
  readonly serverClockOffsetMs?: number;
  readonly isLocalTurn?: boolean;
  readonly perfMonitorSlot?: ReactNode;
  readonly onToggleActivityFeed?: () => void;
  readonly onToggleOrientation?: () => void;
  readonly onToggleFullscreen?: () => void;
  readonly onOpenInstallGuide?: () => void;
  readonly onToggleSettings: () => void;
  readonly onLeaveRoom?: () => void;
}

/**
 * Minimalist Arena Top HUD:
 * - Top-Left: CoD Mobile–inspired all-player squad stack with live character face portraits
 *   and compact `0T` indicator for unplayed seats under the First-Turn win rule.
 * - Top-Right: Compact deck/direction pill on mobile landscape (keeping left character sightline clear),
 *   stopwatch (online), and feature-detected display/table controls.
 */
export function ArenaTopHud({
  players,
  localPlayerId,
  publicView,
  playerSkins,
  visualActivePlayerId,
  isIntroPlaying,
  settingsOpen = false,
  displayMode = "BROWSER",
  canRequestFullscreen = false,
  shouldOfferInstallGuide = false,
  canRequestOrientationLock = false,
  showActivityFeed = true,
  turnDeadline = null,
  serverClockOffsetMs = 0,
  isLocalTurn = false,
  perfMonitorSlot,
  onToggleActivityFeed,
  onToggleOrientation,
  onToggleFullscreen,
  onOpenInstallGuide,
  onToggleSettings,
  onLeaveRoom
}: ArenaTopHudProps) {
  const {
    isCompactLandscape,
    isUltraCompactLandscape,
    isMobile,
    isPortrait
  } = useArenaViewport();

  const isDenseUltra = isUltraCompactLandscape && players.length >= 5;
  const isNativeFullscreen = displayMode === "NATIVE_FULLSCREEN";
  const showUnplayedMarkers =
    publicView.revision > 0 &&
    publicView.phase !== "ROUND_OVER" &&
    publicView.rules.requireAllPlayersPlayedToWin;

  // Live table accent for reactive character portraits (e.g., Westlands Neon visor)
  const pendingBombCount = publicView.pendingBomb?.drawCount ?? 0;
  const activeSuitDisplay =
    publicView.activeCardRequest?.suit ?? publicView.activeSuit;
  const tableAccentColor =
    pendingBombCount > 0
      ? "#FF3B6B"
      : publicView.activeCardRequest !== null
        ? "#F5C451"
        : publicView.openColor === "RED"
          ? "#FF4D8D"
          : publicView.openColor === "BLACK"
            ? "#38BDF8"
            : SUIT_THEMES[activeSuitDisplay].accent;

  const iconBtnClass = isCompactLandscape
    ? "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/16 bg-[#0B0E14]/90 text-[#E8E0D1] shadow transition hover:border-[#E6C987]/75 hover:text-[#E6C987]"
    : "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/16 bg-[#0B0E14]/90 text-[#E8E0D1] shadow transition hover:border-[#E6C987]/75 hover:text-[#E6C987] md:h-9 md:w-9";

  const iconSize = "h-4 w-4";

  const deckLabel = `DECK ${publicView.drawPileCount}${
    publicView.deckCycle > 1 ? ` · C${publicView.deckCycle}` : ""
  } · ${publicView.direction === 1 ? "CW ↻" : "CCW ↺"}`;

  return (
    <header
      className={[
        "pointer-events-none relative z-20 flex w-full items-start justify-between gap-2",
        "pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))]",
        isUltraCompactLandscape
          ? "pt-[max(0.25rem,env(safe-area-inset-top))] pb-0"
          : isCompactLandscape
            ? "pt-[max(0.35rem,env(safe-area-inset-top))] pb-0"
            : "pt-[max(0.4rem,env(safe-area-inset-top))] md:px-4 md:pt-3"
      ].join(" ")}
    >
      {/* TOP-LEFT: CoD Mobile–Style Squad Roster with Character Face Portraits */}
      <div
        className={`pointer-events-none flex flex-col ${
          isUltraCompactLandscape ? "gap-0.5" : "gap-1"
        }`}
      >
        {players.map((p, idx) => {
          const isTurn =
            !isIntroPlaying &&
            publicView.phase !== "ROUND_OVER" &&
            visualActivePlayerId === p.id;
          const isLocal = p.id === localPlayerId;
          const badgeColor =
            SQUAD_NUMBER_COLORS[idx % SQUAD_NUMBER_COLORS.length]!;
          const rawSkinId = playerSkins[p.id];
          const resolvedSkinId: CharacterSkinId =
            rawSkinId && rawSkinId in CHARACTER_SKINS
              ? rawSkinId
              : "nairobi_gold";
          const skin = CHARACTER_SKINS[resolvedSkinId];
          const cardBarPct = Math.max(
            p.cardCount > 0 ? 12 : 0,
            Math.min(100, (p.cardCount / 10) * 100)
          );

          return (
            <div
              key={p.id}
              className={[
                "flex items-center transition-all duration-200",
                isUltraCompactLandscape ? "gap-1" : "gap-1.5",
                !p.isConnected ? "opacity-55" : isTurn ? "opacity-100" : "opacity-90"
              ].join(" ")}
            >
              <span
                className={[
                  "shrink-0 overflow-hidden rounded-sm border shadow",
                  isDenseUltra
                    ? "h-4 w-4"
                    : isUltraCompactLandscape
                      ? "h-[17px] w-[17px]"
                      : isCompactLandscape
                        ? "h-5 w-5"
                        : "h-[22px] w-[22px]"
                ].join(" ")}
                style={{
                  borderColor: isTurn ? badgeColor : `${skin.swatchAccent}99`,
                  boxShadow: isTurn ? `0 0 10px ${badgeColor}77` : undefined
                }}
              >
                <CharacterFacePortrait
                  skinId={resolvedSkinId}
                  variant="avatar"
                  accentColor={tableAccentColor}
                  idPrefix={`hud-${p.id}`}
                />
              </span>

              <div className="flex flex-col">
                <div
                  className={[
                    "flex items-center gap-1.5 pr-2 transition-colors",
                    isDenseUltra
                      ? "h-[14px] min-w-[98px]"
                      : isUltraCompactLandscape
                        ? "h-[15px] min-w-[104px]"
                        : isCompactLandscape
                          ? "h-[18px] min-w-[116px]"
                          : "h-[20px] min-w-[132px] sm:min-w-[152px]"
                  ].join(" ")}
                  style={{
                    background: isTurn
                      ? `linear-gradient(90deg, ${badgeColor}42 0%, rgba(11,14,20,0.9) 72%, rgba(11,14,20,0.62) 100%)`
                      : "linear-gradient(90deg, rgba(11,14,20,0.88) 0%, rgba(11,14,20,0.58) 100%)",
                    borderLeft: `2px solid ${isTurn ? badgeColor : "rgba(255,255,255,0.2)"}`
                  }}
                >
                  <span
                    className={[
                      "flex h-full shrink-0 items-center justify-center font-mono font-black text-neutral-950",
                      isUltraCompactLandscape ? "w-3.5 text-[9px]" : "w-4 text-[10px]"
                    ].join(" ")}
                    style={{ backgroundColor: badgeColor }}
                  >
                    {idx + 1}
                  </span>

                  <span
                    className={[
                      "truncate font-bold tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]",
                      isUltraCompactLandscape
                        ? "max-w-[62px] text-[9.5px]"
                        : "max-w-[74px] text-[10px] sm:max-w-[96px] sm:text-[11px]",
                      isTurn
                        ? "text-white"
                        : isLocal
                          ? "text-[#F5E4BE]"
                          : "text-neutral-200"
                    ].join(" ")}
                  >
                    {p.nickname}
                  </span>

                  <div
                    className={[
                      "ml-auto flex items-center gap-1 font-mono font-black tabular-nums",
                      isUltraCompactLandscape ? "text-[9px]" : "text-[10px]"
                    ].join(" ")}
                  >
                    {showUnplayedMarkers && !p.hasTakenTurn && (
                      <span
                        title="Has not played or drawn yet — round wins locked"
                        className="rounded-xs border border-sky-400/50 bg-sky-500/20 px-1 text-[7.5px] text-sky-200"
                      >
                        0T
                      </span>
                    )}
                    {p.hasDeclaredKadi && (
                      <span className="bg-amber-400 px-1 text-[8px] text-neutral-950">
                        KADI
                      </span>
                    )}
                    {p.isCardless && (
                      <span className="bg-rose-500 px-1 text-[8px] text-white">
                        0
                      </span>
                    )}
                    {!p.isConnected && (
                      <span className="text-[8px] text-amber-300">OFF</span>
                    )}
                    <span className={isTurn ? "text-white" : "text-neutral-300"}>
                      {p.cardCount}
                    </span>
                  </div>
                </div>

                <div
                  className={`${
                    isUltraCompactLandscape ? "h-[2px]" : "h-[2.5px]"
                  } w-full overflow-hidden bg-black/65`}
                >
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: isTurn ? "100%" : `${cardBarPct}%`,
                      backgroundColor: isTurn
                        ? badgeColor
                        : p.hasDeclaredKadi
                          ? "#F5C451"
                          : "rgba(232,224,209,0.34)",
                      boxShadow: isTurn ? `0 0 8px ${badgeColor}` : undefined
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}

        {/* Desktop & Portrait: keep Deck/Flow pill neatly under squad stack */}
        {!isCompactLandscape && (
          <div className="mt-0.5 inline-flex w-fit items-center rounded border border-white/10 bg-[#0B0E14]/80 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-[0.14em] text-neutral-300 tabular-nums">
            {deckLabel}
          </div>
        )}
      </div>

      {/* TOP-RIGHT: Compact Deck Chip (Mobile Landscape) + Icon Row + Perf Monitor */}
      <div className="pointer-events-none flex shrink-0 flex-col items-end gap-1.5">
        <div className="pointer-events-auto flex items-center gap-1 md:gap-1.5">
          {isCompactLandscape && (
            <span className="inline-flex h-7 items-center rounded-md border border-white/14 bg-[#0B0E14]/90 px-2 font-mono text-[9px] font-bold tracking-[0.1em] text-neutral-200 shadow tabular-nums">
              {deckLabel}
            </span>
          )}

          {turnDeadline !== null && (
            <TurnTimerFuse
              deadline={turnDeadline}
              serverClockOffsetMs={serverClockOffsetMs}
              isLocalTurn={isLocalTurn}
              compact={isCompactLandscape}
            />
          )}

          {onToggleActivityFeed && (
            <button
              type="button"
              title={showActivityFeed ? "Hide Activity Feed" : "Show Activity Feed"}
              aria-label={showActivityFeed ? "Hide Activity Feed" : "Show Activity Feed"}
              aria-pressed={showActivityFeed}
              onClick={onToggleActivityFeed}
              className={[
                iconBtnClass,
                showActivityFeed
                  ? "border-[#E6C987]/55 text-[#E6C987]"
                  : "text-neutral-400"
              ].join(" ")}
            >
              <KadiChatIcon className={iconSize} />
            </button>
          )}

          {isMobile && canRequestOrientationLock && onToggleOrientation && (
            <button
              type="button"
              title={isPortrait ? "Lock Landscape" : "Lock Portrait"}
              aria-label={isPortrait ? "Lock Landscape" : "Lock Portrait"}
              onClick={onToggleOrientation}
              className={[
                iconBtnClass,
                "border-emerald-400/40 text-emerald-300 hover:border-emerald-400"
              ].join(" ")}
            >
              <KadiRotateIcon
                className={`${iconSize} transition-transform duration-300 ${
                  isPortrait ? "-rotate-90" : "rotate-0"
                }`}
              />
            </button>
          )}

          {/* Native Fullscreen API Toggle (Android, Desktop, Supported iPad) */}
          {displayMode !== "STANDALONE_APP" &&
            canRequestFullscreen &&
            onToggleFullscreen && (
              <button
                type="button"
                title={isNativeFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                aria-label={isNativeFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                onClick={onToggleFullscreen}
                className={iconBtnClass}
              >
                {isNativeFullscreen ? (
                  <KadiFullscreenExitIcon className={`${iconSize} text-[#E6C987]`} />
                ) : (
                  <KadiFullscreenEnterIcon className={`${iconSize} text-[#E6C987]`} />
                )}
              </button>
            )}

          {/* Dedicated iPhone Home Screen Install Guide Trigger (Never shown in Standalone App) */}
          {displayMode === "BROWSER" &&
            !canRequestFullscreen &&
            shouldOfferInstallGuide &&
            onOpenInstallGuide && (
              <button
                type="button"
                title="Install KADI for App-Like Fullscreen"
                aria-label="How to install KADI on iPhone Home Screen"
                onClick={onOpenInstallGuide}
                className={[
                  iconBtnClass,
                  "border-emerald-400/40 text-emerald-300 hover:border-emerald-400"
                ].join(" ")}
              >
                <InstallAppIcon className={iconSize} />
              </button>
            )}

          <button
            type="button"
            title="Settings, Rules, Sound & Table Controls"
            aria-label="Open arena settings"
            aria-expanded={settingsOpen}
            onClick={onToggleSettings}
            className={[
              iconBtnClass,
              settingsOpen
                ? "border-[#E6C987] bg-[#2B2214]/95 text-[#E6C987]"
                : "text-[#E6C987]"
            ].join(" ")}
          >
            <KadiGearIcon
              className={`${iconSize} transition-transform duration-300 ${
                settingsOpen ? "rotate-90" : ""
              }`}
            />
          </button>

          {onLeaveRoom && (
            <button
              type="button"
              title="Exit / Leave Table"
              aria-label="Exit or leave table"
              onClick={onLeaveRoom}
              className={[
                iconBtnClass,
                "border-rose-500/45 bg-rose-950/75 text-rose-200 hover:border-rose-400 hover:text-white"
              ].join(" ")}
            >
              <KadiExitIcon className={iconSize} />
            </button>
          )}
        </div>

        {/* Docked Performance Monitor — sits flush right below the icon row */}
        {perfMonitorSlot && (
          <div className="pointer-events-auto">{perfMonitorSlot}</div>
        )}
      </div>
    </header>
  );
}