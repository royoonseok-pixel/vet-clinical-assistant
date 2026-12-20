// =============================================================================
// 반려동물 통합 임상 보조 시스템 공통 도메인 타입 정의
// =============================================================================

export type Species = "dog" | "cat";

export type SexNeuter = "CM" | "SF" | "IM" | "IF";

export type ClinicalTabId =
  | "ddx"
  | "treatment"
  | "analgesia"
  | "cri"
  | "transfusion"
  | "anesthesia";

/**
 * 환자 기저질환 및 품종·생리적 위험 플래그
 * 탭 1(DDx), 탭 2(내·외과 약물 금기), 탭 3(BSAVA 마취 주의) 전 영역에 자동 연동됩니다.
 */
export type PatientRiskFlag =
  | "heart_disease"      // 심잡음 · 심장병 (MMVD / HCM 등)
  | "renal_disease"      // 신장수치 상승 · 만성/급성 신부전 (IRIS CKD / AKI)
  | "hepatic_disease"    // 간수치 상승 · 간기능 저하
  | "shock_dehydration"  // 쇼크 · 중증 탈수 · 저혈압
  | "brachycephalic"     // 단두종 기도 폐색 위험
  | "mdr1_breed"         // MDR1 유전자 변이 주의 품종 (콜리, 셸티 등)
  | "pregnant_lactating" // 임신 · 수유 · 제왕절개
  | "icp_neuro";         // 두개내압(ICP) 상승 · 경련 병력

export interface RiskFlagMeta {
  id: PatientRiskFlag;
  label: string;
  shortLabel: string;
  clinicalWarning: string;
}

export const PATIENT_RISK_FLAGS: readonly RiskFlagMeta[] = [
  {
    id: "heart_disease",
    label: "심잡음 · 심장질환",
    shortLabel: "심장병",
    clinicalWarning:
      "알파-2 작용제(덱스메데토미딘) 및 과도한 수액 부하 주의. 심혈관 안정형 유도 프로토콜(펜타닐·알팍살론/에토미데이트)을 우선 검토하세요.",
  },
  {
    id: "renal_disease",
    label: "신장수치 상승 · 신부전",
    shortLabel: "신부전",
    clinicalWarning:
      "NSAIDs(멜록시캄·로베나콕시브 등) 및 신독성 약물 투여 금기/주의. 마취 중 평균동맥압(MAP ≥ 65~70 mmHg) 및 신장 관류 유지가 필수입니다.",
  },
  {
    id: "hepatic_disease",
    label: "간수치 상승 · 간질환",
    shortLabel: "간질환",
    clinicalWarning:
      "간 대사 의존도가 높은 진정제(아세프로마진·디아제팜 등) 작용 연장 주의. 가역성 약물이나 간외 대사 약물(프로포폴·레미펜타닐 등)을 고려하세요.",
  },
  {
    id: "shock_dehydration",
    label: "쇼크 · 중증 탈수",
    shortLabel: "쇼크/탈수",
    clinicalWarning:
      "즉시 전신마취 진입 주의(Tobias 외과 원칙): 응급 지혈 목적이 아니라면 수액·전해질 교정으로 순환 혈류량을 먼저 회복시킨 뒤 마취하세요.",
  },
  {
    id: "brachycephalic",
    label: "단두종 (기도 주의)",
    shortLabel: "단두종",
    clinicalWarning:
      "마취 유도 전 충분한 전산소화(3~5분) 필수. 과진정으로 인한 상부기도 폐색을 주의하고 완전히 각성된 후 발관하세요.",
  },
  {
    id: "mdr1_breed",
    label: "MDR1 변이 주의 품종",
    shortLabel: "MDR1 주의",
    clinicalWarning:
      "아세프로마진·부토르파놀·로페라마이드·마크로라이드계 구충제 등 P-당단백질 기질 약물의 중추신경 억제 강화 주의(용량 25~50% 감량 검토).",
  },
  {
    id: "pregnant_lactating",
    label: "임신 · 수유 중",
    shortLabel: "임신/수유",
    clinicalWarning:
      "태반 통과 약물(알파-2 작용제·케타민·NSAIDs·최기형성 항생제) 주의. 제왕절개 시 단시간 작용 유도제와 국소마취 병용을 권장합니다.",
  },
  {
    id: "icp_neuro",
    label: "두개내압 상승 · 경련",
    shortLabel: "뇌압/경련",
    clinicalWarning:
      "경정맥 압박·과탄산혈증·구토 유발 약물(덱스메데토미딘·모르핀 등) 주의. 아세프로마진은 발작 역치 저하 논란에 유의하세요.",
  },
] as const;

export const SEX_NEUTER_OPTIONS: readonly {
  value: SexNeuter;
  label: string;
  short: string;
}[] = [
  { value: "CM", label: "중성화 수컷 (CM)", short: "CM" },
  { value: "SF", label: "중성화 암컷 (SF)", short: "SF" },
  { value: "IM", label: "미중성화 수컷 (IM)", short: "IM" },
  { value: "IF", label: "미중성화 암컷 (IF)", short: "IF" },
] as const;

/**
 * 영문 원서 우선순위 메타데이터
 * 내과: Ettinger(1순위) > Nelson(2순위)
 * 외과: Tobias(1순위) > Fossum(2순위)
 * 약물: Plumb's(1순위) / 마취: BSAVA(1순위)
 */
export type TextbookCode =
  | "ettinger"
  | "nelson"
  | "tobias"
  | "fossum"
  | "plumbs"
  | "bsava";

export interface ActivePatientProfile {
  id: string | null; // null이면 '⚡ 1초 응급 빠른 계산 모드' (미저장 임시 환자)
  isQuickEmergencyMode: boolean;
  chartNo: string;
  name: string;
  species: Species;
  breed: string;
  sexNeuter: SexNeuter;
  ageText: string;
  weightKg: number;
  bcs: number | null;
  riskFlags: PatientRiskFlag[];
  memo: string;
  selectedDiagnoses: string[];
}
