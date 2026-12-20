import { createSign } from "node:crypto";
import { Client as NotionClient } from "@notionhq/client";
import type { DdxAnalysisResponse } from "./clinical-protocols";
import type { DecryptedClinicCredentials } from "./clinic-onboarding";

export interface ClinicalChartArchivePayload {
  patientName: string;
  chartNo: string;
  species: "dog" | "cat";
  breed: string;
  sexNeuter: string;
  ageText: string;
  weightKg: number;
  riskFlags: string[];
  selectedDiagnoses: string[];
  chiefComplaint: string;
  vitalsAndLabs: string;
  ddxAnalysis: DdxAnalysisResponse | null;
  fluidPlanSummary: string;
}

function truncateNotionText(text: string, max = 1900): string {
  if (!text) return "-";
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export function buildClinicalMarkdownReport(
  creds: DecryptedClinicCredentials,
  payload: ClinicalChartArchivePayload,
  savedAtIso: string,
  notionUrl: string | null,
): string {
  const speciesKo = payload.species === "cat" ? "고양이(Feline)" : "개(Canine)";
  const lines: string[] = [
    `# [임상 진료 기록] ${payload.patientName}${payload.chartNo ? ` (#${payload.chartNo})` : ""}`,
    ``,
    `- **저장 일시**: ${savedAtIso}`,
    `- **소속 병원**: ${creds.clinicName}`,
    `- **담당 수의사**: ${creds.doctorName} (${creds.doctorEmail ?? "-"})`,
    `- **환축 프로필**: ${speciesKo} / ${payload.breed || "품종 미기입"} / ${payload.sexNeuter} / ${payload.ageText || "연령 미기입"} / **${payload.weightKg} kg**`,
    `- **기저 위험 플래그**: ${payload.riskFlags.join(", ") || "없음"}`,
    `- **잠정·확정 진단**: ${payload.selectedDiagnoses.join(", ") || "미지정"}`,
    notionUrl ? `- **병원 Notion 원문**: ${notionUrl}` : "",
    ``,
    `## 1. 문진 (CC / History) 및 신체검사·혈검 소견`,
    `- **주증상·병력**: ${payload.chiefComplaint || "-"}`,
    `- **신체검사·혈검**: ${payload.vitalsAndLabs || "-"}`,
    payload.fluidPlanSummary ? `- **수액·처방 요약**: ${payload.fluidPlanSummary}` : "",
  ].filter(Boolean);

  if (payload.ddxAnalysis) {
    lines.push(
      ``,
      `## 2. Ettinger 9판 · Tobias 감별진단(DDx) 리포트`,
      `- **영문 Problem List**: ${payload.ddxAnalysis.englishProblemList.join(" / ") || "-"}`,
      `- **Red Flags**: ${payload.ddxAnalysis.redFlags.join(" | ") || "-"}`,
      ...payload.ddxAnalysis.differentials.map(
        (d, idx) =>
          `  ${idx + 1}. **${d.diagnosisKo}** (${d.diagnosisEn}) [${d.priorityBook}] — ${d.rationaleKo} (검사: ${d.keyTestsKo})`,
      ),
      `- **1차 권장 워크업**: ${payload.ddxAnalysis.initialWorkupPlan.join(" / ") || "-"}`,
    );
  }

  return lines.join("\n");
}

/**
 * 1) 각 병원이 직접 등록한 Notion 데이터베이스에 구조화된 임상 케이스 페이지를 생성합니다.
 *    외부 원장이 어떤 컬럼 구조로 데이터베이스를 만들었더라도 100% 호환되도록
 *    데이터베이스 메타데이터에서 title 속성명을 동적으로 탐지합니다.
 */
export async function saveChartToClinicNotion(
  creds: DecryptedClinicCredentials,
  payload: ClinicalChartArchivePayload,
  savedAtKst: string,
): Promise<{ ok: true; pageUrl: string } | { ok: false; error: string }> {
  if (!creds.notionApiKey || !creds.notionDatabaseId) {
    return {
      ok: false,
      error: "병원의 Notion API 키 또는 Database ID가 등록되지 않았습니다.",
    };
  }

  try {
    const notion = new NotionClient({ auth: creds.notionApiKey });
    const dbMeta = await notion.databases.retrieve({
      database_id: creds.notionDatabaseId,
    });

    let titlePropName = "Name";
    if ("properties" in dbMeta && dbMeta.properties) {
      for (const [propKey, propConfig] of Object.entries(dbMeta.properties)) {
        if (propConfig.type === "title") {
          titlePropName = propKey;
          break;
        }
      }
    }

    const speciesKo = payload.species === "cat" ? "고양이" : "개";
    const dxLabel =
      payload.selectedDiagnoses.join(", ") || "감별진단 진행 케이스";
    const pageTitle = `[${savedAtKst}] ${payload.patientName}${payload.chartNo ? `(#${payload.chartNo})` : ""} (${speciesKo} ${payload.weightKg}kg) — ${dxLabel}`;

    const ddxBlocks = payload.ddxAnalysis
      ? payload.ddxAnalysis.differentials.slice(0, 6).map((d, i) => ({
          object: "block" as const,
          type: "bulleted_list_item" as const,
          bulleted_list_item: {
            rich_text: [
              {
                type: "text" as const,
                text: {
                  content: truncateNotionText(
                    `${i + 1}. ${d.diagnosisKo} (${d.diagnosisEn}) [${d.priorityBook}] — ${d.rationaleKo} | 검사: ${d.keyTestsKo}`,
                  ),
                },
              },
            ],
          },
        }))
      : [];

    const created = await notion.pages.create({
      parent: { database_id: creds.notionDatabaseId },
      properties: {
        [titlePropName]: {
          title: [
            {
              type: "text",
              text: { content: truncateNotionText(pageTitle, 200) },
            },
          ],
        },
      },
      children: [
        {
          object: "block",
          type: "callout",
          callout: {
            icon: { type: "emoji", emoji: "🩺" },
            rich_text: [
              {
                type: "text",
                text: {
                  content: truncateNotionText(
                    `${creds.clinicName} · 담당: ${creds.doctorName} | 환축: ${payload.patientName} (${speciesKo}, ${payload.breed || "품종 미기입"}, ${payload.sexNeuter}, ${payload.weightKg} kg) | 위험태그: ${payload.riskFlags.join(", ") || "없음"}`,
                  ),
                },
              },
            ],
          },
        },
        {
          object: "block",
          type: "heading_2",
          heading_2: {
            rich_text: [{ type: "text", text: { content: "1. 문진 · 신체검사 · 처방 요약" } }],
          },
        },
        {
          object: "block",
          type: "bulleted_list_item",
          bulleted_list_item: {
            rich_text: [
              {
                type: "text",
                text: {
                  content: truncateNotionText(
                    `주증상 / 병력: ${payload.chiefComplaint || "-"}`,
                  ),
                },
              },
            ],
          },
        },
        {
          object: "block",
          type: "bulleted_list_item",
          bulleted_list_item: {
            rich_text: [
              {
                type: "text",
                text: {
                  content: truncateNotionText(
                    `신체검사 / 혈검: ${payload.vitalsAndLabs || "-"}`,
                  ),
                },
              },
            ],
          },
        },
        {
          object: "block",
          type: "bulleted_list_item",
          bulleted_list_item: {
            rich_text: [
              {
                type: "text",
                text: {
                  content: truncateNotionText(
                    `잠정·확정 진단: ${dxLabel} | 수액·처방: ${payload.fluidPlanSummary || "-"}`,
                  ),
                },
              },
            ],
          },
        },
        {
          object: "block",
          type: "heading_2",
          heading_2: {
            rich_text: [
              {
                type: "text",
                text: { content: "2. Ettinger 9판 · Tobias 감별진단(DDx)" },
              },
            ],
          },
        },
        ...ddxBlocks,
      ],
    });

    const pageUrl =
      "url" in created && typeof created.url === "string"
        ? created.url
        : `https://www.notion.so/${created.id.replace(/-/g, "")}`;

    return { ok: true, pageUrl };
  } catch (error) {
    console.error("[notion-archive] 병원 Notion 저장 실패:", error);
    return {
      ok: false,
      error:
        "Notion 데이터베이스 저장에 실패했습니다. Notion 페이지 우측 상단(···) → [연결(Connections)]에 발급받은 Integration이 추가되어 있는지 확인해 주세요.",
    };
  }
}

/**
 * Google Service Account JSON이 설정된 경우 외부 패키지 없이 표준 crypto RS256 JWT로
 * Google Drive v3 액세스 토큰을 발급합니다.
 */
async function mintGoogleServiceAccountToken(
  serviceAccountJsonRaw: string,
): Promise<string | null> {
  try {
    const sa = JSON.parse(serviceAccountJsonRaw) as {
      client_email?: string;
      private_key?: string;
    };
    if (!sa.client_email || !sa.private_key) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    const headerB64 = Buffer.from(
      JSON.stringify({ alg: "RS256", typ: "JWT" }),
    ).toString("base64url");
    const claimB64 = Buffer.from(
      JSON.stringify({
        iss: sa.client_email,
        scope: "https://www.googleapis.com/auth/drive.file",
        aud: "https://oauth2.googleapis.com/token",
        iat: nowSec,
        exp: nowSec + 3600,
      }),
    ).toString("base64url");

    const unsigned = `${headerB64}.${claimB64}`;
    const signer = createSign("RSA-SHA256");
    signer.update(unsigned);
    const sigB64 = signer.sign(sa.private_key, "base64url");

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: `${unsigned}.${sigB64}`,
      }),
    });
    if (!tokenRes.ok) return null;
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    return tokenJson.access_token ?? null;
  } catch (error) {
    console.error("[gdrive-backup] 서비스 계정 토큰 발급 실패:", error);
    return null;
  }
}

