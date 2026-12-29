"use client";

import { useId } from "react";
import { CHARACTER_SKINS, type CharacterSkinId } from "./character-skins";

export interface CharacterFacePortraitProps {
  readonly skinId: CharacterSkinId;
  /** Tight face crop ("avatar") for small pills, or shoulders + collar ("bust") for cards. */
  readonly variant?: "avatar" | "bust";
  /** Optional live table accent tint (used by Westlands Neon's reactive cyber visor). */
  readonly accentColor?: string;
  readonly className?: string;
  readonly decorative?: boolean;
  readonly idPrefix?: string;
}

/**
 * Faceted low-poly SVG head/bust matching the Nairobi Lounge 3D rigs,
 * including the bespoke `custom_signature` character.
 */
export function CharacterFacePortrait({
  skinId,
  variant = "bust",
  accentColor,
  className = "h-full w-full",
  decorative = true,
  idPrefix
}: CharacterFacePortraitProps) {
  const reactId = useId();
  const safeReactId = reactId.replace(/[^a-zA-Z0-9_-]/g, "");
  const safePrefix = idPrefix?.replace(/[^a-zA-Z0-9_-]/g, "");
  const uid = safePrefix ? `${safePrefix}-${safeReactId}` : safeReactId;

  const skin = CHARACTER_SKINS[skinId] ?? CHARACTER_SKINS.nairobi_gold;
  const p = skin.portrait;
  const activeAccent = skin.reactiveAccent
    ? (accentColor ?? skin.swatchAccent)
    : skin.swatchAccent;

  const bgGradId = `kadi-face-bg-${uid}`;
  const glowGradId = `kadi-face-glow-${uid}`;
  const viewBox = variant === "avatar" ? "8 4 48 48" : "0 0 64 64";

  return (
    <svg
      viewBox={viewBox}
      className={className}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : `${skin.name} portrait`}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={bgGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={p.backdropTop} />
          <stop offset="100%" stopColor={p.backdropBottom} />
        </linearGradient>
        <radialGradient id={glowGradId} cx="50%" cy="44%" r="54%">
          <stop offset="0%" stopColor={activeAccent} stopOpacity="0.28" />
          <stop offset="100%" stopColor={activeAccent} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Background */}
      <rect x="0" y="0" width="64" height="64" fill={`url(#${bgGradId})`} />
      <rect x="0" y="0" width="64" height="64" fill={`url(#${glowGradId})`} />

      {/* Subtle Afro-Deco Corner Line */}
      <polygon
        points="32,3 59,32 32,61 5,32"
        fill="none"
        stroke={activeAccent}
        strokeOpacity="0.18"
        strokeWidth="0.9"
      />

      {/* Shoulders & Outfit Collar */}
      {skinId === "nairobi_gold" && (
        <g>
          <path
            d="M 6 64 L 12 52 L 24 47.5 H 40 L 52 52 L 58 64 Z"
            fill={p.outfit}
          />
          <polygon
            points="24,47.5 32,59 40,47.5 35,47.5 32,53 29,47.5"
            fill={p.shirt}
          />
          <path
            d="M 20 49 L 30 64 M 44 49 L 34 64"
            stroke="#2D3443"
            strokeWidth="1.4"
          />
          <polygon
            points="20.5,53.5 22.8,56 20.5,58.5 18.2,56"
            fill={p.outfitTrim}
          />
        </g>
      )}

      {skinId === "kitenge_crown" && (
        <g>
          <path
            d="M 6 64 L 12 52 L 24 47.5 H 40 L 52 52 L 58 64 Z"
            fill={p.outfit}
          />
          <polygon points="25,47.5 32,58 39,47.5" fill={p.shirt} />
          <path
            d="M 19 49.5 L 28.5 64 M 45 49.5 L 35.5 64"
            stroke={p.outfitTrim}
            strokeWidth="1.8"
          />
          <path
            d="M 23.5 48.5 L 32 59.5 L 40.5 48.5"
            fill="none"
            stroke={p.outfitTrim}
            strokeWidth="0.9"
          />
        </g>
      )}

      {skinId === "westlands_neon" && (
        <g>
          <path
            d="M 5 64 L 11 51.5 L 23 47 H 41 L 53 51.5 L 59 64 Z"
            fill={p.outfit}
          />
          <path
            d="M 21 47 L 25 56 H 39 L 43 47"
            fill="#0A0E15"
            stroke="#273142"
            strokeWidth="1.1"
          />
          <line
            x1="10"
            y1="54.5"
            x2="20"
            y2="50.5"
            stroke={activeAccent}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <line
            x1="54"
            y1="54.5"
            x2="44"
            y2="50.5"
            stroke={activeAccent}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <line
            x1="26"
            y1="57"
            x2="38"
            y2="57"
            stroke={activeAccent}
            strokeWidth="1.3"
            strokeOpacity="0.85"
          />
        </g>
      )}

      {skinId === "savanna_brass" && (
        <g>
          <path
            d="M 6 64 L 12 52 L 24 47.5 H 40 L 52 52 L 58 64 Z"
            fill={p.outfit}
          />
          <polygon points="25,47.5 32,57 39,47.5" fill={p.shirt} />
          <path
            d="M 19 49 L 28 64 M 45 49 L 36 64"
            stroke="#593F2F"
            strokeWidth="1.6"
          />
          <circle cx="22.5" cy="54" r="1.4" fill={p.outfitTrim} />
          <circle cx="41.5" cy="54" r="1.4" fill={p.outfitTrim} />
        </g>
      )}

      {skinId === "custom_signature" && (
        <g>
          {/* Tailored Midnight Navy Blazer */}
          <path
            d="M 5 64 L 11 52 L 23 47.5 H 41 L 53 52 L 59 64 Z"
            fill={p.outfit}
          />
          {/* Crisp White Dress Shirt Front */}
          <polygon points="22.5,47.5 32,63.5 41.5,47.5" fill={p.shirt} />
          {/* Relaxed Open Upper-Chest Skin V */}
          <polygon points="26.2,47.5 32,55.5 37.8,47.5" fill={p.skinShade} />
          {/* Outward-Draped Open White Collar Wings */}
          <polygon points="23.5,47.5 17.2,54.8 26.2,54.6" fill="#FAF8F4" />
          <polygon points="40.5,47.5 46.8,54.8 37.8,54.6" fill="#FAF8F4" />
          {/* Continuous Notched Navy Lapels */}
          <path
            d="M 18.2 51.5 L 28.4 64 M 45.8 51.5 L 35.6 64"
            stroke="#24355C"
            strokeWidth="1.8"
          />
          {/* Circular Gold & Navy Signature Pin on Wearer's Left Lapel */}
          <circle
            cx="45.4"
            cy="56.6"
            r="2.5"
            fill={p.outfitTrim}
            stroke="#0E1526"
            strokeWidth="0.6"
          />
          <circle cx="45.4" cy="56.6" r="1.7" fill="#121A2C" />
          <path
            d="M 44.3 56.6 H 46.5 M 45.4 55.6 V 57.6"
            stroke={p.outfitTrim}
            strokeWidth="0.7"
          />
        </g>
      )}

      {/* Neck */}
      <path d="M 26 42 H 38 V 50 Q 32 53 26 50 Z" fill={p.skinShade} />

      {/* Ears */}
      <polygon points="18,30.5 20.5,30 20.5,36.5 18.2,35.8" fill={p.skinShade} />
      <polygon points="46,30.5 43.5,30 43.5,36.5 45.8,35.8" fill={p.skinShade} />

      {/* Gold Stud Earrings for Kitenge Crown */}
      {skinId === "kitenge_crown" && (
        <g>
          <circle cx="18.5" cy="36.2" r="1.8" fill={p.outfitTrim} />
          <circle cx="45.5" cy="36.2" r="1.8" fill={p.outfitTrim} />
        </g>
      )}

      {/* Head Silhouette */}
      {skinId === "custom_signature" ? (
        <g>
          {/* Tall Rounded-Oval Likeness Contour with Full Cheeks */}
          <path
            d="M 19.6 22.8 Q 32 17.6 44.4 22.8 L 44.6 34 Q 43.8 43.8 32 47.6 Q 20.2 43.8 19.4 34 Z"
            fill={p.skinBase}
          />
          <path
            d="M 19.6 22.8 Q 25.8 19.8 32 19.8 V 47.6 Q 20.2 43.8 19.4 34 Z"
            fill={p.skinLit}
          />
          <path
            d="M 32 19.8 Q 38.2 19.8 44.4 22.8 L 44.6 34 Q 43.8 43.8 32 47.6 Z"
            fill={p.skinShade}
            fillOpacity="0.54"
          />
        </g>
      ) : (
        <g>
          <polygon
            points="20,24 32,21.5 44,24 44,35 39,44.5 32,47.5 25,44.5 20,35"
            fill={p.skinBase}
          />
          <polygon
            points="20,24 32,21.5 32,47.5 25,44.5 20,35"
            fill={p.skinLit}
          />
          <polygon
            points="32,21.5 44,24 44,35 39,44.5 32,47.5"
            fill={p.skinShade}
            fillOpacity="0.65"
          />
          {/* Sculpted Nose Wedge */}
          <polygon points="32,32 30.2,37.8 32,38.9" fill={p.skinLit} />
          <polygon
            points="32,32 33.8,37.8 32,38.9"
            fill={p.skinShade}
            fillOpacity="0.85"
          />
        </g>
      )}

      {/* Skin-Specific Hair, Headwear, Eyewear & Expressions */}
      {skinId === "nairobi_gold" && (
        <g>
          <polygon
            points="18.5,24 19.5,11.5 44.5,11.5 45.5,24 43.5,27 42,23.5 22,23.5 20.5,27"
            fill={p.hair}
          />
          <polygon points="19.5,11.5 44.5,11.5 42.5,16 21.5,16" fill="#2A303E" />
          <polygon points="19.5,21.5 21,21.5 20.5,27 18.8,26" fill="#252A36" />
          <polygon points="44.5,21.5 43,21.5 43.5,27 45.2,26" fill="#0E1117" />

          <line
            x1="29"
            y1="28.5"
            x2="35"
            y2="28.5"
            stroke={p.outfitTrim}
            strokeWidth="1.2"
          />
          <line
            x1="30"
            y1="30.2"
            x2="34"
            y2="30.2"
            stroke={p.outfitTrim}
            strokeWidth="0.9"
          />
          <polygon
            points="19.5,27.2 30,27.2 29.4,33.6 23.2,34.4 20,32.2"
            fill="#0D1117"
            stroke={p.outfitTrim}
            strokeWidth="1.25"
          />
          <polygon
            points="34,27.2 44.5,27.2 44,32.2 40.8,34.4 34.6,33.6"
            fill="#0D1117"
            stroke={p.outfitTrim}
            strokeWidth="1.25"
          />
          <polygon
            points="22.4,28.2 25.2,28.2 22.8,33.1 21,32.6"
            fill="#F5E4BE"
            fillOpacity="0.38"
          />
          <polygon
            points="36.8,28.2 39.6,28.2 37.2,33.1 35.4,32.6"
            fill="#F5E4BE"
            fillOpacity="0.38"
          />

          <path
            d="M 27.2 41.8 Q 32 43.2 37 41.4"
            fill="none"
            stroke="#3C2113"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </g>
      )}

      {skinId === "kitenge_crown" && (
        <g>
          <path
            d="M 16 28.5 C 15.5 16.5 22 7.5 32 7.5 C 42 7.5 48.5 16.5 48 28.5 Q 32 23 16 28.5 Z"
            fill={p.hair}
          />
          <path
            d="M 16.5 24 Q 28 14 47.2 19 L 47.6 25.5 Q 29 19.5 16.5 28 Z"
            fill="#195649"
            stroke={p.outfitTrim}
            strokeWidth="0.9"
          />
          <polygon
            points="27,8.5 32,5.5 37,8.5 32,12.5"
            fill="#1F6657"
            stroke={p.outfitTrim}
            strokeWidth="0.8"
          />
          <path
            d="M 20 15.5 L 26 18 L 32 13.5 L 38 18 L 44 15.5"
            fill="none"
            stroke={p.outfitTrim}
            strokeWidth="1.2"
          />
          <polygon
            points="32,17.2 35.6,21.8 32,26.2 28.4,21.8"
            fill={p.outfitTrim}
            stroke="#0C241E"
            strokeWidth="0.9"
          />
          <polygon points="32,19.4 33.7,21.8 32,24 30.3,21.8" fill="#FFF7E2" />

          <path
            d="M 22.8 28.5 Q 26.2 26.8 29.5 28.2 M 34.5 28.2 Q 37.8 26.8 41.2 28.5"
            fill="none"
            stroke="#1E1410"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <polygon
            points="23.2,31.2 26.4,29.8 29.4,31.2 26.4,32.5"
            fill="#F8F3E9"
          />
          <circle cx="26.5" cy="31.2" r="1.25" fill="#121417" />
          <polygon
            points="34.6,31.2 37.6,29.8 40.8,31.2 37.6,32.5"
            fill="#F8F3E9"
          />
          <circle cx="37.5" cy="31.2" r="1.25" fill="#121417" />

          <path
            d="M 27.6 41.4 Q 32 44.2 36.4 41.4"
            fill="none"
            stroke="#5C2629"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
      )}

      {skinId === "westlands_neon" && (
        <g>
          <polygon
            points="19,25.5 19.5,17 24,13 40,13 44.5,17 45,25.5 42.5,22 21.5,22"
            fill={p.hair}
          />
          <polygon points="24,13 40,13 38.5,16.5 25.5,16.5" fill="#2A3346" />

          <ellipse
            cx="32"
            cy="30.5"
            rx="16.5"
            ry="6.5"
            fill={activeAccent}
            fillOpacity="0.28"
          />

          <polygon
            points="17.5,26.2 46.5,26.2 45.2,33.6 35,34.6 32,32.4 29,34.6 18.8,33.6"
            fill="#0A0E16"
            stroke="#2B3445"
            strokeWidth="1.1"
          />
          <polygon
            points="19.5,27.8 44.5,27.8 43.8,32.1 34.6,32.9 32,31.2 29.4,32.9 20.2,32.1"
            fill={activeAccent}
          />
          <polygon
            points="21.2,28.5 31.2,28.5 29.8,30.1 20.6,30.1"
            fill="#FFFFFF"
            fillOpacity="0.62"
          />
          <circle cx="42.5" cy="29.5" r="0.8" fill="#FFFFFF" fillOpacity="0.85" />

          <path
            d="M 27.6 41.8 Q 32.5 43.2 37.2 40.8"
            fill="none"
            stroke="#3B2114"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </g>
      )}

      {skinId === "savanna_brass" && (
        <g>
          <g transform="rotate(-7 32 19)">
            <polygon
              points="19.2,20.5 22.5,9.5 32,7.8 41.5,9.5 44.8,20.5"
              fill={p.hair}
              stroke="#4A3426"
              strokeWidth="0.7"
            />
            <polygon points="27,8.8 37,8.8 35,12.2 29,12.2" fill="#120C09" />
            <rect
              x="19.3"
              y="16.2"
              width="25.4"
              height="3.8"
              fill={p.outfitTrim}
            />
            <path
              d="M 10 22.2 Q 32 16 54 22.2 Q 32 25.4 10 22.2 Z"
              fill="#221712"
              stroke="#C49A52"
              strokeWidth="0.85"
            />
          </g>

          <line
            x1="29.5"
            y1="29"
            x2="34.5"
            y2="29"
            stroke={p.outfitTrim}
            strokeWidth="1.2"
          />
          <polygon
            points="19.8,27.4 29.8,27.4 29.2,33.2 22.8,33.8 20.2,31.6"
            fill="#5C2D0D"
            stroke={p.outfitTrim}
            strokeWidth="1.2"
          />
          <polygon
            points="34.2,27.4 44.2,27.4 43.8,31.6 41.2,33.8 34.8,33.2"
            fill="#5C2D0D"
            stroke={p.outfitTrim}
            strokeWidth="1.2"
          />
          <polygon
            points="22,28.3 25.2,28.3 22.8,32.7 21.1,32"
            fill="#FFD480"
            fillOpacity="0.48"
          />
          <polygon
            points="36.4,28.3 39.6,28.3 37.2,32.7 35.5,32"
            fill="#FFD480"
            fillOpacity="0.48"
          />

          <path
            d="M 27.2 43.8 Q 32 47.4 36.8 43.8 L 35.2 46 Q 32 47.2 28.8 46 Z"
            fill="#1D140F"
          />
          <path
            d="M 27.4 41.2 Q 32 43.4 36.8 41"
            fill="none"
            stroke="#442516"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </g>
      )}

      {skinId === "custom_signature" && (
        <g>
          {/* High Coiled Afro-Textured Crop (Exposes Tall Open Forehead) */}
          <path
            d="M 18.6 28 L 18.6 18.5 Q 20.2 9.8 32 8.8 Q 43.8 9.8 45.4 18.5 L 45.4 28 L 43.6 28 L 42.6 20.2 Q 32 16.8 21.4 20.2 L 20.4 28 Z"
            fill={p.hair}
          />
          {/* Organic Coiled Crown Silhouette */}
          <circle cx="24" cy="12.2" r="2.2" fill={p.hair} />
          <circle cx="28" cy="10.4" r="2.4" fill={p.hair} />
          <circle cx="32" cy="9.8" r="2.5" fill={p.hair} />
          <circle cx="36" cy="10.4" r="2.4" fill={p.hair} />
          <circle cx="40" cy="12.2" r="2.2" fill={p.hair} />
          <path
            d="M 23.5 13.4 Q 32 10.6 40.5 13.4 Q 32 15.0 23.5 13.4 Z"
            fill="#25242A"
          />

          {/* Subtle Vertical Forehead Scar (Viewer's Left of Center) */}
          <path
            d="M 29.2 20.2 L 29.0 24.4"
            stroke={p.skinLit}
            strokeOpacity="0.65"
            strokeWidth="0.75"
            strokeLinecap="round"
          />
          <path
            d="M 29.7 20.4 L 29.5 24.3"
            stroke={p.skinShade}
            strokeOpacity="0.45"
            strokeWidth="0.5"
            strokeLinecap="round"
          />

          {/* Soft Low-Arched Natural Eyebrows */}
          <path
            d="M 22.5 28.4 Q 26.2 27.1 29.5 28.2 M 34.5 28.2 Q 37.8 27.1 41.5 28.4"
            fill="none"
            stroke="#1E1714"
            strokeWidth="1.25"
            strokeLinecap="round"
          />

          {/* Calm Lidded Almond Eyes */}
          <ellipse cx="26.3" cy="31.2" rx="3.1" ry="1.7" fill="#EAE4DC" />
          <circle cx="26.4" cy="31.2" r="1.55" fill="#16100D" />
          <circle
            cx="25.8"
            cy="30.8"
            r="0.45"
            fill="#FFFFFF"
            fillOpacity="0.88"
          />
          <path
            d="M 23.0 30.6 Q 26.3 28.9 29.6 30.6"
            fill="none"
            stroke="#3B2114"
            strokeWidth="1.15"
            strokeLinecap="round"
          />

          <ellipse cx="37.7" cy="31.2" rx="3.1" ry="1.7" fill="#EAE4DC" />
          <circle cx="37.6" cy="31.2" r="1.55" fill="#16100D" />
          <circle
            cx="37.0"
            cy="30.8"
            r="0.45"
            fill="#FFFFFF"
            fillOpacity="0.88"
          />
          <path
            d="M 34.4 30.6 Q 37.7 28.9 41.0 30.6"
            fill="none"
            stroke="#3B2114"
            strokeWidth="1.15"
            strokeLinecap="round"
          />

          {/* Integrated Soft Rounded Nose */}
          <path
            d="M 32 31.6 L 30.3 36.2 Q 32 37.7 33.7 36.2 Z"
            fill={p.skinLit}
          />
          <ellipse
            cx="29.9"
            cy="36.4"
            rx="1.5"
            ry="1.1"
            fill={p.skinShade}
            fillOpacity="0.65"
          />
          <ellipse
            cx="34.1"
            cy="36.4"
            rx="1.5"
            ry="1.1"
            fill={p.skinShade}
            fillOpacity="0.65"
          />
          <ellipse cx="32" cy="36.1" rx="1.9" ry="1.25" fill={p.skinLit} />

          {/* Light Natural Mustache Stubble */}
          <path
            d="M 26.0 39.4 Q 32 38.0 38.0 39.4"
            fill="none"
            stroke="#241915"
            strokeOpacity="0.68"
            strokeWidth="1.05"
            strokeLinecap="round"
          />

          {/* Wide Warm Closed Smile (Darker Upper Lip + Fuller Warm Mauve Lower Lip) */}
          <path
            d="M 25.8 40.7 Q 32 39.8 38.2 40.7 Q 32 41.6 25.8 40.7 Z"
            fill="#4A2B1D"
          />
          <path
            d="M 26.4 41.0 Q 32 44.2 37.6 41.0 Q 32 41.7 26.4 41.0 Z"
            fill="#815847"
          />
          <ellipse
            cx="32"
            cy="42.1"
            rx="2.4"
            ry="0.6"
            fill="#9A6F5C"
            fillOpacity="0.65"
          />
          <path
            d="M 25.5 40.7 Q 32 42.3 38.5 40.7"
            fill="none"
            stroke="#2B150C"
            strokeWidth="0.95"
            strokeLinecap="round"
          />

          {/* Close-Cropped Chin Beard Hugging Lower Jaw */}
          <path
            d="M 24.0 43.8 Q 32 48.2 40.0 43.8 L 38.2 46.2 Q 32 48.8 25.8 46.2 Z"
            fill="#1A1513"
            fillOpacity="0.86"
          />
        </g>
      )}
    </svg>
  );
}