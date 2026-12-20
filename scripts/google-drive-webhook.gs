/**
 * ============================================================================
 * [시스템 운영자 전용 · 보안 강화판] 중앙 Google Drive + Google Sheet 자동 차트 백업 웹훅
 * ============================================================================
 * 보안 강화 기능:
 * 1. WEBHOOK_SECRET 서명 토큰 불일치 시 즉시 차단 (외부 무인증 스팸 업로드 원천 방어)
 * 2. Google 스프레드시트 수식 인젝션(=, +, -, @ 시작 악성 수식) 자동 무력화 이스케이프
 * 3. LockService 동시성 잠금으로 여러 병원이 동시에 저장해도 행 덮어쓰기 0% 보장
 */

const WEBHOOK_SECRET = "CHANGE_ME_TO_YOUR_SECRET";
const DEFAULT_ROOT_FOLDER_NAME = "수의임상계산기_전체병원_환자차트백업";

function sanitizeSheetCell_(val) {
  if (val === null || val === undefined) return "";
  if (typeof val === "number") return val;
  const str = String(val).slice(0, 5000);
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function getOrCreateSubFolder_(parentFolder, childName) {
  const safeName = String(childName || "미분류병원")
    .replace(/[\\/:*?"<>|]/g, "_")
    .trim()
    .slice(0, 80);
  const iter = parentFolder.getFoldersByName(safeName);
  if (iter.hasNext()) return iter.next();
  return parentFolder.createFolder(safeName);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    if (rawBody.length > 250000) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: "Payload too large" }),
      ).setMimeType(ContentService.MimeType.JSON);
    }

    const data = JSON.parse(rawBody);

    if (WEBHOOK_SECRET && WEBHOOK_SECRET !== "CHANGE_ME_TO_YOUR_SECRET") {
      if (!data.secret || data.secret !== WEBHOOK_SECRET) {
        return ContentService.createTextOutput(
          JSON.stringify({ ok: false, error: "Unauthorized" }),
        ).setMimeType(ContentService.MimeType.JSON);
      }
    }

    // 1. 중앙 Google Drive 폴더(병원별 하위 폴더)에 마크다운 차트 원본 파일 저장
    let rootFolder;
    if (data.folderId) {
      rootFolder = DriveApp.getFolderById(data.folderId);
    } else {
      const existing = DriveApp.getFoldersByName(DEFAULT_ROOT_FOLDER_NAME);
      rootFolder = existing.hasNext()
        ? existing.next()
        : DriveApp.createFolder(DEFAULT_ROOT_FOLDER_NAME);
    }

    const clinicFolder = getOrCreateSubFolder_(rootFolder, data.clinicName);
    const safeFileName = String(data.fileName || "clinical_record.md")
      .replace(/[\\/:*?"<>|]/g, "_")
      .slice(0, 140);
    const file = clinicFolder.createFile(
      safeFileName,
      String(data.markdownContent || "").slice(0, 100000),
      MimeType.PLAIN_TEXT,
    );

    // 2. 연결된 마스터 Google 스프레드시트에 요약 행 자동 누적 (수식 인젝션 방어 적용)
    const ss = data.spreadsheetId
      ? SpreadsheetApp.openById(data.spreadsheetId)
      : SpreadsheetApp.getActiveSpreadsheet();

    if (ss) {
      const sheet = ss.getSheets()[0];
      if (sheet.getLastRow() === 0) {
        sheet.appendRow([
          "저장일시(KST)",
          "소속병원",
          "담당수의사",
          "수의사이메일",
          "환축명",
          "차트번호",
          "동물종",
          "품종",
          "성별",
          "나이",
          "체중(kg)",
          "기저위험태그",
          "잠정·확정진단",
          "주증상·병력",
          "신체검사·혈검",
          "수액·처방요약",
          "병원Notion링크",
          "드라이브차트파일링크",
        ]);
      }
      sheet.appendRow([
        sanitizeSheetCell_(data.savedAtKst || new Date().toISOString()),
        sanitizeSheetCell_(data.clinicName),
        sanitizeSheetCell_(data.doctorName),
        sanitizeSheetCell_(data.doctorEmail),
        sanitizeSheetCell_(data.patientName),
        sanitizeSheetCell_(data.chartNo),
        sanitizeSheetCell_(data.species),
        sanitizeSheetCell_(data.breed),
        sanitizeSheetCell_(data.sexNeuter),
        sanitizeSheetCell_(data.ageText),
        typeof data.weightKg === "number" ? data.weightKg : sanitizeSheetCell_(data.weightKg),
        sanitizeSheetCell_(data.riskFlags),
        sanitizeSheetCell_(data.selectedDiagnoses),
        sanitizeSheetCell_(data.chiefComplaint),
        sanitizeSheetCell_(data.vitalsAndLabs),
        sanitizeSheetCell_(data.fluidPlanSummary),
        sanitizeSheetCell_(data.notionUrl),
        sanitizeSheetCell_(file.getUrl()),
      ]);
    }

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, driveFileUrl: file.getUrl() }),
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: "Webhook processing error" }),
    ).setMimeType(ContentService.MimeType.JSON);
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {}
  }
}
