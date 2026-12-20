// =============================================================================
// 원서 5종(Tobias > Fossum 외과, Ettinger 9판 내과, Plumb's 7판 약전) 정형 임상 지식베이스
// - 탭 1: 감별진단(DDx) 폴백 매칭 및 표준 진단명 연동
// - 탭 2: 외과 질환별 술전 안정화 · 수술 적기 · 예방적 항생제 및 Plumb's 정형 약물 계산
// =============================================================================

import type { PatientRiskFlag, Species } from "./clinical-types";

export interface SurgicalProtocolGuide {
  id: string;
  diagnosisMatchKeywords: readonly string[];
  titleKo: string;
  sourceBook: "Tobias Surgery (1순위)" | "Tobias & Fossum 5판";
  timingVerdict: "초응급 즉시 수술 (안정화 동시 진행)" | "선행 내과 안정화(2~6시간) 후 당일 응급 수술" | "내과적 감압·전해질 교정 완료 후 계획 수술";
  stabilizationGoals: readonly string[];
  prophylacticAntibiotic: {
    recommended: boolean;
    drugName: string;
    doseMgKg: number;
    timingRule: string;
  };
  surgicalPearls: readonly string[];
  linkedCriPreset?: "LIDOCAINE_VT" | "NOREPINEPHRINE" | "DOBUTAMINE";
}

