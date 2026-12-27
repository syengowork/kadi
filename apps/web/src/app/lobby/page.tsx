import type { Metadata } from "next";
import { LobbyPageClient } from "@/components/multiplayer/LobbyPageClient";

export const metadata: Metadata = {
  title: "Multiplayer Lounge",
  description:
    "Host a private Kenyan Kadi table, join a friend by 6-character invite code, or drop into live public Nairobi servers."
};

export default function LobbyPage() {
  return <LobbyPageClient />;
}