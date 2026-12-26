import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kadi — Kenyan Card Game",
    short_name: "Kadi",
    description:
      "Multiplayer Kenyan Kadi card game in the Nairobi Midnight Lounge.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#06080D",
    theme_color: "#06080D",
    icons: [
      {
        src: "/textures/cards/backs/kadi_back.png",
        sizes: "504x704",
        type: "image/png",
        purpose: "any"
      }
    ]
  };
}