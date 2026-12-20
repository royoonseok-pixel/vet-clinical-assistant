import { ClerkProvider, Show, UserButton } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AdminAccessLink } from "@/components/admin-access-link";
import { PwaInstallBar } from "@/components/pwa-install-bar";
import { SignInGate } from "@/components/sign-in-gate";
import { SiteFooter } from "@/components/site-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { ToastProvider } from "@/components/toast-provider";
import {
  getAccess,
  getPendingAccessCount,
  isClerkConfigured,
} from "@/lib/auth";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f7" },
    { media: "(prefers-color-scheme: dark)", color: "#111318" },
  ],
};

export const metadata: Metadata = {
  title: "반려동물 통합 진단 · 약물 · 마취 계산기",
  description:
    "Ettinger 9판 · Tobias · Plumb's · BSAVA 기반 다중 동물병원 임상 감별진단(DDx), 내외과 처방 및 마취·응급 계산 플랫폼",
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

async function AuthenticatedHeaderActions() {
  const access = await getAccess();
  const owner = access.status === "owner";
  const pendingCount = owner ? await getPendingAccessCount() : 0;

  return (
    <div className="flex items-center gap-2">
      {owner ? <AdminAccessLink pendingCount={pendingCount} /> : null}
      <PwaInstallBar />
      <ThemeToggle />
      <UserButton />
    </div>
  );
}

export default function RootLayout({ children }: { children: ReactNode }) {
  const clerkReady = isClerkConfigured();

  const innerShell = (
    <html lang="ko" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <ToastProvider>
          {clerkReady ? (
            <Suspense
              fallback={
                <div className="h-14 border-b border-border/70 bg-surface/80 backdrop-blur-xl" />
              }
            >
              <Show when="signed-in">
                <header className="sticky top-0 z-30 h-14 border-b border-border/70 bg-surface/80 backdrop-blur-2xl">
                  <div className="mx-auto flex h-full w-full max-w-7xl items-center justify-between px-4 sm:px-6">
                    <Link
                      href="/"
                      className="flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground sm:text-base"
                    >
                      <span aria-hidden="true">🩺</span>
                      <span>진단 · 약물 · 마취 계산기</span>
                    </Link>
                    <AuthenticatedHeaderActions />
                  </div>
                </header>
                {children}
              </Show>
              <Show when="signed-out">
                <SignInGate />
              </Show>
            </Suspense>
          ) : (
            <>
              <header className="sticky top-0 z-30 h-14 border-b border-border/70 bg-surface/80 backdrop-blur-2xl">
                <div className="mx-auto flex h-full w-full max-w-7xl items-center justify-between px-4 sm:px-6">
                  <span className="flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground sm:text-base">
                    <span aria-hidden="true">🩺</span>
                    <span>진단 · 약물 · 마취 계산기</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <PwaInstallBar />
                    <ThemeToggle />
                  </div>
                </div>
              </header>
              {children}
            </>
          )}
          <SiteFooter />
        </ToastProvider>
      </body>
    </html>
  );

  if (!clerkReady) {
    return innerShell;
  }

  return <ClerkProvider>{innerShell}</ClerkProvider>;
}
