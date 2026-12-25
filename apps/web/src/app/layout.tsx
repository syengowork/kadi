import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kadi — Kenyan Card Game",
  description: "Multiplayer Kenyan Kadi built with a deterministic TypeScript engine.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Kadi"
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
    <html lang="en">
      <body className="min-h-dvh bg-[#06080D] text-neutral-100 antialiased">
        {children}
      </body>
    </html>
  );
}