import { eq } from "drizzle-orm";
import Link from "next/link";
import { ClinicOnboardingGate } from "@/components/clinic-onboarding-gate";
import { ClinicalWorkspace } from "@/components/clinical-workspace";
import { PendingAccessGate } from "@/components/pending-access-gate";
import { UnconfiguredSetupCard } from "@/components/unconfigured-setup-card";
import { getDb, isDatabaseConfigured } from "@/db";
import { clinicalAccessUsers } from "@/db/schema";
import {
  getAccess,
  getPendingAccessCount,
  requestAccess,
} from "@/lib/auth";
import { getClinicMembership } from "@/lib/clinic-onboarding";

export default async function HomePage() {
  const access = await getAccess();

  // 1. 초기 환경변수 미설정 시 가이드 표시
  if (access.status === "unconfigured") {
    return (
      <main className="flex flex-1 flex-col">
        <UnconfiguredSetupCard
          missingEnv={access.missingEnv ?? []}
          allowDevPreview={process.env.NODE_ENV === "development"}
        />
      </main>
    );
  }

  // 2. 비로그인 또는 미승인(pending) / 접근 해지(blocked) 외부 계정 100% 전면 차단 + 접근 신청 폼
  if (!("userId" in access)) {
    const isBlocked = access.status === "blocked";
    const requested = access.status === "pending" && (await requestAccess());
    let existingMemo: string | null = null;

    if (access.email && isDatabaseConfigured()) {
      try {
        const db = getDb();
        const [row] = await db
          .select({ memo: clinicalAccessUsers.memo })
          .from(clinicalAccessUsers)
          .where(eq(clinicalAccessUsers.email, access.email.toLowerCase()))
          .limit(1);
        existingMemo = row?.memo ?? null;
      } catch {
        // ignore
      }
    }

    return (
      <PendingAccessGate
        email={access.email ?? null}
        isBlocked={isBlocked}
        initialMemo={existingMemo}
        alreadyRequested={Boolean(requested)}
      />
    );
  }

  // 3. 승인 완료 계정: 소속 병원 BYOK(Gemini·Notion 또는 초대코드) 및 중앙 백업 약관 동의 확인
  const [membership, pendingCount] = await Promise.all([
    getClinicMembership(access.userId),
    access.status === "owner" ? getPendingAccessCount() : Promise.resolve(0),
  ]);

  // 외부 병원(allowed)은 병원 키 등록(대표원장) 또는 초대코드 합류(진료수의사) + 필수 백업 동의 전에는 진료실 진입 차단!
  if (access.status !== "owner" && !membership) {
    return <ClinicOnboardingGate userEmail={access.email} />;
  }

  return (
    <main className="flex flex-1 flex-col">
      {access.status === "owner" && pendingCount > 0 ? (
        <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/45 bg-amber-500/12 px-4 py-3 text-xs sm:text-sm">
            <span className="font-semibold text-foreground">
              🔔 현재 접근 승인을 신청하고 대기 중인 계정이{" "}
              <strong className="text-amber-700 dark:text-amber-300">
                {pendingCount}명
              </strong>{" "}
              있습니다.
            </span>
            <Link
              href="/admin"
              className="inline-flex min-h-8 items-center rounded-full bg-accent px-3.5 text-xs font-bold text-white shadow-xs hover:opacity-90"
            >
              🛡️ 접근 관리에서 승인 / 거절 결정하기 →
            </Link>
          </div>
        </div>
      ) : null}

      <ClinicalWorkspace
        clinicSummary={membership?.safeSummary ?? null}
        isSystemOwner={access.status === "owner"}
        userEmail={access.email}
      />
    </main>
  );
}
