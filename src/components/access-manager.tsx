"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { useToast } from "./toast-provider";

export interface ManagedAccessUser {
  email: string;
  status: string;
  memo: string | null;
  updatedAt: string;
  clinicBadge?: string | null;
}

const SECTIONS = [
  {
    status: "pending",
    title: "승인 대기 중",
    badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    emptyText: "현재 승인을 기다리는 신규 계정이 없습니다.",
  },
  {
    status: "allowed",
    title: "사용 허가됨 (활성 수의사)",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    emptyText: "아직 승인된 외부 계정이 없습니다. (관리자 계정은 항상 허용됩니다)",
  },
  {
    status: "blocked",
    title: "접근 해지 · 차단됨",
    badgeClass: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
    emptyText: "접근이 해지되거나 차단된 계정이 없습니다.",
  },
] as const;

export function AccessManager({ users }: { users: ManagedAccessUser[] }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);

  async function mutateAccess(
    method: "PUT" | "DELETE",
    payload: { email: string; status?: "allowed" | "blocked"; memo?: string },
    successMessage: string,
  ) {
    setBusy(true);
    try {
      const res = await fetch("/api/access", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!res.ok) {
        showToast(
          data?.error ?? "권한 변경에 실패했습니다. 잠시 후 다시 시도해 주세요.",
          "error",
        );
        return false;
      }

      showToast(successMessage, "success");
      router.refresh();
      return true;
    } catch {
      showToast("네트워크 오류로 권한을 저장하지 못했습니다.", "error");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleAddAllowed(e: FormEvent) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      showToast("허용할 이메일 주소를 입력해 주세요.", "warning");
      return;
    }
    const ok = await mutateAccess(
      "PUT",
      { email: trimmed, status: "allowed", memo: memo.trim() || undefined },
      `${trimmed} 계정에 접근 권한을 부여했습니다.`,
    );
    if (ok) {
      setEmail("");
      setMemo("");
    }
  }

  return (
    <div className="mt-6 space-y-8">
      {/* 1. 사전 이메일 허용 등록 카드 */}
      <GlassCard className="p-5 sm:p-6">
        <form onSubmit={handleAddAllowed}>
          <h2 className="text-sm font-semibold text-foreground">
            새 사용자 사전 승인 추가
          </h2>
          <p className="mt-1 break-keep text-xs text-muted">
            허락할 선생님의 이메일을 미리 등록해 두면 로그인 즉시 모든 진료 탭을
            사용할 수 있습니다.
          </p>

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <GlassInput
              type="email"
              size="lg"
              value={email}
              onValueChange={setEmail}
              placeholder="허용할 이메일 (예: vet@clinic.com)"
              aria-label="허용할 이메일 주소"
              disabled={busy}
              clearLabel="이메일 지우기"
              className="min-w-0 flex-1"
            />
            <GlassInput
              type="text"
              size="lg"
              value={memo}
              onValueChange={setMemo}
              placeholder="이름/메모 (선택: 김수의 선생님)"
              aria-label="사용자 이름 또는 메모"
              disabled={busy}
              clearLabel="메모 지우기"
              className="sm:w-56"
            />
            <GlassButton
              type="submit"
              size="lg"
              material="tinted"
              disabled={busy}
              className="bg-accent text-white"
            >
              승인 추가
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      {/* 2. 상태별 계정 관리 리스트 */}
      {SECTIONS.map((section) => {
        const rows = users.filter((u) => u.status === section.status);
        return (
          <GlassCard key={section.status} className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-foreground">
                {section.title}
              </h2>
              <span
                className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold tabular-nums ${section.badgeClass}`}
              >
                {rows.length}명
              </span>
            </div>

            {rows.length === 0 ? (
              <p className="mt-3 text-sm text-muted">{section.emptyText}</p>
            ) : (
              <ul className="mt-4 divide-y divide-border/70">
                {rows.map((user) => (
                  <li
                    key={user.email}
                    className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {user.email}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {user.memo ? `${user.memo} · ` : ""}
                        최근 변경: {user.updatedAt}
                      </p>
                      {user.clinicBadge ? (
                        <p className="mt-1 inline-flex items-center rounded-lg bg-accent-soft/80 px-2 py-0.5 text-[11px] font-semibold text-accent">
                          🏥 {user.clinicBadge}
                        </p>
                      ) : user.status === "allowed" ? (
                        <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">
                          ⏳ 승인됨 (첫 접속 시 병원 AI·Notion 키 연동 및 약관 동의 대기 중)
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {user.status !== "allowed" && (
                        <GlassButton
                          size="sm"
                          material="tinted"
                          disabled={busy}
                          onClick={() =>
                            mutateAccess(
                              "PUT",
                              { email: user.email, status: "allowed" },
                              `${user.email} 계정의 접근을 승인했습니다.`,
                            )
                          }
                          className="bg-emerald-600 text-white"
                        >
                          접근 승인
                        </GlassButton>
                      )}

                      {user.status === "allowed" && (
                        <GlassButton
                          size="sm"
                          material="tinted"
                          disabled={busy}
                          onClick={() =>
                            mutateAccess(
                              "PUT",
                              { email: user.email, status: "blocked" },
                              `${user.email} 계정의 접근 권한을 즉시 해지했습니다.`,
                            )
                          }
                          className="border border-rose-500/40 bg-rose-600 text-white"
                        >
                          접근 해지 (차단)
                        </GlassButton>
                      )}

                      {user.status === "pending" && (
                        <GlassButton
                          size="sm"
                          material="tinted"
                          disabled={busy}
                          onClick={() =>
                            mutateAccess(
                              "PUT",
                              { email: user.email, status: "blocked" },
                              `${user.email} 계정을 차단했습니다.`,
                            )
                          }
                          className="bg-rose-600 text-white"
                        >
                          차단
                        </GlassButton>
                      )}

                      <GlassButton
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          mutateAccess(
                            "DELETE",
                            { email: user.email },
                            `${user.email} 계정을 목록에서 삭제했습니다.`,
                          )
                        }
                      >
                        목록 삭제
                      </GlassButton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        );
      })}
    </div>
  );
}
