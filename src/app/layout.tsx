import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { PwaInstallBar } from "@/components/pwa-install-bar";
import { SiteFooter } from "@/components/site-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { ToastProvider } from "@/components/toast-provider";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f15" },
  ],
};

export const metadata: Metadata = {
  title: "수의 임상 진단 · 약물 · 마취 포켓 계산기",
  description:
    "Ettinger 9판 · Tobias · Plumb's · BSAVA 기반 100% 오프라인 수의 임상 감별진단 알고리즘 사전 및 약물·CRI·응급 계산기 앱",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "진단·약물 계산기",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col pb-[env(safe-area-inset-bottom)]">
        <ToastProvider>
          <header className="sticky top-0 z-30 border-b border-border/70 bg-surface/85 pt-[env(safe-area-inset-top)] backdrop-blur-2xl">
            <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-3.5 sm:px-6">
              <Link
                href="/"
                className="flex items-center gap-1.5 text-sm font-bold tracking-tight text-foreground sm:text-base"
              >
                <span aria-hidden="true">🩺</span>
                <span>진단 · 약물 · 마취 사전</span>
              </Link>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <PwaInstallBar />
                <ThemeToggle />
              </div>
            </div>
          </header>
          {children}
          <SiteFooter />
        </ToastProvider>
      </body>
    </html>
  );
}