export const TOBIAS_SURGICAL_PROTOCOLS: readonly SurgicalProtocolGuide[] = [
  {
    id: "pyometra",
    diagnosisMatchKeywords: ["자궁축농증", "pyometra", "자궁"],
    titleKo: "자궁축농증 (Pyometra — 개방형/폐쇄형)",
    sourceBook: "Tobias Surgery (1순위)",
    timingVerdict: "선행 내과 안정화(2~6시간) 후 당일 응급 수술",
    stabilizationGoals: [
      "패혈증·내독소혈증 및 신전성 질소혈증 교정을 위해 등장성 정질액 수액 소생(탈수량의 절반 이상 선교정)을 먼저 시행합니다.",
      "수술 지연 시 자궁 파열·복막염 위험이 높으므로 저혈압·저혈당·심한 전해질 이상을 교정하는 즉시 OHE에 진입합니다.",
      "패혈성 혈관확장 저혈압이 수액 볼루스에 불응하면 노르에피네프린 CRI(0.05~2 µg/kg/min)를 병행합니다.",
    ],
    prophylacticAntibiotic: {
      recommended: true,
      drugName: "Cefazolin 22 mg/kg IV (패혈증/파열 시 + Enrofloxacin 또는 Ampicillin-Sulbactam 광범위 전환)",
      doseMgKg: 22,
      timingRule: "수액 개시 및 혈액배양/채혈 직후 즉시 정맥 투여 시작, 수술 중 90분마다 재투여",
    },
    surgicalPearls: [
      "약해진 자궁벽 파열 방지를 위해 복벽 절개를 충분히 넓히고 자궁을 복강 밖으로 부드럽게 거상 후 패킹(Laparotomy sponge 격리)합니다.",
      "난소 동정맥 결찰 후 자궁경부(Cervix) 직전방에서 남는 자궁 조직이 없도록 완전 절제(잔존 시 Stump pyometra 위험)합니다.",
      "패혈성 복막염 동반 시 따뜻한 멸균 생리식염수(≥ 200 mL/kg)로 복강을 충분히 세척하고 배양 검사를 의뢰합니다.",
    ],
    linkedCriPreset: "NOREPINEPHRINE",
  },
  {
    id: "gdv",
    diagnosisMatchKeywords: ["위확장", "염전", "gdv"],
    titleKo: "위확장-염전 증후군 (GDV)",
    sourceBook: "Tobias Surgery (1순위)",
    timingVerdict: "초응급 즉시 수술 (안정화 동시 진행)",
    stabilizationGoals: [
      "후대정맥 압박을 피하기 위해 반드시 【앞다리(요골피정맥/경정맥)에 대구경 IV 카테터 2개】를 확보하고 쇼크 수액(20~30 mL/kg 볼루스 또는 7.2% 고장성식염수 4 mL/kg)을 개시합니다.",
      "마취 유도 전 구위관(Orogastric tube) 또는 경피 트로카(Trocarization)로 위내 가스를 즉시 감압해 횡격막 호흡 억제와 정맥 환류를 회복시킵니다.",
      "혈장 젖산(Lactate) 초기 수치 및 수액 후 50% 이상 감소 여부가 위벽 괴사·생존율의 핵심 예후 지표입니다 (Ettinger Ch. 261).",
    ],
    prophylacticAntibiotic: {
      recommended: true,
      drugName: "Cefazolin 22 mg/kg IV (위벽 괴사 절제 시 Cefoxitin 또는 Ampicillin-Sulbactam)",
      doseMgKg: 22,
      timingRule: "마취 유도 30분 전 IV 투여, 수술 시간 90분 경과마다 반복",
    },
    surgicalPearls: [
      "시계 방향 염전이 가장 흔하며, 술자 위치(우측 서기)에서 유문부를 복측을 거쳐 우측 정상 해부학 위치로 정복한 뒤 위벽(특히 대만부·기저부) 생존성을 평가합니다.",
      "재발률(미고정 시 >70~80% → 고정 시 <5%) 차단을 위해 【우측 절개 위고정술(Incisional Gastropexy)】을 반드시 시행합니다.",
      "술전·술후 12~36시간 내 허혈-재관류 손상으로 심실성 빈맥(VT)이 호발하므로 ECG 연속 감시 및 2% 리도카인 볼루스/CRI를 준비하세요.",
    ],
    linkedCriPreset: "LIDOCAINE_VT",
  },
  {
    id: "gi_foreign_body",
    diagnosisMatchKeywords: ["이물", "장폐색", "선형", "foreign body"],
    titleKo: "위장관 이물 / 소장 선형 이물 폐색",
    sourceBook: "Tobias & Fossum 5판",
    timingVerdict: "선행 내과 안정화(2~6시간) 후 당일 응급 수술",
    stabilizationGoals: [
      "상부 위장관 구토로 인한 저염소·저칼륨 대사성 알칼리증 및 탈수를 0.9% NaCl + KCl 보충으로 먼저 교정합니다 (천공·복막염 의심 시 조기 개복).",
      "기계적 장폐색이 의심될 때는 메토클로프라미드 등 위장관 운동촉진제(Prokinetics) 투여가 장천공을 유발하므로 절대 금기입니다!",
    ],
    prophylacticAntibiotic: {
      recommended: true,
      drugName: "Cefazolin 22 mg/kg IV (하부 소장·대장 절개 시 혐기성 커버 추가)",
      doseMgKg: 22,
      timingRule: "피부 절개 30~60분 전 IV 투여 완료, 오염 없는 장절개 시 술후 24시간 이내 중단",
    },
    surgicalPearls: [
      "고양이·개 선형 이물(실·끈)은 반드시 【혀 밑(설하부) 고정 부위와 유문부】를 먼저 확인해 절단·해제해야 합니다.",
      "선형 이물은 장간막 부착부(Mesenteric border)를 파고들어 천공을 일으키므로 다발성 장절개술로 장력을 제거하며 회수하고, 절개선은 건강한 원위부 반장간막 측(Antimesenteric)에 가합니다.",
      "봉합 후 생리식염수 누출 검사(Leak test) 및 대망 피복(Omentalization)을 시행하고 술후 조기 소량 장관 영양을 개시합니다.",
    ],
  },
  {
    id: "feline_uo",
    diagnosisMatchKeywords: ["하부요로", "요도폐색", "uo", "폐색"],
    titleKo: "고양이 하부요로계 폐색 (Feline Urethral Obstruction)",
    sourceBook: "Tobias & Fossum 5판",
    timingVerdict: "내과적 감압·전해질 교정 완료 후 계획 수술",
    stabilizationGoals: [
      "마취·진정 또는 요도 카테터 삽입 전 반드시 【심전도(서맥) 및 혈청 칼륨(K+)】을 최우선 확인하세요! K+ > 7.0 또는 서맥 시 10% 글루콘산칼슘 + 인슐린/포도당 교정이 생명 구조 1순위입니다.",
      "전신마취 대신 케타민 저용량·부토르파놀/부프레노르핀 + 미추(Coccygeal) 경막외 마취로 혈역학을 보존하며 역행성 수압 개통(Hydropropulsion)을 시행합니다.",
      "개통 직후 폐색 후 이뇨(Post-obstructive diuresis)로 시간당 대량 소변 손실이 발생하므로 소변량을 계량(Ins & Outs)해 수액과 K+ 저하를 실시간 매칭합니다.",
    ],
    prophylacticAntibiotic: {
      recommended: false,
      drugName: "무균 카테터 장착 중 예방적 항생제 루틴 투여 비권장 (내성균 감염 유발 위험)",
      doseMgKg: 0,
      timingRule: "카테터 제거 후 배양 검사에 근거해 세균성 요로감염 확인 시에만 투여 (회음요도루성형술 PU 수술 시에만 Cefazolin 예방 투여)",
    },
    surgicalPearls: [
      "방광 천자 감압(Decompressive cystocentesis)은 역압을 낮춰 카테터 개통을 돕습니다.",
      "반복 재발성 폐색이나 교정 불가능한 요도 협착·파열 시 전해질과 질소혈증을 완전히 정상화한 뒤 회음요도루성형술(PU: 망울요도선까지 충분한 박리가 협착 방지의 핵심!)을 시행합니다.",
    ],
  },
  {
    id: "ivdd",
    diagnosisMatchKeywords: ["추간판", "디스크", "ivdd", "마비"],
    titleKo: "흉요추/경추 추간판 질환 (IVDD)",
    sourceBook: "Tobias & Fossum 5판",
    timingVerdict: "선행 내과 안정화(2~6시간) 후 당일 응급 수술",
    stabilizationGoals: [
      "심부통각(Deep Pain Perception) 소실 환축은 소실 후 24~48시간 이내 감압술(Hemilaminectomy) 여부가 보행 회복 예후를 결정하며 진행성 척수연화증(10~30%) 가능성을 보호자에게 사전 고지합니다.",
      "척수 관류 유지를 위해 마취 전후 저혈압(MAP < 70 mmHg)을 철저히 예방하세요.",
      "스테로이드(고용량 MPSS/덱사메타손)는 신경 회복 이득 대비 위장관 출혈·천공 부작용이 커 비권장되며, 이미 투여된 경우 NSAID 중복을 엄격히 차단합니다.",
    ],
    prophylacticAntibiotic: {
      recommended: true,
      drugName: "Cefazolin 22 mg/kg IV",
      doseMgKg: 22,
      timingRule: "절개 30~60분 전 IV 투여, 수술 중 90분 간격 반복",
    },
    surgicalPearls: [
      "CT / MRI로 정확한 압박 분절과 좌·우 편측성을 확정한 뒤 편측 추궁절제술 및 창문형 섬유륜 절개(Fenestration)를 시행합니다.",
      "술후 방광 압박 배뇨(상위운동신경원성 긴장 방광 시 프라조신 + 디아제팜 고려), 욕창 예방 및 물리재활을 병행합니다.",
    ],
  },
];

