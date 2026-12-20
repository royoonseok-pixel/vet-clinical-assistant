import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { clinicalPatients } from "@/db/schema";
import { isOwner } from "@/lib/auth";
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
 * 승인된 사용자의 환자 차트 목록을 최근 수정순으로 불러옵니다.
 */
export async function GET() {
  try {
    if (!(await isOwner())) {
      return NextResponse.json(
        { error: "외부 병원은 운영자 Neon DB 대신 각 병원의 개별 Notion/DB만 사용합니다." },
        { status: 403 },
      );
    }
    const userId = "owner";

    const db = getDb();
    const rows = await db
      .select()
      .from(clinicalPatients)
      .where(eq(clinicalPatients.createdBy, userId))
      .orderBy(desc(clinicalPatients.updatedAt))
      .limit(100);

    return NextResponse.json({ patients: rows });
  } catch (error) {
    console.error("[api/patients GET] 환자 목록 조회 실패:", error);
    return NextResponse.json(
      { error: "환자 목록을 불러오지 못했습니다. DB 마이그레이션 여부를 확인해 주세요." },
      { status: 500 },
    );
  }
}

/**
 * 새 환자 프로필을 생성하여 저장합니다.
 */
export async function POST(request: Request) {
  try {
    if (!(await isOwner())) {
      return NextResponse.json(
        { error: "외부 병원은 운영자 Neon DB 대신 각 병원의 개별 Notion/DB만 사용합니다." },
        { status: 403 },
      );
    }
    const userId = "owner";

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) {
      return NextResponse.json(
        { error: "잘못된 요청 형식입니다." },
        { status: 400 },
      );
    }

    const name = typeof body.name === "string" ? body.name.trim().slice(0, 60) : "";
    if (!name) {
      return NextResponse.json(
        { error: "환축 이름을 입력해 주세요." },
        { status: 400 },
      );
    }

    const species: Species = body.species === "cat" ? "cat" : "dog";
    const sexNeuter: SexNeuter =
      typeof body.sexNeuter === "string" && VALID_SEX_IDS.has(body.sexNeuter)
        ? (body.sexNeuter as SexNeuter)
        : "CM";

    const weightCheck = validateWeightKg(body.weightKg);
    if (!weightCheck.ok) {
      return NextResponse.json({ error: weightCheck.error }, { status: 400 });
    }

    const rawBcs = body.bcs !== null && body.bcs !== undefined && body.bcs !== ""
      ? Number(body.bcs)
      : null;
    const bcs =
      rawBcs !== null && Number.isInteger(rawBcs) && rawBcs >= 1 && rawBcs <= 9
        ? rawBcs
        : null;

    const riskFlags: PatientRiskFlag[] = Array.isArray(body.riskFlags)
      ? body.riskFlags.filter(
          (item): item is PatientRiskFlag =>
            typeof item === "string" && VALID_RISK_IDS.has(item),
        )
      : [];

    const chartNo =
      typeof body.chartNo === "string"
        ? body.chartNo.trim().slice(0, 40) || null
        : null;
    const breed =
      typeof body.breed === "string"
        ? body.breed.trim().slice(0, 60) || null
        : null;
    const ageText =
      typeof body.ageText === "string"
        ? body.ageText.trim().slice(0, 40) || null
        : null;
    const memo =
      typeof body.memo === "string"
        ? body.memo.trim().slice(0, 500) || null
        : null;

    const db = getDb();
    const [created] = await db
      .insert(clinicalPatients)
      .values({
        createdBy: userId,
        chartNo,
        name,
        species,
        breed,
        sexNeuter,
        ageText,
        weightKg: weightCheck.weightKg,
        bcs,
        riskFlags,
        memo,
      })
      .returning();

    return NextResponse.json({ patient: created }, { status: 201 });
  } catch (error) {
    console.error("[api/patients POST] 환자 저장 실패:", error);
    return NextResponse.json(
      { error: "환자 정보를 DB에 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." },
      { status: 500 },
    );
  }
}
