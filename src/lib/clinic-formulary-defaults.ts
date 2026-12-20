// =============================================================================
// 원내 구비 약품 · 보조제 기본 규격 정의 및 실시간 커스텀 오버라이드 스토어
// - 추후 원장님이 병원 약장 목록(주사 농도·정제 mg·오메가3 캡슐 함량 등)을 주시면
//   아래 CLINIC_STOCK_ITEMS의 defaultValue만 바꾸거나, 화면 상단 [⚙️ 원내 규격 설정]에서
//   즉시 수정·저장(localStorage 영구 보관)할 수 있도록 단일 소스로 관리합니다.
// =============================================================================

import { useSyncExternalStore } from "react";

export type ClinicStockCategory =
  | "emergency_seizure"
  | "syringe_cri"
  | "cardiac_internal"
  | "analgesia_gi";

export interface ClinicStockOption {
  value: number;
  label: string;
}

export interface ClinicStockItemDef {
  id: string;
  category: ClinicStockCategory;
  nameKo: string;
  nameEn: string;
  unit: string; // 예: "mg/mL", "U/mL", "mEq/mL", "mg/정", "µg/정", "mg/캡슐"
  defaultValue: number;
  presets: readonly ClinicStockOption[];
  note?: string;
}

export const CLINIC_STOCK_CATEGORY_LABELS: Record<ClinicStockCategory, string> =
  {
    emergency_seizure: "🚨 응급 · 발작 주사제",
    syringe_cri: "💉 시린지 펌프 특수 CRI · 전해질 원액",
    cardiac_internal: "❤️ 심장 · 내과 경구약 & 보조제",
    analgesia_gi: "🛡️ 퇴원 진통제 · 위장관 보호제",
  };

