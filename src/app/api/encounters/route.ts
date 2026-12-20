import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { clinicalEncounters, clinicalPatients } from "@/db/schema";
import { getAllowedUserId } from "@/lib/auth";
import { validateWeightKg } from "@/lib/clinical-engine.mjs";

/**
 * 특정 환축(patientId)의 최근 내원 진료 기록(Encounters) 목록을 조회합니다.
 */
export async function GET(request: Request) {
  try {
    const userId = await getAllowedUserId();
    if (!userId) {
      return NextResponse.json(
        { error: "승인된 계정만 진료 히스토리를 조회할 수 있습니다." },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(request.url);
    const patientId = searchParams.get("patientId")?.trim();
    if (!patientId) {
      return NextResponse.json(
        { error: "조회할 환축 ID가 필요합니다." },
        { status: 400 },
      );
    }

    const db = getDb();
    const rows = await db
      .select()
      .from(clinicalEncounters)
      .where(
        and(
          eq(clinicalEncounters.patientId, patientId),
          eq(clinicalEncounters.createdBy, userId),
        ),
      )
      .orderBy(desc(clinicalEncounters.createdAt))
      .limit(20);

    return NextResponse.json({ encounters: rows });
  } catch (error) {
    console.error("[api/encounters GET] 진료 기록 조회 실패:", error);
    return NextResponse.json(
      { error: "진료 히스토리를 불러오지 못했습니다." },
      { status: 500 },
    );
  }
}

/**
 * 현재 진료 세션(문진 · 감별진단 · 확정진단 · 수액/내외과 메모)을 새 내원 기록으로 DB에 저장합니다.
 */
export async function POST(request: Request) {
  try {
    const userId = await getAllowedUserId();
    if (!userId) {
      return NextResponse.json(
        { error: "승인된 계정만 진료 기록을 저장할 수 있습니다." },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    const patientId =
      typeof body?.patientId === "string" ? body.patientId.trim() : "";
    if (!patientId) {
      return NextResponse.json(
        { error: "차트에 등록된 환축을 먼저 선택하거나 저장해 주세요." },
        { status: 400 },
      );
    }

    const weightCheck = validateWeightKg(body?.weightAtVisitKg);
    if (!weightCheck.ok) {
      return NextResponse.json({ error: weightCheck.error }, { status: 400 });
    }

    const db = getDb();
    // 본인 소유 환축인지 확인
    const [patient] = await db
      .select({ id: clinicalPatients.id })
      .from(clinicalPatients)
      .where(
        and(
          eq(clinicalPatients.id, patientId),
          eq(clinicalPatients.createdBy, userId),
        ),
      );
    if (!patient) {
      return NextResponse.json(
        { error: "해당 환축 차트에 대한 접근 권한이 없습니다." },
        { status: 404 },
      );
    }

    const chiefComplaint =
      typeof body?.chiefComplaint === "string"
        ? body.chiefComplaint.trim().slice(0, 2000) || null
        : null;
    const vitalsAndLabs =
      typeof body?.vitalsAndLabs === "string"
        ? body.vitalsAndLabs.trim().slice(0, 1000) || null
        : null;
    const selectedDiagnoses = Array.isArray(body?.selectedDiagnoses)
      ? body.selectedDiagnoses
          .filter((d): d is string => typeof d === "string")
          .slice(0, 20)
      : [];

    const [created] = await db
      .insert(clinicalEncounters)
      .values({
        patientId,
        createdBy: userId,
        weightAtVisitKg: weightCheck.weightKg,
        chiefComplaint,
        vitalsAndLabs,
        ddxSnapshot: body?.ddxSnapshot ?? null,
        selectedDiagnoses,
        medicalPlan: body?.medicalPlan ?? null,
      })
      .returning();

    // 환축 최신 내원 체중 및 수정 시각도 함께 갱신
    await db
      .update(clinicalPatients)
      .set({ weightKg: weightCheck.weightKg, updatedAt: new Date() })
      .where(eq(clinicalPatients.id, patientId));

    return NextResponse.json({ encounter: created }, { status: 201 });
  } catch (error) {
    console.error("[api/encounters POST] 진료 기록 저장 실패:", error);
    return NextResponse.json(
      { error: "진료 기록을 저장하지 못했습니다." },
      { status: 500 },
    );
  }
}
