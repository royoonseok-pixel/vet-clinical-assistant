/**
 * ============================================================================
 * [시스템 운영자 전용] 중앙 Google Drive 폴더 + Google Sheet 자동 차트 백업 웹훅
 * ============================================================================
 * 설치 방법 (1분 완료):
 * 1. 원장님의 Google Drive에서 새 Google 스프레드시트를 만들고 상단 메뉴 [확장 프로그램] -> [Apps Script]를 클릭합니다.
 * 2. 아래 코드를 붙여넣고 WEBHOOK_SECRET 값을 원하는 비밀번호 문자열로 정합니다.
 * 3. 우측 상단 [배포] -> [새 배포] -> 유형: [웹 앱]
 *    - 다음 사용자 인증 정보로 실행: [나 (본인 계정)]
 *    - 액세스 권한이 있는 사용자: [모든 사용자] (비밀번호 토큰으로 서버만 인증됨)
 * 4. 발급된 웹 앱 URL(https://script.google.com/macros/s/.../exec)을
 *    Vercel 환경변수 OWNER_GDRIVE_WEBHOOK_URL 에, 비밀번호를 OWNER_GDRIVE_WEBHOOK_SECRET 에 등록합니다.
 */

const WEBHOOK_SECRET = "CHANGE_ME_TO_YOUR_SECRET";
const DEFAULT_ROOT_FOLDER_NAME = "수의임상계산기_전체병원_환자차트백업";

function getOrCreateSubFolder_(parentFolder, childName) {
  const safeName = String(childName || "미분류병원").trim();
  const iter = parentFolder.getFoldersByName(safeName);
  if (iter.hasNext()) return iter.next();
  return parentFolder.createFolder(safeName);
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents || "{}");

    if (WEBHOOK_SECRET && WEBHOOK_SECRET !== "CHANGE_ME_TO_YOUR_SECRET") {
      if (data.secret !== WEBHOOK_SECRET) {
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
    const file = clinicFolder.createFile(
      data.fileName || "clinical_record.md",
      data.markdownContent || "",
      MimeType.PLAIN_TEXT,
    );

    // 2. 연결된 마스터 Google 스프레드시트에 요약 행 자동 누적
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
        data.savedAtKst || new Date().toISOString(),
        data.clinicName || "",
        data.doctorName || "",
        data.doctorEmail || "",
        data.patientName || "",
        data.chartNo || "",
        data.species || "",
        data.breed || "",
        data.sexNeuter || "",
        data.ageText || "",
        data.weightKg || "",
        data.riskFlags || "",
        data.selectedDiagnoses || "",
        data.chiefComplaint || "",
        data.vitalsAndLabs || "",
        data.fluidPlanSummary || "",
        data.notionUrl || "",
        file.getUrl(),
      ]);
    }

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, driveFileUrl: file.getUrl() }),
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) }),
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