export const CLINIC_STOCK_ITEMS: readonly ClinicStockItemDef[] = [
  // ---------------------------------------------------------------------------
  // 1. 응급 · 발작 주사제
  // ---------------------------------------------------------------------------
  {
    id: "midazolam_inj",
    category: "emergency_seizure",
    nameKo: "미다졸람 주사액",
    nameEn: "Midazolam Inj.",
    unit: "mg/mL",
    defaultValue: 5,
    presets: [
      { value: 5, label: "5 mg/mL (15mg/3mL · 5mg/1mL)" },
      { value: 1, label: "1 mg/mL (5mg/5mL)" },
    ],
    note: "정맥(IV)·근육(IM)·비강(IN) 및 항경련 CRI 겸용, 차광 보관",
  },
  {
    id: "diazepam_inj",
    category: "emergency_seizure",
    nameKo: "디아제팜 주사액",
    nameEn: "Diazepam Inj.",
    unit: "mg/mL",
    defaultValue: 5,
    presets: [{ value: 5, label: "5 mg/mL (10mg/2mL 앰플 표준)" }],
    note: "정맥(IV) 또는 직장(PR) 투여 전용 (근육주사 흡수 불량)",
  },
  {
    id: "levetiracetam_inj",
    category: "emergency_seizure",
    nameKo: "레베티라세탐(케프라) 주사액",
    nameEn: "Levetiracetam Inj.",
    unit: "mg/mL",
    defaultValue: 100,
    presets: [{ value: 100, label: "100 mg/mL (500mg/5mL 바이알)" }],
    note: "간질환·노령견·고양이에서도 심폐 억제 없이 안전한 2차 항경련제",
  },
  {
    id: "phenobarbital_inj",
    category: "emergency_seizure",
    nameKo: "페노바르비탈 주사액",
    nameEn: "Phenobarbital Inj.",
    unit: "mg/mL",
    defaultValue: 100,
    presets: [
      { value: 100, label: "100 mg/mL (국내 표준 100mg/1mL)" },
      { value: 65, label: "65 mg/mL" },
      { value: 130, label: "130 mg/mL" },
    ],
    note: "주입 속도 ≤ 1 mg/kg/min 준수 (급속 투여 시 호흡·혈압 저하)",
  },
  {
    id: "propofol_inj",
    category: "emergency_seizure",
    nameKo: "프로포폴 1% 주사액",
    nameEn: "Propofol 1% Inj.",
    unit: "mg/mL",
    defaultValue: 10,
    presets: [
      { value: 10, label: "10 mg/mL (1% 표준)" },
      { value: 20, label: "20 mg/mL (2%)" },
    ],
    note: "난치성 경련 CRI 시 기도 삽관 및 산소 공급 필수",
  },
  {
    id: "ketamine_inj",
    category: "emergency_seizure",
    nameKo: "케타민 주사액",
    nameEn: "Ketamine Inj.",
    unit: "mg/mL",
    defaultValue: 50,
    presets: [
      { value: 50, label: "50 mg/mL (국내 5% 표준)" },
      { value: 100, label: "100 mg/mL (10% 원서 표기)" },
    ],
    note: "지속 발작 30분 이상 경과 시 NMDA 수용체 차단 항경련 CRI 겸용",
  },
  {
    id: "dextrose_50_inj",
    category: "emergency_seizure",
    nameKo: "고농도 포도당 주사액 (%)",
    nameEn: "Hypertonic Dextrose (%)",
    unit: "%",
    defaultValue: 50,
    presets: [
      { value: 50, label: "50% 포도당 (0.5 g/mL)" },
      { value: 20, label: "20% 포도당 (0.2 g/mL)" },
    ],
    note: "말초정맥 투여 시 정맥염 방지를 위해 생리식염수로 1:3(약 12.5%) 희석 투여",
  },
  {
    id: "ca_gluconate_inj",
    category: "emergency_seizure",
    nameKo: "글루콘산칼슘 10% 주사액",
    nameEn: "Calcium Gluconate 10%",
    unit: "mg/mL",
    defaultValue: 100,
    presets: [{ value: 100, label: "100 mg/mL (10% · 2g/20mL)" }],
    note: "저칼슘 테타니·고칼륨혈증 심근 보호용 (10~20분 완속 IV, 서맥 시 중단)",
  },

  // ---------------------------------------------------------------------------
  // 2. 시린지 펌프 특수 CRI · 전해질 원액
  // ---------------------------------------------------------------------------
  {
    id: "dobutamine_inj",
    category: "syringe_cri",
    nameKo: "도부타민 주사액",
    nameEn: "Dobutamine Inj.",
    unit: "mg/mL",
    defaultValue: 50,
    presets: [
      { value: 50, label: "50 mg/mL (250mg/5mL 앰플)" },
      { value: 12.5, label: "12.5 mg/mL (250mg/20mL 바이알)" },
      { value: 5, label: "5 mg/mL (프리믹스/희석액)" },
    ],
    note: "심원성 쇼크·폐수종 저박출 강심제 (고양이 >5 µg/kg/min 경련 주의)",
  },
  {
    id: "norepinephrine_inj",
    category: "syringe_cri",
    nameKo: "노르에피네프린 주사액",
    nameEn: "Norepinephrine Inj.",
    unit: "mg/mL",
    defaultValue: 1,
    presets: [
      { value: 1, label: "1 mg/mL (4mg/4mL · 20mg/20mL 표준)" },
      { value: 2, label: "2 mg/mL" },
    ],
    note: "산화 방지 위해 5% 포도당(D5W) 희석 권장, 차광 및 혈관 외 유출 주의",
  },
  {
    id: "epinephrine_inj",
    category: "syringe_cri",
    nameKo: "에피네프린 주사액 (1:1,000)",
    nameEn: "Epinephrine Inj.",
    unit: "mg/mL",
    defaultValue: 1,
    presets: [
      { value: 1, label: "1 mg/mL (1:1,000 표준 1mg/1mL)" },
      { value: 0.1, label: "0.1 mg/mL (1:10,000 희석액)" },
    ],
    note: "아나필락시스 쇼크 · CPR 소생(ROSC) 직후 저혈압 CRI",
  },
  {
    id: "dopamine_inj",
    category: "syringe_cri",
    nameKo: "도파민 주사액",
    nameEn: "Dopamine Inj.",
    unit: "mg/mL",
    defaultValue: 40,
    presets: [
      { value: 40, label: "40 mg/mL (200mg/5mL 앰플)" },
      { value: 16, label: "16 mg/mL (80mg/5mL)" },
      { value: 1.6, label: "1.6 mg/mL (프리믹스)" },
    ],
    note: "용량 구간별 도파민·β1 강심·α1 혈관수축 작용",
  },
  {
    id: "vasopressin_inj",
    category: "syringe_cri",
    nameKo: "바소프레신 주사액",
    nameEn: "Vasopressin Inj.",
    unit: "U/mL",
    defaultValue: 20,
    presets: [{ value: 20, label: "20 U/mL (20 IU/1mL 앰플 표준)" }],
    note: "카테콜아민 불응성 혈관확장·패혈성 쇼크 2차 승압제 (mU/kg/min 단위)",
  },
  {
    id: "nitroprusside_inj",
    category: "syringe_cri",
    nameKo: "니트로프루시드 주사액",
    nameEn: "Sodium Nitroprusside",
    unit: "mg/mL",
    defaultValue: 25,
    presets: [
      { value: 25, label: "25 mg/mL (50mg/2mL 재구성 원액)" },
      { value: 10, label: "10 mg/mL (50mg/5mL)" },
    ],
    note: "급성 심원성 폐수종 강력 후부하 감소제 (5% 포도당 희석 & 철저한 은박 차광 필수!)",
  },
  {
    id: "furosemide_inj",
    category: "syringe_cri",
    nameKo: "푸로세미드(라식스) 주사액",
    nameEn: "Furosemide Inj.",
    unit: "mg/mL",
    defaultValue: 10,
    presets: [
      { value: 10, label: "10 mg/mL (국내 인체용 라식스 20mg/2mL)" },
      { value: 50, label: "50 mg/mL (해외 수의용 Salix 5%)" },
    ],
    note: "국내 10mg/mL vs 원서 50mg/mL 5배 농도 차이 주의! 차광 필수",
  },
  {
    id: "regular_insulin_inj",
    category: "syringe_cri",
    nameKo: "속효성 인슐린 (휴물린R / 노보린R)",
    nameEn: "Regular Insulin",
    unit: "U/mL",
    defaultValue: 100,
    presets: [{ value: 100, label: "100 U/mL (U-100 표준 바이알)" }],
    note: "DKA 인슐린 CRI 및 고칼륨혈증 응급 교정 전용",
  },
  {
    id: "lidocaine_inj",
    category: "syringe_cri",
    nameKo: "리도카인 2% (무에피네프린)",
    nameEn: "Lidocaine 2% (Plain)",
    unit: "mg/mL",
    defaultValue: 20,
    presets: [
      { value: 20, label: "20 mg/mL (2% 무에피네프린 표준)" },
      { value: 10, label: "10 mg/mL (1%)" },
    ],
    note: "GDV·비장종양 심실성 빈맥(VT) 응급 볼루스 및 CRI (고양이 금기!)",
  },
  {
    id: "kcl_inj",
    category: "syringe_cri",
    nameKo: "염화칼륨(KCl) 농축 주사액",
    nameEn: "Potassium Chloride (KCl)",
    unit: "mEq/mL",
    defaultValue: 2,
    presets: [{ value: 2, label: "2 mEq/mL (40mEq/20mL 국내 표준)" }],
    note: "원액 직접 IV 절대 금지! 시간당 주입 속도 Kmax ≤ 0.5 mEq/kg/hr 엄수",
  },
  {
    id: "nahco3_inj",
    category: "syringe_cri",
    nameKo: "중탄산나트륨 8.4% (비본)",
    nameEn: "Sodium Bicarbonate 8.4%",
    unit: "mEq/mL",
    defaultValue: 1,
    presets: [{ value: 1, label: "1 mEq/mL (8.4% · 20mEq/20mL 표준)" }],
    note: "칼슘 함유 수액(LRS/하트만) 및 카테콜아민과 동일 라인 혼합 침전·불활성화 금기",
  },
  {
    id: "dexmedetomidine_inj",
    category: "syringe_cri",
    nameKo: "덱스메데토미딘 주사액",
    nameEn: "Dexmedetomidine Inj.",
    unit: "mg/mL",
    defaultValue: 0.5,
    presets: [
      { value: 0.5, label: "0.5 mg/mL (500 µg/mL 덱스도미토 표준)" },
      { value: 0.1, label: "0.1 mg/mL (100 µg/mL 소형견용)" },
    ],
    note: "ICU 마이크로 진정·진통 CRI (0.5~2 µg/kg/hr = 0.0005~0.002 mg/kg/hr)",
  },
  {
    id: "esmolol_inj",
    category: "syringe_cri",
    nameKo: "에스몰롤 주사액",
    nameEn: "Esmolol HCl Inj.",
    unit: "mg/mL",
    defaultValue: 10,
    presets: [{ value: 10, label: "10 mg/mL (100mg/10mL 바이알 표준)" }],
    note: "초단시간 베타-1 차단제 (급성 상심실성/심실성 빈맥 CRI)",
  },
  {
    id: "famotidine_inj",
    category: "syringe_cri",
    nameKo: "파모티딘 주사액",
    nameEn: "Famotidine Inj.",
    unit: "mg/mL",
    defaultValue: 10,
    presets: [{ value: 10, label: "10 mg/mL (20mg/2mL 앰플 표준)" }],
    note: "중증 상부위장관 출혈 시 1 mg/kg 볼루스 후 8 mg/kg/day CRI (Ettinger Table 77.1)",
  },
  {
    id: "digoxin_tab",
    category: "cardiac_internal",
    nameKo: "디곡신 정제 (심방세동 AF 전용)",
    nameEn: "Digoxin Tab.",
    unit: "mg/정",
    defaultValue: 0.25,
    presets: [
      { value: 0.25, label: "0.25 mg (표준 정제)" },
      { value: 0.125, label: "0.125 mg" },
    ],
    note: "치료역이 매우 좁아 제지방 체중 BSA(0.22 mg/m²) 및 1회 최대 0.25mg 상한 엄수",
  },

  // ---------------------------------------------------------------------------
  // 3. 심장 · 내과 경구약 & 핵심 보조제
  // ---------------------------------------------------------------------------
  {
    id: "pimobendan_tab",
    category: "cardiac_internal",
    nameKo: "피모벤단 정제/캡슐",
    nameEn: "Pimobendan Tab.",
    unit: "mg/정",
    defaultValue: 2.5,
    presets: [
      { value: 1.25, label: "1.25 mg" },
      { value: 2.5, label: "2.5 mg" },
      { value: 5, label: "5 mg" },
      { value: 10, label: "10 mg" },
    ],
    note: "식전 약 1시간 공복 투여 권장 (음식물과 동시 섭취 시 흡수율 저하)",
  },
  {
    id: "furosemide_tab",
    category: "cardiac_internal",
    nameKo: "푸로세미드 경구 정제",
    nameEn: "Furosemide Tab.",
    unit: "mg/정",
    defaultValue: 40,
    presets: [
      { value: 40, label: "40 mg (라식스 정 표준)" },
      { value: 20, label: "20 mg" },
      { value: 10, label: "10 mg" },
    ],
  },
  {
    id: "torsemide_tab",
    category: "cardiac_internal",
    nameKo: "토르세미드 경구 정제",
    nameEn: "Torsemide Tab.",
    unit: "mg/정",
    defaultValue: 2.5,
    presets: [
      { value: 2, label: "2 mg (업카디)" },
      { value: 2.5, label: "2.5 mg (토렘/인체용)" },
      { value: 5, label: "5 mg" },
      { value: 10, label: "10 mg" },
    ],
    note: "푸로세미드 중단 후 일일 총량의 1/10 ~ 1/12로 대체 (중복 투여 절대 금지)",
  },
  {
    id: "benazepril_tab",
    category: "cardiac_internal",
    nameKo: "베나제프릴(ACEi) 정제",
    nameEn: "Benazepril Tab.",
    unit: "mg/정",
    defaultValue: 5,
    presets: [
      { value: 2.5, label: "2.5 mg" },
      { value: 5, label: "5 mg (포르테코/시바센)" },
      { value: 10, label: "10 mg" },
      { value: 20, label: "20 mg" },
    ],
  },
  {
    id: "spironolactone_tab",
    category: "cardiac_internal",
    nameKo: "스피로노락톤 정제",
    nameEn: "Spironolactone Tab.",
    unit: "mg/정",
    defaultValue: 25,
    presets: [
      { value: 10, label: "10 mg" },
      { value: 25, label: "25 mg (알닥톤 표준)" },
      { value: 50, label: "50 mg" },
    ],
  },
  {
    id: "sildenafil_tab",
    category: "cardiac_internal",
    nameKo: "실데나필 정제",
    nameEn: "Sildenafil Tab.",
    unit: "mg/정",
    defaultValue: 20,
    presets: [
      { value: 20, label: "20 mg (폐고혈압용 표준)" },
      { value: 50, label: "50 mg" },
      { value: 100, label: "100 mg" },
    ],
  },
  {
    id: "clopidogrel_tab",
    category: "cardiac_internal",
    nameKo: "클로피도그렐 정제",
    nameEn: "Clopidogrel Tab.",
    unit: "mg/정",
    defaultValue: 75,
    presets: [{ value: 75, label: "75 mg (고양이 1/4정 = 18.75mg 표준)" }],
    note: "쓴맛이 매우 강해 고양이 투여 시 빈 공캡슐에 넣어 급여 권장",
  },
  {
    id: "same_tab",
    category: "cardiac_internal",
    nameKo: "SAMe 간 보조제 (장용정)",
    nameEn: "SAMe Enteric Tab.",
    unit: "mg/정",
    defaultValue: 90,
    presets: [
      { value: 90, label: "90 mg (소형견·고양이용)" },
      { value: 200, label: "200 mg" },
      { value: 225, label: "225 mg (중형견용)" },
      { value: 425, label: "425 mg (대형견용)" },
    ],
    note: "장용 코팅 손상 방지를 위해 분할·분쇄 절대 금지, 공복 투여!",
  },
  {
    id: "udca_tab",
    category: "cardiac_internal",
    nameKo: "UDCA(우루사) 정제",
    nameEn: "Ursodiol (UDCA) Tab.",
    unit: "mg/정",
    defaultValue: 100,
    presets: [
      { value: 100, label: "100 mg (우루사 100mg 표준)" },
      { value: 200, label: "200 mg" },
      { value: 300, label: "300 mg" },
    ],
    note: "초음파상 총담관 완전 폐색(EHBO) 배제 후 식사와 함께 투여",
  },
  {
    id: "omega3_epa_dha_cap",
    category: "cardiac_internal",
    nameKo: "원내 오메가-3 캡슐 (EPA+DHA 합산량)",
    nameEn: "Omega-3 (Combined EPA+DHA)",
    unit: "mg/캡슐",
    defaultValue: 300,
    presets: [
      { value: 300, label: "300 mg (표준 EPA 180 + DHA 120)" },
      { value: 500, label: "500 mg (고농축 소형 캡슐)" },
      { value: 750, label: "750 mg (고농축 중대형 캡슐)" },
      { value: 1000, label: "1,000 mg (초고농축 EPA+DHA)" },
    ],
    note: "어유 총량이 아닌 뒷면 성분표의 'EPA + DHA 합산 mg'을 입력해 두세요.",
  },
  {
    id: "cobalamin_inj",
    category: "cardiac_internal",
    nameKo: "시아노코발라민(비타민 B12) 주사액",
    nameEn: "Cyanocobalamin Inj.",
    unit: "µg/mL",
    defaultValue: 1000,
    presets: [{ value: 1000, label: "1,000 µg/mL (1 mg/mL 표준 앰플)" }],
  },

  // ---------------------------------------------------------------------------
  // 4. 외과·내과 퇴원 진통제 & 위장관 보호제
  // ---------------------------------------------------------------------------
  {
    id: "carprofen_tab",
    category: "analgesia_gi",
    nameKo: "카프로펜(리마딜) 경구정",
    nameEn: "Carprofen Tab.",
    unit: "mg/정",
    defaultValue: 25,
    presets: [
      { value: 25, label: "25 mg" },
      { value: 75, label: "75 mg" },
      { value: 100, label: "100 mg" },
    ],
  },
  {
    id: "firocoxib_tab",
    category: "analgesia_gi",
    nameKo: "피로콕시브(프레비콕스) 정제",
    nameEn: "Firocoxib Tab.",
    unit: "mg/정",
    defaultValue: 57,
    presets: [
      { value: 57, label: "57 mg" },
      { value: 227, label: "227 mg" },
    ],
  },
  {
    id: "meloxicam_po",
    category: "analgesia_gi",
    nameKo: "멜록시캄 경구 현탁액",
    nameEn: "Meloxicam Oral Susp.",
    unit: "mg/mL",
    defaultValue: 1.5,
    presets: [
      { value: 1.5, label: "1.5 mg/mL (개용 메타캄 현탁액)" },
      { value: 0.5, label: "0.5 mg/mL (고양이·소형견용)" },
    ],
  },
  {
    id: "robenacoxib_tab",
    category: "analgesia_gi",
    nameKo: "로베나콕시브(온시올) 정제",
    nameEn: "Robenacoxib Tab.",
    unit: "mg/정",
    defaultValue: 6,
    presets: [
      { value: 6, label: "6 mg (고양이 전용 정제)" },
      { value: 5, label: "5 mg (개용)" },
      { value: 10, label: "10 mg (개용)" },
      { value: 20, label: "20 mg (개용)" },
    ],
  },
  {
    id: "grapiprant_tab",
    category: "analgesia_gi",
    nameKo: "그라피프란트(갤리프란트) 정제",
    nameEn: "Grapiprant Tab.",
    unit: "mg/정",
    defaultValue: 20,
    presets: [
      { value: 20, label: "20 mg" },
      { value: 60, label: "60 mg" },
      { value: 100, label: "100 mg" },
    ],
  },
  {
    id: "gabapentin_cap",
    category: "analgesia_gi",
    nameKo: "가바펜틴 캡슐/정제",
    nameEn: "Gabapentin Cap.",
    unit: "mg/캡슐",
    defaultValue: 100,
    presets: [
      { value: 100, label: "100 mg 캡슐" },
      { value: 300, label: "300 mg 캡슐" },
    ],
    note: "인체용 시럽 제제 사용 시 자일리톨(개 독성!) 함유 여부를 반드시 확인하세요.",
  },
  {
    id: "amantadine_tab",
    category: "analgesia_gi",
    nameKo: "아만타딘 정제/캡슐",
    nameEn: "Amantadine Tab.",
    unit: "mg/정",
    defaultValue: 100,
    presets: [{ value: 100, label: "100 mg" }],
  },
  {
    id: "misoprostol_tab",
    category: "analgesia_gi",
    nameKo: "미소프로스톨(싸이토텍) 정제",
    nameEn: "Misoprostol Tab.",
    unit: "µg/정",
    defaultValue: 200,
    presets: [
      { value: 200, label: "200 µg (= 0.2 mg 표준 정제)" },
      { value: 100, label: "100 µg (= 0.1 mg)" },
    ],
    note: "단위가 mg이 아닌 µg(마이크로그램)입니다! 임신 환축 투여 및 임산부 조제 접촉 절대 금지",
  },
  {
    id: "omeprazole_cap",
    category: "analgesia_gi",
    nameKo: "오메프라졸 / 에스오메프라졸",
    nameEn: "Omeprazole / Esomeprazole",
    unit: "mg/캡슐",
    defaultValue: 20,
    presets: [
      { value: 10, label: "10 mg" },
      { value: 20, label: "20 mg (표준)" },
      { value: 40, label: "40 mg" },
    ],
    note: "개·고양이는 q12h(하루 2회, 식전 30~60분) 투여가 표준입니다 (Ettinger 9판).",
  },
  {
    id: "famotidine_tab",
    category: "analgesia_gi",
    nameKo: "파모티딘(가스터) 정제",
    nameEn: "Famotidine Tab.",
    unit: "mg/정",
    defaultValue: 20,
    presets: [
      { value: 20, label: "20 mg (표준)" },
      { value: 10, label: "10 mg" },
    ],
  },
  {
    id: "sucralfate_tab",
    category: "analgesia_gi",
    nameKo: "수크랄페이트 정제/현탁포",
    nameEn: "Sucralfate Tab./Packet",
    unit: "mg/단위",
    defaultValue: 1000,
    presets: [
      { value: 1000, label: "1,000 mg (= 1 g 정제/포 표준)" },
      { value: 500, label: "500 mg (= 0.5 g)" },
    ],
    note: "물에 녹여 현탁액(Slurry)으로 급여하며, 다른 경구약과 1~2시간 간격을 띄우세요.",
  },
  {
    id: "maropitant_inj",
    category: "analgesia_gi",
    nameKo: "마로피탄트(세레니아) 주사액",
    nameEn: "Maropitant Inj.",
    unit: "mg/mL",
    defaultValue: 10,
    presets: [{ value: 10, label: "10 mg/mL (세레니아 주사 표준)" }],
  },
  {
    id: "maropitant_tab",
    category: "analgesia_gi",
    nameKo: "마로피탄트(세레니아) 정제",
    nameEn: "Maropitant Tab.",
    unit: "mg/정",
    defaultValue: 16,
    presets: [
      { value: 16, label: "16 mg" },
      { value: 24, label: "24 mg" },
      { value: 60, label: "60 mg" },
      { value: 160, label: "160 mg" },
    ],
  },
  {
    id: "metoclopramide_inj",
    category: "analgesia_gi",
    nameKo: "메토클로프라미드(맥페란) 주사/정제",
    nameEn: "Metoclopramide",
    unit: "mg/단위",
    defaultValue: 5,
    presets: [
      { value: 5, label: "5 mg/mL (10mg/2mL 앰플) 또는 5 mg/정" },
    ],
    note: "투여 전 기계적 위장관 폐색(이물·장중첩)을 반드시 배제하세요.",
  },
] as const;

