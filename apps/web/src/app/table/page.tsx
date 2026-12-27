import type { Metadata } from "next";
import { TablePageClient } from "./TablePageClient";

export const metadata: Metadata = {
  title: "Solo Arena",
  description:
    "Configure seats, rulesets, and character skins to play Kenyan Kadi solo against AI in the Nairobi Monarch arena."
};

export default function TablePage() {
  return <TablePageClient />;
}