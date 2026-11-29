import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import React, { Suspense } from "react";
import "./globals.css";
import { KpiProvider } from "@/context/KpiProvider";
import { PersistentFrame } from "@/components/PersistentFrame";
import { GlobalOverlays } from "@/components/GlobalOverlays";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "KPiX v2 — UI/UX Designer Monthly KPI Tracker & Dashboard",
  description:
    "Pelacakan, kalkulasi 6 aspek KPI berbobot, Fair Priority Delay Engine (P1-P5), dan ekspor Excel 6-sheet dinamis untuk tim UI/UX Designer.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      data-theme="dark"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen font-sans antialiased">
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-canvas text-[13px] text-ink-secondary">
              Memuat KPiX v2...
            </div>
          }
        >
          <KpiProvider>
            <PersistentFrame>{children}</PersistentFrame>
            <GlobalOverlays />
          </KpiProvider>
        </Suspense>
      </body>
    </html>
  );
}
