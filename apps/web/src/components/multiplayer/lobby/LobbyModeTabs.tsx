"use client";

import { motion } from "framer-motion";
import { Globe, KeyRound, PlusSquare } from "lucide-react";
import { type KeyboardEvent, useRef } from "react";
import { LOBBY_TABS } from "./constants";
import type { LobbyTab } from "./types";

export interface LobbyModeTabsProps {
  readonly activeTab: LobbyTab;
  readonly publicRoomCount: number;
  readonly reducedMotion: boolean;
  readonly onSelectTab: (tab: LobbyTab) => void;
}

function TabIcon({
  tab,
  className
}: {
  readonly tab: LobbyTab;
  readonly className?: string;
}) {
  switch (tab) {
    case "HOST":
      return <PlusSquare className={className} />;
    case "CODE":
      return <KeyRound className={className} />;
    case "SERVERS":
      return <Globe className={className} />;
  }
}

export function LobbyModeTabs({
  activeTab,
  publicRoomCount,
  reducedMotion,
  onSelectTab
}: LobbyModeTabsProps) {
  const buttonRefs = useRef<Partial<Record<LobbyTab, HTMLButtonElement | null>>>(
    {}
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;

    if (event.key === "ArrowRight") {
      nextIdx = (idx + 1) % LOBBY_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIdx = (idx - 1 + LOBBY_TABS.length) % LOBBY_TABS.length;
    } else if (event.key === "Home") {
      nextIdx = 0;
    } else if (event.key === "End") {
      nextIdx = LOBBY_TABS.length - 1;
    }

    if (nextIdx !== null) {
      event.preventDefault();
      const target = LOBBY_TABS[nextIdx]!;
      onSelectTab(target.id);
      buttonRefs.current[target.id]?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label="Multiplayer Lobby Modes"
      className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-[#0B0E14]/90 p-1.5 shadow-xl backdrop-blur-lg sm:gap-1.5"
    >
      {LOBBY_TABS.map((tab, idx) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              buttonRefs.current[tab.id] = el;
            }}
            id={`lobby-tab-${tab.id.toLowerCase()}`}
            role="tab"
            type="button"
            aria-selected={isActive}
            aria-controls={`lobby-panel-${tab.id.toLowerCase()}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onSelectTab(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={[
              "relative flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-black uppercase tracking-[0.08em] transition outline-none focus-visible:ring-1 focus-visible:ring-[#E6C987] sm:gap-2 sm:px-3 sm:py-2.5 sm:text-xs sm:tracking-[0.12em]",
              isActive ? "text-neutral-950" : "text-neutral-400 hover:text-white"
            ].join(" ")}
          >
            {isActive &&
              (reducedMotion ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#C49A52] to-[#E6C987] shadow-md"
                />
              ) : (
                <motion.span
                  layoutId="kadi-lobby-tab-indicator"
                  aria-hidden="true"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#C49A52] to-[#E6C987] shadow-md"
                />
              ))}

            <span className="relative z-10 inline-flex items-center gap-1 sm:gap-1.5">
              <TabIcon tab={tab.id} className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
              {tab.id === "SERVERS" && publicRoomCount > 0 && (
                <span
                  className={[
                    "rounded px-1.5 py-0.5 font-mono text-[9px] leading-none font-black tabular-nums",
                    isActive
                      ? "bg-neutral-950/20 text-neutral-950"
                      : "bg-sky-500/20 text-sky-300"
                  ].join(" ")}
                >
                  {publicRoomCount}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}