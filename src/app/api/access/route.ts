import { auth, clerkClient } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { clinicalAccessUsers } from "@/db/schema";
import { isOwner } from "@/lib/auth";
import { normalizeAccessEmail } from "@/lib/clinical-engine.mjs";

async function parseAccessPayload(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    email?: unknown;
    status?: unknown;
    memo?: unknown;
  } | null;

  const email = normalizeAccessEmail(body?.email);
  const status =
    body?.status === "allowed" ||
    body?.status === "blocked" ||
    body?.status === "pending"
      ? body.status
      : null;
  const memo =
    typeof body?.memo === "string"
      ? body.memo.trim().slice(0, 100) || null
      : undefined;

  return { email, status, memo };
}

/**
 * 미승인 로그인 사용자 전용: 소속 병원명·성함 메모와 함께 접근 승인을 신청('pending')합니다.
 * 이미 차단('blocked')된 계정은 신청으로 상태를 덮어쓸 수 없습니다.
 */
export async function POST(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as {
      memo?: unknown;
    } | null;
    const memo =
      typeof body?.memo === "string"
        ? body.memo.trim().slice(0, 120) || null
        : null;

    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    const verifiedEmail = user.emailAddresses
      .find((e) => e.verification?.status === "verified")
      ?.emailAddress.toLowerCase();

    if (!verifiedEmail) {
      return NextResponse.json(
        { error: "인증된 이메일 주소를 확인할 수 없습니다." },
        { status: 400 },
      );
    }

    const db = getDb();
    const [existing] = await db
      .select()
      .from(clinicalAccessUsers)
      .where(eq(clinicalAccessUsers.email, verifiedEmail))
      .limit(1);

    if (existing?.status === "blocked") {
      return NextResponse.json(
        { error: "접근이 차단된 계정은 신청할 수 없습니다." },
        { status: 403 },
      );
    }

    if (existing?.status === "allowed") {
      return NextResponse.json({ ok: true, status: "allowed" });
    }

    const now = new Date();
    await db
      .insert(clinicalAccessUsers)
      .values({
        email: verifiedEmail,
        status: "pending",
        memo,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: clinicalAccessUsers.email,
        set: {
          memo: memo ?? existing?.memo ?? null,
          updatedAt: now,
        },
      });

    return NextResponse.json({ ok: true, status: "pending" });
  } catch (error) {
    console.error("[api/access POST] 접근 신청 처리 오류:", error);
    return NextResponse.json(
      { error: "접근 신청을 저장하지 못했습니다." },
      { status: 500 },
    );
  }
}

/**
 * 관리자 전용: 사용자 이메일에 접근 권한을 부여('allowed')하거나 접근을 해지('blocked')합니다.
 */
export async function PUT(request: Request) {
  try {
    if (!(await isOwner())) {
      return NextResponse.json(
        { error: "관리자만 접근 권한을 변경할 수 있습니다." },
        { status: 403 },
      );
    }

    const { email, status, memo } = await parseAccessPayload(request);
    if (!email || (status !== "allowed" && status !== "blocked")) {
      return NextResponse.json(
        { error: "올바른 이메일 주소와 권한 상태를 입력해 주세요." },
        { status: 400 },
      );
    }

    const db = getDb();
    const updateSet: {
      status: string;
      updatedAt: Date;
      memo?: string | null;
    } = {
      status,
      updatedAt: new Date(),
    };
    if (memo !== undefined) {
      updateSet.memo = memo;
    }

    await db
      .insert(clinicalAccessUsers)
      .values({
        email,
        status,
        memo: memo ?? null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: clinicalAccessUsers.email,
        set: updateSet,
      });

    return NextResponse.json({ ok: true, email, status });
  } catch (error) {
    console.error("[api/access PUT] 권한 저장 실패:", error);
    return NextResponse.json(
      { error: "권한 정보를 저장하지 못했습니다. DB 연결 및 마이그레이션 상태를 확인해 주세요." },
      { status: 500 },
    );
  }
}

/**
 * 관리자 전용: 접근 관리 목록에서 계정을 삭제합니다. (재로그인 시 다시 승인 대기로 진입)
 */
export async function DELETE(request: Request) {
  try {
    if (!(await isOwner())) {
      return NextResponse.json(
        { error: "관리자만 목록을 수정할 수 있습니다." },
        { status: 403 },
      );
    }

    const { email } = await parseAccessPayload(request);
    if (!email) {
      return NextResponse.json(
        { error: "삭제할 이메일 주소를 확인해 주세요." },
        { status: 400 },
      );
    }

    const db = getDb();
    await db
      .delete(clinicalAccessUsers)
      .where(eq(clinicalAccessUsers.email, email));

    return NextResponse.json({ ok: true, email });
  } catch (error) {
    console.error("[api/access DELETE] 계정 삭제 실패:", error);
    return NextResponse.json(
      { error: "목록에서 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요." },
      { status: 500 },
    );
  }
}
