import type { Metadata, Viewport } from "next";
import { Cinzel, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
  variable: "--font-monarch-serif",
  display: "swap"
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-monarch-sans",
  display: "swap"
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "700", "800"],
  variable: "--font-monarch-mono",
  display: "swap"
});

export const metadata: Metadata = {
  title: {
    default: "KADI — Nairobi Monarch",
    template: "%s · KADI"
  },
  description:
    "Play Kenyan Kadi solo against AI, challenge friends in private tables, or join live public servers in the Nairobi Midnight Lounge.",
  applicationName: "KADI",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "KADI"
  },
  openGraph: {
    title: "KADI — Nairobi Monarch",
    description:
      "Classic Kenyan Kadi reimagined in a minimalist 2D & 3D Nairobi Midnight Lounge.",
    type: "website"
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#06080D"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${cinzel.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-dvh bg-[#06080D] font-sans text-[#E8E0D1] antialiased">
        {children}
      </body>
    </html>
  );
}