export type ClinicStockMap = Record<string, number>;

const STORAGE_KEY = "vet_clinic_stock_overrides_v1";

export const DEFAULT_CLINIC_STOCK_MAP: ClinicStockMap = Object.freeze(
  CLINIC_STOCK_ITEMS.reduce<ClinicStockMap>((acc, item) => {
    acc[item.id] = item.defaultValue;
    return acc;
  }, {}),
);

let cachedRawJson: string | null = null;
let cachedMergedMap: ClinicStockMap = DEFAULT_CLINIC_STOCK_MAP;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function readOverridesFromStorage(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return {};

    const valid: Record<string, number> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (
        key in DEFAULT_CLINIC_STOCK_MAP &&
        typeof val === "number" &&
        Number.isFinite(val) &&
        val > 0
      ) {
        valid[key] = val;
      }
    }
    return valid;
  } catch {
    return {};
  }
}

function getClientSnapshot(): ClinicStockMap {
  if (typeof window === "undefined") return DEFAULT_CLINIC_STOCK_MAP;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRawJson) {
      return cachedMergedMap;
    }
    cachedRawJson = raw;
    const overrides = readOverridesFromStorage();
    cachedMergedMap = {
      ...DEFAULT_CLINIC_STOCK_MAP,
      ...overrides,
    };
    return cachedMergedMap;
  } catch {
    return DEFAULT_CLINIC_STOCK_MAP;
  }
}

