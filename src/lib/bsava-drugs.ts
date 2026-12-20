import type { PatientRiskFlag, Species } from "./clinical-types";

export type AnalgesiaSubgroup = "opioid" | "nsaid" | "local";
export type AnesthesiaStage = "pre" | "intra" | "post";
export type IntraAnesthesiaSubgroup =
  | "induction"
  | "emergency"
  | "respiratory"
  | "neuro";

export interface DrugConcentrationOption {
  value: number;
  label: string;
}

export interface SpeciesDrugDosage {
  minMgKg: number;
  maxMgKg: number;
  doseText: string;
  route: string;
  note: string;
}

export interface BsavaDrugItem {
  id: string;
  /** 'analgesia': 독립 진통·국소마취 탭 / 'anesthesia': 전마취·마취중·마취후 탭 */
  section: "analgesia" | "anesthesia";
  analgesiaGroup?: AnalgesiaSubgroup;
  anesthesiaStage?: AnesthesiaStage;
  intraGroup?: IntraAnesthesiaSubgroup;
  name: string;
  drugClass: string;
  concentrations: readonly DrugConcentrationOption[];
  antagonistId: string | null;
  antagonistName?: string;
  reversesLabel?: string;
  bsavaRef: string;
  /** 환자 위험 플래그와 일치할 때 🔴 주의/금기 경고를 띄울 플래그 */
  cautionFlags: readonly PatientRiskFlag[];
  /** 환자 위험 플래그와 일치할 때 🟢 우선 고려 추천 배지를 띄울 플래그 */
  recommendedForFlags?: readonly PatientRiskFlag[];
  species: Record<Species, SpeciesDrugDosage>;
}

export const ANALGESIA_GROUPS: readonly {
  id: "all" | AnalgesiaSubgroup;
  label: string;
  description: string;
}[] = [
  {
    id: "all",
    label: "전체 진통·국소마취",
    description:
      "내과 급·만성 통증(췌장염, 복막염, 추간판질환 등)과 외과 수술 전후 선제·다중 진통 약물 전체입니다.",
  },
  {
    id: "opioid",
    label: "💊 오피오이드 (전신 진통)",
    description:
      "내과 내장통·신경통 및 외과 선제·술후 중등도~중증 통증을 제어하는 핵심 주사용 오피오이드입니다. (BSAVA 10·13·14장)",
  },
  {
    id: "nsaid",
    label: "🩹 비스테로이드 소염진통제 (NSAIDs)",
    description:
      "염증성·근골격계·수술 후 통증을 12~24시간 조절합니다. 신부전·탈수·저혈압·스테로이드 병용 환축에는 금기입니다. (BSAVA 10장)",
  },
  {
    id: "local",
    label: "🛡️ 국소마취 최대 안전 한계",
    description:
      "치과·늑간·절개부·경막외 신경차단 시 전신 경련과 심장독성 예방을 위해 절대 초과하면 안 되는 누적 최대 부피(mL)입니다. (BSAVA 11장)",
  },
] as const;

export const ANESTHESIA_STAGES: readonly {
  id: AnesthesiaStage;
  stepBadge: string;
  label: string;
  description: string;
}[] = [
  {
    id: "pre",
    stepBadge: "1단계",
    label: "전마취 (진정 · 전처치)",
    description:
      "마취 유도 전 불안 완화, 정맥 카테터 장착 보조, 유도마취제 요구량 감량 및 서맥 제어를 위한 전마취 약물입니다. (BSAVA 13·17장)",
  },
  {
    id: "intra",
    stepBadge: "2단계",
    label: "마취중 (유도 · 유지 · 응급/CPR)",
    description:
      "기관삽관을 위한 정맥 유도·근이완제와 마취 유지 중 발생하는 저혈압·부정맥·심정지(CPR)·기관지경련·뇌압 상승 응급 약물입니다. (BSAVA 14·16·22·28·31장)",
  },
  {
    id: "post",
    stepBadge: "3단계",
    label: "마취후 (길항 · 역전 · 회복)",
    description:
      "수술·처치 종료 후 과진정, 호흡억제, 서맥, 신경근 차단 잔류 효과를 신속하고 안전하게 되돌리는 역전제입니다. (BSAVA 10·13·16·30장)",
  },
] as const;

export const INTRA_SUBGROUPS: readonly {
  id: "all" | IntraAnesthesiaSubgroup;
  label: string;
}[] = [
  { id: "all", label: "마취중 전체 (27종)" },
  { id: "induction", label: "😴 유도 · 유지 · 근이완 (8)" },
  { id: "emergency", label: "🚨 심혈관 · 저혈압 · CPR (8)" },
  { id: "respiratory", label: "🫁 기도부종 · 기관지확장 (4)" },
  { id: "neuro", label: "🧠 경련 · 두개내압(ICP) (7)" },
] as const;

