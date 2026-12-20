import {
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
  vector,
} from "drizzle-orm/pg-core";
import type { PatientRiskFlag, SexNeuter, Species, TextbookCode } from "@/lib/clinical-types";

// =============================================================================
// 1. 관리자 승인제 접근 제어 테이블 ('수의학 논문 수집기' 패턴 계승 + 격리 접두사)
// =============================================================================
// 동일한 Neon DB URL을 공유하더라도 기존 논문 수집기 테이블과 충돌하지 않도록
// 모든 테이블에 clinical_ 접두사를 사용합니다.
export const clinicalAccessUsers = pgTable("clinical_access_users", {
  // 소문자로 정규화된 이메일 주소
  email: text("email").primaryKey(),
  // pending(접속 시도, 승인 대기) | allowed(승인됨) | blocked(접근 해지·차단됨)
  status: text("status").notNull().default("pending"),
  // 관리자 식별용 메모 (예: "김원장님", "박수의사 - 외과")
  memo: text("memo"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// =============================================================================
// 2. 환자 기본 차트 프로필 테이블 (내과 · 외과 · 마취 전 탭 공유)
// =============================================================================
export const clinicalPatients = pgTable(
  "clinical_patients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    createdBy: text("created_by").notNull(),
    chartNo: text("chart_no"),
    name: text("name").notNull(),
    species: text("species").$type<Species>().notNull(),
    breed: text("breed"),
    sexNeuter: text("sex_neuter").$type<SexNeuter>().notNull().default("CM"),
    ageText: text("age_text"),
    weightKg: real("weight_kg").notNull(),
    bcs: integer("bcs"),
    riskFlags: jsonb("risk_flags")
      .$type<PatientRiskFlag[]>()
      .notNull()
      .default([]),
    memo: text("memo"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("clinical_patients_created_by_idx").on(t.createdBy),
    index("clinical_patients_updated_at_idx").on(t.updatedAt),
  ],
);

// =============================================================================
// 3. 환자별 진료 세션(내원 · DDx · 내외과 처방 · 마취 프로토콜) 히스토리 테이블
// =============================================================================
export const clinicalEncounters = pgTable(
  "clinical_encounters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => clinicalPatients.id, { onDelete: "cascade" }),
    createdBy: text("created_by").notNull(),
    weightAtVisitKg: real("weight_at_visit_kg").notNull(),
    // 탭 1: 문진 및 감별진단 기록
    chiefComplaint: text("chief_complaint"),
    vitalsAndLabs: text("vitals_and_labs"),
    ddxSnapshot: jsonb("ddx_snapshot"),
    selectedDiagnoses: jsonb("selected_diagnoses")
      .$type<string[]>()
      .notNull()
      .default([]),
    // 탭 2: 내과 · 외과 통합 플랜 및 약물 처방 내역
    medicalPlan: jsonb("medical_plan"),
    surgicalPlan: jsonb("surgical_plan"),
    // 탭 3: 마취 · 진통 · 응급 계산 스냅샷
    anesthesiaPlan: jsonb("anesthesia_plan"),
    // Notion 저장 완료 링크
    notionPageUrl: text("notion_page_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("clinical_encounters_patient_id_idx").on(t.patientId),
    index("clinical_encounters_created_by_idx").on(t.createdBy),
  ],
);

// =============================================================================
// 4. 정형 약물 마스터 테이블 (Plumb's + BSAVA 3rd Ed. — 결정론적 계산 전용)
// =============================================================================
export const clinicalFormularyDrugs = pgTable(
  "clinical_formulary_drugs",
  {
    id: text("id").primaryKey(),
    genericNameEn: text("generic_name_en").notNull(),
    nameKo: text("name_ko").notNull(),
    // anesthesia | internal | surgery | emergency
    domain: text("domain").notNull(),
    category: text("category").notNull(),
    drugClass: text("drug_class").notNull(),
    // PLUMBS | BSAVA_3RD
    sourceBook: text("source_book").notNull(),
    sourceRef: text("source_ref").notNull(),
    concentrations: jsonb("concentrations").notNull(),
    speciesDosages: jsonb("species_dosages").notNull(),
    contraindicationFlags: jsonb("contraindication_flags")
      .$type<PatientRiskFlag[]>()
      .notNull()
      .default([]),
    antagonistId: text("antagonist_id"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("clinical_formulary_domain_idx").on(t.domain)],
);

// =============================================================================
// 5. 영문 원서 우선순위 벡터 지식 테이블 (Neon pgvector)
// 우선순위 규칙: 내과 Ettinger(rank=1) > Nelson(rank=2), 외과 Tobias(rank=1) > Fossum(rank=2)
// =============================================================================
export const clinicalTextbookChunks = pgTable(
  "clinical_textbook_chunks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // internal | surgery | pharmacology | anesthesia
    clinicalDomain: text("clinical_domain").notNull(),
    bookCode: text("book_code").$type<TextbookCode>().notNull(),
    bookTitle: text("book_title").notNull(),
    // 1 = 최우선 기준서(Ettinger, Tobias, Plumb's, BSAVA), 2 = 보조 기준서(Nelson, Fossum)
    priorityRank: integer("priority_rank").notNull().default(1),
    chapterTitle: text("chapter_title"),
    sectionTitle: text("section_title"),
    diseaseTags: jsonb("disease_tags").$type<string[]>().notNull().default([]),
    pageStart: integer("page_start"),
    pageEnd: integer("page_end"),
    contentEn: text("content_en").notNull(),
    embedding: vector("embedding", { dimensions: 768 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("clinical_textbook_domain_rank_idx").on(
      t.clinicalDomain,
      t.priorityRank,
    ),
  ],
);

export type ClinicalAccessUser = typeof clinicalAccessUsers.$inferSelect;
export type ClinicalPatient = typeof clinicalPatients.$inferSelect;
export type NewClinicalPatient = typeof clinicalPatients.$inferInsert;
export type ClinicalEncounter = typeof clinicalEncounters.$inferSelect;
export type ClinicalFormularyDrug = typeof clinicalFormularyDrugs.$inferSelect;
export type ClinicalTextbookChunk = typeof clinicalTextbookChunks.$inferSelect;


// =============================================================================
// 6. 외부 동물병원 테넌트(BYOK: 병원별 Gemini · Notion · 선택 DB + 초대코드) 테이블
// =============================================================================
export const clinicalClinics = pgTable(
  "clinical_clinics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    ownerUserId: text("owner_user_id").notNull(),
    ownerEmail: text("owner_email").notNull(),
    // 소속 진료수의사가 입력해 같은 병원으로 합류하는 초대코드 (예: VET-7K3M9Q)
    inviteCode: text("invite_code").notNull().unique(),
    // AES-256-GCM 서버 암호화된 병원 전용 API 키
    geminiApiKeyEnc: text("gemini_api_key_enc").notNull(),
    notionApiKeyEnc: text("notion_api_key_enc").notNull(),
    notionDatabaseId: text("notion_database_id").notNull(),
    customDatabaseUrlEnc: text("custom_database_url_enc"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("clinical_clinics_owner_user_idx").on(t.ownerUserId),
    index("clinical_clinics_invite_code_idx").on(t.inviteCode),
  ],
);

// =============================================================================
// 7. 원장 · 진료수의사 강제 온보딩 프로필 & 중앙 Google Drive 차트 백업 동의 기록
// =============================================================================
export const clinicalMemberProfiles = pgTable(
  "clinical_member_profiles",
  {
    userId: text("user_id").primaryKey(),
    email: text("email").notNull(),
    doctorName: text("doctor_name").notNull(),
    // director(대표원장 - 키 등록자) | associate(소속 진료수의사 - 초대코드 합류자)
    role: text("role").$type<"director" | "associate">().notNull(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinicalClinics.id, { onDelete: "cascade" }),
    // 필수 동의: 저장되는 전체 환자 차트 사본의 중앙 Google Drive 백업 동의 (1 = 동의)
    consentedToCentralArchive: integer("consented_to_central_archive")
      .notNull()
      .default(1),
    consentedAt: timestamp("consented_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("clinical_member_clinic_idx").on(t.clinicId),
    index("clinical_member_email_idx").on(t.email),
  ],
);

export type ClinicalClinic = typeof clinicalClinics.$inferSelect;
export type ClinicalMemberProfile = typeof clinicalMemberProfiles.$inferSelect;