function getServerSnapshot(): ClinicStockMap {
  return DEFAULT_CLINIC_STOCK_MAP;
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  if (typeof window !== "undefined") {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) callback();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(callback);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => {
    listeners.delete(callback);
  };
}

/**
 * 현재 원내 구비 약품 규격 맵을 실시간으로 구독합니다. (SSR 하이드레이션 안전)
 */
export function useClinicStock(): ClinicStockMap {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}

/**
 * 특정 약품의 원내 구비 규격(농도 또는 정제 함량)을 저장하고 전 탭에 즉시 반영합니다.
 */
export function setClinicStockOverride(itemId: string, nextValue: number): boolean {
  if (
    typeof window === "undefined" ||
    !(itemId in DEFAULT_CLINIC_STOCK_MAP) ||
    !Number.isFinite(nextValue) ||
    nextValue <= 0
  ) {
    return false;
  }
  try {
    const current = readOverridesFromStorage();
    if (nextValue === DEFAULT_CLINIC_STOCK_MAP[itemId]) {
      delete current[itemId];
    } else {
      current[itemId] = Math.round(nextValue * 10000) / 10000;
    }
    const serialized = JSON.stringify(current);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRawJson = serialized;
    cachedMergedMap = {
      ...DEFAULT_CLINIC_STOCK_MAP,
      ...current,
    };
    notifyListeners();
    return true;
  } catch {
    return false;
  }
}

/**
 * 변경된 모든 원내 구비 규격을 초기 표준 기본값으로 되돌립니다.
 */
export function resetAllClinicStockOverrides(): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    cachedRawJson = null;
    cachedMergedMap = DEFAULT_CLINIC_STOCK_MAP;
    notifyListeners();
    return true;
  } catch {
    return false;
  }
}

/**
 * 현재 수정된 원내 규격 항목 개수를 계산합니다.
 */
export function countCustomStockOverrides(stock: ClinicStockMap): number {
  let count = 0;
  for (const item of CLINIC_STOCK_ITEMS) {
    if (stock[item.id] !== item.defaultValue) {
      count += 1;
    }
  }
  return count;
}
