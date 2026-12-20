import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { clinicalPatients } from "@/db/schema";
import { getAllowedUserId } from "@/lib/auth";
import { validateWeightKg } from "@/lib/clinical-engine.mjs";
import {
  PATIENT_RISK_FLAGS,
  SEX_NEUTER_OPTIONS,
  type PatientRiskFlag,
  type SexNeuter,
  type Species,
} from "@/lib/clinical-types";

const VALID_RISK_IDS = new Set<string>(PATIENT_RISK_FLAGS.map((f) => f.id));
const VALID_SEX_IDS = new Set<string>(SEX_NEUTER_OPTIONS.map((s) => s.value));

/**
 * 기존 환자의 체중, 위험 플래그, 기본 프로필 정보를 업데이트합니다.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const userId = await getAllowedUserId();
    if (!userId) {
      return NextResponse.json(
        { error: "승인된 계정만 환자 차트를 수정할 수 있습니다." },
        { status: 403 },
      );
    }

    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || !id) {
      return NextResponse.json(
        { error: "수정할 데이터가 올바르지 않습니다." },
        { status: 400 },
      );
    }

    const updates: Partial<typeof clinicalPatients.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (typeof body.name === "string" && body.name.trim()) {
      updates.name = body.name.trim().slice(0, 60);
    }
    if (body.species === "dog" || body.species === "cat") {
      updates.species = body.species as Species;
    }
    if (typeof body.sexNeuter === "string" && VALID_SEX_IDS.has(body.sexNeuter)) {
      updates.sexNeuter = body.sexNeuter as SexNeuter;
    }
    if (body.weightKg !== undefined) {
      const weightCheck = validateWeightKg(body.weightKg);
      if (!weightCheck.ok) {
        return NextResponse.json({ error: weightCheck.error }, { status: 400 });
      }
      updates.weightKg = weightCheck.weightKg;
    }
    if (Array.isArray(body.riskFlags)) {
      updates.riskFlags = body.riskFlags.filter(
        (item): item is PatientRiskFlag =>
          typeof item === "string" && VALID_RISK_IDS.has(item),
      );
    }
    if (body.chartNo !== undefined) {
      updates.chartNo =
        typeof body.chartNo === "string"
          ? body.chartNo.trim().slice(0, 40) || null
          : null;
    }
    if (body.breed !== undefined) {
      updates.breed =
        typeof body.breed === "string"
          ? body.breed.trim().slice(0, 60) || null
          : null;
    }
    if (body.ageText !== undefined) {
      updates.ageText =
        typeof body.ageText === "string"
          ? body.ageText.trim().slice(0, 40) || null
          : null;
    }
    if (body.bcs !== undefined) {
      const rawBcs = body.bcs !== null && body.bcs !== "" ? Number(body.bcs) : null;
      updates.bcs =
        rawBcs !== null && Number.isInteger(rawBcs) && rawBcs >= 1 && rawBcs <= 9
          ? rawBcs
          : null;
    }

    const db = getDb();
    const [updated] = await db
      .update(clinicalPatients)
      .set(updates)
      .where(
        and(
          eq(clinicalPatients.id, id),
          eq(clinicalPatients.createdBy, userId),
        ),
      )
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "해당 환자 차트를 찾을 수 없습니다." },
        { status: 404 },
      );
    }

    return NextResponse.json({ patient: updated });
  } catch (error) {
    console.error("[api/patients/[id] PATCH] 환자 수정 실패:", error);
    return NextResponse.json(
      { error: "환자 정보를 수정하지 못했습니다." },
      { status: 500 },
    );
  }
}

/**
 * 환자 차트를 삭제합니다.
 */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const userId = await getAllowedUserId();
    if (!userId) {
      return NextResponse.json(
        { error: "승인된 계정만 환자 차트를 삭제할 수 있습니다." },
        { status: 403 },
      );
    }

    const { id } = await context.params;
    const db = getDb();
    await db
      .delete(clinicalPatients)
      .where(
        and(
          eq(clinicalPatients.id, id),
          eq(clinicalPatients.createdBy, userId),
        ),
      );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/patients/[id] DELETE] 환자 삭제 실패:", error);
    return NextResponse.json(
      { error: "환자 기록을 삭제하지 못했습니다." },
      { status: 500 },
    );
  }
}
