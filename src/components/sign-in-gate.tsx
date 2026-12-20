"use client";

import { SignInButton, useClerk } from "@clerk/nextjs";
import { useEffect } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { ThemeToggle } from "./theme-toggle";

/**
 * 비로그인 사용자에게 표시되는 Apple Liquid Glass 스타일 클리니컬 로그인 게이트입니다.
 */
export function SignInGate() {
  const { loaded, openSignIn } = useClerk();

  useEffect(() => {
    if (loaded) openSignIn();
  }, [loaded, openSignIn]);

  return (
    <main className="relative flex min-h-[calc(100dvh-4rem)] flex-1 flex-col items-center justify-center px-4 py-16">
      <ThemeToggle className="absolute top-4 right-4 sm:right-6" />

      <GlassCard className="w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-4 inline-flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-2xl">
          🩺
        </div>
        <p className="text-xs font-semibold tracking-wider text-accent uppercase">
          Ettinger · Tobias · Plumb&apos;s · BSAVA
        </p>
        <h1 className="mt-2 break-keep text-2xl font-semibold tracking-tight text-foreground">
          진단 · 약물 · 마취 계산기
        </h1>
        <p className="mt-2 break-keep text-sm leading-relaxed text-muted">
          허가된 수의사 전용 임상 의사결정 및 용량 계산 시스템입니다. 계속하려면
          승인된 계정으로 로그인해 주세요.
        </p>

        <div className="mt-6">
          <SignInButton mode="modal">
            <GlassButton
              size="lg"
              material="tinted"
              className="w-full bg-accent text-white"
            >
              로그인하여 진료실 열기
            </GlassButton>
          </SignInButton>
        </div>
      </GlassCard>
    </main>
  );
}