// =============================================================================
// BSAVA 제3판 전 파트 통합 약물 마스터 (총 46종: 진통·국소마취 9종 + 마취 37종)
// =============================================================================
export const BSAVA_DRUGS: readonly BsavaDrugItem[] = [
  // ===========================================================================
  // [독립 탭: 진통 · 국소마취 (section: "analgesia")] - 9종
  // ===========================================================================
  {
    id: "morphine",
    section: "analgesia",
    analgesiaGroup: "opioid",
    name: "Morphine (모르핀)",
    drugClass: "완전 뮤-작용 오피오이드 진통제",
    concentrations: [
      { value: 10, label: "10 mg/mL (표준)" },
      { value: 1, label: "1 mg/mL" },
    ],
    antagonistId: "naloxone",
    antagonistName: "Naloxone (날록손)",
    bsavaRef: "BSAVA 10장 표 10.1, 10.2 / 13장 표 13.1",
    cautionFlags: ["icp_neuro", "shock_dehydration"],
    species: {
      dog: {
        minMgKg: 0.2,
        maxMgKg: 0.5,
        doseText: "0.2 ~ 0.5 mg/kg",
        route: "근육(IM) / 서서히 정맥(IV)",
        note: "중등도~중증 내과·수술 통증에 강력한 진통(2~6시간). 구토 유발 및 히스타민 분비 가능성이 있어 두개내압·안압 상승이나 쇼크 환축에서는 메타돈·펜타닐 대체 권장.",
      },
      cat: {
        minMgKg: 0.1,
        maxMgKg: 0.3,
        doseText: "0.1 ~ 0.3 mg/kg",
        route: "근육(IM) / 피하(SC)",
        note: "고양이는 과흥분·동공확장·고체온증 예방을 위해 저~중간 용량을 사용하고 필요시 진정제와 병용하세요.",
      },
    },
  },
  {
    id: "methadone",
    section: "analgesia",
    analgesiaGroup: "opioid",
    name: "Methadone (메타돈)",
    drugClass: "완전 뮤-작용 오피오이드 + NMDA 길항",
    concentrations: [{ value: 10, label: "10 mg/mL (표준)" }],
    antagonistId: "naloxone",
    antagonistName: "Naloxone (날록손)",
    bsavaRef: "BSAVA 10장 표 10.1, 10.2 / 28장 표 28.7, 28.16",
    cautionFlags: [],
    recommendedForFlags: ["heart_disease", "icp_neuro"],
    species: {
      dog: {
        minMgKg: 0.2,
        maxMgKg: 0.5,
        doseText: "0.2 ~ 0.5 mg/kg (두개내압 상승 시 0.1~0.2)",
        route: "근육(IM) / 정맥(IV) / 피하(SC)",
        note: "급성 췌장염·중증 수술·신경병증성 통증에 탁월(4~8시간). 구토와 히스타민 유리를 거의 유발하지 않아 심장병·신경계·안과 환축 진통제로 특히 선호됩니다.",
      },
      cat: {
        minMgKg: 0.1,
        maxMgKg: 0.3,
        doseText: "0.1 ~ 0.3 mg/kg",
        route: "근육(IM) / 정맥(IV) / 피하(SC)",
        note: "강력한 선제 진통 및 NMDA 수용체 길항 효과 제공. 구토 빈도가 낮고 심혈관 안정성이 높습니다.",
      },
    },
  },
  {
    id: "fentanyl-intraop",
    section: "analgesia",
    analgesiaGroup: "opioid",
    name: "Fentanyl (펜타닐 - 정맥 볼루스)",
    drugClass: "초단시간형 완전 뮤-오피오이드 진통제",
    concentrations: [{ value: 0.05, label: "0.05 mg/mL (50 µg/mL 표준)" }],
    antagonistId: "naloxone",
    antagonistName: "Naloxone (날록손)",
    bsavaRef: "BSAVA 10장 표 10.1, 10.2 / 14장 표 14.18 (125, 204쪽)",
    cautionFlags: ["brachycephalic"],
    recommendedForFlags: ["heart_disease", "shock_dehydration", "renal_disease"],
    species: {
      dog: {
        minMgKg: 0.002,
        maxMgKg: 0.005,
        doseText: "2 ~ 5 µg/kg (이후 CRI 2~10 µg/kg/hr 연결 가능)",
        route: "정맥(IV) 단회 볼루스",
        note: "투여 1~2분 내 빠른 진통 발현(20~30분 지속). 중증 내과 통증(췌장염·복막염 CRI 부하용량) 및 수술 중 급성 통증 차단·흡입마취제 감량에 핵심. 호흡억제·서맥 대비 필수.",
      },
      cat: {
        minMgKg: 0.002,
        maxMgKg: 0.005,
        doseText: "2 ~ 5 µg/kg (급성통증 시 최대 5~10 µg/kg)",
        route: "정맥(IV) 단회 볼루스",
        note: "심혈관 불안정 환묘의 급성 통증 제어 및 공동 유도 보조에 매우 유용합니다. 환기 모니터링을 병행하세요.",
      },
    },
  },
  {
    id: "buprenorphine",
    section: "analgesia",
    analgesiaGroup: "opioid",
    name: "Buprenorphine (부프레노르핀)",
    drugClass: "부분 뮤-작용 오피오이드 진통제",
    concentrations: [{ value: 0.3, label: "0.3 mg/mL (300 µg/mL 표준)" }],
    antagonistId: "naloxone",
    antagonistName: "Naloxone (날록손)",
    bsavaRef: "BSAVA 10장 표 10.1, 10.2 / 22장 316쪽",
    cautionFlags: [],
    recommendedForFlags: ["brachycephalic", "renal_disease"],
    species: {
      dog: {
        minMgKg: 0.01,
        maxMgKg: 0.02,
        doseText: "10 ~ 20 µg/kg (0.01 ~ 0.02 mg/kg)",
        route: "근육(IM) / 정맥(IV)",
        note: "경도~중등도 내과·술후 통증 완화(4~8시간) 및 호흡억제가 적어 단두종·노령 환축에 유리. 최고 효과 발현까지 15~30분 이상 소요됩니다.",
      },
      cat: {
        minMgKg: 0.01,
        maxMgKg: 0.03,
        doseText: "10 ~ 30 µg/kg (0.01 ~ 0.03 mg/kg)",
        route: "정맥(IV) / 근육(IM) / 구강점막(OTM)",
        note: "고양이 하부요로계 질환(FIC)·치과·연부조직 통증 1차 진통제! 구강점막(20 µg/kg) 흡수율이 매우 높고 4~12시간 지속(피하 SC는 비권장).",
      },
    },
  },
  {
    id: "butorphanol",
    section: "analgesia",
    analgesiaGroup: "opioid",
    name: "Butorphanol (부토르파놀)",
    drugClass: "혼합형 오피오이드 (카파 작용 / 뮤 길항)",
    concentrations: [
      { value: 10, label: "10 mg/mL (표준)" },
      { value: 2, label: "2 mg/mL" },
    ],
    antagonistId: "naloxone",
    antagonistName: "Naloxone (날록손)",
    bsavaRef: "BSAVA 10장 표 10.1, 10.2 / 22장 316, 325쪽",
    cautionFlags: ["mdr1_breed"],
    species: {
      dog: {
        minMgKg: 0.2,
        maxMgKg: 0.4,
        doseText: "0.2 ~ 0.4 mg/kg",
        route: "근육(IM) / 정맥(IV) / 피하(SC)",
        note: "경도 내장통(1~2시간) 및 강력한 진해(기침 억제) 효과가 있어 기관허탈·호흡기 내과 환축 및 영상검사 진정 보조에 유용. MDR1 변이 품종은 감량 권장.",
      },
      cat: {
        minMgKg: 0.2,
        maxMgKg: 0.4,
        doseText: "0.2 ~ 0.4 mg/kg",
        route: "근육(IM) / 정맥(IV) / 피하(SC)",
        note: "흉수천자·초음파 등 단기 처치 시 진정·내장통 완화에 우수. 진통 지속이 짧아 침습 수술 시에는 부프레노르핀·메타돈 등으로 전환 필요.",
      },
    },
  },
  {
    id: "meloxicam",
    section: "analgesia",
    analgesiaGroup: "nsaid",
    name: "Meloxicam (멜록시캄 - 주사용)",
    drugClass: "COX-2 선택적 비스테로이드성 소염진통제(NSAID)",
    concentrations: [
      { value: 5, label: "5 mg/mL (주사제 표준)" },
      { value: 2, label: "2 mg/mL (고양이용 저농도)" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 10장 표 10.6, 10.7 (135쪽)",
    cautionFlags: [
      "renal_disease",
      "shock_dehydration",
      "hepatic_disease",
      "pregnant_lactating",
      "heart_disease",
    ],
    species: {
      dog: {
        minMgKg: 0.2,
        maxMgKg: 0.2,
        doseText: "0.2 mg/kg (첫날 부하 단회, 이후 0.1 mg/kg SID)",
        route: "피하(SC) / 정맥(IV)",
        note: "약 24시간 지속 소염·진통. ⚠️ 신부전·간질환·탈수·저혈압·위장관 궤양·스테로이드 투여 중인 내·외과 환축에는 절대 금기! 마취 전보다 혈압이 안정된 회복기 투여가 더 안전합니다.",
      },
      cat: {
        minMgKg: 0.2,
        maxMgKg: 0.3,
        doseText: "0.2 ~ 0.3 mg/kg (수술·처치 당일 단회 피하주사)",
        route: "피하(SC) 단회",
        note: "⚠️ 고양이는 글루쿠론산 대사가 느려 주사제 반복 투여 시 급성 신손상 위험이 높으므로 주사제는 첫날 1회만 투여하고 충분한 수화 상태를 확인하세요.",
      },
    },
  },
  {
    id: "carprofen",
    section: "analgesia",
    analgesiaGroup: "nsaid",
    name: "Carprofen (카프로펜 - 주사용)",
    drugClass: "COX-2 선호성 비스테로이드성 소염진통제(NSAID)",
    concentrations: [{ value: 50, label: "50 mg/mL (주사제 표준)" }],
    antagonistId: null,
    bsavaRef: "BSAVA 10장 표 10.6, 10.7 (135~136쪽)",
    cautionFlags: [
      "renal_disease",
      "shock_dehydration",
      "hepatic_disease",
      "pregnant_lactating",
    ],
    species: {
      dog: {
        minMgKg: 4,
        maxMgKg: 4,
        doseText: "4 mg/kg (지속 12~18시간)",
        route: "정맥(IV) / 피하(SC)",
        note: "정형외과·연부조직 염증성 통증 완화. 반드시 정상 혈압·수화 상태 및 신장·간 기능이 확인된 환축에만 투여하며 스테로이드와 병용 금지(휴약기 필수).",
      },
      cat: {
        minMgKg: 4,
        maxMgKg: 4,
        doseText: "4 mg/kg (반드시 단회 투여만 허용!)",
        route: "피하(SC) / 정맥(IV) 단회",
        note: "⚠️ 고양이에서 반감기가 최대 20~49시간까지 길어지므로 단 1회만 투여하며 반복 투여는 금기입니다.",
      },
    },
  },
  {
    id: "lidocaine-local-max",
    section: "analgesia",
    analgesiaGroup: "local",
    name: "Lidocaine 2% (국소마취 최대 안전 상한)",
    drugClass: "아미드계 국소마취제 (발현 2~5분 · 지속 1~2시간)",
    concentrations: [
      { value: 20, label: "20 mg/mL (2% 표준)" },
      { value: 10, label: "10 mg/mL (1% 희석액)" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 11장 표 11.6 (146쪽 - 최대 안전 용량)",
    cautionFlags: ["hepatic_disease", "heart_disease"],
    species: {
      dog: {
        minMgKg: 1,
        maxMgKg: 10,
        doseText: "부위차단 1 ~ 4 mg/kg (절대 누적 상한 10 mg/kg 이하!)",
        route: "신경주위 · 절개부 침윤 (혈관 내 오주입 주의)",
        note: "🛡️ 표시된 최대 mL는 경련·심장독성을 막기 위한 【총 누적 안전 상한선(10 mg/kg)】입니다. 주사 전 반드시 음압(흡인)으로 혈관 내 진입이 아님을 확인하세요.",
      },
      cat: {
        minMgKg: 1,
        maxMgKg: 6,
        doseText: "부위차단 1 ~ 3 mg/kg (절대 누적 상한 6 mg/kg 이하!)",
        route: "신경주위 · 후두점적 (자일로카인 스프레이 금기)",
        note: "🛡️ 고양이는 리도카인 독성 역치가 낮으므로 【총 누적 상한(6 mg/kg)】을 절대 초과하지 마세요! 자일로카인 스프레이는 후두부종 위험으로 금기입니다.",
      },
    },
  },
  {
    id: "bupivacaine-local-max",
    section: "analgesia",
    analgesiaGroup: "local",
    name: "Bupivacaine 0.5% (부피바카인 최대 안전 상한)",
    drugClass: "장기 지속형 국소마취제 (발현 5~10분 · 지속 4~6시간)",
    concentrations: [
      { value: 5, label: "5 mg/mL (0.5% 표준)" },
      { value: 2.5, label: "2.5 mg/mL (0.25% 희석액)" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 11장 표 11.6 (146쪽 - 최대 안전 용량)",
    cautionFlags: ["heart_disease", "hepatic_disease"],
    species: {
      dog: {
        minMgKg: 0.5,
        maxMgKg: 2,
        doseText: "부위차단 0.5 ~ 2 mg/kg (절대 누적 상한 2 mg/kg 이하!)",
        route: "치과 · 늑간 · 경막외 신경차단 (정맥주사 절대 금지!)",
        note: "🛡️ 치과·정형·흉부 신경차단에 탁월하나 심장독성이 강하므로 【최대 2 mg/kg 부피】를 절대 초과하지 말고 정맥 내 오주입을 철저히 방지하세요(중독 시 20% 지질유제 투여).",
      },
      cat: {
        minMgKg: 0.5,
        maxMgKg: 2,
        doseText: "부위차단 0.5 ~ 2 mg/kg (절대 누적 상한 2 mg/kg 이하!)",
        route: "치과 · 신경차단 (정맥주사 절대 금지!)",
        note: "🛡️ 고양이에서는 1.2 mg/kg 정맥 유입만으로도 치명적 심혈관 억제가 발생하므로 반드시 흡인 확인 후 【최대 2 mg/kg 이하】에서 소량만 정밀 투여하세요.",
      },
    },
  },

  // ===========================================================================
  // [마취 탭 1단계: 전마취 (section: "anesthesia", anesthesiaStage: "pre")] - 6종
  // ===========================================================================
  {
    id: "acepromazine",
    section: "anesthesia",
    anesthesiaStage: "pre",
    name: "Acepromazine (아세프로마진)",
    drugClass: "페노티아진계 전마취 진정제",
    concentrations: [
      { value: 2, label: "2 mg/mL (표준)" },
      { value: 5, label: "5 mg/mL" },
      { value: 10, label: "10 mg/mL" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 13장 표 13.1, 13.8 (170, 184쪽)",
    cautionFlags: [
      "shock_dehydration",
      "heart_disease",
      "hepatic_disease",
      "mdr1_breed",
      "icp_neuro",
    ],
    species: {
      dog: {
        minMgKg: 0.01,
        maxMgKg: 0.05,
        doseText: "0.01 ~ 0.05 mg/kg",
        route: "근육(IM) / 정맥(IV)",
        note: "오피오이드와 병용 시 진정 효과 상승. ASA 3등급 이상·쇼크·저혈압 환축 금기. 복서·대형견·MDR1 변이 견종은 저용량(0.01 mg/kg 이하) 권장. 진통 작용 없음.",
      },
      cat: {
        minMgKg: 0.01,
        maxMgKg: 0.05,
        doseText: "0.01 ~ 0.05 mg/kg",
        route: "근육(IM) / 정맥(IV)",
        note: "경도~중등도 진정(작용 4~6시간). 알파-1 차단 말초 혈관확장으로 인한 저체온·저혈압 주의(에피네프린 투여 시 아드레날린 역전 위험 금기).",
      },
    },
  },
  {
    id: "dexmedetomidine",
    section: "anesthesia",
    anesthesiaStage: "pre",
    name: "Dexmedetomidine (덱스메데토미딘)",
    drugClass: "알파-2 수용체 작용제 (전마취 진정·진통)",
    concentrations: [
      { value: 0.5, label: "0.5 mg/mL (500 µg/mL 표준)" },
      { value: 0.1, label: "0.1 mg/mL (100 µg/mL 저농도)" },
    ],
    antagonistId: "atipamezole",
    antagonistName: "Atipamezole (아티파메졸)",
    bsavaRef: "BSAVA 13장 표 13.1, 13.8 (170, 184쪽)",
    cautionFlags: [
      "heart_disease",
      "shock_dehydration",
      "pregnant_lactating",
      "hepatic_disease",
      "renal_disease",
    ],
    species: {
      dog: {
        minMgKg: 0.001,
        maxMgKg: 0.01,
        doseText: "1 ~ 10 µg/kg (0.001 ~ 0.01 mg/kg)",
        route: "정맥(1~3 µg/kg) / 근육(IM)",
        note: "강력한 진정·진통 및 유도마취제 요구량 50~80% 감소! 심혈관이 건강한 환축(ASA 1~2등급)에 권장하며 반사성 서맥 주의(항콜린제 예방적 병용 금기).",
      },
      cat: {
        minMgKg: 0.001,
        maxMgKg: 0.01,
        doseText: "1 ~ 10 µg/kg (0.001 ~ 0.01 mg/kg)",
        route: "정맥(1~3 µg/kg) / 근육(IM)",
        note: "신뢰도 높은 진정·진통 제공(근육주사 시 구토 유발 가능). 심장 질환묘 주의. 이후 유도마취제 용량을 50~80% 감량하세요.",
      },
    },
  },
  {
    id: "medetomidine",
    section: "anesthesia",
    anesthesiaStage: "pre",
    name: "Medetomidine (메데토미딘)",
    drugClass: "알파-2 수용체 작용제 (전마취 진정·진통)",
    concentrations: [{ value: 1, label: "1 mg/mL (1000 µg/mL 표준)" }],
    antagonistId: "atipamezole",
    antagonistName: "Atipamezole (아티파메졸)",
    bsavaRef: "BSAVA 10장 표 10.8 / 30장 표 30.4 (138, 423쪽)",
    cautionFlags: [
      "heart_disease",
      "shock_dehydration",
      "pregnant_lactating",
      "hepatic_disease",
      "renal_disease",
    ],
    species: {
      dog: {
        minMgKg: 0.002,
        maxMgKg: 0.01,
        doseText: "2 ~ 10 µg/kg (0.002 ~ 0.01 mg/kg)",
        route: "정맥(IV) / 근육(IM)",
        note: "덱스메데토미딘의 약 2배 용량으로 동등한 효과 발현. 정맥 투여 시 저용량(1~5 µg/kg) 사용. 유도마취제 요구량이 대폭 감소합니다.",
      },
      cat: {
        minMgKg: 0.002,
        maxMgKg: 0.015,
        doseText: "2 ~ 15 µg/kg (0.002 ~ 0.015 mg/kg)",
        route: "정맥(IV) / 근육(IM)",
        note: "오피오이드 또는 케타민과 병용 시 깊은 진정 제공. 심혈관 기능이 정상인 환축(ASA 1~2등급)에 사용 권장.",
      },
    },
  },
  {
    id: "midazolam",
    section: "anesthesia",
    anesthesiaStage: "pre",
    name: "Midazolam (미다졸람 - 전마취/공동유도)",
    drugClass: "벤조디아제핀계 진정·근이완 보조제",
    concentrations: [
      { value: 5, label: "5 mg/mL (표준)" },
      { value: 1, label: "1 mg/mL" },
    ],
    antagonistId: "flumazenil",
    antagonistName: "Flumazenil (플루마제닐)",
    bsavaRef: "BSAVA 13장 표 13.1, 13.5 (170, 179쪽)",
    cautionFlags: ["hepatic_disease"],
    recommendedForFlags: ["heart_disease", "shock_dehydration", "renal_disease", "icp_neuro"],
    species: {
      dog: {
        minMgKg: 0.2,
        maxMgKg: 0.4,
        doseText: "0.2 ~ 0.4 mg/kg",
        route: "근육(IM) / 정맥(IV)",
        note: "수용성 제제로 근육·정맥 투여 모두 적합. 건강한 성견 단독 투여 시 역설적 흥분 가능하므로 반드시 오피오이드와 병용(심혈관·신장 저하 고위험 환축에 매우 안전).",
      },
      cat: {
        minMgKg: 0.2,
        maxMgKg: 0.3,
        doseText: "0.2 ~ 0.3 mg/kg",
        route: "근육(IM) / 정맥(IV)",
        note: "오피오이드·알팍살론·케타민과 병용하여 심혈관 부담 없이 진정 및 근이완 유도. 단독 투여 시 흥분 반응 가능.",
      },
    },
  },
  {
    id: "atropine",
    section: "anesthesia",
    anesthesiaStage: "pre",
    name: "Atropine (아트로핀 - 전처치/서맥)",
    drugClass: "항콜린제 (부교감신경 차단)",
    concentrations: [
      { value: 0.5, label: "0.5 mg/mL (표준)" },
      { value: 0.6, label: "0.6 mg/mL" },
      { value: 1, label: "1 mg/mL" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 13장 표 13.6 / 17장 표 17.10 (181, 231쪽)",
    cautionFlags: ["heart_disease"],
    species: {
      dog: {
        minMgKg: 0.02,
        maxMgKg: 0.04,
        doseText: "0.02 ~ 0.04 mg/kg",
        route: "정맥(IV) / 근육(IM) / 피하(SC)",
        note: "미주신경·오피오이드성 서맥 교정 시 선택 사용(루틴 전마취 불필요). 알파-2 작용제(덱스·메데토미딘)와 예방적 동시 투여 금기! 빈맥성 심질환 주의.",
      },
      cat: {
        minMgKg: 0.02,
        maxMgKg: 0.04,
        doseText: "0.02 ~ 0.04 mg/kg",
        route: "정맥(IV) / 근육(IM) / 피하(SC)",
        note: "서맥 교정 및 침 분비 억제. 호흡기 질환묘에서는 점액 점도를 높일 수 있어 주의. 알파-2 작용제와 예방적 병용 금기.",
      },
    },
  },
  {
    id: "glycopyrrolate",
    section: "anesthesia",
    anesthesiaStage: "pre",
    name: "Glycopyrrolate (글리코피롤레이트)",
    drugClass: "항콜린제 (4급 암모늄 화합물)",
    concentrations: [{ value: 0.2, label: "0.2 mg/mL (200 µg/mL 표준)" }],
    antagonistId: null,
    bsavaRef: "BSAVA 13장 표 13.6 / 17장 표 17.10 (181, 231쪽)",
    cautionFlags: ["heart_disease"],
    recommendedForFlags: ["icp_neuro", "pregnant_lactating"],
    species: {
      dog: {
        minMgKg: 0.005,
        maxMgKg: 0.01,
        doseText: "5 ~ 10 µg/kg (0.005 ~ 0.01 mg/kg)",
        route: "정맥(IV) / 근육(IM)",
        note: "뇌혈관장벽·태반 통과가 적어 동공 확장을 유발하지 않으며 아트로핀보다 완만한 심박수 상승(지속 2~4시간). 알파-2 작용제와 병용 비권장.",
      },
      cat: {
        minMgKg: 0.005,
        maxMgKg: 0.01,
        doseText: "5 ~ 10 µg/kg (0.005 ~ 0.01 mg/kg)",
        route: "정맥(IV) / 근육(IM)",
        note: "동공 확장이 없어 고양이 회복기 시각 스트레스 예방에 유리. 소형견·고양이는 상한 용량(0.01 mg/kg) 쪽이 효과적.",
      },
    },
  },

  // ===========================================================================
  // [마취 탭 2단계: 마취중 (section: "anesthesia", anesthesiaStage: "intra")] - 26종
  // ===========================================================================
  // --- 2-A. 유도 · 유지 · 근이완 (8종) ---
  {
    id: "alfaxalone",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "induction",
    name: "Alfaxalone (알팍살론)",
    drugClass: "스테로이드계 정맥 유도·유지 마취제",
    concentrations: [{ value: 10, label: "10 mg/mL (1% 표준)" }],
    antagonistId: null,
    bsavaRef: "BSAVA 14장 표 14.5, 14.7, 14.8 (192, 194, 199쪽)",
    cautionFlags: [],
    recommendedForFlags: [
      "heart_disease",
      "pregnant_lactating",
      "icp_neuro",
      "renal_disease",
    ],
    species: {
      dog: {
        minMgKg: 2,
        maxMgKg: 3,
        doseText: "2 ~ 3 mg/kg (전마취 시 2 / 단독 3 mg/kg)",
        route: "정맥(IV) 60초간 서서히 적정",
        note: "60초에 걸쳐 계산량의 1/4씩 나누어 기관삽관 가능 시점까지 서서히 투여(알파-2 전마취 시 20~50% 추가 감량). 심혈관·제왕절개·노령 환축 유도에 우수.",
      },
      cat: {
        minMgKg: 2,
        maxMgKg: 5,
        doseText: "2 ~ 5 mg/kg (전마취 시 2~3 / 단독 5 mg/kg)",
        route: "정맥(IV) (진정 시 근육 1~3 mg/kg)",
        note: "혈관 외 누출 시 조직 괴사가 없고 어린 환축·심장병·제왕절개·두개내압 관리에도 적합. 급속 정맥 투여 시 무호흡 주의.",
      },
    },
  },
  {
    id: "propofol",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "induction",
    name: "Propofol (프로포폴)",
    drugClass: "비바르비탈계 정맥 유도·유지 마취제",
    concentrations: [
      { value: 10, label: "10 mg/mL (1% 표준)" },
      { value: 20, label: "20 mg/mL (2%)" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 14장 표 14.5, 14.7, 14.8 (192, 194쪽)",
    cautionFlags: ["shock_dehydration"],
    recommendedForFlags: ["hepatic_disease", "icp_neuro", "brachycephalic"],
    species: {
      dog: {
        minMgKg: 2,
        maxMgKg: 4,
        doseText: "2 ~ 4 mg/kg (전마취 후 · 단독 시 6~8 mg/kg)",
        route: "정맥(IV) 60~120초간 서서히",
        note: "간외 대사가 활발해 간질환 환축에 유리하며 두개내압(ICP) 감소·항경련 효과가 있어 신경계 유도에 적합. 급속 주사 시 무호흡 및 혈관확장성 저혈압 주의.",
      },
      cat: {
        minMgKg: 4,
        maxMgKg: 6,
        doseText: "4 ~ 6 mg/kg (전마취 후 · 단독 시 4~8 mg/kg)",
        route: "정맥(IV) 60~120초간 서서히",
        note: "고양이는 페놀 대사가 느려 30분 이상 장기 CRI 유지나 연속 수일 반복 투여 시 하인츠소체 빈혈·회복 지연에 유의하세요.",
      },
    },
  },
  {
    id: "ketamine",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "induction",
    name: "Ketamine (케타민)",
    drugClass: "해리성 마취제 (NMDA 수용체 길항)",
    concentrations: [
      { value: 50, label: "50 mg/mL (5% 국내 다빈도)" },
      { value: 100, label: "100 mg/mL (10% 매뉴얼 표기)" },
      { value: 10, label: "10 mg/mL (1%)" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 14장 표 14.5, 14.7, 14.8 (194, 197쪽)",
    cautionFlags: ["heart_disease", "icp_neuro", "pregnant_lactating"],
    species: {
      dog: {
        minMgKg: 2,
        maxMgKg: 5,
        doseText: "2 ~ 5 mg/kg (벤조디아제핀 병용 필수)",
        route: "정맥(IV) 공동유도",
        note: "단독 투여 금기(근강직·경련 위험). 디아제팜·미다졸람과 병용 유도. 기관지 확장 효과가 있어 천식 환축에 유리하나 두부외상·뇌압 상승·빈맥성 심장병 주의.",
      },
      cat: {
        minMgKg: 2,
        maxMgKg: 10,
        doseText: "2 ~ 10 mg/kg (전마취·진정제 병용 필수)",
        route: "정맥(IV) (근육 단기마취 5~20 mg/kg)",
        note: "비대성 심근증(HCM), 두개내압·안압 상승 환묘 금기. 기관지 확장 작용이 있으며 각막 건조 방지용 안연고 도포 필수.",
      },
    },
  },
  {
    id: "diazepam",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "induction",
    name: "Diazepam (디아제팜 - 공동유도)",
    drugClass: "벤조디아제핀계 공동 유도 보조제",
    concentrations: [{ value: 5, label: "5 mg/mL (0.5% 표준)" }],
    antagonistId: "flumazenil",
    antagonistName: "Flumazenil (플루마제닐)",
    bsavaRef: "BSAVA 14장 표 14.7, 14.8 (194쪽)",
    cautionFlags: ["hepatic_disease"],
    species: {
      dog: {
        minMgKg: 0.25,
        maxMgKg: 0.5,
        doseText: "0.25 ~ 0.5 mg/kg",
        route: "정맥(IV) 공동유도",
        note: "케타민(5 mg/kg) 또는 프로포폴·알팍살론과 병용해 유도제 용량 절감 및 근이완 유도. 프로필렌글리콜 용매 제제는 천천히 정맥 투여(근육주사 비권장).",
      },
      cat: {
        minMgKg: 0.25,
        maxMgKg: 0.5,
        doseText: "0.25 ~ 0.5 mg/kg",
        route: "정맥(IV) 공동유도",
        note: "케타민과 병용 유도 시 근육 경직 및 후두 반사 완화. 간질환이나 반복 투여 시에는 미다졸람이 더 유리합니다.",
      },
    },
  },
  {
    id: "zolazepam-tiletamine",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "induction",
    name: "Tiletamine + Zolazepam (졸레틸)",
    drugClass: "해리성 마취제 + 벤조디아제핀 복합제",
    concentrations: [
      { value: 50, label: "50 mg/mL (졸레틸 50 기준)" },
      { value: 100, label: "100 mg/mL (졸레틸 100 / 텔라졸)" },
    ],
    antagonistId: "flumazenil",
    antagonistName: "Flumazenil (졸라제팜 성분만 역전)",
    bsavaRef: "BSAVA 14장 표 14.5, 14.7, 14.8 (194, 198쪽)",
    cautionFlags: [
      "heart_disease",
      "renal_disease",
      "icp_neuro",
      "pregnant_lactating",
    ],
    species: {
      dog: {
        minMgKg: 1,
        maxMgKg: 2,
        doseText: "1 ~ 2 mg/kg (전마취 후 정맥 · 단독 5 mg/kg)",
        route: "정맥(IV) (근육 시 4~8 mg/kg)",
        note: "개에서는 졸라제팜이 먼저 대사되어 고용량·반복 투여 시 회복기 흥분·근강직 가능(재투여 비권장). 신부전·심장병·두개내압 상승 환축 주의/금기.",
      },
      cat: {
        minMgKg: 1,
        maxMgKg: 2,
        doseText: "1 ~ 2 mg/kg (전마취 후 정맥 · 단독 4~5 mg/kg)",
        route: "정맥(IV) (근육 시 4~8 mg/kg)",
        note: "사나운 환묘의 단기 처치·유도에 유용하나 신장 배설 비중이 높으므로 신부전·비대성 심근증(HCM)·두개내압 상승 환묘에는 피하세요.",
      },
    },
  },
  {
    id: "etomidate",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "induction",
    name: "Etomidate (에토미데이트)",
    drugClass: "이미다졸계 심혈관 초안정형 유도마취제",
    concentrations: [{ value: 2, label: "2 mg/mL (0.2% 표준)" }],
    antagonistId: null,
    bsavaRef: "BSAVA 14장 표 14.5, 14.7, 14.8 (192, 194, 196쪽)",
    cautionFlags: [],
    recommendedForFlags: ["heart_disease", "shock_dehydration", "icp_neuro"],
    species: {
      dog: {
        minMgKg: 0.5,
        maxMgKg: 2,
        doseText: "0.5 ~ 2 mg/kg (전마취 후 기준)",
        route: "정맥(IV) 60초간 서서히",
        note: "심박수·혈압 변화가 거의 없고 뇌관류압을 유지하며 두개내압을 낮춰 중증 심장병·쇼크·두부외상 고위험군 단회 유도에 이상적. 부신피질 억제 때문에 반복·CRI 금지.",
      },
      cat: {
        minMgKg: 0.5,
        maxMgKg: 2,
        doseText: "0.5 ~ 2 mg/kg (전마취 후 기준)",
        route: "정맥(IV) 60초간 서서히",
        note: "중증 심혈관 고위험 묘의 단회 정맥 유도에 적합. 근간대경련·용혈 방지를 위해 벤조디아제핀·오피오이드 전처치 필수.",
      },
    },
  },
  {
    id: "atracurium",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "induction",
    name: "Atracurium (아트라쿠륨 - 근이완제)",
    drugClass: "비탈분극성 신경근 차단제 (호프만 분해)",
    concentrations: [{ value: 10, label: "10 mg/mL (표준)" }],
    antagonistId: "neostigmine",
    antagonistName: "Neostigmine (네오스티그민)",
    bsavaRef: "BSAVA 16장 220~221쪽 / 28장 397쪽",
    cautionFlags: [],
    recommendedForFlags: ["renal_disease", "hepatic_disease"],
    species: {
      dog: {
        minMgKg: 0.25,
        maxMgKg: 0.5,
        doseText: "0.25 ~ 0.5 mg/kg (약 20~40분 근이완)",
        route: "정맥(IV) (인공환기 IPPV 필수!)",
        note: "⚠️ 진정·진통 작용이 전혀 없으므로 반드시 마취 유지 및 양압환기(IPPV) 확보 후 투여! 간·신장 기능과 무관하게 분해되어 간·신부전 및 안과·개두술에 선호.",
      },
      cat: {
        minMgKg: 0.25,
        maxMgKg: 0.5,
        doseText: "0.25 ~ 0.5 mg/kg (약 20~40분 근이완)",
        route: "정맥(IV) (인공환기 IPPV 필수!)",
        note: "⚠️ 호흡근이 마비되므로 기관삽관 및 인공환기 필수. 천식 환묘에서는 히스타민 유리 가능성을 고려해 저용량 천천히 투여.",
      },
    },
  },
  {
    id: "rocuronium",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "induction",
    name: "Rocuronium (로쿠로늄 - 속효성 근이완)",
    drugClass: "아미노스테로이드계 비탈분극성 신경근 차단제",
    concentrations: [{ value: 10, label: "10 mg/mL (표준)" }],
    antagonistId: "neostigmine",
    antagonistName: "Neostigmine (네오스티그민)",
    bsavaRef: "BSAVA 16장 220, 222쪽",
    cautionFlags: ["hepatic_disease"],
    species: {
      dog: {
        minMgKg: 0.5,
        maxMgKg: 0.6,
        doseText: "0.5 ~ 0.6 mg/kg (약 15~30분 근이완)",
        route: "정맥(IV) (인공환기 IPPV 필수!)",
        note: "비탈분극성 근이완제 중 발현이 가장 빠르고 심혈관 부작용이 적음. 반드시 적절한 마취 심도와 기계 환기(IPPV), 신경자극기(TOF) 모니터링 병행.",
      },
      cat: {
        minMgKg: 0.6,
        maxMgKg: 0.6,
        doseText: "0.6 mg/kg (응급 신속 삽관 시 1.2~1.5 mg/kg)",
        route: "정맥(IV) (인공환기 IPPV 필수!)",
        note: "약 15분간 근이완 유지. 간담도 배설 비중이 있어 중증 간질환 시에는 작용이 길어질 수 있습니다.",
      },
    },
  },

  // --- 2-B. 마취중 심혈관 · 저혈압 · 부정맥 · CPR 응급 (8종) ---
  {
    id: "adrenaline",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "emergency",
    name: "Adrenaline / Epinephrine (에피네프린)",
    drugClass: "심폐소생술(CPR) · 아나필락시스 1차 혈관수축제",
    concentrations: [
      { value: 1, label: "1 mg/mL (1:1000 원액 표준)" },
      { value: 0.1, label: "0.1 mg/mL (1:10,000 희석액)" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 31장 표 31.1, 31.2 및 441쪽 (ALS CPR)",
    cautionFlags: [],
    species: {
      dog: {
        minMgKg: 0.01,
        maxMgKg: 0.01,
        doseText: "표준 저용량 0.01 mg/kg (장기 CPR 시 0.1 mg/kg)",
        route: "정맥(IV) / 골내(IO) (3~5분 간격)",
        note: "🚨 심정지(CPR 2주기마다 0.01 mg/kg) 및 아나필락시스 쇼크 1차 약물! ⚠️ 아세프로마진 투여 환축의 단순 저혈압에서는 혈압이 더 떨어지는 '아드레날린 역전' 위험으로 금기!",
      },
      cat: {
        minMgKg: 0.01,
        maxMgKg: 0.01,
        doseText: "표준 저용량 0.01 mg/kg (장기 CPR 시 0.1 mg/kg)",
        route: "정맥(IV) / 골내(IO) (3~5분 간격)",
        note: "🚨 소형 환묘는 1 mg/mL 원액 기준 부피가 매우 작으므로(4kg 기준 0.04 mL) 1:10 희석액(0.1 mg/mL)으로 변경하면 0.4 mL로 정확히 투여할 수 있습니다.",
      },
    },
  },
  {
    id: "atropine-cpr",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "emergency",
    name: "Atropine (아트로핀 - 심정지·응급 서맥)",
    drugClass: "심폐소생술(무수축·PEA) 및 중증 미주신경성 서맥",
    concentrations: [
      { value: 0.5, label: "0.5 mg/mL (표준)" },
      { value: 0.6, label: "0.6 mg/mL" },
      { value: 1, label: "1 mg/mL" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 31장 표 31.1 및 442쪽 (CPR dose)",
    cautionFlags: [],
    species: {
      dog: {
        minMgKg: 0.04,
        maxMgKg: 0.04,
        doseText: "심정지(CPR) 0.04 mg/kg (일반 중증 서맥 0.02~0.04)",
        route: "정맥(IV) / 골내(IO) (기관내 시 2~3배 희석)",
        note: "🚨 높은 미주신경 긴장과 연관된 심실 무수축(Asystole)·무맥성 전기활동(PEA) 및 안구·내장 견인 반사성 심정지 응급 용량(0.04 mg/kg).",
      },
      cat: {
        minMgKg: 0.04,
        maxMgKg: 0.04,
        doseText: "심정지(CPR) 0.04 mg/kg (일반 중증 서맥 0.02~0.04)",
        route: "정맥(IV) / 골내(IO)",
        note: "🚨 심정지 및 급성 미주신경 반사성 서맥 시 신속 정맥 투여 후 생리식염수로 플러싱하세요.",
      },
    },
  },
  {
    id: "ephedrine",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "emergency",
    name: "Ephedrine (에페드린 - 마취 중 저혈압)",
    drugClass: "혼합형 교감신경작용제 (혈압 · 심수축력 상승)",
    concentrations: [
      { value: 5, label: "5 mg/mL (1:10 희석액 권장)" },
      { value: 50, label: "50 mg/mL (원액)" },
      { value: 30, label: "30 mg/mL (원액)" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 17장 표 17.10 / 31장 표 31.1 (231, 432쪽)",
    cautionFlags: ["heart_disease"],
    species: {
      dog: {
        minMgKg: 0.02,
        maxMgKg: 0.05,
        doseText: "0.02 ~ 0.05 mg/kg",
        route: "정맥(IV) 단회 볼루스",
        note: "마취 중 평균동맥압(MAP) 60 mmHg 미만 저혈압 발생 시 흡입마취제 감량·수액 볼루스와 함께 정맥 투여. 빈맥성 심질환 환축은 주의.",
      },
      cat: {
        minMgKg: 0.02,
        maxMgKg: 0.05,
        doseText: "0.02 ~ 0.05 mg/kg",
        route: "정맥(IV) 단회 볼루스",
        note: "원액(30~50 mg/mL)은 투여 부피가 극소량이므로 생리식염수로 5 mg/mL 희석해 정밀 투여하세요.",
      },
    },
  },
  {
    id: "lidocaine-arrhythmia",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "emergency",
    name: "Lidocaine 2% (리도카인 - 심실성 부정맥 응급)",
    drugClass: "Class Ib 항부정맥제 (심실빈맥 · VPC · 불응성 VF)",
    concentrations: [{ value: 20, label: "20 mg/mL (2% 무에피네프린 필수!)" }],
    antagonistId: null,
    bsavaRef: "BSAVA 31장 표 31.1 및 442쪽",
    cautionFlags: ["hepatic_disease"],
    species: {
      dog: {
        minMgKg: 1,
        maxMgKg: 2,
        doseText: "1 ~ 2 mg/kg (이후 필요시 25~80 µg/kg/min CRI)",
        route: "정맥(IV) 완속 볼루스",
        note: "🚨 혈역학적 불안정을 유발하는 심실빈맥(VT), 다발성 VPC 또는 제세동 불응성 심실세동 시 투여. 에피네프린 무첨가 제제 확인 필수!",
      },
      cat: {
        minMgKg: 0.25,
        maxMgKg: 0.75,
        doseText: "0.25 ~ 0.75 mg/kg (매우 천천히 투여!)",
        route: "정맥(IV) 완속 투여",
        note: "⚠️ 고양이는 정맥 리도카인에 의한 중추신경·심혈관 독성에 매우 취약하므로 반드시 0.25 mg/kg 소량부터 천천히 투여하세요.",
      },
    },
  },
  {
    id: "amiodarone",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "emergency",
    name: "Amiodarone (아미오다론 - 불응성 심실세동·빈맥)",
    drugClass: "Class III 항부정맥제",
    concentrations: [{ value: 50, label: "50 mg/mL (150mg/3mL 표준)" }],
    antagonistId: null,
    bsavaRef: "BSAVA 31장 표 31.1 및 442쪽",
    cautionFlags: ["shock_dehydration"],
    species: {
      dog: {
        minMgKg: 5,
        maxMgKg: 5,
        doseText: "5 mg/kg",
        route: "정맥(IV) 완속 투여",
        note: "제세동 불응성 심실세동(VF)·무맥성 심실빈맥 치료. 표준 폴리소르베이트 용매 제제는 급격한 히스타민성 저혈압 유발 가능(천천히 투여).",
      },
      cat: {
        minMgKg: 5,
        maxMgKg: 5,
        doseText: "5 mg/kg",
        route: "정맥(IV) 완속 투여",
        note: "생명을 위협하는 불응성 심실 부정맥·심정지 시에만 제한적으로 사용하며 서맥·저혈압을 면밀히 관찰하세요.",
      },
    },
  },
  {
    id: "esmolol",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "emergency",
    name: "Esmolol (에스몰롤 - 급성 빈맥·고혈압)",
    drugClass: "초단시간형 선택적 베타-1 차단제",
    concentrations: [{ value: 10, label: "10 mg/mL (표준)" }],
    antagonistId: null,
    bsavaRef: "BSAVA 28장 398쪽 / 31장 표 31.1 (432쪽)",
    cautionFlags: ["shock_dehydration"],
    species: {
      dog: {
        minMgKg: 0.05,
        maxMgKg: 0.5,
        doseText: "0.05 ~ 0.5 mg/kg (5분에 걸쳐 천천히 투여)",
        route: "정맥(IV) 5분간 완속",
        note: "통증·저산소증·고탄산혈증을 먼저 배제한 뒤에도 지속되는 마취 중 위험한 고혈압·상심실성 빈맥 조절(반감기가 매우 짧아 안전).",
      },
      cat: {
        minMgKg: 0.05,
        maxMgKg: 0.5,
        doseText: "0.05 ~ 0.5 mg/kg (5분에 걸쳐 천천히 투여)",
        route: "정맥(IV) 5분간 완속",
        note: "갑상선기능항진증·비대성 심근증(HCM) 환묘의 마취 중 심한 빈맥·동적 좌심실 유출로 폐쇄 조절에 유용. 저혈압 주의.",
      },
    },
  },
  {
    id: "diphenhydramine",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "emergency",
    name: "Diphenhydramine (디펜히드라민 - 아나필락시스)",
    drugClass: "H1 항히스타민제 (알레르기 · 비만세포종 · 아나필락시스)",
    concentrations: [
      { value: 50, label: "50 mg/mL (표준)" },
      { value: 10, label: "10 mg/mL" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 31장 표 31.1, 31.2 (431, 433쪽)",
    cautionFlags: [],
    species: {
      dog: {
        minMgKg: 2.2,
        maxMgKg: 2.2,
        doseText: "2.2 mg/kg",
        route: "근육(IM) / 천천히 정맥(IV)",
        note: "비만세포종(MCT) 수술 전처치 또는 마취제·항생제·수혈 아나필락시스 시 투여. 급속 정맥주사 시 저혈압 위험이 있으므로 서서히 투여하세요.",
      },
      cat: {
        minMgKg: 2.2,
        maxMgKg: 2.2,
        doseText: "2.2 mg/kg",
        route: "근육(IM) / 천천히 정맥(IV)",
        note: "아나필락시스 및 비만세포종 수술 시 히스타민 차단 목적 사용. 정맥 투여 시 반드시 서서히 주입하세요.",
      },
    },
  },
  {
    id: "calcium-gluconate",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "emergency",
    name: "Calcium Gluconate 10% (글루콘산 칼슘)",
    drugClass: "심근 보호 · 고칼륨혈증/저칼슘혈증 응급 교정제",
    concentrations: [{ value: 100, label: "100 mg/mL (10% 표준 용액)" }],
    antagonistId: null,
    bsavaRef: "BSAVA 31장 표 31.1 (432쪽)",
    cautionFlags: [],
    recommendedForFlags: ["renal_disease"],
    species: {
      dog: {
        minMgKg: 50,
        maxMgKg: 100,
        doseText: "0.5 ~ 1.0 mL/kg (50 ~ 100 mg/kg)",
        route: "정맥(IV) 10~15분간 서서히 (ECG 필수!)",
        note: "🚨 중증 고칼륨혈증(요도폐색·방광파열·애디슨 위기), 저칼슘혈증 시 심근 세포막 안정화! 급속 투여 시 서맥·심정지 위험이 있으므로 ECG를 보며 10~15분간 천천히 투여.",
      },
      cat: {
        minMgKg: 50,
        maxMgKg: 100,
        doseText: "0.5 ~ 1.0 mL/kg (50 ~ 100 mg/kg)",
        route: "정맥(IV) 10~15분간 서서히 (ECG 필수!)",
        note: "🚨 고양이 요도폐색(UO) 마취 전 고칼륨혈증성 서맥·심전도 이상 발생 시 최우선 심근 보호 응급 약물!",
      },
    },
  },

  // --- 2-C. 기도 부종 · 기관지경련 · 호흡기 (4종) ---
  {
    id: "terbutaline",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "respiratory",
    name: "Terbutaline (터부탈린 - 기관지경련·천식)",
    drugClass: "선택적 베타-2 교감신경작용 기관지확장제",
    concentrations: [
      { value: 1, label: "1 mg/mL (표준)" },
      { value: 0.5, label: "0.5 mg/mL" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 22장 325~326쪽 / 31장 표 31.1 (432쪽)",
    cautionFlags: ["heart_disease"],
    species: {
      dog: {
        minMgKg: 0.01,
        maxMgKg: 0.01,
        doseText: "0.01 mg/kg (10 µg/kg)",
        route: "정맥(IV) / 근육(IM) / 피하(SC)",
        note: "마취 중 급성 기관지수축(환기 저항 급증, 캡노그래프 상어지느러미 파형) 및 아나필락시스성 기관지경련 시 즉각 투여.",
      },
      cat: {
        minMgKg: 0.01,
        maxMgKg: 0.01,
        doseText: "0.01 mg/kg (10 µg/kg)",
        route: "정맥(IV) / 근육(IM) / 피하(SC)",
        note: "🫁 고양이 천식(Feline Asthma) 전처치 및 마취 중 급성 기관지경련 발생 시 1차 주사용 기관지확장제!",
      },
    },
  },
  {
    id: "aminophylline",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "respiratory",
    name: "Aminophylline (아미노필린 - 기관지확장)",
    drugClass: "메틸잔틴계 기관지확장제",
    concentrations: [{ value: 25, label: "25 mg/mL (250mg/10mL 표준)" }],
    antagonistId: null,
    bsavaRef: "BSAVA 31장 표 31.1 (431쪽)",
    cautionFlags: ["heart_disease", "icp_neuro"],
    species: {
      dog: {
        minMgKg: 2,
        maxMgKg: 6,
        doseText: "2 ~ 6 mg/kg",
        route: "근육(IM) / 피하(SC) / 15분간 완속 IV",
        note: "기관지경련 보조 기관지확장. 정맥 투여 시 반드시 15분 이상 매우 천천히 주입해야 빈맥·부정맥·저혈압을 예방할 수 있습니다.",
      },
      cat: {
        minMgKg: 2,
        maxMgKg: 4,
        doseText: "2 ~ 4 mg/kg (고양이는 IM·SC만 허용!)",
        route: "근육(IM) / 피하(SC) 전용 (정맥 금기)",
        note: "⚠️ BSAVA 기준 고양이에서는 정맥(IV) 투여를 피하고 근육(IM) 또는 피하(SC) 경로로만 2~4 mg/kg 투여합니다.",
      },
    },
  },
  {
    id: "dexamethasone-airway",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "respiratory",
    name: "Dexamethasone (덱사메타손 - 급성 기도·후두 부종)",
    drugClass: "코르티코스테로이드 항염증·항부종제",
    concentrations: [
      { value: 2, label: "2 mg/mL (동물용 다빈도)" },
      { value: 5, label: "5 mg/mL (인체용 앰플)" },
      { value: 4, label: "4 mg/mL" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 22장 317쪽 / 31장 표 31.1 (432쪽)",
    cautionFlags: ["icp_neuro", "pregnant_lactating"],
    recommendedForFlags: ["brachycephalic"],
    species: {
      dog: {
        minMgKg: 0.2,
        maxMgKg: 2,
        doseText: "후두·상부기도 부종 0.2 ~ 2 mg/kg (아나필락시스 1 ~ 4)",
        route: "정맥(IV) 단회 투여",
        note: "🫁 단두종 증후군(BOAS), 곤란한 기관삽관·발관 후 급성 후두·인두 부종 완화에 권장. ⚠️ NSAIDs(멜록시캄·카프로펜)와 동시 투여 절대 금기!",
      },
      cat: {
        minMgKg: 0.2,
        maxMgKg: 2,
        doseText: "후두부종·천식 위기 0.2 ~ 2 mg/kg",
        route: "정맥(IV) 단회 투여",
        note: "🫁 고양이 후두경련·삽관 외상성 후두부종 및 급성 천식 발작 시 기도 부종 완화에 사용. NSAIDs 병용 금지.",
      },
    },
  },
  {
    id: "doxapram",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "respiratory",
    name: "Doxapram (독사프람 - 후두기능 검사 호흡자극)",
    drugClass: "중추성 호흡 자극제",
    concentrations: [{ value: 20, label: "20 mg/mL (표준)" }],
    antagonistId: null,
    bsavaRef: "BSAVA 22장 323쪽 (Laryngeal examination)",
    cautionFlags: ["icp_neuro", "heart_disease"],
    species: {
      dog: {
        minMgKg: 0.5,
        maxMgKg: 1,
        doseText: "0.5 ~ 1.0 mg/kg",
        route: "정맥(IV) 단회 볼루스",
        note: "후두마비(Laryngeal paralysis) 진단 검사 중 얕은 마취 상태에서 피열연골 외전을 명확히 관찰할 때 사용. 두개내압 상승·경련 환축 주의.",
      },
      cat: {
        minMgKg: 0.5,
        maxMgKg: 1,
        doseText: "0.5 ~ 1.0 mg/kg",
        route: "정맥(IV) 단회 볼루스",
        note: "후두 기능 평가 시 일시적 호흡 자극용(일반 마취 무호흡의 근본 치료는 양압환기 IPPV입니다).",
      },
    },
  },

  // --- 2-D. 경련 제어 · 두개내압(ICP) 하강 (6종) ---
  {
    id: "diazepam-seizure",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "neuro",
    name: "Diazepam (디아제팜 - 급성 경련 제어)",
    drugClass: "1차 항경련제 (뇌전증 중첩증 · 국소마취 독성 경련)",
    concentrations: [{ value: 5, label: "5 mg/mL (0.5% 표준)" }],
    antagonistId: "flumazenil",
    antagonistName: "Flumazenil (플루마제닐)",
    bsavaRef: "BSAVA 14장 표 14.9 / 28장 400쪽",
    cautionFlags: ["hepatic_disease"],
    recommendedForFlags: ["icp_neuro"],
    species: {
      dog: {
        minMgKg: 0.2,
        maxMgKg: 0.5,
        doseText: "0.2 ~ 0.5 mg/kg IV (직장 투여 시 최대 1~2 mg/kg)",
        route: "정맥(IV) / 직장 내 투여",
        note: "지속 발작·국소마취제 중독 경련의 1차 응급 제어. 효과 미흡 시 2~3회 반복 볼루스 또는 지속주입(0.2~0.5 mg/kg/h) 고려.",
      },
      cat: {
        minMgKg: 0.2,
        maxMgKg: 0.5,
        doseText: "0.2 ~ 0.5 mg/kg IV (직장 투여 시 최대 1~2 mg/kg)",
        route: "정맥(IV) / 직장 내 투여",
        note: "발작 응급 제어용 1차 선택제. 정맥로 미확보 시 직장 내 투여 가능.",
      },
    },
  },
  {
    id: "midazolam-seizure",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "neuro",
    name: "Midazolam (미다졸람 - 급성 경련 제어)",
    drugClass: "수용성 벤조디아제핀 항경련제 (근육·비강 가능)",
    concentrations: [
      { value: 5, label: "5 mg/mL (표준)" },
      { value: 1, label: "1 mg/mL" },
    ],
    antagonistId: "flumazenil",
    antagonistName: "Flumazenil (플루마제닐)",
    bsavaRef: "BSAVA 14장 표 14.9 / 28장 400쪽",
    cautionFlags: [],
    recommendedForFlags: ["icp_neuro", "hepatic_disease"],
    species: {
      dog: {
        minMgKg: 0.2,
        maxMgKg: 0.5,
        doseText: "0.2 ~ 0.5 mg/kg",
        route: "정맥(IV) / 근육(IM) / 비강(IN)",
        note: "수용성이라 정맥로가 아직 확보되지 않은 발작 환축에서 【근육주사(IM) 또는 비강 투여】로도 빠르게 경련을 멈출 수 있습니다.",
      },
      cat: {
        minMgKg: 0.2,
        maxMgKg: 0.5,
        doseText: "0.2 ~ 0.5 mg/kg",
        route: "정맥(IV) / 근육(IM)",
        note: "디아제팜보다 대사체 축적과 간 독성 위험이 적어 고양이 반복 경련 조절에 선호됩니다.",
      },
    },
  },
  {
    id: "phenobarbital-seizure",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "neuro",
    name: "Phenobarbital (페노바르비탈 - 난치성 발작)",
    drugClass: "바르비탈계 항경련제",
    concentrations: [
      { value: 100, label: "100 mg/mL (주사제 표준)" },
      { value: 200, label: "200 mg/mL" },
      { value: 30, label: "30 mg/mL" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 11장 146쪽 / 14장 표 14.9 (195쪽)",
    cautionFlags: ["hepatic_disease", "shock_dehydration"],
    species: {
      dog: {
        minMgKg: 2,
        maxMgKg: 4,
        doseText: "2 ~ 4 mg/kg 단회 볼루스 (누적 최대 20 mg/kg까지 적정)",
        route: "정맥(IV) 완속 투여",
        note: "벤조디아제핀 불응성 지속 발작 시 2~4 mg/kg씩 나누어 천천히 정맥 투여(발현 15~20분 소요, 호흡·혈압 억제 주의).",
      },
      cat: {
        minMgKg: 2,
        maxMgKg: 4,
        doseText: "2 ~ 4 mg/kg 단회 볼루스 (누적 최대 20 mg/kg까지 적정)",
        route: "정맥(IV) 완속 투여",
        note: "급속 정맥 투여 시 심한 저혈압·호흡억제를 유발하므로 천천히 분할 투여하세요.",
      },
    },
  },
  {
    id: "levetiracetam-seizure",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "neuro",
    name: "Levetiracetam (레베티라세탐 / 케프라 - 2차 항경련 부하)",
    drugClass: "SV2A 결합 비진정성 항경련제",
    concentrations: [
      { value: 100, label: "100 mg/mL (500mg/5mL 주사 바이알 표준)" },
    ],
    antagonistId: null,
    bsavaRef: "Ettinger 9판 125장 Fig 125.2 (656쪽) / BSAVA 28장",
    cautionFlags: ["renal_disease"],
    species: {
      dog: {
        minMgKg: 30,
        maxMgKg: 60,
        doseText: "30 ~ 60 mg/kg (생리식염수 동량 희석 후 5~10분 완속 IV)",
        route: "정맥(IV) 완속 / 근육(IM)",
        note: "간 대사 부담과 심폐 억제가 거의 없어 간부전·노령견·중증 경련 중첩증의 최우선 2차 유지 부하 약물입니다.",
      },
      cat: {
        minMgKg: 20,
        maxMgKg: 60,
        doseText: "20 ~ 60 mg/kg (생리식염수 희석 5~10분 완속 IV)",
        route: "정맥(IV) 완속 / 근육(IM)",
        note: "고양이 간독성 위험 없이 안전하게 발작 재발을 차단합니다(중증 신부전 시 유지 간격 조절).",
      },
    },
  },
  {
    id: "mannitol",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "neuro",
    name: "Mannitol 20% (만니톨 - 두개내압 하강)",
    drugClass: "삼투성 이뇨제 (뇌부종 · 쿠싱 반사 응급)",
    concentrations: [
      { value: 200, label: "200 mg/mL (20% 만니톨 표준)" },
      { value: 150, label: "150 mg/mL (15% 만니톨)" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 28장 395, 399쪽 / 31장 표 31.1 (432, 442쪽)",
    cautionFlags: ["shock_dehydration", "heart_disease", "renal_disease"],
    recommendedForFlags: ["icp_neuro"],
    species: {
      dog: {
        minMgKg: 200,
        maxMgKg: 1000,
        doseText: "0.2 ~ 1.0 g/kg (200 ~ 1000 mg/kg)",
        route: "정맥(IV) 15~20분에 걸쳐 완속 투여",
        note: "🧠 15~30분 내 두개내압(ICP)을 급격히 낮춤! 결정 석출 확인 및 인라인 필터 사용, 탈수·심부전·무뇨성 신부전 환축 금기(하단 15분 타이머 활용 권장).",
      },
      cat: {
        minMgKg: 200,
        maxMgKg: 1000,
        doseText: "0.2 ~ 1.0 g/kg (200 ~ 1000 mg/kg)",
        route: "정맥(IV) 15~20분에 걸쳐 완속 투여",
        note: "🧠 두부외상·개두술·심폐소생술 후 뇌부종 조절에 사용. 15~20분 완속 볼루스로 투여하며 급성 폐수종 주의.",
      },
    },
  },
  {
    id: "hypertonic-saline",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "neuro",
    name: "Hypertonic Saline 7.2% (고장성 식염수)",
    drugClass: "고삼투성 수액 (두부외상 뇌압 하강 + 혈압 회복)",
    concentrations: [
      { value: 72, label: "72 mg/mL (7.2~7.5% 고장성 표준)" },
      { value: 45, label: "45 mg/mL (4.5% 고장성)" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 28장 395, 399쪽 / 31장 442쪽",
    cautionFlags: ["heart_disease"],
    recommendedForFlags: ["icp_neuro", "shock_dehydration"],
    species: {
      dog: {
        minMgKg: 72,
        maxMgKg: 288,
        doseText: "1 ~ 4 mL/kg (7.2% 기준)",
        route: "정맥(IV) 15~20분에 걸쳐 완속 투여",
        note: "🧠 이뇨로 혈압을 떨어뜨리지 않고 혈장량을 확장하며 두개내압(ICP)을 낮춰 【저혈압이 동반된 두부외상】에서 만니톨보다 유리! 심한 탈수·고나트륨혈증 주의.",
      },
      cat: {
        minMgKg: 72,
        maxMgKg: 288,
        doseText: "1 ~ 4 mL/kg (7.2% 기준)",
        route: "정맥(IV) 15~20분에 걸쳐 완속 투여",
        note: "🧠 뇌관류압(CPP) 유지를 돕고 뇌부종 완화. 급속 투여 시 서맥·혈압 변동 위험이 있으므로 15~20분간 천천히 투여하세요.",
      },
    },
  },
  {
    id: "furosemide",
    section: "anesthesia",
    anesthesiaStage: "intra",
    intraGroup: "neuro",
    name: "Furosemide (푸로세미드 - 폐수종·뇌부종)",
    drugClass: "루프계 이뇨제 (폐부종 완화 · 뇌척수액 생성 감소)",
    concentrations: [
      { value: 10, label: "10 mg/mL (표준)" },
      { value: 50, label: "50 mg/mL" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 28장 395쪽 / 31장 표 31.1 (432쪽)",
    cautionFlags: ["shock_dehydration", "renal_disease"],
    recommendedForFlags: ["heart_disease"],
    species: {
      dog: {
        minMgKg: 0.5,
        maxMgKg: 2,
        doseText: "뇌압 보조 0.5 ~ 1 mg/kg (급성 폐수종 1 ~ 2 mg/kg)",
        route: "정맥(IV) 단회 볼루스",
        note: "급성 심인성·비심인성 폐수종 또는 두개내압 상승 보조에 사용. 저혈량 쇼크·무뇨 환축 주의 및 전해질(저칼륨) 모니터링.",
      },
      cat: {
        minMgKg: 0.5,
        maxMgKg: 2,
        doseText: "0.5 ~ 2 mg/kg (고양이는 저용량 0.5~1부터 권장)",
        route: "정맥(IV) 단회 볼루스",
        note: "고양이는 이뇨제에 의한 탈수·신전성 질소혈증에 민감하므로 저용량(0.5~1 mg/kg)부터 반응을 평가하세요.",
      },
    },
  },

  // ===========================================================================
  // [마취 탭 3단계: 마취후 (section: "anesthesia", anesthesiaStage: "post")] - 5종
  // ===========================================================================
  {
    id: "atipamezole",
    section: "anesthesia",
    anesthesiaStage: "post",
    name: "Atipamezole (아티파메졸)",
    drugClass: "알파-2 수용체 특이 길항제 (마취 후 신속 각성)",
    reversesLabel: "역전 대상: 덱스메데토미딘 · 메데토미딘",
    concentrations: [{ value: 5, label: "5 mg/mL (표준)" }],
    antagonistId: null,
    bsavaRef: "BSAVA 13장 176~178쪽 / 30장 표 30.5 (423쪽)",
    cautionFlags: [],
    species: {
      dog: {
        minMgKg: 0.01,
        maxMgKg: 0.1,
        doseText: "10 ~ 100 µg/kg (덱스메데토미딘의 10배 · 메데토미딘의 5배)",
        route: "근육(IM) (CPR 응급 시에만 IV)",
        note: "💡 부피 규칙(강아지): 덱스메데토미딘(0.5mg/mL) 또는 메데토미딘(1mg/mL) 투여 부피(mL)와 【동일한 1:1 부피(mL)】를 근육주사! 알파-2 진통도 함께 소실되므로 탭 3 진통제를 먼저 확보하세요.",
      },
      cat: {
        minMgKg: 0.005,
        maxMgKg: 0.05,
        doseText: "5 ~ 50 µg/kg (덱스메데토미딘의 5배 · 메데토미딘의 2.5배)",
        route: "근육(IM) (CPR 응급 시에만 IV)",
        note: "💡 부피 규칙(고양이): 덱스메데토미딘(0.5mg/mL) 또는 메데토미딘(1mg/mL) 투여 부피(mL)의 【절반(1/2) 부피(mL)】를 근육주사! 케타민 병용 묘는 케타민 투여 30~45분 이후 역전 권장.",
      },
    },
  },
  {
    id: "flumazenil",
    section: "anesthesia",
    anesthesiaStage: "post",
    name: "Flumazenil (플루마제닐)",
    drugClass: "벤조디아제핀 수용체 특이 길항제",
    reversesLabel: "역전 대상: 미다졸람 · 디아제팜 · 졸라제팜(졸레틸)",
    concentrations: [{ value: 0.1, label: "0.1 mg/mL (100 µg/mL 표준)" }],
    antagonistId: null,
    bsavaRef: "BSAVA 13장 179쪽 / 30장 표 30.5 / 31장 442쪽",
    cautionFlags: ["icp_neuro"],
    species: {
      dog: {
        minMgKg: 0.01,
        maxMgKg: 0.03,
        doseText: "0.01 ~ 0.03 mg/kg (10 ~ 30 µg/kg)",
        route: "정맥(IV) 천천히 투여",
        note: "마취 후 미다졸람·디아제팜 과진정 및 회복 지연 시 신속 역전. 간질 병력 환축이나 졸레틸 투여 견에서는 경련·흥분 유발 가능성에 유의하세요.",
      },
      cat: {
        minMgKg: 0.01,
        maxMgKg: 0.03,
        doseText: "0.01 ~ 0.03 mg/kg (10 ~ 30 µg/kg)",
        route: "정맥(IV) 천천히 투여",
        note: "벤조디아제핀에 의한 회복 지연 시 반응을 보며 서서히 정맥 투여(반감기가 짧아 재진정 여부 관찰).",
      },
    },
  },
  {
    id: "naloxone",
    section: "anesthesia",
    anesthesiaStage: "post",
    name: "Naloxone (날록손 - 완전 역전)",
    drugClass: "완전 오피오이드 수용체 길항제 (뮤 · 카파 차단)",
    reversesLabel: "역전 대상: 모르핀 · 메타돈 · 펜타닐 · 부프레노르핀 · 부토르파놀",
    concentrations: [
      { value: 0.4, label: "0.4 mg/mL (표준)" },
      { value: 1, label: "1 mg/mL" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 10장 표 10.1, 10.2 / 30장 표 30.5 / 31장 442쪽",
    cautionFlags: ["heart_disease"],
    species: {
      dog: {
        minMgKg: 0.004,
        maxMgKg: 0.04,
        doseText: "0.004 ~ 0.04 mg/kg (희석 분할 적정!)",
        route: "정맥(IV) 희석 적정 / 근육(IM)",
        note: "마취 후 심각한 오피오이드 호흡억제 역전(30~60분 지속). 급속 전량 투여 시 진통까지 소실되어 극심한 통증·빈맥·교감신경 흥분이 오므로 저용량부터 호흡만 회복될 때까지 적정하세요.",
      },
      cat: {
        minMgKg: 0.004,
        maxMgKg: 0.04,
        doseText: "0.004 ~ 0.04 mg/kg",
        route: "정맥(IV) 희석 분할 적정",
        note: "부프레노르핀 역전 시에는 상위 용량(0.03 mg/kg 이상)이 필요할 수 있음. 날록손 반감기가 짧으므로 재진정·호흡저하 재발을 1~2시간 관찰하세요.",
      },
    },
  },
  {
    id: "butorphanol-reversal",
    section: "anesthesia",
    anesthesiaStage: "post",
    name: "Butorphanol (부토르파놀 - 진통 유지 부분 역전)",
    drugClass: "뮤-길항 / 카파-작용을 이용한 마취 후 오피오이드 부분 역전",
    reversesLabel: "역전 대상: 모르핀 · 메타돈 · 펜타닐 회복기 과진정·호흡억제",
    concentrations: [
      { value: 10, label: "10 mg/mL (표준)" },
      { value: 2, label: "2 mg/mL" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 10장 132쪽 / 22장 316쪽",
    cautionFlags: ["mdr1_breed"],
    species: {
      dog: {
        minMgKg: 0.1,
        maxMgKg: 0.4,
        doseText: "0.1 ~ 0.4 mg/kg",
        route: "정맥(IV) 식염수 희석 분할",
        note: "마취 후 순수 뮤-오피오이드의 호흡억제·과진정을 깨우면서 카파 수용체 매개 기본 진통은 남겨둘 때 매우 유용! 식염수 5~10 mL에 희석해 소량씩 적정하세요.",
      },
      cat: {
        minMgKg: 0.1,
        maxMgKg: 0.4,
        doseText: "0.1 ~ 0.4 mg/kg",
        route: "정맥(IV) 식염수 희석 분할",
        note: "날록손 투여 시 우려되는 급격한 수술 후 통증 폭발 없이 회복기 호흡저하·불쾌감을 완화할 때 탁월합니다.",
      },
    },
  },
  {
    id: "neostigmine",
    section: "anesthesia",
    anesthesiaStage: "post",
    name: "Neostigmine (네오스티그민 - 근이완 역전)",
    drugClass: "항콜린에스테라아제 (비탈분극성 신경근 차단 역전)",
    reversesLabel: "역전 대상: 아트라쿠륨 · 로쿠로늄 잔류 근이완",
    concentrations: [
      { value: 0.5, label: "0.5 mg/mL (표준)" },
      { value: 2.5, label: "2.5 mg/mL" },
    ],
    antagonistId: null,
    bsavaRef: "BSAVA 16장 223~224쪽",
    cautionFlags: ["heart_disease"],
    species: {
      dog: {
        minMgKg: 0.01,
        maxMgKg: 0.05,
        doseText: "0.01 ~ 0.05 mg/kg (항콜린제 선투여 필수!)",
        route: "정맥(IV) 글리코피롤레이트/아트로핀 병용",
        note: "⚠️ 심한 서맥·기관지수축·침분비 방지를 위해 반드시 글리코피롤레이트(0.005~0.01 mg/kg) 또는 아트로핀(0.02 mg/kg)을 먼저/함께 투여하세요.",
      },
      cat: {
        minMgKg: 0.01,
        maxMgKg: 0.05,
        doseText: "0.01 ~ 0.05 mg/kg (항콜린제 선투여 필수!)",
        route: "정맥(IV) 글리코피롤레이트/아트로핀 병용",
        note: "비탈분극성 근이완제 회복 촉진. 반드시 항콜린제와 병용하며 자발호흡 및 연하반사 완전 회복 확인 후 발관하세요.",
      },
    },
  },
] as const;

export const ANALGESIA_DRUGS = BSAVA_DRUGS.filter(
  (d) => d.section === "analgesia",
);

export const ANESTHESIA_DRUGS = BSAVA_DRUGS.filter(
  (d) => d.section === "anesthesia",
);