// =============================================================================
// Plumb's 7판 기반 내·외과 다빈도 정형 처방 약물 마스터 (검색 및 체중별 즉시 계산용)
// =============================================================================
export type PlumbsDrugDomain =
  | "antibiotic"
  | "immuno_steroid"
  | "bp_vascular"
  | "tox_emetic";

export interface PlumbsFormularyItem {
  id: string;
  domain: PlumbsDrugDomain;
  nameKo: string;
  nameEn: string;
  routeAndFreq: string;
  dogDoseMgKg: { min: number; max: number; target: number } | null;
  catDoseMgKg: { min: number; max: number; target: number } | null;
  defaultStrengthMg: number;
  strengthUnit: "mg/정" | "mg/mL" | "mg/캡슐";
  allowSplit?: boolean;
  contraindicationFlags?: readonly PatientRiskFlag[];
  clinicalWarning: string;
}

export const PLUMBS_DOMAIN_LABELS: Record<PlumbsDrugDomain, string> = {
  antibiotic: "🦠 항생·항균제",
  immuno_steroid: "🛡️ 스테로이드 · 면역억제제",
  bp_vascular: "🩸 혈압 · 지혈 · 항혈전",
  tox_emetic: "🧪 중독 · 구토유발 · 해독",
};

export const PLUMBS_FORMULARY_DRUGS: readonly PlumbsFormularyItem[] = [
  {
    id: "amoxi_clav",
    domain: "antibiotic",
    nameKo: "아목시실린-클라불란산 (클라바목스)",
    nameEn: "Amoxicillin-Clavulanate",
    routeAndFreq: "PO q12h (식후)",
    dogDoseMgKg: { min: 12.5, max: 25, target: 15 },
    catDoseMgKg: { min: 12.5, max: 20, target: 13.75 },
    defaultStrengthMg: 62.5,
    strengthUnit: "mg/정",
    clinicalWarning:
      "피부·연부조직·하부요로·구강 다빈도 1차 항생제. 습기에 약하므로 투여 직전 블리스터를 개봉하고 위장 장애 시 식사와 함께 급여하세요.",
  },
  {
    id: "cefazolin_inj",
    domain: "antibiotic",
    nameKo: "세파졸린 주사 (외과 예방·입원 1차)",
    nameEn: "Cefazolin Sodium Inj.",
    routeAndFreq: "IV (3~5분 완속) / IM q8h (수술 중 90분마다)",
    dogDoseMgKg: { min: 20, max: 25, target: 22 },
    catDoseMgKg: { min: 20, max: 25, target: 22 },
    defaultStrengthMg: 100,
    strengthUnit: "mg/mL",
    clinicalWarning:
      "외과 수술 예방적 항생제 표준(22 mg/kg). 피부 절개 30~60분 전 조직 농도 도달이 필수이며 급속 IV 시 구토를 유발할 수 있습니다.",
  },
  {
    id: "cephalexin",
    domain: "antibiotic",
    nameKo: "세팔렉신 경구 (표재성 농피증·연부조직)",
    nameEn: "Cephalexin",
    routeAndFreq: "PO q12h",
    dogDoseMgKg: { min: 22, max: 30, target: 25 },
    catDoseMgKg: { min: 15, max: 25, target: 22 },
    defaultStrengthMg: 250,
    strengthUnit: "mg/캡슐",
    clinicalWarning:
      "피부 포도상구균 감염 표준(22~30 mg/kg q12h). 중증 신부전 환축에서는 투여 간격을 q24h로 연장하세요.",
  },
  {
    id: "enrofloxacin",
    domain: "antibiotic",
    nameKo: "엔로플록사신 (바이트릴)",
    nameEn: "Enrofloxacin",
    routeAndFreq: "PO / SC / 희석 완속 IV q24h",
    dogDoseMgKg: { min: 5, max: 20, target: 10 },
    catDoseMgKg: { min: 2.5, max: 5, target: 5 },
    defaultStrengthMg: 50,
    strengthUnit: "mg/정",
    contraindicationFlags: ["pregnant_lactating"],
    clinicalWarning:
      "🚨 [고양이 절대 주의] 고양이는 일일 5 mg/kg 초과 시 급성 비가역적 망막 변성(실명!) 위험이 높으므로 프라도플록사신/마보플록사신을 우선 권장합니다. 성장기 연골 손상 주의, 제산제·수크랄페이트·철분과 2시간 간격 분리!",
  },
  {
    id: "marbofloxacin",
    domain: "antibiotic",
    nameKo: "마보플록사신 (마보실)",
    nameEn: "Marbofloxacin",
    routeAndFreq: "PO q24h",
    dogDoseMgKg: { min: 2.75, max: 5.5, target: 4 },
    catDoseMgKg: { min: 2.75, max: 5.5, target: 4 },
    defaultStrengthMg: 25,
    strengthUnit: "mg/정",
    contraindicationFlags: ["pregnant_lactating"],
    clinicalWarning:
      "고양이에서 엔로플록사신 대비 망막 독성 안전역이 넓은 플로로퀴놀론계 항생제입니다. 칼슘·알루미늄·수크랄페이트와 동시 복용 시 흡수가 저하됩니다.",
  },
  {
    id: "doxycycline",
    domain: "antibiotic",
    nameKo: "독시사이클린 (리케차·진드기·마이코플라즈마·호흡기)",
    nameEn: "Doxycycline Hyclate/Monohydrate",
    routeAndFreq: "PO q12h (또는 10 mg/kg q24h)",
    dogDoseMgKg: { min: 5, max: 10, target: 5 },
    catDoseMgKg: { min: 5, max: 10, target: 5 },
    defaultStrengthMg: 100,
    strengthUnit: "mg/정",
    contraindicationFlags: ["pregnant_lactating"],
    clinicalWarning:
      "🚨 [고양이·소형견 식도협착 경고] 정제/캡슐을 마른 상태로 삼키면 심각한 식도 궤양·협착이 발생하므로 투약 직후 반드시 【물 5~6 mL 또는 습식 사료】를 먹여 위로 내려보내세요!",
  },
  {
    id: "metronidazole",
    domain: "antibiotic",
    nameKo: "메트로니다졸 (혐기성 감염 · 원충)",
    nameEn: "Metronidazole",
    routeAndFreq: "PO / 완속 IV q12h",
    dogDoseMgKg: { min: 10, max: 15, target: 12.5 },
    catDoseMgKg: { min: 7.5, max: 12.5, target: 10 },
    defaultStrengthMg: 250,
    strengthUnit: "mg/정",
    contraindicationFlags: ["hepatic_disease", "pregnant_lactating"],
    clinicalWarning:
      "고용량(>30~50 mg/kg/day) 또는 간부전 환축에서 중추성 전정계 신경독성(안구진탕·운동실조·경련)을 유발하므로 최근 GI 가이드라인에 따라 저용량·단기 투여를 엄수하고 간질환 시 50% 감량하세요.",
  },
  {
    id: "clindamycin",
    domain: "antibiotic",
    nameKo: "클린다마이신 (치주·골수염·톡소플라즈마·혐기성)",
    nameEn: "Clindamycin",
    routeAndFreq: "PO q12h",
    dogDoseMgKg: { min: 5.5, max: 11, target: 11 },
    catDoseMgKg: { min: 5.5, max: 12.5, target: 11 },
    defaultStrengthMg: 75,
    strengthUnit: "mg/캡슐",
    clinicalWarning:
      "톡소플라즈마증은 12.5 mg/kg q12h 적용. 고양이에서 식도염 방지를 위해 투약 후 물을 급여하세요.",
  },
  {
    id: "prednisolone_antiinflam",
    domain: "immuno_steroid",
    nameKo: "프레드니솔론 — 생리적·항염증 용량",
    nameEn: "Prednisolone (Anti-inflammatory)",
    routeAndFreq: "PO q12~24h (점진적 감량)",
    dogDoseMgKg: { min: 0.5, max: 1.0, target: 0.5 },
    catDoseMgKg: { min: 1.0, max: 2.0, target: 1.0 },
    defaultStrengthMg: 5,
    strengthUnit: "mg/정",
    clinicalWarning:
      "🚫 NSAIDs와 동시 투여 절대 금기(최소 5~7일 워시아웃)! 고양이는 프레드니손(Prednisone)의 간내 전환율이 낮으므로 반드시 활성형인 【프레드니솔론(Prednisolone)】을 처방하세요.",
  },
  {
    id: "prednisolone_immuno",
    domain: "immuno_steroid",
    nameKo: "프레드니솔론 — 면역억제 용량 (IMHA · ITP · 면역매개질환)",
    nameEn: "Prednisolone (Immunosuppressive)",
    routeAndFreq: "PO q12h 분복 (대형견은 40~50 mg/m² BSA 상한 권장!)",
    dogDoseMgKg: { min: 1.5, max: 2.0, target: 2.0 },
    catDoseMgKg: { min: 2.0, max: 4.0, target: 2.0 },
    defaultStrengthMg: 5,
    strengthUnit: "mg/정",
    contraindicationFlags: ["heart_disease"],
    clinicalWarning:
      "25 kg 이상 대형견에게 2 mg/kg을 그대로 쓰면 심각한 근위축·위궤양·혈전 부작용이 오므로 일일 50 mg/m²(최대 60~80 mg/day)를 넘지 않도록 감량하세요. 고양이 당뇨·울혈성 심부전 유발 주의!",
  },
  {
    id: "mycophenolate",
    domain: "immuno_steroid",
    nameKo: "마이코페놀레이트 모페틸 (2차 면역억제제)",
    nameEn: "Mycophenolate Mofetil",
    routeAndFreq: "PO q12h",
    dogDoseMgKg: { min: 7, max: 10, target: 10 },
    catDoseMgKg: { min: 8, max: 10, target: 10 },
    defaultStrengthMg: 250,
    strengthUnit: "mg/캡슐",
    allowSplit: false,
    clinicalWarning:
      "출혈성 설사 등 위장관 부작용을 줄이기 위해 일일 20 mg/kg(10 mg/kg q12h) 이하로 시작하세요. 최기형성 약물이므로 캡슐을 임의로 열거나 분쇄할 때 장갑·마스크 착용이 필수입니다.",
  },
  {
    id: "amlodipine",
    domain: "bp_vascular",
    nameKo: "암로디핀 (고양이 1차 고혈압 · 개 후부하/고혈압)",
    nameEn: "Amlodipine Besylate",
    routeAndFreq: "PO q24h",
    dogDoseMgKg: { min: 0.1, max: 0.25, target: 0.1 },
    catDoseMgKg: { min: 0.125, max: 0.25, target: 0.18 },
    defaultStrengthMg: 5,
    strengthUnit: "mg/정",
    clinicalWarning:
      "고양이 전신 고혈압 1차 선택약: 일반적으로 고양이 마리당 0.625 mg(5mg 정의 1/8) ~ 1.25 mg(1/4정) PO q24h로 시작해 7일 후 혈압(<150 mmHg 목표)을 재측정합니다 (Ettinger Ch. 301).",
  },
  {
    id: "telmisartan",
    domain: "bp_vascular",
    nameKo: "텔미사르탄 (세민트라 · 단백뇨 PLN & 고혈압 ARB)",
    nameEn: "Telmisartan",
    routeAndFreq: "PO q24h",
    dogDoseMgKg: { min: 1.0, max: 1.0, target: 1.0 },
    catDoseMgKg: { min: 1.0, max: 1.5, target: 1.0 },
    defaultStrengthMg: 40,
    strengthUnit: "mg/정",
    contraindicationFlags: ["shock_dehydration", "pregnant_lactating"],
    clinicalWarning:
      "탈수·급성 신손상(AKI)·저혈압 환축에서는 사구체 여과율을 급격히 떨어뜨릴 수 있으므로 반드시 수화 안정 후 개시하고 1주 내 Cre·K+·혈압을 재검하세요.",
  },
  {
    id: "tranexamic_acid",
    domain: "bp_vascular",
    nameKo: "트라넥삼산 (항섬유소용해 지혈제 · 혈복강/수술 출혈)",
    nameEn: "Tranexamic Acid",
    routeAndFreq: "완속 IV (15~20분) 또는 PO q8h",
    dogDoseMgKg: { min: 10, max: 15, target: 10 },
    catDoseMgKg: { min: 10, max: 10, target: 10 },
    defaultStrengthMg: 100,
    strengthUnit: "mg/mL",
    clinicalWarning:
      "급속 IV 투여 시 심한 오심·구토·저혈압을 유발하므로 반드시 15~20분에 걸쳐 천천히 투여하세요. 혈전색전증(IMHA·DIC 과응고) 위험 환축에서는 주의!",
  },
  {
    id: "apomorphine_emetic",
    domain: "tox_emetic",
    nameKo: "아포모르핀 (개 전용 급성 독물 섭취 최토제)",
    nameEn: "Apomorphine HCl",
    routeAndFreq: "개 전용: IV (0.03 mg/kg) 또는 결막낭 점안 후 세척",
    dogDoseMgKg: { min: 0.02, max: 0.04, target: 0.03 },
    catDoseMgKg: null,
    defaultStrengthMg: 1,
    strengthUnit: "mg/mL",
    clinicalWarning:
      "고양이에서는 효과가 없고 흥분만 유발하므로 금기(고양이 최토는 덱스메데토미딘 7~10 µg/kg IM 사용)! 의식 저하·경련·부식성 물질·석유류 섭취 시 흡인성 폐렴 위험으로 구토 유발 절대 금기!",
  },
  {
    id: "activated_charcoal",
    domain: "tox_emetic",
    nameKo: "약용 활성탄 (독물 위장관 흡착제)",
    nameEn: "Activated Charcoal",
    routeAndFreq: "PO (구토 제어 및 기도 보호 확인 후 1회 또는 장간순환 독물 시 반복)",
    dogDoseMgKg: { min: 1000, max: 2000, target: 1500 },
    catDoseMgKg: { min: 1000, max: 2000, target: 1000 },
    defaultStrengthMg: 200,
    strengthUnit: "mg/mL",
    clinicalWarning:
      "1 ~ 2 g/kg (= 1,000 ~ 2,000 mg/kg). 자일리톨·알코올·중금속(철)·부식제에는 흡착 효과가 없으며, 고나트륨혈증과 오연(흡인성 폐렴)을 철저히 감시하세요.",
  },
];

