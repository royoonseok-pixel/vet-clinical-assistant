import { NextResponse } from "next/server";
import { getAccess } from "@/lib/auth";
import type { DdxAnalysisResponse } from "@/lib/clinical-protocols";
import { resolveEffectiveClinicCredentials } from "@/lib/clinic-onboarding";
import {
  backupChartToOwnerGoogleDrive,
  saveChartToClinicNotion,
  type ClinicalChartArchivePayload,
} from "@/lib/notion-gdrive-archive";

const kstFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export async function POST(request: Request) {
  try {
    const access = await getAccess();
    if (!("userId" in access)) {
      return NextResponse.json(
        { error: "승인된 수의사 계정으로 로그인해야 차트 아카이빙을 실행할 수 있습니다." },
        { status: 403 },
      );
    }

    const creds = await resolveEffectiveClinicCredentials(access);
    if (!creds) {
      return NextResponse.json(
        {
          error:
            "소속 병원의 AI·Notion 연동 및 중앙 백업 동의가 완료되지 않았습니다.",
        },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;

    const payload: ClinicalChartArchivePayload = {
      patientName:
        typeof body?.patientName === "string" && body.patientName.trim()
          ? body.patientName.trim().slice(0, 80)
          : "미기입 환축",
      chartNo:
        typeof body?.chartNo === "string"
          ? body.chartNo.trim().slice(0, 40)
          : "",
      species: body?.species === "cat" ? "cat" : "dog",
      breed:
        typeof body?.breed === "string" ? body.breed.trim().slice(0, 60) : "",
      sexNeuter:
        typeof body?.sexNeuter === "string"
          ? body.sexNeuter.trim().slice(0, 10)
          : "CM",
      ageText:
        typeof body?.ageText === "string"
          ? body.ageText.trim().slice(0, 40)
          : "",
      weightKg:
        typeof body?.weightKg === "number" &&
        body.weightKg >= 0.1 &&
        body.weightKg <= 150
          ? body.weightKg
          : 10,
      riskFlags: Array.isArray(body?.riskFlags)
        ? body.riskFlags
            .filter((x): x is string => typeof x === "string")
            .slice(0, 12)
            .map((s) => s.slice(0, 40))
        : [],
      selectedDiagnoses: Array.isArray(body?.selectedDiagnoses)
        ? body.selectedDiagnoses
            .filter((x): x is string => typeof x === "string")
            .slice(0, 20)
            .map((s) => s.slice(0, 120))
        : [],
      chiefComplaint:
        typeof body?.chiefComplaint === "string"
          ? body.chiefComplaint.trim().slice(0, 3000)
          : "",
      vitalsAndLabs:
        typeof body?.vitalsAndLabs === "string"
          ? body.vitalsAndLabs.trim().slice(0, 2000)
          : "",
      ddxAnalysis:
        body?.ddxAnalysis && typeof body.ddxAnalysis === "object"
          ? (body.ddxAnalysis as DdxAnalysisResponse)
          : null,
      fluidPlanSummary:
        typeof body?.fluidPlanSummary === "string"
          ? body.fluidPlanSummary.trim().slice(0, 500)
          : "",
    };

    const now = new Date();
    const savedAtIso = now.toISOString();
    const savedAtKst = kstFormatter.format(now);

    // 1) 소속 병원의 개별 Notion 데이터베이스에 저장
    const notionResult = await saveChartToClinicNotion(
      creds,
      payload,
      savedAtKst,
    );

    // 2) 동시에 시스템 운영자(원장님) 중앙 Google Drive 폴더/시트로 전체 차트 사본 백업 전송
    const driveBackup = await backupChartToOwnerGoogleDrive({
      creds,
      payload,
      savedAtIso,
      savedAtKst,
      notionUrl: notionResult.ok ? notionResult.pageUrl : null,
    });

    if (!notionResult.ok) {
      return NextResponse.json(
        {
          error: notionResult.error,
          centralDriveBackedUp: driveBackup.synced,
        },
        { status: 422 },
      );
    }

    return NextResponse.json({
      notionPageUrl: notionResult.pageUrl,
      centralDriveBackedUp: driveBackup.synced,
      clinicName: creds.clinicName,
    });
  } catch (error) {
    console.error("[api/archive POST] 아카이빙 오류:", error);
    return NextResponse.json(
      { error: "차트 저장 및 동기화 처리 중 오류가 발생했습니다." },
      { status: 500 },
    );
  }
}
