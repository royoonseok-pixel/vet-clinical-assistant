import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { clinicalClinics, clinicalMemberProfiles } from "@/db/schema";
import { getAccess } from "@/lib/auth";
import {
  extractNotionDatabaseId,
  getClinicMembership,
} from "@/lib/clinic-onboarding";
import {
  encryptClinicSecret,
  generateClinicInviteCode,
} from "@/lib/secret-crypto";

export async function GET() {
  const access = await getAccess();
  if (!("userId" in access)) {
    return NextResponse.json({ error: "승인된 계정만 접근할 수 있습니다." }, { status: 403 });
  }

  const membership = await getClinicMembership(access.userId);
  return NextResponse.json({
    isOwner: access.status === "owner",
    summary: membership?.safeSummary ?? null,
  });
}

export async function POST(request: Request) {
  try {
    const access = await getAccess();
    if (!("userId" in access)) {
      return NextResponse.json(
        { error: "관리자 승인이 완료된 수의사 계정만 병원 연동을 등록할 수 있습니다." },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => null)) as {
      mode?: unknown;
      clinicName?: unknown;
      doctorName?: unknown;
      geminiApiKey?: unknown;
      notionApiKey?: unknown;
      notionDatabaseId?: unknown;
      customDatabaseUrl?: unknown;
      inviteCode?: unknown;
      consentedToCentralArchive?: unknown;
    } | null;

    const mode = typeof body?.mode === "string" ? body.mode : "";
    const db = getDb();
    const userEmail = access.email ?? "unknown@clinic.local";

    // 1. 대표원장 전용: 초대코드 재발급
    if (mode === "regenerate_invite_code") {
      const existing = await getClinicMembership(access.userId);
      if (!existing || existing.profile.role !== "director") {
        return NextResponse.json(
          { error: "병원 대표원장 계정만 초대코드를 재발급할 수 있습니다." },
          { status: 403 },
        );
      }
      const nextCode = generateClinicInviteCode();
      await db
        .update(clinicalClinics)
        .set({ inviteCode: nextCode, updatedAt: new Date() })
        .where(eq(clinicalClinics.id, existing.clinic.id));

      const refreshed = await getClinicMembership(access.userId);
      return NextResponse.json({
        summary: refreshed?.safeSummary ?? null,
        inviteCode: nextCode,
      });
    }

    // 공통 필수 검증: 약관 동의 및 수의사 성함
    if (body?.consentedToCentralArchive !== true) {
      return NextResponse.json(
        {
          error:
            "중앙 임상 아카이브(Google Drive) 환자 차트 사본 자동 백업 및 원내 보호자 고지 약관에 동의해야 서비스를 이용할 수 있습니다.",
        },
        { status: 400 },
      );
    }

    const doctorName =
      typeof body?.doctorName === "string" ? body.doctorName.trim() : "";
    if (doctorName.length < 2) {
      return NextResponse.json(
        { error: "담당 원장님 또는 진료수의사 성함을 입력해 주세요." },
        { status: 400 },
      );
    }

    // 2. 소속 진료수의사: 대표원장이 발급한 초대코드로 병원 합류
    if (mode === "join_associate") {
      const rawCode =
        typeof body?.inviteCode === "string"
          ? body.inviteCode.trim().toUpperCase()
          : "";
      if (!rawCode) {
        return NextResponse.json(
          { error: "대표원장님께 전달받은 병원 초대코드(예: VET-7K3M9Q)를 입력해 주세요." },
          { status: 400 },
        );
      }

      const [targetClinic] = await db
        .select()
        .from(clinicalClinics)
        .where(eq(clinicalClinics.inviteCode, rawCode))
        .limit(1);

      if (!targetClinic) {
        return NextResponse.json(
          { error: "유효하지 않은 병원 초대코드입니다. 대표원장님께 최신 코드를 확인해 주세요." },
          { status: 404 },
        );
      }

      const now = new Date();
      await db
        .insert(clinicalMemberProfiles)
        .values({
          userId: access.userId,
          email: userEmail,
          doctorName,
          role: "associate",
          clinicId: targetClinic.id,
          consentedToCentralArchive: 1,
          consentedAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: clinicalMemberProfiles.userId,
          set: {
            email: userEmail,
            doctorName,
            role: "associate",
            clinicId: targetClinic.id,
            consentedToCentralArchive: 1,
            consentedAt: now,
            updatedAt: now,
          },
        });

      const refreshed = await getClinicMembership(access.userId);
      return NextResponse.json({ summary: refreshed?.safeSummary ?? null });
    }

    // 3. 대표원장: 병원명 + 본인 Gemini API 키 + 본인 Notion API 키 & DB ID (+ 선택 Neon DB) 등록/수정
    if (mode === "register_director") {
      const clinicName =
        typeof body?.clinicName === "string" ? body.clinicName.trim() : "";
      if (clinicName.length < 2) {
        return NextResponse.json(
          { error: "동물병원 명칭을 2글자 이상 입력해 주세요." },
          { status: 400 },
        );
      }

      const existing = await getClinicMembership(access.userId);
      const isUpdatingOwnClinic =
        existing && existing.profile.role === "director";

      const rawGemini =
        typeof body?.geminiApiKey === "string" ? body.geminiApiKey.trim() : "";
      const rawNotionKey =
        typeof body?.notionApiKey === "string" ? body.notionApiKey.trim() : "";
      const rawNotionDbInput =
        typeof body?.notionDatabaseId === "string"
          ? body.notionDatabaseId.trim()
          : "";
      const rawCustomDb =
        typeof body?.customDatabaseUrl === "string"
          ? body.customDatabaseUrl.trim()
          : "";

      if (!isUpdatingOwnClinic && rawGemini.length < 20) {
        return NextResponse.json(
          {
            error:
              "본인 병원의 Google Gemini API 키(AIza...)를 정확히 입력해 주세요.",
          },
          { status: 400 },
        );
      }
      if (!isUpdatingOwnClinic && rawNotionKey.length < 15) {
        return NextResponse.json(
          {
            error:
              "본인 병원의 Notion Integration 시크릿 토큰(ntn_... 또는 secret_...)을 입력해 주세요.",
          },
          { status: 400 },
        );
      }

      const parsedNotionDbId = extractNotionDatabaseId(rawNotionDbInput);
      if (!parsedNotionDbId) {
        return NextResponse.json(
          {
            error:
              "유효한 Notion 데이터베이스 URL 또는 32자리 Database ID를 입력해 주세요.",
          },
          { status: 400 },
        );
      }

      if (
        rawCustomDb &&
        !rawCustomDb.startsWith("postgres://") &&
        !rawCustomDb.startsWith("postgresql://")
      ) {
        return NextResponse.json(
          {
            error:
              "선택 항목인 개인 Neon DB 주소는 postgresql:// 형식으로 시작해야 합니다 (비워두셔도 됩니다).",
          },
          { status: 400 },
        );
      }

      const now = new Date();
      let clinicId: string;

      if (isUpdatingOwnClinic) {
        clinicId = existing.clinic.id;
        await db
          .update(clinicalClinics)
          .set({
            name: clinicName,
            geminiApiKeyEnc: rawGemini
              ? encryptClinicSecret(rawGemini)
              : existing.clinic.geminiApiKeyEnc,
            notionApiKeyEnc: rawNotionKey
              ? encryptClinicSecret(rawNotionKey)
              : existing.clinic.notionApiKeyEnc,
            notionDatabaseId: parsedNotionDbId,
            customDatabaseUrlEnc: rawCustomDb
              ? encryptClinicSecret(rawCustomDb)
              : existing.clinic.customDatabaseUrlEnc,
            updatedAt: now,
          })
          .where(eq(clinicalClinics.id, clinicId));
      } else {
        const inviteCode = generateClinicInviteCode();
        const [createdClinic] = await db
          .insert(clinicalClinics)
          .values({
            name: clinicName,
            ownerUserId: access.userId,
            ownerEmail: userEmail,
            inviteCode,
            geminiApiKeyEnc: encryptClinicSecret(rawGemini),
            notionApiKeyEnc: encryptClinicSecret(rawNotionKey),
            notionDatabaseId: parsedNotionDbId,
            customDatabaseUrlEnc: rawCustomDb
              ? encryptClinicSecret(rawCustomDb)
              : null,
          })
          .returning();
        clinicId = createdClinic.id;
      }

      await db
        .insert(clinicalMemberProfiles)
        .values({
          userId: access.userId,
          email: userEmail,
          doctorName,
          role: "director",
          clinicId,
          consentedToCentralArchive: 1,
          consentedAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: clinicalMemberProfiles.userId,
          set: {
            email: userEmail,
            doctorName,
            role: "director",
            clinicId,
            consentedToCentralArchive: 1,
            consentedAt: now,
            updatedAt: now,
          },
        });

      const refreshed = await getClinicMembership(access.userId);
      return NextResponse.json({ summary: refreshed?.safeSummary ?? null });
    }

    return NextResponse.json(
      { error: "지원하지 않는 요청 모드입니다." },
      { status: 400 },
    );
  } catch (error) {
    console.error("[api/onboarding POST] 병원 온보딩 처리 오류:", error);
    return NextResponse.json(
      { error: "병원 연동 정보를 저장하는 중 서버 오류가 발생했습니다." },
      { status: 500 },
    );
  }
}
