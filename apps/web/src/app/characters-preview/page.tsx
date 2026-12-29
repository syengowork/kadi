import type { Metadata } from "next";
import { CharacterShowroomClient } from "./CharacterShowroomClient";

export const metadata: Metadata = {
  title: "Character Showroom",
  description:
    "Inspect KADI's 3D Nairobi Lounge character skins, 2D SVG portraits, and 10 gameplay animation states."
};

export default function CharactersPreviewPage() {
  return <CharacterShowroomClient />;
}