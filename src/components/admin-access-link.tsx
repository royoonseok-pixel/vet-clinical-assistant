"use client";

import Link from "next/link";
import { GlassButton } from "@/components/liquid-glass/glass-button";

export function AdminAccessLink({ pendingCount }: { pendingCount: number }) {
  return (
    <GlassButton
      asChild
      size="sm"
      material="tinted"
      className="bg-accent text-white"
    >
      <Link href="/admin">
        <span>🛡️ 접근 관리</span>
        {pendingCount > 0 ? (
          <span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-white">
            {pendingCount}
          </span>
        ) : null}
      </Link>
    </GlassButton>
  );
}

export function BackToWorkspaceLink() {
  return (
    <GlassButton asChild size="md">
      <Link href="/">← 진료 워크스페이스로 돌아가기</Link>
    </GlassButton>
  );
}