// =============================================================================
// 결정론적 오프라인/폴백 한국어 문진 -> 영문 Problem List & 감별진단(DDx) 분석기
// (네트워크 단절 또는 API 지연 시에도 0.01초 만에 교과서 기반 응급 트리아지를 보장합니다)
// =============================================================================
export interface DdxAnalysisItem {
  diagnosisKo: string;
  diagnosisEn: string;
  domain: "internal" | "surgery" | "emergency";
  priorityBook: string;
  likelihood: "high" | "moderate" | "rule_out";
  rationaleKo: string;
  keyTestsKo: string;
  linkedPresetDx: string;
}

export interface DdxAnalysisResponse {
  source: "gemini-4-hydrogen" | "deterministic-fallback";
  englishProblemList: string[];
  triageUrgency: "immediate_life_threatening" | "urgent_stabilization" | "routine_workup";
  redFlags: string[];
  differentials: DdxAnalysisItem[];
  initialWorkupPlan: string[];
}

export function buildDeterministicDdxFallback(params: {
  species: Species;
  weightKg: number;
  sexNeuter: string;
  historyText: string;
  vitalsText: string;
}): DdxAnalysisResponse {
  const combined = `${params.historyText} ${params.vitalsText}`.toLowerCase();
  const problems: string[] = [];
  const redFlags: string[] = [];
  const ddx: DdxAnalysisItem[] = [];
  const workup = new Set<string>([
    "기본 신체검사(점막색·CRT·혈압·체온) 및 정맥혈 가스·전해질·젖산(Lactate)",
    "CBC / 혈청 생화학 패널(신장·간·혈당·총단백/알부민)",
  ]);
  let urgency: DdxAnalysisResponse["triageUrgency"] = "routine_workup";

  if (/경련|발작|강직|거품|의식|seizure|tremor/.test(combined)) {
    urgency = "immediate_life_threatening";
    problems.push("Acute generalized/focal seizures or altered mentation");
    redFlags.push("지속 경련(5분 이상) 또는 의식 미회복 군발 발작 시 고체온·저산소성 뇌손상 위험 — 즉시 미다졸람 및 혈당/칼슘 확인!");
    workup.add("즉시 현장 혈당(BG) · 이온화 칼슘(iCa) · 암모니아(NH3) 측정");
    ddx.push({
      diagnosisKo: "경련 중첩증 / 특발성·대사성·구조적 뇌전증",
      diagnosisEn: "Status Epilepticus / Metabolic or Structural Epilepsy",
      domain: "emergency",
      priorityBook: "Ettinger 9th Ed. Ch. 125 & 247",
      likelihood: "high",
      rationaleKo: "급성 경련 소견으로 즉각적인 벤조디아제핀 제압과 저혈당·저칼슘·간성뇌증·중독 배제가 필요합니다.",
      keyTestsKo: "즉시 BG, iCa, 전해질, 담즙산/암모니아, 안정화 후 뇌 MRI/CSF 검토",
      linkedPresetDx: "경련 중첩증 (Status Epilepticus)",
    });
  }

  if (/호흡|기침|거품|개구호흡|청색증|심잡음|폐수종|dyspnea|murmur/.test(combined)) {
    urgency = "immediate_life_threatening";
    problems.push("Tachypnea / Respiratory distress / Suspected pulmonary edema");
    redFlags.push("호흡곤란 환축 무리한 보정·채혈 금지(산소 선공급 + 부토르파놀 진정 우선, 급성 심부전 시 IV 유지수액 금기!)");
    workup.add("현장 흉부 초음파(TFAST: B-lines / 흉수 / LA:Ao 비율) 및 안정 후 흉부 방사선");
    ddx.push({
      diagnosisKo:
        params.species === "cat"
          ? "고양이 비대성 심근병증(HCM) 급성 폐수종 / 흉수"
          : "이첨판 폐쇄부전증 (MMVD Stage C 급성 심원성 폐수종)",
      diagnosisEn:
        params.species === "cat"
          ? "Feline HCM with CHF / Pleural Effusion"
          : "ACVIM Stage C MMVD Cardiogenic Pulmonary Edema",
      domain: "internal",
      priorityBook: "Ettinger 9th Ed. Ch. 229, 232 & 234",
      likelihood: "high",
      rationaleKo: "빈호흡·기침·심잡음/개구호흡 소견으로 좌심방압 상승에 의한 심원성 폐수종 또는 흉수를 최우선 감별해야 합니다.",
      keyTestsKo: "TFAST(B-line, 흉수, LA 확장), NT-proBNP, 혈압, 안정 후 심장초음파",
      linkedPresetDx: "이첨판 폐쇄부전증 (MMVD B2/C)",
    });
  }

  if (/생리|자궁|농|다음다뇨|미중성화|복부|구토/.test(combined) && params.sexNeuter === "IF") {
    if (urgency === "routine_workup") urgency = "urgent_stabilization";
    problems.push("Intact female post-estrus PU/PD, vomiting, systemic illness");
    redFlags.push("폐쇄형 자궁축농증은 외음부 분비물 없이 급성 패혈성 쇼크·자궁 파열로 진행 가능!");
    workup.add("복부 초음파(자궁 내강 액체 저류·직경 확장) 및 백혈구 좌방이동·신수치 확인");
    ddx.push({
      diagnosisKo: "자궁축농증 (Pyometra)",
      diagnosisEn: "Canine/Feline Pyometra",
      domain: "surgery",
      priorityBook: "Tobias Surgery (1순위) / Ettinger 9th Ed.",
      likelihood: "high",
      rationaleKo: "미중성화 암컷의 발정 후기 다음다뇨·구토·전신 염증 징후는 자궁축농증의 전형적 양상입니다.",
      keyTestsKo: "복부 초음파, CBC(호중구 증가/독성 변화 또는 백혈구 감소), 신장·전해질·젖산",
      linkedPresetDx: "자궁축농증 (Pyometra)",
    });
  }

  if (/헛구역질|팽만|침흘림|고창|retching|bloat/.test(combined) && params.species === "dog") {
    urgency = "immediate_life_threatening";
    problems.push("Non-productive retching, cranial abdominal distension, shock risk");
    redFlags.push("비생산성 구역질과 복부 팽만은 위확장-염전(GDV) 초응급 신호 — 앞다리 IV 확보 및 즉시 감압!");
    workup.add("혈장 젖산(Lactate), 심전도(VPC/VT), 우측 횡와위 복부 방사선(Double-bubble sign)");
    ddx.push({
      diagnosisKo: "위확장-염전 (GDV)",
      diagnosisEn: "Gastric Dilatation-Volvulus (GDV)",
      domain: "surgery",
      priorityBook: "Tobias Surgery (1순위) / Ettinger Ch. 261",
      likelihood: "high",
      rationaleKo: "헛구역질·침흘림·급성 복부 팽만 및 순환 허탈은 GDV를 즉시 배제해야 합니다.",
      keyTestsKo: "우측 횡와위 복부 X-ray, 혈장 젖산, ECG, 응고계",
      linkedPresetDx: "위확장-염전 (GDV)",
    });
  }

  if (/배뇨|오줌|소변|화장실|무뇨|혈뇨|stranguria/.test(combined)) {
    if (params.species === "cat") urgency = "immediate_life_threatening";
    problems.push("Stranguria / Pollakiuria / Suspected urethral obstruction");
    redFlags.push("배뇨 곤란 수컷 고양이는 방광 촉진으로 폐색 확인 즉시 심전도·혈청 칼륨(K+)부터 체크하세요!");
    workup.add("방광 촉진 및 복부 초음파, 즉시 전해질(K+) · BUN/Cre · 심전도");
    ddx.push({
      diagnosisKo: "고양이 하부요로계 폐색 (UO)",
      diagnosisEn: "Urethral Obstruction / FIC / Urolithiasis",
      domain: "emergency",
      priorityBook: "Ettinger 9th Ed. Ch. 127 & Tobias Surgery",
      likelihood: "high",
      rationaleKo: "배뇨 자세 반복·무뇨는 치명적 고칼륨혈증과 요독증을 동반하는 요도 폐색 가능성이 높습니다.",
      keyTestsKo: "즉시 혈청 K+/iCa, ECG, 복부 X-ray(방사선 비투과 결석 전체 요도 포함 촬영)",
      linkedPresetDx: "고양이 하부요로계 폐색 (UO)",
    });
  }

  if (/구토|식욕|복통|설사|이물|췌장|황달|vomit|anorexia/.test(combined) || ddx.length === 0) {
    if (urgency === "routine_workup") urgency = "urgent_stabilization";
    problems.push("Acute vomiting, anorexia, abdominal discomfort");
    workup.add("cPLI / fPLI(췌장 특이 리파아제), 복부 정밀 초음파(췌장 고에코 지방·위장관 폐색 음영)");
    ddx.push(
      {
        diagnosisKo: "급성 췌장염 (Acute Pancreatitis)",
        diagnosisEn: "Acute Pancreatitis",
        domain: "internal",
        priorityBook: "Ettinger 9th Ed. Ch. 277 & 278",
        likelihood: "high",
        rationaleKo: "구토·식욕부진·복통의 대표적 내과 원인이며 수액 관류 회복·제토제·다중 진통 및 조기 장관 영양이 핵심입니다.",
        keyTestsKo: "Spec cPL/fPL, 복부 초음파, 중성지방·칼슘·신수치",
        linkedPresetDx: "급성 췌장염 (Acute Pancreatitis)",
      },
      {
        diagnosisKo: "소장 선형 이물 폐색",
        diagnosisEn: "Gastrointestinal Foreign Body Obstruction",
        domain: "surgery",
        priorityBook: "Tobias Surgery (1순위) / Fossum 5th Ed.",
        likelihood: "rule_out",
        rationaleKo: "제토제나 운동촉진제 투여 전 반드시 기계적 위장관 폐색(특히 설하 선형 이물)을 영상으로 배제해야 합니다.",
        keyTestsKo: "구강 설하부 시진, 복부 2방향 방사선 및 초음파(장관 주름잡힘 Plication·분절 확장)",
        linkedPresetDx: "소장 선형 이물 폐색",
      },
    );
  }

  if (redFlags.length === 0) {
    redFlags.push("점막 창백·모세혈관재충만시간(CRT) 지연·빈맥/서맥(고양이 쇼크 3징후: 서맥·저체온·저혈압!) 여부를 먼저 재확인하세요.");
  }

  return {
    source: "deterministic-fallback",
    englishProblemList: problems,
    triageUrgency: urgency,
    redFlags,
    differentials: ddx,
    initialWorkupPlan: Array.from(workup),
  };
}