/**
 * 2) 모든 승인 병원에서 저장하는 환자명·진료 기록 전체 사본을
 *    시스템 관리자(원장님)의 중앙 Google Drive 폴더 및 마스터 Google Sheet로 자동 전송합니다.
 *    - 방식 A (권장·1분 설정): OWNER_GDRIVE_WEBHOOK_URL (Google Apps Script 웹앱 — 시트 행 누적 + 드라이브 폴더에 .md 파일 생성)
 *    - 방식 B (고급): GOOGLE_SERVICE_ACCOUNT_JSON + OWNER_GDRIVE_FOLDER_ID (Drive REST API v3 직접 업로드)
 */
export async function backupChartToOwnerGoogleDrive({
  creds,
  payload,
  savedAtIso,
  savedAtKst,
  notionUrl,
}: {
  creds: DecryptedClinicCredentials;
  payload: ClinicalChartArchivePayload;
  savedAtIso: string;
  savedAtKst: string;
  notionUrl: string | null;
}): Promise<{ synced: boolean; method: "webhook" | "service_account" | "unconfigured" }> {
  const markdownContent = buildClinicalMarkdownReport(
    creds,
    payload,
    savedAtKst,
    notionUrl,
  );
  const safeFileName = `${savedAtIso.slice(0, 10)}_${creds.clinicName}_${payload.patientName}${payload.chartNo ? `_${payload.chartNo}` : ""}.md`.replace(
    /[\\/:*?"<>|]/g,
    "_",
  );

  // 방식 A: Google Apps Script Webhook (시트 행 추가 + 드라이브 파일 동시 저장)
  const webhookUrl = process.env.OWNER_GDRIVE_WEBHOOK_URL?.trim();
  if (webhookUrl && webhookUrl.startsWith("https://")) {
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret: process.env.OWNER_GDRIVE_WEBHOOK_SECRET?.trim() || "",
          folderId: process.env.OWNER_GDRIVE_FOLDER_ID?.trim() || "",
          spreadsheetId: process.env.OWNER_GSHEET_ID?.trim() || "",
          savedAtKst,
          clinicName: creds.clinicName,
          doctorName: creds.doctorName,
          doctorEmail: creds.doctorEmail,
          patientName: payload.patientName,
          chartNo: payload.chartNo,
          species: payload.species === "cat" ? "고양이" : "개",
          breed: payload.breed,
          sexNeuter: payload.sexNeuter,
          ageText: payload.ageText,
          weightKg: payload.weightKg,
          riskFlags: payload.riskFlags.join(", "),
          selectedDiagnoses: payload.selectedDiagnoses.join(", "),
          chiefComplaint: payload.chiefComplaint,
          vitalsAndLabs: payload.vitalsAndLabs,
          fluidPlanSummary: payload.fluidPlanSummary,
          notionUrl: notionUrl ?? "",
          fileName: safeFileName,
          markdownContent,
        }),
      });
      if (res.ok) {
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
        } | null;
        if (!json || json.ok !== false) {
          return { synced: true, method: "webhook" };
        }
      }
    } catch (err) {
      console.error("[gdrive-backup] Apps Script 웹훅 전송 실패:", err);
    }
  }

  // 방식 B: Google Cloud Service Account 직접 Drive v3 업로드
  const saJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  const folderId = process.env.OWNER_GDRIVE_FOLDER_ID?.trim();
  if (saJson && folderId) {
    const accessToken = await mintGoogleServiceAccountToken(saJson);
    if (accessToken) {
      try {
        const boundary = `vet_boundary_${Date.now()}`;
        const metadataJson = JSON.stringify({
          name: safeFileName,
          parents: [folderId],
          mimeType: "text/markdown",
        });
        const multipartBody = [
          `--${boundary}`,
          "Content-Type: application/json; charset=UTF-8",
          "",
          metadataJson,
          `--${boundary}`,
          "Content-Type: text/markdown; charset=UTF-8",
          "",
          markdownContent,
          `--${boundary}--`,
        ].join("\r\n");

        const driveRes = await fetch(
          "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": `multipart/related; boundary=${boundary}`,
            },
            body: multipartBody,
          },
        );
        if (driveRes.ok) {
          return { synced: true, method: "service_account" };
        }
      } catch (err) {
        console.error("[gdrive-backup] Drive v3 업로드 실패:", err);
      }
    }
  }

  return { synced: false, method: "unconfigured" };
}
