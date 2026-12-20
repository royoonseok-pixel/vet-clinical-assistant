import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import {
  clinicalClinics,
  clinicalMemberProfiles,
  type ClinicalClinic,
  type ClinicalMemberProfile,
} from "@/db/schema";
import { decryptClinicSecret, maskSecret } from "./secret-crypto";

export interface ClinicSafeSummary {
  clinicId: string;
  clinicName: string;
  doctorName: string;
  role: "director" | "associate" | "system_owner";
  inviteCode: string | null;
  geminiKeyMasked: string;
  notionKeyMasked: string;
  notionDatabaseId: string;
  hasCustomDatabase: boolean;
  consentedAt: string | null;
}

export interface DecryptedClinicCredentials {
  clinicId: string | null;
  clinicName: string;
  doctorName: string;
  doctorEmail: string | null;
  role: "director" | "associate" | "system_owner";
  geminiApiKey: string | null;
  notionApiKey: string | null;
  notionDatabaseId: string | null;
  customDatabaseUrl: string | null;
}

/**
 * 사용자가 붙여넣은 노션 URL 또는 32자리/UUID 문자열에서 순수 32자리 Database ID를 추출합니다.
 */
export function extractNotionDatabaseId(rawInput: string): string | null {
  const cleaned = rawInput.trim();
  if (!cleaned) return null;

  // UUID 형태 (8-4-4-4-12) 또는 연속 32자리 hex 매칭
  const uuidMatch = cleaned.match(
    /([0-9a-fA-F]{8})-?([0-9a-fA-F]{4})-?([0-9a-fA-F]{4})-?([0-9a-fA-F]{4})-?([0-9a-fA-F]{12})/,
  );
  if (!uuidMatch) return null;

  return (
    uuidMatch[1] +
    uuidMatch[2] +
    uuidMatch[3] +
    uuidMatch[4] +
    uuidMatch[5]
  ).toLowerCase();
}

export async function getClinicMembership(userId: string): Promise<{
  profile: ClinicalMemberProfile;
  clinic: ClinicalClinic;
  safeSummary: ClinicSafeSummary;
  credentials: DecryptedClinicCredentials;
} | null> {
  if (!isDatabaseConfigured()) return null;

  try {
    const db = getDb();
    const rows = await db
      .select({
        profile: clinicalMemberProfiles,
        clinic: clinicalClinics,
      })
      .from(clinicalMemberProfiles)
      .innerJoin(
        clinicalClinics,
        eq(clinicalMemberProfiles.clinicId, clinicalClinics.id),
      )
      .where(eq(clinicalMemberProfiles.userId, userId))
      .limit(1);

    const row = rows[0];
    if (!row || row.profile.consentedToCentralArchive < 1) {
      return null;
    }

    const geminiApiKey = decryptClinicSecret(row.clinic.geminiApiKeyEnc);
    const notionApiKey = decryptClinicSecret(row.clinic.notionApiKeyEnc);
    const customDatabaseUrl = decryptClinicSecret(
      row.clinic.customDatabaseUrlEnc,
    );

    const safeSummary: ClinicSafeSummary = {
      clinicId: row.clinic.id,
      clinicName: row.clinic.name,
      doctorName: row.profile.doctorName,
      role: row.profile.role,
      inviteCode:
        row.profile.role === "director" ? row.clinic.inviteCode : null,
      geminiKeyMasked: maskSecret(geminiApiKey),
      notionKeyMasked: maskSecret(notionApiKey),
      notionDatabaseId: row.clinic.notionDatabaseId,
      hasCustomDatabase: Boolean(customDatabaseUrl),
      consentedAt: row.profile.consentedAt.toISOString(),
    };

    const credentials: DecryptedClinicCredentials = {
      clinicId: row.clinic.id,
      clinicName: row.clinic.name,
      doctorName: row.profile.doctorName,
      doctorEmail: row.profile.email,
      role: row.profile.role,
      geminiApiKey,
      notionApiKey,
      notionDatabaseId: row.clinic.notionDatabaseId,
      customDatabaseUrl,
    };

    return {
      profile: row.profile,
      clinic: row.clinic,
      safeSummary,
      credentials,
    };
  } catch (error) {
    console.error("[clinic-onboarding] 소속 병원 프로필 조회 실패:", error);
    return null;
  }
}

/**
 * 현재 요청 사용자의 실제 사용할 Gemini·Notion 자격증명을 반환합니다.
 * - 외부 병원(allowed): 반드시 본인이 등록하거나 초대코드로 연결된 병원의 키만 사용 (관리자 API 비용 0원 보장)
 * - 최고 관리자(owner): 등록한 병원 프로필이 있으면 우선 사용하고, 없으면 서버 환경변수(.env) 기본값으로 폴백
 */
export async function resolveEffectiveClinicCredentials(access: {
  status: "owner" | "allowed";
  userId: string;
  email: string | null;
}): Promise<DecryptedClinicCredentials | null> {
  const membership = await getClinicMembership(access.userId);
  if (membership) {
    return membership.credentials;
  }

  if (access.status === "owner") {
    const envGemini = process.env.GEMINI_API_KEY?.trim() || null;
    const envNotionKey = process.env.NOTION_API_KEY?.trim() || null;
    const envNotionDb = process.env.NOTION_DATABASE_ID?.trim() || null;
    return {
      clinicId: null,
      clinicName: "중앙 관리자 동물병원",
      doctorName: "대표 관리자",
      doctorEmail: access.email,
      role: "system_owner",
      geminiApiKey:
        envGemini && !envGemini.includes("your_gemini_api_key")
          ? envGemini
          : null,
      notionApiKey:
        envNotionKey && !envNotionKey.includes("your_notion")
          ? envNotionKey
          : null,
      notionDatabaseId:
        envNotionDb && !envNotionDb.includes("your_notion")
          ? extractNotionDatabaseId(envNotionDb)
          : null,
      customDatabaseUrl: null,
    };
  }

  return null;
}
