"use client";

/**
 * Lightweight static Nairobi Midnight Lounge backdrop displayed while the player
 * configures a solo match, avoiding premature WebGL context & shader initialization.
 */
export function ArenaSetupBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#06080D]">
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 75% 50% at 50% 18%, rgba(18, 59, 50, 0.38) 0%, rgba(11, 22, 34, 0.3) 48%, rgba(6, 8, 13, 0.98) 100%)"
        }}
      />
      <div className="bg-monarch-lattice absolute inset-0 opacity-55" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C49A52]/55 to-transparent" />
    </div>
  );
}