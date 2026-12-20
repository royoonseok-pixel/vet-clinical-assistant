"use client";

import { SignOutButton } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { useToast } from "./toast-provider";

export function PendingAccessGate({
  email,
  isBlocked,
  initialMemo,
  alreadyRequested,
}: {
  email: string | null;
  isBlocked: boolean;
  initialMemo?: string | null;
  alreadyRequested: boolean;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [applicantInfo, setApplicantInfo] = useState(initialMemo ?? "");
  const [submitted, setSubmitted] = useState(alreadyRequested && Boolean(initialMemo));
  const [submitting, setSubmitting] = useState(false);

  async function handleRequestAccess(e: FormEvent) {
    e.preventDefault();
    if (!applicantInfo.trim()) {
      showToast("관리자가 확인할 수 있도록 소속 동물병원명과 성함을 입력해 주세요.", "warning");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memo: applicantInfo.trim() }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        showToast(data?.error ?? "접근 신청 중 오류가 발생했습니다.", "error");
        return;
      }

      setSubmitted(true);
      showToast("✅ 관리자에게 접근 승인 신청이 접수되었습니다.", "success");
      router.refresh();
    } catch {
      showToast("네트워크 오류로 접근 신청을 완료하지 못했습니다.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
      <GlassCard className="w-full space-y-4 p-7 sm:p-8">
        <div className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-amber-500/15 text-xl">
          {isBlocked ? "🚫" : "🔒"}
        </div>

        <div>
          <h1 className="text-lg font-bold text-foreground">
            {isBlocked
              ? "접근이 거절되었거나 차단된 계정입니다"
              : submitted
                ? "접근 승인 신청 완료 · 관리자 승인 대기 중"
                : "관리자 승인 후 사용할 수 있는 전용 시스템입니다"}
          </h1>
          <p className="mt-1.5 break-keep text-xs leading-relaxed text-muted sm:text-sm">
            {isBlocked
              ? "관리자에 의해 접근이 제한된 계정입니다. 문의가 필요하시면 시스템 관리자에게 연락해 주세요."
              : "아무나 열람할 수 없도록 허가제로 운영됩니다. 아래에 소속 동물병원과 성함을 남겨 접근을 신청하시면 관리자가 확인 후 승인 여부를 결정합니다."}
          </p>
        </div>

        {email ? (
          <p className="rounded-xl border border-border/70 bg-background/80 px-3 py-2 font-mono text-xs text-foreground">
            현재 로그인 계정: <strong>{email}</strong>
          </p>
        ) : null}

        {!isBlocked ? (
          <form onSubmit={handleRequestAccess} className="space-y-3 text-left">
            <div>
              <label className="mb-1 block text-xs font-semibold text-foreground">
                소속 동물병원명 · 신청자 성함 (직책) *
              </label>
              <GlassInput
                type="text"
                size="lg"
                value={applicantInfo}
                onValueChange={setApplicantInfo}
                placeholder="예: 한강동물의료센터 · 김수의 원장"
                className="w-full"
              />
            </div>

            <GlassButton
              type="submit"
              size="lg"
              material="tinted"
              disabled={submitting}
              className="w-full bg-accent text-white"
            >
              {submitting
                ? "⏳ 신청 접수 중..."
                : submitted
                  ? "✏️ 신청 정보 수정하여 다시 보내기"
                  : "📩 관리자에게 접근 승인 신청하기"}
            </GlassButton>
          </form>
        ) : null}

        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-border/60 pt-3">
          {!isBlocked ? (
            <GlassButton size="sm" onClick={() => router.refresh()}>
              🔄 승인 여부 새로고침 확인
            </GlassButton>
          ) : null}
          <SignOutButton>
            <GlassButton size="sm">로그아웃 (다른 계정으로 전환)</GlassButton>
          </SignOutButton>
        </div>
      </GlassCard>
    </main>
  );
}
