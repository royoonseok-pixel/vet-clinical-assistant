import { auth, clerkClient } from "@clerk/nextjs/server";
import { eq, inArray, sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { clinicalAccessUsers } from "@/db/schema";

export type AccessState =
  | { status: "owner" | "allowed"; userId: string; email: string | null }
  | {
      status:
        | "pending"
        | "blocked"
        | "signed-out"
        | "unconfigured";
      email?: string | null;
      missingEnv?: string[];
    };

export function getMissingCoreEnv(): string[] {
  const missing: string[] = [];
  const pub = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() ?? "";
  const sec = process.env.CLERK_SECRET_KEY?.trim() ?? "";

  if (!pub || pub.includes("your_clerk_publishable_key")) {
    missing.push("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY");
  }
  if (!sec || sec.includes("your_clerk_secret_key")) {
    missing.push("CLERK_SECRET_KEY");
  }
  if (!isDatabaseConfigured()) {
    missing.push("DATABASE_URL");
  }
  return missing;
}

export function isClerkConfigured(): boolean {
  const missing = getMissingCoreEnv();
  return (
    !missing.includes("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY") &&
    !missing.includes("CLERK_SECRET_KEY")
  );
}

/**
 * 현재 로그인한 사용자의 접근 권한을 확인합니다.
 * - 관리자(owner): OWNER_USER_ID와 일치하거나 ALLOWED_EMAIL에 등록된 인증 이메일 사용자
 * - 일반 허용 사용자(allowed): clinical_access_users 테이블에서 status === 'allowed'인 사용자
 * - 그 외: 'pending'(승인 대기) 또는 'blocked'(접근 해지·차단) — 닫힌 쪽으로 실패(Fail-Closed)
 */
export async function getAccess(): Promise<AccessState> {
  const missingEnv = getMissingCoreEnv();
  if (missingEnv.length > 0) {
    return { status: "unconfigured", missingEnv };
  }

  const { userId } = await auth();
  if (!userId) return { status: "signed-out" };

  const ownerId = process.env.OWNER_USER_ID?.trim();

  try {
    const emails = await verifiedEmails(userId);
    const primaryEmail = emails[0] ?? null;

    if (ownerId && userId === ownerId) {
      return { status: "owner", userId, email: primaryEmail };
    }

    const adminEmails = (process.env.ALLOWED_EMAIL ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    if (emails.some((e) => adminEmails.includes(e))) {
      return { status: "owner", userId, email: primaryEmail };
    }

    if (emails.length === 0) {
      return { status: "blocked", email: null };
    }

    const db = getDb();
    const rows = await db
      .select({ status: clinicalAccessUsers.status })
      .from(clinicalAccessUsers)
      .where(inArray(clinicalAccessUsers.email, emails));

    // 차단(접근 해지) 상태가 하나라도 있으면 차단이 최우선
    if (rows.some((r) => r.status === "blocked")) {
      return { status: "blocked", email: primaryEmail };
    }
    if (rows.some((r) => r.status === "allowed")) {
      return { status: "allowed", userId, email: primaryEmail };
    }

    return { status: "pending", email: primaryEmail };
  } catch (error) {
    console.error("[auth] 접근 권한 확인 실패:", error);
    return { status: "blocked", email: null };
  }
}

export async function getAllowedUserId(): Promise<string | null> {
  const access = await getAccess();
  return "userId" in access ? access.userId : null;
}

export async function isOwner(): Promise<boolean> {
  return (await getAccess()).status === "owner";
}

/**
 * 미승인 사용자가 처음 로그인했을 때 승인 대기(pending) 목록에 자동 등록합니다.
 * 이미 등록된 이메일(허용 또는 차단 상태)은 덮어쓰지 않습니다.
 */
export async function requestAccess(): Promise<boolean> {
  if (!isClerkConfigured() || !isDatabaseConfigured()) return false;
  const { userId } = await auth();
  if (!userId) return false;

  try {
    const [email] = await verifiedEmails(userId);
    if (!email) return false;
    const db = getDb();
    await db
      .insert(clinicalAccessUsers)
      .values({ email, status: "pending" })
      .onConflictDoNothing();
    return true;
  } catch (error) {
    console.error("[auth] 승인 대기 요청 기록 실패:", error);
    return false;
  }
}

/**
 * 관리자 상단 '🛡️ 접근 관리' 배지에 표시할 승인 대기 인원 수를 조회합니다.
 */
export async function getPendingAccessCount(): Promise<number> {
  if (!isDatabaseConfigured()) return 0;
  try {
    const db = getDb();
    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(clinicalAccessUsers)
      .where(eq(clinicalAccessUsers.status, "pending"));
    return row?.count ?? 0;
  } catch {
    return 0;
  }
}

async function verifiedEmails(userId: string): Promise<string[]> {
  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  return user.emailAddresses
    .filter((e) => e.verification?.status === "verified")
    .map((e) => e.emailAddress.toLowerCase());
}
