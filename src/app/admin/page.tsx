import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import {
  AccessManager,
  type ManagedAccessUser,
} from "@/components/access-manager";
import { BackToWorkspaceLink } from "@/components/admin-access-link";
import { getDb } from "@/db";
import {
  clinicalAccessUsers,
  clinicalClinics,
  clinicalMemberProfiles,
} from "@/db/schema";
import { isOwner } from "@/lib/auth";

const dateFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export default async function AdminAccessPage() {
  if (!(await isOwner())) {
    notFound();
  }

  let users: ManagedAccessUser[] = [];
  let dbError: string | null = null;

  try {
    const db = getDb();
    const [accessRows, memberRows] = await Promise.all([
      db
        .select()
        .from(clinicalAccessUsers)
        .orderBy(desc(clinicalAccessUsers.updatedAt)),
      db
        .select({
          email: clinicalMemberProfiles.email,
          doctorName: clinicalMemberProfiles.doctorName,
          role: clinicalMemberProfiles.role,
          consented: clinicalMemberProfiles.consentedToCentralArchive,
          clinicName: clinicalClinics.name,
          inviteCode: clinicalClinics.inviteCode,
        })
        .from(clinicalMemberProfiles)
        .innerJoin(
          clinicalClinics,
          eq(clinicalMemberProfiles.clinicId, clinicalClinics.id),
        ),
    ]);

    const memberByEmail = new Map(
      memberRows.map((m) => [m.email.toLowerCase(), m]),
    );

    users = accessRows.map((row) => {
      const m = memberByEmail.get(row.email.toLowerCase());
      return {
        email: row.email,
        status: row.status,
        memo: row.memo,
        updatedAt: dateFormatter.format(row.updatedAt),
        clinicBadge: m
          ? `${m.clinicName} · ${m.doctorName} (${m.role === "director" ? `대표원장 · 코드 ${m.inviteCode}` : "소속 수의사"}) · 드라이브 백업 동의 완료`
          : null,
      };
    });
  } catch (error) {
    console.error("[admin] 접근 관리 목록 조회 실패:", error);
    dbError =
      "데이터베이스에 아직 clinical_access_users 테이블이 생성되지 않았습니다. 터미널에서 `npm run db:push`를 먼저 실행해 주세요.";
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <BackToWorkspaceLink />
      </div>

      <div className="mt-6">
        <span className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
          🛡️ 최고 관리자 전용 보안 제어판
        </span>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
          외부 동물병원 원장 · 수의사 접근 승인 관리
        </h1>
        <p className="mt-1.5 break-keep text-sm leading-relaxed text-muted">
          원장님이 <strong>[접근 승인]</strong>한 계정만 로그인 후 개별 병원의
          Gemini API · Notion 데이터베이스를 필수 등록(또는 초대코드 합류)하고
          중앙 Google Drive 차트 백업 약관에 동의한 뒤 시스템을 사용할 수 있습니다.
        </p>
      </div>

      {dbError ? (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200"
        >
          {dbError}
        </div>
      ) : null}

      <AccessManager users={users} />
    </main>
  );
}
