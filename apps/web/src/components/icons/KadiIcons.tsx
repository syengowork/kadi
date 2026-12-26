"use client";

import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const base = (className?: string): SVGProps<SVGSVGElement> => ({
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.85,
  strokeLinecap: "square",
  strokeLinejoin: "miter",
  className
});

/** Bespoke geometric Kadi gear with diamond core */
export function KadiGearIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <path d="M12 2.5L13.8 5.2L17 4.4L17.4 7.6L20.5 8.8L19.2 12L20.5 15.2L17.4 16.4L17 19.6L13.8 18.8L12 21.5L10.2 18.8L7 19.6L6.6 16.4L3.5 15.2L4.8 12L3.5 8.8L6.6 7.6L7 4.4L10.2 5.2Z" />
      <polygon points="12,8.6 15.4,12 12,15.4 8.6,12" />
    </svg>
  );
}

/** Minimalist stopwatch with angular crown & hand */
export function KadiStopwatchIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <path d="M9.5 2.5H14.5M12 2.5V5.2M17.8 6.4L19.4 4.8" />
      <polygon points="12,5.2 17.6,7.5 19.8,13 17.6,18.5 12,20.8 6.4,18.5 4.2,13 6.4,7.5" />
      <path d="M12 9V13L14.8 14.6" />
    </svg>
  );
}

/** Custom sharp doorway exit emblem */
export function KadiExitIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <path d="M11 4H5V20H11" />
      <path d="M10 12H20M16.5 8.5L20 12L16.5 15.5" />
    </svg>
  );
}

/** Orientation rotation emblem */
export function KadiRotateIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <rect x="6.5" y="3.5" width="11" height="17" rx="1.5" />
      <path d="M10.5 17.5H13.5" />
      <path d="M19.5 8.5L21.5 10.5L19.5 12.5" />
    </svg>
  );
}

/** Corner brackets fullscreen enter */
export function KadiFullscreenEnterIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <path d="M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15" />
    </svg>
  );
}

/** Corner brackets fullscreen exit */
export function KadiFullscreenExitIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <path d="M9 4V9H4M20 9H15V4M15 20V15H20M4 15H9V20" />
    </svg>
  );
}

/** Twitch-style feed chat toggle */
export function KadiChatIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <path d="M4 5H20V16H11L6.5 20V16H4V5Z" />
      <path d="M8 9.2H16M8 12.6H13" />
    </svg>
  );
}

/** Branded reaction face emblem */
export function KadiEmojiIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <polygon points="12,3 18.4,5.6 21,12 18.4,18.4 12,21 5.6,18.4 3,12 5.6,5.6" />
      <path d="M9 10H9.1M15 10H15.1M8.6 14.2C9.6 15.6 14.4 15.6 15.4 14.2" />
    </svg>
  );
}

/** Stacked card draw icon */
export function KadiDeckDrawIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <rect x="4.5" y="6.5" width="11" height="14" rx="1" />
      <path d="M8.5 6.5V3.5H19.5V17.5H15.5" />
      <path d="M10 11.5V15.5M8 13.5H12" />
    </svg>
  );
}

/** Sharp Kadi play arrowhead */
export function KadiPlayIcon({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} {...props}>
      <polygon points="6,4.5 20,12 6,19.5 8.8,12" />
    </svg>
  );
}

/** Fan sort arrows */
export function KadiSortIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <path d="M7 5V19M7 5L4.5 7.5M7 5L9.5 7.5" />
      <path d="M17 19V5M17 19L14.5 16.5M17 19L19.5 16.5" />
    </svg>
  );
}

/** Rules codex book */
export function KadiRulesIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <path d="M4 5H10.5L12 6.8L13.5 5H20V19H13.5L12 17.4L10.5 19H4V5Z" />
      <path d="M12 6.8V17.4" />
    </svg>
  );
}

/** Audio active wave */
export function KadiSoundOnIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <polygon points="4,9.5 8.5,9.5 13,5.5 13,18.5 8.5,14.5 4,14.5" />
      <path d="M16.5 9.2L18 12L16.5 14.8M19.5 7L21.5 12L19.5 17" />
    </svg>
  );
}

/** Audio muted */
export function KadiSoundOffIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <polygon points="4,9.5 8.5,9.5 13,5.5 13,18.5 8.5,14.5 4,14.5" />
      <path d="M16.5 9.5L21 14M21 9.5L16.5 14" />
    </svg>
  );
}

/** Bomb flame crest */
export function KadiBombIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <polygon points="12,3 14.6,8.2 20,7.4 16.6,12 19.6,17.2 14,16.4 12,21 10,16.4 4.4,17.2 7.4,12 4,7.4 9.4,8.2" />
    </svg>
  );
}

/** Minimal geometric close mark */
export function KadiCloseIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <path d="M6 6L18 18M18 6L6 18" />
    </svg>
  );
}

/** Diamond alert indicator */
export function KadiAlertIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <polygon points="12,3 21,12 12,21 3,12" />
      <path d="M12 8.5V12.8M12 15.8V16" />
    </svg>
  );
}

/** Diamond check indicator */
export function KadiCheckIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <polygon points="12,3 21,12 12,21 3,12" />
      <path d="M8.8 12.2L11 14.4L15.4 10" />
    </svg>
  );
}

/** 3D cube vs 2D table switch */
export function KadiCube3DIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" />
      <path d="M12 12L20 7.5M12 12L4 7.5M12 12V21" />
    </svg>
  );
}

/** 2D flat tabletop icon */
export function KadiTable2DIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <polygon points="7,5 17,5 21,9 21,15 17,19 7,19 3,15 3,9" />
      <rect x="8.5" y="9" width="3" height="6" />
      <rect x="12.5" y="9" width="3" height="6" />
    </svg>
  );
}

/** Camera orbit lens */
export function KadiCameraIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <path d="M4 8H8L9.6 5.5H14.4L16 8H20V18.5H4V8Z" />
      <polygon points="12,10.2 15,13.2 12,16.2 9,13.2" />
    </svg>
  );
}

/** Hologram projection beam */
export function KadiHoloIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <path d="M5 19H19M7.5 16L10 6H14L16.5 16" />
      <path d="M9.5 11H14.5" />
    </svg>
  );
}

/** Rematch refresh arrow */
export function KadiRematchIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <path d="M4.5 12A7.5 7.5 0 1 1 7.2 17.8" />
      <path d="M4.5 7.5V12H9" />
    </svg>
  );
}

/** Setup sliders */
export function KadiSlidersIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <path d="M4 7H20M4 12H20M4 17H20" />
      <rect x="7" y="5" width="3" height="4" fill="currentColor" />
      <rect x="14" y="10" width="3" height="4" fill="currentColor" />
      <rect x="9" y="15" width="3" height="4" fill="currentColor" />
    </svg>
  );
}

/** Low-FPS gauge */
export function KadiGaugeIcon({ className, ...props }: IconProps) {
  return (
    <svg {...base(className)} {...props}>
      <path d="M4.5 17A8.5 8.5 0 1 1 19.5 17" />
      <path d="M12 15L16.5 9.5" />
    </svg>
  );
}