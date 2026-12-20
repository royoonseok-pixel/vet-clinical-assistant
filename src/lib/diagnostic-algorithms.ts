// =============================================================================
// 원서 기반 결정론적 증상·신체검사 감별진단 알고리즘 엔진 (외부 DB·인터넷 불필요 / 0.01초 작동)
// 기준 원서:
//   - 내과 1순위: Ettinger's Textbook of Veterinary Internal Medicine, 9th Edition (Sections II & III)
//   - 외과 1순위: Tobias Veterinary Surgery: Small Animal (보조: Fossum 5th Edition)
// =============================================================================

import type { DdxAnalysisResponse } from "./clinical-protocols";
import type { ClinicalTabId, Species } from "./clinical-types";

export type TriageUrgency = DdxAnalysisResponse["triageUrgency"];
export type DdxDifferentialItem = DdxAnalysisResponse["differentials"][number];

export interface DiagnosticFindingNode {
  id: string;
  labelKo: string;
  englishProblem: string;
  speciesFilter?: Species;
  urgencyBoost?: TriageUrgency;
  redFlags: string[];
  differentials: (DdxDifferentialItem & {
    jumpTab?: ClinicalTabId;
    jumpLabel?: string;
  })[];
  workupSteps: string[];
}

export interface DiagnosticPathway {
  id: string;
  icon: string;
  titleKo: string;
  subtitleKo: string;
  sourceChapter: string;
  branchQuestionKo: string;
  findings: DiagnosticFindingNode[];
}

export const TEXTBOOK_DIAGNOSTIC_PATHWAYS: readonly DiagnosticPathway[] = [
  // ===========================================================================
  // 1. 호흡곤란 · 빈호흡 · 기침 (Ettinger 9th Ed. Ch. 34 & Ch. 37 Fig. 37.1)
  // ===========================================================================
  {
    id: "dyspnea_cough",
    icon: "🫁",
    titleKo: "호흡곤란 · 빈호흡 · 기침",
    subtitleKo: "호흡 패턴(폐색성 vs 제한성) 기반 병변 국소화 알고리즘",
    sourceChapter: "Ettinger 9th Ed. Ch. 34 & Ch. 37 (Fig. 37.1, p.176)",
    branchQuestionKo:
      "산소 공급 하에 관찰한 호흡 패턴과 청진 소견을 선택하세요 (복수 선택 가능)",
    findings: [
      {
        id: "cardiogenic_crackles_murmur",
        labelKo: "심잡음/분마음 + 수포음(Crackles) · 야간 기침/기좌호흡",
        englishProblem: "Orthopnea / Pulmonary crackles / Left apical murmur",
        urgencyBoost: "immediate_life_threatening",
        redFlags: [
          "🚨 급성 심원성 폐수종 의심: 정맥 수액(IV 볼루스) 투여 절대 금기! 산소 케이지 + Butorphanol(0.1~0.2 mg/kg) 진정 + Furosemide(2 mg/kg IV/IM) 및 Pimobendan을 최우선 투여하세요.",
          "촬영 스트레스로 심정지가 올 수 있으므로 호흡 안정화 전 무리한 보정 방사선 촬영을 피하고 TFAST(B-lines)로 먼저 확인하세요.",
        ],
        differentials: [
          {
            diagnosisKo: "급성 울혈성 심부전 / 심원성 폐수종",
            diagnosisEn: "Acute Cardiogenic Pulmonary Edema (MMVD / HCM Stage C)",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 37 & Ch. 229 (1순위)",
            likelihood: "high",
            rationaleKo:
              "좌심방 압력 상승으로 인한 폐포 부종 패턴(견종별 소형 노령견 MMVD, 고양이 잠복 HCM).",
            keyTestsKo:
              "TFAST(다발성 B-lines · LA:Ao ≥ 1.6), 안정 후 흉부 방사선(치문 주위~미배측 폐포음영), NT-proBNP",
            linkedPresetDx: "이첨판 폐쇄부전증 (MMVD B2/C)",
            jumpTab: "anesthesia",
            jumpLabel: "탭 6 급성 폐수종 응급 보드",
          },
        ],
        workupSteps: [
          "산소 공급 + 스트레스 최소화 진정(Butorphanol 0.1~0.2 mg/kg IM/IV)",
          "TFAST 초음파: 폐 B-line 분포 및 좌심방 확장(LA:Ao), 심낭수 유무 즉시 감별",
          "안정화 후 심초음파·혈압·신수치(BUN/Cr/전해질 — 이뇨제 투여 전 기저치) 확인",
        ],
      },
      {
        id: "restrictive_pleural_muffled",
        labelKo: "빠르고 얕은 제한성 호흡 + 폐음·심음 둔화 (흉막강 의심)",
        englishProblem: "Restrictive dyspnea / Muffled bronchovesicular sounds",
        urgencyBoost: "immediate_life_threatening",
        redFlags: [
          "🚨 흉막강 질환(흉수·긴장성 기흉·횡격막 탈장): 방사선 촬영보다 진단·치료 겸용 응급 흉수/흉강 천자(Thoracocentesis, 제7~9늑간)가 생명 구조 1순위입니다!",
        ],
        differentials: [
          {
            diagnosisKo: "흉수 저류 (심원성 · 농흉 · 유미흉 · 종양 · 고양이 FIP)",
            diagnosisEn: "Pleural Effusion (CHF / Pyothorax / Chylothorax / FIP)",
            domain: "emergency",
            priorityBook: "Ettinger 9th Ed. Ch. 37 Fig. 37.1 & Ch. 71",
            likelihood: "high",
            rationaleKo:
              "폐 팽창을 물리적으로 제한하는 빠르고 얕은 호흡과 복측 폐음 소실이 전형적입니다.",
            keyTestsKo:
              "즉시 TFAST 확인 및 흉강천자 배액 → 천자액 TP·TNCC·세포학·포도당/중성지방 분석(하단 흉·복수 정량 판독기 사용)",
            linkedPresetDx: "흉수 저류 / 흉막강 응급",
            jumpTab: "treatment",
            jumpLabel: "탭 2 처방 플랜",
          },
          {
            diagnosisKo: "기흉 / 외상성 횡격막 탈장",
            diagnosisEn: "Pneumothorax / Diaphragmatic Hernia",
            domain: "surgery",
            priorityBook: "Tobias Thoracic Surgery (1순위)",
            likelihood: "rule_out",
            rationaleKo:
              "배측 폐음 소실 및 TFAST Glide sign 소실 시 기흉을 즉시 배액해야 합니다.",
            keyTestsKo:
              "TFAST Glide sign 확인, 배측 제8~9늑간 흉강천자 후 흉부 방사선 재촬영",
            linkedPresetDx: "기흉 (Pneumothorax)",
          },
        ],
        workupSteps: [
          "제7~9늑간(늑골 전연, 혈관·신경 회피) 응급 흉강천자로 호흡 먼저 확보",
          "채취한 흉수를 EDTA관(세포학) + Plain관(TP, 포도당, TG, 배양)에 분주하여 아래 [흉·복수 정량 판독기]에 입력",
        ],
      },
      {
        id: "upper_airway_stridor",
        labelKo: "느리고 깊은 흡기성 노력 + 협착음(Stridor/Stertor) · 고체온",
        englishProblem: "Inspiratory obstructive dyspnea / Stridor / Hyperthermia",
        urgencyBoost: "immediate_life_threatening",
        redFlags: [
          "🚨 상부기도 폐색: 호흡 노력으로 인한 악성 고체온(> 40.5℃)이 빠르게 DIC를 유발합니다! 즉각 진정(Butorphanol ± Acepromazine/Dexmedetomidine 소량) + 산소 + 적극 냉각 및 필요 시 기관삽관을 준비하세요.",
        ],
        differentials: [
          {
            diagnosisKo: "단두종 기도 증후군(BOAS) / 후두마비 / 기관허탈 급성 악화",
            diagnosisEn: "BOAS / Laryngeal Paralysis / Tracheal Collapse",
            domain: "surgery",
            priorityBook: "Ettinger 9th Ed. Ch. 37 & Tobias Upper Airway",
            likelihood: "high",
            rationaleKo:
              "흉외 상부기도 저항 증가 시 흡기 음압으로 기도가 더욱 허탈되어 흡기성 협착음이 발생합니다.",
            keyTestsKo:
              "경미한 마취 유도 하 후두경 기능 평가(Arytenoid 외전 유무), 경부·흉부 흡기/호기 방사선(기관 직경 변화)",
            linkedPresetDx: "상부기도 폐색 / 기관허탈",
          },
        ],
        workupSteps: [
          "진정 + 산소 공급 + 체온 39.5℃ 도달 시 냉각 중단(저체온 과교정 방지)",
          "후두 부종 심할 경우 단기 Dexamethasone SP 항염 투여 및 삽관/기관절개 세트 대기",
        ],
      },
      {
        id: "expiratory_wheeze_asthma_pneumonia",
        labelKo: "호기성 노력 · 천명음(Wheeze) 또는 구토 후 급성 기침/발열",
        englishProblem: "Expiratory effort / Lower airway disease or Aspiration",
        urgencyBoost: "urgent_stabilization",
        redFlags: [
          "고양이 급성 호기성 호흡곤란(배를 짜내는 호흡)은 고양이 천식 발작(Status Asthmaticus)일 가능성이 높으므로 기관지확장제(Terbutaline 주사 또는 Salbutamol 흡입)를 즉시 고려하세요.",
        ],
        differentials: [
          {
            diagnosisKo: "고양이 천식 / 만성 기관지염",
            diagnosisEn: "Feline Asthma / Canine Chronic Bronchitis",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 34 & Ch. 215 (1순위)",
            likelihood: "high",
            rationaleKo:
              "하부 소기도 수축 및 점액 전색으로 호기 시 공기가 갇혀 호기성 노력과 기관지 패턴이 나타납니다.",
            keyTestsKo:
              "흉부 방사선(기관지 벽 비후 Donuts & Tramlines, 폐 과팽창), 심장사상충(HARD)·폐충(Baermann) 배제",
            linkedPresetDx: "고양이 천식 / 하부기도 질환",
          },
          {
            diagnosisKo: "오연성 폐렴 (구토·역류·마취 직후)",
            diagnosisEn: "Aspiration Pneumonia",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 37 Fig. 37.1 (1순위)",
            likelihood: "moderate",
            rationaleKo:
              "구토·거대식도증·마취 후 우측 중엽 등 전복측(Cranioventral) 폐포 패턴과 발열이 특징적입니다.",
            keyTestsKo:
              "흉부 3방향 방사선(우중엽·좌전엽 후분절 폐포음영), CBC(좌방이동), SpO2/동맥혈 가스",
            linkedPresetDx: "오연성 폐렴 (Aspiration Pneumonia)",
          },
        ],
        workupSteps: [
          "흉부 3방향(우측·좌측 횡와위 + VD/DV) 방사선으로 병변 분포(전복측=오연성 vs 치문/미배측=심원성 vs 기관지성=천식) 확인",
          "오연성 폐렴 시 기침억제제 및 이뇨제 사용 금기! 수화 유지 + 분무요법(Nebulization) + 쿠파주(Coupage) + 광범위 항생제",
        ],
      },
    ],
  },

  // ===========================================================================
  // 2. 구토 · 역류 · 급성 복증 (Ettinger 9th Ed. Ch. 48 & Tobias GI Surgery)
  // ===========================================================================
  {
    id: "vomiting_acute_abdomen",
    icon: "🤮",
    titleKo: "구토 · 역류 · 급성 복증",
    subtitleKo: "역류 vs 구토 분리 및 Tobias 외과 응급 개복 Red Flag 판별",
    sourceChapter: "Ettinger 9th Ed. Ch. 48 (p.226) & Tobias Soft Tissue GI",
    branchQuestionKo:
      "토출 양상(역류 vs 구토)과 복부 촉진·병력 특징을 선택하세요",
    findings: [
      {
        id: "passive_regurgitation",
        labelKo: "복벽 수축·오심 없이 식후 수동적 토출 (미소화 원통형/거품, 담즙 없음)",
        englishProblem: "Regurgitation (Esophageal disorder)",
        urgencyBoost: "urgent_stabilization",
        redFlags: [
          "⚠️ 구토가 아닌 '식도성 역류(Regurgitation)'입니다! 가장 흔한 사망 원인은 오연성 폐렴이므로 복부보다 흉부 방사선(거대식도·식도이물·오연성 폐렴)을 먼저 찍어야 합니다.",
        ],
        differentials: [
          {
            diagnosisKo: "거대식도증 (특발성 / 중증근무력증 / 애디슨병 이차성)",
            diagnosisEn: "Megaesophagus (Idiopathic / Myasthenia Gravis / Addison's)",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 48 & Ch. 256 (1순위)",
            likelihood: "high",
            rationaleKo:
              "전조 오심이나 복압 수축 없는 수동적 토출은 인두·식도 운동 장애의 핵심 징후입니다.",
            keyTestsKo:
              "흉부 방사선(식도 공기 확장·오연성 폐렴), AChR 항체가(국소 중증근무력증), 기저 Cortisol(애디슨 배제)",
            linkedPresetDx: "거대식도증 (Megaesophagus)",
          },
          {
            diagnosisKo: "식도 이물 / 혈관륜 기형 · 식도 협착",
            diagnosisEn: "Esophageal Foreign Body / Stricture",
            domain: "surgery",
            priorityBook: "Tobias Esophagus Surgery (1순위)",
            likelihood: "rule_out",
            rationaleKo:
              "뼈·간식 섭취 직후 급성 유연(침흘림)과 역류 발생 시 식도 천공 전 응급 내시경 제거가 필요합니다.",
            keyTestsKo: "경부·흉부 방사선(심기저부·횡격막 앞 호발), 상부위장관 내시경",
            linkedPresetDx: "식도 이물 (Esophageal FB)",
          },
        ],
        workupSteps: [
          "흉부 방사선 최우선 촬영 (바륨 조영제는 흡인 위험이 있으므로 천공 의심 시 비이온성 요오드 조영제 사용)",
          "직립 급여(Bailey chair) 교육 및 오연성 폐렴 동반 여부 청진·체온 확인",
        ],
      },
      {
        id: "retching_tympanic_gdv",
        labelKo: "토물 없는 비생산적 헛구역질 반복 + 급성 북 같은 복부 팽만",
        englishProblem: "Nonproductive retching / Tympanic abdominal distension / Shock",
        speciesFilter: "dog",
        urgencyBoost: "immediate_life_threatening",
        redFlags: [
          "🚨 위확장-염전(GDV) 초응급! 복부 X-ray 촬영보다 먼저 앞다리 대정맥(Cephalic) 대형 IV 카테터 2라인 확보 + 정질액 쇼크 볼루스 소생을 시작하세요 (뒷다리 복재정맥은 후대정맥 압박으로 약물이 심장에 못 갑니다!).",
        ],
        differentials: [
          {
            diagnosisKo: "위확장-염전 증후군 (GDV)",
            diagnosisEn: "Gastric Dilatation-Volvulus (GDV)",
            domain: "surgery",
            priorityBook: "Tobias Stomach Surgery (1순위)",
            likelihood: "high",
            rationaleKo:
              "분문과 유문이 동시에 꼬여 토물이 나오지 않는 헛구역질과 고창성 팽만, 폐쇄성·저혈량성 쇼크가 급속 진행됩니다.",
            keyTestsKo:
              "우측 횡와위(Right lateral) 복부 방사선('Double-bubble' 유문 배측 전위), 혈중 Lactate(> 6.0 시 위괴사 주의), 심전도(VPC/VT 부정맥)",
            linkedPresetDx: "위확장-염전 (GDV)",
            jumpTab: "treatment",
            jumpLabel: "탭 2 Tobias GDV 수술 프로토콜",
          },
        ],
        workupSteps: [
          "전구간 IV 2라인 쇼크 수액 소생 + 진통(Fentanyl/Hydromorphone 순수 오피오이드) + 즉시 위 감압(구강 위튜브 또는 경피 트로카)",
          "심전도 연속 모니터링 (심실성 빈맥 발생 시 탭 6/탭 4 Lidocaine 2 mg/kg IV → CRI 전환)",
        ],
      },
      {
        id: "foreign_body_obstruction",
        labelKo: "지속적 분출성 구토 + 이물 섭취력 / 복부 국소 압통 · 설하 실 확인",
        englishProblem: "Persistent vomiting / Suspected GI mechanical obstruction",
        urgencyBoost: "urgent_stabilization",
        redFlags: [
          "🚨 기계적 장폐색 확정·배제 전 Metoclopramide 등 위장관 운동촉진제 투여 절대 금기! (장천공 유발)",
          "고양이 구토 환축은 반드시 입을 벌려 혀 밑(설하소대)에 실이 걸려 있는지 확인하세요!",
        ],
        differentials: [
          {
            diagnosisKo: "위장관 이물 / 선형 이물 기계적 폐색",
            diagnosisEn: "GI Foreign Body / Linear Foreign Body Obstruction",
            domain: "surgery",
            priorityBook: "Tobias Small Intestine Surgery (1순위)",
            likelihood: "high",
            rationaleKo:
              "근위부 폐색 시 빈번한 구토와 저염소·저칼륨 대사성 알칼리증이 흔히 동반되며, 선형 이물은 장간막 측 천공 위험이 매우 높습니다.",
            keyTestsKo:
              "복부 방사선(소장 직경/제5요추 체고 비 SI/L5 > 1.6, 선형 이물 시 장 주름 Plication 및 눈물방울 가스), 복부 초음파(음향 음영 + 근위부 액체 확장)",
            linkedPresetDx: "소장 선형 이물 폐색",
            jumpTab: "treatment",
            jumpLabel: "탭 2 Tobias 장이물 수술 프로토콜",
          },
        ],
        workupSteps: [
          "혀 밑 설하 검사 + 복부 2~3방향 방사선 + 정밀 복부 초음파(음향 음영·장벽 층구조 소실·자유복수 유무)",
          "수술 전 전해질(저칼륨·저염소) 및 탈수 수액 선교정, 예방적 항생제 Cefazolin 절개 30~60분 전 IV",
        ],
      },
      {
        id: "acute_pancreatitis_pain",
        labelKo: "상복부 통증(기도 자세) · 식욕절폐 · 고지방식 병력 · 탈수",
        englishProblem: "Cranial abdominal pain / Acute vomiting / Anorexia",
        urgencyBoost: "urgent_stabilization",
        redFlags: [
          "⚠️ 급성 췌장염 환축에게 NSAID 진통제는 신손상·위장관 궤양 위험으로 금기입니다! Maropitant + 순수/부분 오피오이드(Buprenorphine/Fentanyl) 또는 Lidocaine/Ketamine CRI로 통증을 제어하세요.",
        ],
        differentials: [
          {
            diagnosisKo: "급성 췌장염",
            diagnosisEn: "Acute Pancreatitis",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 276 (1순위)",
            likelihood: "high",
            rationaleKo:
              "개는 급성 구토와 상복부 압통이 뚜렷하며, 고양이는 구토 없이 기면·식욕부진·저체온만으로 나타나는 경우가 흔합니다.",
            keyTestsKo:
              "특이 췌장 리파아제(cPLI / fPLI), 복부 초음파(저에코 비대 췌장 + 주변 고에코 장간막 지방 비누화 + 십이지장 파형운동)",
            linkedPresetDx: "급성 췌장염 (Acute Pancreatitis)",
            jumpTab: "treatment",
            jumpLabel: "탭 2 수액·처방 계산",
          },
        ],
        workupSteps: [
          "등장성 정질액 췌장 미세순환 관류 회복 + Maropitant(1 mg/kg IV/SC) ± Ondansetron 이중 구토 억제",
          "무조건적 장기 금식 지양: 구토 조절 즉시 조기 소량 저지방 장관 영양(고양이는 지방간 예방 필수!) 시작",
        ],
      },
      {
        id: "intact_female_pyometra",
        labelKo: "미중성화 암컷 발정 2~8주 후 + 구토 · 다음다뇨 · 외음부 분비물/복부팽만",
        englishProblem: "Post-estrus intact female / PU-PD / Vomiting / Leukocytosis",
        urgencyBoost: "urgent_stabilization",
        redFlags: [
          "🚨 폐쇄형 자궁축농증(Closed Pyometra)은 외음부 농성 분비물이 전혀 없으면서 자궁 파열·패혈성 쇼크 위험이 훨씬 높습니다! 진단 목적의 방광천자(Cystocentesis) 시 팽만된 자궁을 찌르지 않도록 초음파로 먼저 확인하세요.",
        ],
        differentials: [
          {
            diagnosisKo: "자궁축농증 (개방형 / 폐쇄형)",
            diagnosisEn: "Pyometra",
            domain: "surgery",
            priorityBook: "Tobias Uterus & Ovary Surgery (1순위)",
            likelihood: "high",
            rationaleKo:
              "황체기 프로게스테론 영향 하 자궁내막 낭성 증식 및 대장균(E. coli) 내독소에 의해 세뇨관 ADH 저항성(다음다뇨)과 패혈증이 발생합니다.",
            keyTestsKo:
              "복부 초음파(액체 충만 확장 자궁각), CBC(현저한 호중구 증가·좌방이동 또는 내독소 골수억제 백혈구감소증), 신장·전해질·젖산",
            linkedPresetDx: "자궁축농증 (Pyometra)",
            jumpTab: "treatment",
            jumpLabel: "탭 2 Tobias 자궁축농증 수술 프로토콜",
          },
        ],
        workupSteps: [
          "수술 전 정질액 저혈량 교정 + 광범위 살균 항생제 즉시 IV 투여 후 안정화되는 대로 난소자궁적출술(OHE) 시행",
        ],
      },
    ],
  },

  // ===========================================================================
  // 3. 다음다뇨 · 내분비 이상 (Ettinger 9th Ed. Ch. 53 Fig. 53.1)
  // ===========================================================================
  {
    id: "pupd_endocrine",
    icon: "💧",
    titleKo: "다음다뇨 (PU/PD) · 내분비",
    subtitleKo: "음수량(> 100 mL/kg/day) · 요당 · 요비중 기반 내분비/신장 분기",
    sourceChapter: "Ettinger 9th Ed. Ch. 53 (Fig. 53.1, p.251)",
    branchQuestionKo:
      "요검사(요당·케톤·요비중) 및 전신 내분비 징후를 선택하세요",
    findings: [
      {
        id: "glucosuria_ketonuria_dka",
        labelKo: "요당(+) + 고혈당 + 케톤뇨/케톤혈증 + 구토·기면·탈수",
        englishProblem: "Hyperglycemia / Glucosuria / Ketonuria / Metabolic acidosis",
        urgencyBoost: "immediate_life_threatening",
        redFlags: [
          "🚨 당뇨병성 케톤산증(DKA): 인슐린을 먼저 주사하지 마세요! 최소 4~6시간 0.9% NaCl 수액 소생으로 혈압·GFR을 살리고 전해질(K+, 인 PO4, Mg2+)을 먼저 확인한 뒤 저용량 Regular Insulin CRI를 시작해야 저칼륨 심정지와 뇌부종을 막습니다.",
        ],
        differentials: [
          {
            diagnosisKo: "당뇨병성 케톤산증 (DKA)",
            diagnosisEn: "Diabetic Ketoacidosis (DKA)",
            domain: "emergency",
            priorityBook: "Ettinger 9th Ed. Ch. 290 (p.1970, 1순위)",
            likelihood: "high",
            rationaleKo:
              "절대적 인슐린 결핍 + 길항호르몬 폭주(췌장염·감염·쿠싱 등 선행 유발인자 동반)로 고삼투압 탈수와 대사성 산증이 진행됩니다.",
            keyTestsKo:
              "혈당·혈중 베타하이드록시부티르산(케톤), 정맥혈 가스(pH, HCO3-), 전해질(K+, PO4 — 용혈 방어!, Mg2+), 요배양, cPLI/fPLI",
            linkedPresetDx: "당뇨병성 케톤산증 (DKA)",
            jumpTab: "cri",
            jumpLabel: "탭 4 DKA 인슐린 CRI 조제기",
          },
        ],
        workupSteps: [
          "1단계(0~4h): 0.9% NaCl 수액 소생 + 탭 2 KCl/KPO4 전해질 보충 계획 수립",
          "2단계(4~6h 이후): 탭 4 [DKA 휴물린R 인슐린 CRI (개 2.2 / 고양이 1.1 U/kg/24hr)] 연결 + 2시간 간격 혈당 모니터링",
        ],
      },
      {
        id: "cushing_potbelly_alp",
        labelKo: "개: 요당(-) + 다식 · 헐떡임 · 올챙이배 · 대칭 탈모 · ALP 상승",
        englishProblem: "PU/PD / Polyphagia / Panting / Pot-bellied appearance / Elevated ALP",
        speciesFilter: "dog",
        urgencyBoost: "routine_workup",
        redFlags: [
          "쿠싱증후군 환축은 고혈압·단백뇨·칼슘옥살레이트 결석·폐혈전색전증(PTE) 및 잠복 요로감염(농뇨 없는 세균뇨)이 흔하므로 요배양과 혈압을 반드시 함께 측정하세요.",
        ],
        differentials: [
          {
            diagnosisKo: "부신피질기능항진증 (쿠싱증후군 PDH / ADH)",
            diagnosisEn: "Hyperadrenocorticism (Cushing's Syndrome)",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 53 & Ch. 293 (1순위)",
            likelihood: "high",
            rationaleKo:
              "과잉 코르티솔이 ADH 분비와 신세뇨관 작용을 억제하여 이차성 신성 요붕증 양상의 PU/PD와 G-ALP 상승을 유발합니다.",
            keyTestsKo:
              "저용량 덱사메타손 억제시험(LDDST — 민감도 최상위 1차 확진 및 PDH 감별), 의원성 의심 시 ACTH 자극검사, 복부 초음파(양측 부신 대칭 비대 vs 편측 종양)",
            linkedPresetDx: "부신피질기능항진증 (쿠싱증후군)",
          },
        ],
        workupSteps: [
          "비부신성 중증 질환이 있는 상태에서는 LDDST 위양성이 높으므로 급성 질환 회복 후 내분비 검사를 시행하세요.",
          "수축기 혈압, UPC(요단백/크레아티닌 비), 방광천자 요배양 동시 확인",
        ],
      },
      {
        id: "feline_hyperthyroid_weightloss",
        labelKo: "노령 고양이: 다식(식욕 항진)에도 체중 감소 + 빈맥/심잡음 + PU/PD",
        englishProblem: "Weight loss despite polyphagia / Tachycardia / Feline PU-PD",
        speciesFilter: "cat",
        urgencyBoost: "routine_workup",
        redFlags: [
          "갑상선기능항진증 치료(Methimazole)로 과다여과(GFR)가 정상화되면 숨어 있던 만성 신장병(Masked CKD) 질소혈증이 드러날 수 있으므로 저용량부터 시작해 2~3주 뒤 T4와 BUN/Cr을 반드시 재검하세요.",
        ],
        differentials: [
          {
            diagnosisKo: "고양이 갑상선기능항진증",
            diagnosisEn: "Feline Hyperthyroidism",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 53 & Ch. 285 (1순위)",
            likelihood: "high",
            rationaleKo:
              "대사율 항진과 신혈류량 증가, 수질 고삼투압 세척으로 다식·체중감소·빈맥·ALT/ALP 경도 상승 및 PU/PD가 나타납니다.",
            keyTestsKo:
              "혈청 Total T4 (경계치일 경우 Free T4 by equilibrium dialysis 병행), 경부 갑상선 결절 촉진, 수축기 혈압 + 안저 검사(망막박리), 심초음파",
            linkedPresetDx: "고양이 갑상선기능항진증",
          },
        ],
        workupSteps: [
          "Total T4 + 신장 패널(BUN/Cr/SDMA/USG) + 수축기 혈압 기저치 확보 후 Methimazole 용량 적정",
        ],
      },
      {
        id: "hypercalcemia_hyposthenuria",
        labelKo: "요당(-) + 고칼슘혈증 또는 초저비중뇨(USG < 1.008) 지속",
        englishProblem: "Hyposthenuria (USG < 1.008) or Hypercalcemia-induced NDI",
        urgencyBoost: "urgent_stabilization",
        redFlags: [
          "⚠️ 원인 미확정 PU/PD 환축에게 탈수 유발 위험이 있는 수분제한시험(Water deprivation test)을 섣불리 시행하지 마세요! 고질소혈증·고칼슘혈증이 있는 상태에서 수분을 제한하면 급성 신부전·사망을 초래합니다.",
        ],
        differentials: [
          {
            diagnosisKo: "악성 종양 부종양성 고칼슘혈증 (림프종 · 항문낭선암) / 원발 부갑상선기능항진증",
            diagnosisEn: "Hypercalcemia of Malignancy / Primary Hyperparathyroidism",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 53 & Ch. 69 (1순위)",
            likelihood: "rule_out",
            rationaleKo:
              "고칼슘혈증은 집합관 AQP2 수분통로를 직접 억제해 강력한 이차성 신성 요붕증과 신석회화를 유발합니다.",
            keyTestsKo:
              "이온화 칼슘(iCa) 확인, 반드시 직장 수지검사(항문낭 아포크린선암 촉진!), 말초 림프절/흉·복부 영상, PTH / PTHrP 패널",
            linkedPresetDx: "고칼슘혈증 (Hypercalcemia)",
          },
          {
            diagnosisKo: "중추성 요붕증(CDI) vs 원발성 다음증",
            diagnosisEn: "Central Diabetes Insipidus vs Primary Polydipsia",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 53 Fig. 53.1 (1순위)",
            likelihood: "moderate",
            rationaleKo:
              "모든 이차성 원인 배제 후 USG < 1.008 지속 시 AVP 결핍 또는 심인성 다음증을 감별합니다.",
            keyTestsKo:
              "안전한 Desmopressin(DDAVP) 치료적 반응 시험 (5~7일 투여 후 요비중 상승 및 음수량 50% 이상 감소 확인)",
            linkedPresetDx: "중추성 요붕증 (CDI)",
          },
        ],
        workupSteps: [
          "이온화 칼슘(iCa) 측정 및 직장 수지검사(항문낭 · 전립선 · 골반강 종괴 확인)",
          "모든 이차성 신성 요붕증 원인(신장·간·내분비·자궁축농증·전해질) 배제 후 DDAVP 시험 진행",
        ],
      },
    ],
  },

  // ===========================================================================
  // 4. 배뇨곤란 · 빈뇨 · 혈뇨 · 무뇨 (Ettinger 9th Ed. Ch. 54–55 & Tobias)
  // ===========================================================================
  {
    id: "urinary_dysuria_anuria",
    icon: "⚡",
    titleKo: "배뇨곤란 · 혈뇨 · 무뇨",
    subtitleKo: "방광 촉진(팽만 폐색 vs 소형 비폐색 vs 파열) 1초 응급 분기",
    sourceChapter: "Ettinger 9th Ed. Ch. 54–55 (p.254) & Tobias Urinary Tract",
    branchQuestionKo:
      "복부 방광 촉진 소견과 배뇨 양상을 먼저 선택하세요",
    findings: [
      {
        id: "turgid_bladder_obstructed",
        labelKo: "방광이 돌처럼 단단하게 팽만 + 화장실에서 힘만 주고 무뇨/서맥",
        englishProblem: "Complete urethral obstruction / Turgid bladder / Risk of hyperkalemia",
        urgencyBoost: "immediate_life_threatening",
        redFlags: [
          "🚨 요도 완전 폐색 초응급! 카테터 개통·마취보다 [심전도 + 혈청 K+ 확인]이 1초 먼저입니다! 서맥(고양이 < 140회/분)·기면 시 즉시 10% Calcium Gluconate(0.5~1.5 mL/kg 10~20분 완속 IV)로 심근부터 보호하세요.",
          "개통 직후 시간당 대량 배뇨가 쏟아지는 '폐색 후 이뇨(Post-obstructive diuresis)'로 저혈량·저칼륨 쇼크가 오므로 소변량(In & Out) 측정이 필수입니다!",
        ],
        differentials: [
          {
            diagnosisKo: "하부요로 완전 폐색 (고양이 UO 플러그 · 개/고양이 요도결석)",
            diagnosisEn: "Urethral Obstruction (Feline UO / Urethrolithiasis)",
            domain: "emergency",
            priorityBook: "Ettinger 9th Ed. Ch. 306 & Tobias Urethra (1순위)",
            likelihood: "high",
            rationaleKo:
              "급성 신후성 질소혈증·중증 고칼륨혈증·대사성 산증·이온화 저칼슘혈증이 수십 시간 내 치명적 심정지를 유발합니다.",
            keyTestsKo:
              "즉시 ECG + K+/iCa/혈액가스/BUN/Cr, 회음부까지 모두 포함한 측면 방사선(요도 내 결석 누락 방지!), 개통 후 요분석",
            linkedPresetDx: "고양이 하부요로계 폐색 (UO)",
            jumpTab: "anesthesia",
            jumpLabel: "탭 6 고칼륨 응급 심장보호 보드",
          },
        ],
        workupSteps: [
          "1) 고칼륨혈증 응급 교정(글루콘산칼슘 + 인슐린/포도당) 및 0.9% NaCl 또는 등장 정질액 볼루스",
          "2) 순수 오피오이드 + 진정/천미추 경막외마취(탭 3 국소마취 계산기) 하 무균 역행성 수압추진(Hydropropulsion) 개통",
          "3) 유치 카테터 폐쇄식 소변백 연결 후 4시간마다 소변량 측정하여 수액 속도 실시간 연동",
        ],
      },
      {
        id: "small_bladder_stranguria_hematuria",
        labelKo: "방광이 작고 비어 있음 + 빈뇨 · 혈뇨 · 배뇨통 (비폐색성 LUTS)",
        englishProblem: "Pollakiuria / Hematuria / Stranguria with small non-obstructed bladder",
        urgencyBoost: "routine_workup",
        redFlags: [
          "10세 미만 실내 고양이의 비폐색성 혈뇨·빈뇨는 60% 이상이 무균성 특발성 방광염(FIC)입니다. 요침사·요배양 확인 없는 무분별한 항생제 투여를 피하고 진통(Buprenorphine)과 환경 풍부화·수분 섭취를 우선하세요.",
        ],
        differentials: [
          {
            diagnosisKo: "고양이 특발성 방광염(FIC) / 방광결석(Struvite · CaOx)",
            diagnosisEn: "Feline Idiopathic Cystitis (FIC) / Cystolithiasis",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 54 & Ch. 307 (1순위)",
            likelihood: "high",
            rationaleKo:
              "방광 점막 염증과 신경원성 통증으로 소량의 소변에도 강한 배뇨 반사가 유발됩니다.",
            keyTestsKo:
              "복부 방사선 + 방광 초음파(방사선 투과성 요산염·시스틴 결석 및 혈괴 확인), 요침사·요배양",
            linkedPresetDx: "하부요로계 염증 / 방광결석",
          },
          {
            diagnosisKo: "세균성 요로감염(UTI) / 방광 이행상피암(TCC, 노령견 삼각부)",
            diagnosisEn: "Bacterial UTI / Urothelial Carcinoma (TCC)",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 55 & Ch. 305 (1순위)",
            likelihood: "moderate",
            rationaleKo:
              "노령견(스코티시·셰틀랜드·비글 등)의 난치성 혈뇨 시 방광 삼각부 TCC를 반드시 초음파로 확인해야 하며, 종양 파종 위험 때문에 TCC 의심 방광은 경피 방광천자(Cystocentesis)를 피해야 합니다!",
            keyTestsKo:
              "방광 초음파(삼각부 종괴 확인 후 종괴 없을 때만 방광천자 배양!), 종괴 의심 시 자연배뇨 BRAF 변이 검사(개) + 카테터 흡인 세포학",
            linkedPresetDx: "세균성 방광염 / 방광 종양 감별",
          },
        ],
        workupSteps: [
          "초음파로 먼저 방광 종괴(TCC) 유무를 스캔한 뒤 안전할 때만 방광천자 요검사·배양 실시 (종양 파종 예방!)",
        ],
      },
    ],
  },

  // ===========================================================================
  // 5. 발작 vs 실신 · 전정계 신경 응급 (Ettinger 9th Ed. Ch. 40, 45, 125)
  // ===========================================================================
  {
    id: "seizure_syncope_neuro",
    icon: "🧠",
    titleKo: "발작 vs 실신 · 전정계 신경",
    subtitleKo: "자율신경·발작 후 혼미(Post-ictal) 여부로 뇌전증 vs 심원성 실신 분기",
    sourceChapter: "Ettinger 9th Ed. Ch. 40 (Syncope), Ch. 45 (Seizures) & Ch. 125",
    branchQuestionKo:
      "쓰러질 당시의 유발 상황, 자율신경 징후, 회복 직후 의식 상태를 선택하세요",
    findings: [
      {
        id: "status_epilepticus_cluster",
        labelKo: "5분 이상 연속 경련 또는 의식 회복 없는 반복 발작 + 침흘림·배뇨/발작 후 혼미",
        englishProblem: "Status epilepticus / Cluster generalized tonic-clonic seizures",
        urgencyBoost: "immediate_life_threatening",
        redFlags: [
          "🚨 발작 중첩증(Status Epilepticus): 30분 이상 지속 시 GABA 수용체 내재화로 벤조디아제핀 효과가 급감하고 비가역적 흥분독성 뇌손상이 진행됩니다! 즉시 탭 6 [1초 발작 4단계 액션 보드]로 진입하고 혈당·칼슘부터 동시 체크하세요.",
        ],
        differentials: [
          {
            diagnosisKo: "발작 중첩증 / 군발 발작 (특발성 뇌전증 · 수막뇌염 MUO · 뇌종양)",
            diagnosisEn: "Status Epilepticus / Cluster Seizures (Idiopathic / MUO / Neoplasia)",
            domain: "emergency",
            priorityBook: "Ettinger 9th Ed. Ch. 125 Fig. 125.2 & Ch. 247 (1순위)",
            likelihood: "high",
            rationaleKo:
              "자율신경 증상(유연·배뇨·산동)과 발작 후 방향감각 상실/맹목 보행(Post-ictal phase)은 대뇌 전뇌(Forebrain) 발작의 결정적 특징입니다.",
            keyTestsKo:
              "즉시 혈당(BG)·이온화 칼슘(iCa)·전해질·암모니아/담즙산(간성뇌증 배제), 안정 후 연령(< 6개월 또는 > 6세 첫 발작)에 따라 뇌 MRI 및 CSF 분석",
            linkedPresetDx: "발작 중첩증 (Status Epilepticus)",
            jumpTab: "anesthesia",
            jumpLabel: "탭 6 1초 발작 4단계 보드 즉시 열기",
          },
          {
            diagnosisKo: "대사성 · 중독성 급성 발작 (저혈당 · 산욕기 저칼슘 · 간성뇌증 · 독소)",
            diagnosisEn: "Reactive Seizures (Hypoglycemia / Eclampsia / Hepatic Encephalopathy / Toxin)",
            domain: "emergency",
            priorityBook: "Ettinger 9th Ed. Ch. 15 & Ch. 45 (1순위)",
            likelihood: "rule_out",
            rationaleKo:
              "저혈당(자일리톨·인슐린종·자견)이나 저칼슘혈증에서 항경련제만 계속 투여하면 원인 교정 지연으로 사망합니다.",
            keyTestsKo:
              "응급 혈당계(< 60 mg/dL 시 50% 포도당 0.5~1 mL/kg 1:3 희석 IV), iCa(< 0.8 mmol/L 시 10% 글루콘산칼슘 완속 IV), 독소 노출 문진",
            linkedPresetDx: "대사성·중독성 발작",
            jumpTab: "anesthesia",
            jumpLabel: "탭 6 저혈당·저칼슘 즉시 계산",
          },
        ],
        workupSteps: [
          "1) 기도·산소 확보 + Midazolam(IV/IM/비강) 1차 제압과 동시에 혈당·전해질·체온 즉시 측정",
          "2) Levetiracetam(30~60 mg/kg IV) 또는 Phenobarbital 부하 연결, 불응 시 Ketamine/Propofol/Midazolam CRI(탭 4) 전환",
        ],
      },
      {
        id: "syncope_flaccid_fast_recovery",
        labelKo: "흥분·운동·기침 직후 수 초간 힘없이 쓰러졌다가 즉시 멀쩡하게 의식 회복",
        englishProblem: "Syncope (Transient cerebral hypoperfusion)",
        urgencyBoost: "urgent_stabilization",
        redFlags: [
          "⚡ 발작이 아닌 '심원성/신경매개성 실신(Syncope)' 가능성이 매우 높습니다! 실신 환축에게 항경련제(페노바르비탈 등)를 처방하지 말고 심전도(부정맥)와 심초음파(폐동맥고혈압·대동맥협착·심낭수)를 먼저 확인하세요.",
        ],
        differentials: [
          {
            diagnosisKo: "부정맥성 / 구조적 심원성 실신 (완전방실차단 · 동기능부전 · VT · 폐고혈압)",
            diagnosisEn: "Cardiogenic Syncope (AV Block / Sick Sinus / VT / Pulmonary Hypertension)",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 40 (p.186, 1순위)",
            likelihood: "high",
            rationaleKo:
              "일시적 뇌혈류 중단으로 이완성 졸도(간혹 저산소성 후궁반장 동반 가능) 후 발작 후 혼미(Post-ictal) 없이 수 초 만에 의식이 완전히 명료해집니다.",
            keyTestsKo:
              "6유도 심전도 및 24시간 홀터(Holter) 모니터, 심초음파(심낭수 심장눌림증·폐고혈압 TR 속도·좌심방 파열 배제), 보호자 동영상 확인",
            linkedPresetDx: "심원성 실신 / 부정맥",
          },
        ],
        workupSteps: [
          "청진(서맥 < 50회, 빈맥 > 180회, 불규칙 리듬, 심음 약화) + 심전도 + TFAST(심낭수 즉시 배제)",
        ],
      },
      {
        id: "head_tilt_nystagmus_vestibular",
        labelKo: "머리가 한쪽으로 기울어짐(Head tilt) + 안구진탕(Nystagmus) · 회전/비틀거림 (의식 명료)",
        englishProblem: "Vestibular syndrome (Head tilt / Pathologic nystagmus / Ataxia)",
        urgencyBoost: "routine_workup",
        redFlags: [
          "⚠️ 구토하며 어지러워 비틀거리는 노령견 전정계 증후군을 보호자가 '발작'으로 오인해 데려오는 경우가 매우 흔합니다! 수직 안구진탕(Vertical nystagmus), 자세반응(고유수용감각) 소실, 다발성 뇌신경 마비가 동반되면 말초성이 아닌 '중추성(뇌줄기·소뇌) 전정 질환'입니다!",
        ],
        differentials: [
          {
            diagnosisKo: "말초성 전정계 증후군 (노령견 특발성 · 중이/내이염 · 갑상선기능저하증)",
            diagnosisEn: "Peripheral Vestibular Disease (Idiopathic / Otitis Media-Interna)",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 43 & Ch. 249 (1순위)",
            likelihood: "high",
            rationaleKo:
              "의식이 또렷하고 고유수용감각이 정상이며 수평 또는 회전성 안구진탕(빠른 성분이 병변 반대쪽)만 존재할 때 말초성입니다.",
            keyTestsKo:
              "이경 검사(고막 파열·중이염, 호너 증후군/안면신경 마비 동반 여부), 신경계 검사(고유수용감각·수직 안구진탕 배제), T4/TSH",
            linkedPresetDx: "말초성 전정계 증후군",
          },
          {
            diagnosisKo: "중추성 전정 질환 (뇌줄기/소뇌 경색 · MUO 수막뇌염 · 종양 · 메트로니다졸 독성)",
            diagnosisEn: "Central Vestibular Disease",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 249 (1순위)",
            likelihood: "rule_out",
            rationaleKo:
              "의식 둔화, 동측 고유수용감각 결손, 수직 또는 자세 변화성 안구진탕이 하나라도 있으면 중추성입니다.",
            keyTestsKo: "Metronidazole 투여력 문진(즉시 중단 + Diazepam 치료!), 뇌 MRI 및 CSF 검사",
            linkedPresetDx: "중추성 전정 질환",
          },
        ],
        workupSteps: [
          "안구진탕 방향(수평/회전 vs 수직) + 사지 고유수용감각(Knuckling) 검사로 말초 vs 중추 1분 내 감별",
          "전정성 구토·멀미 완화: Maropitant(1 mg/kg q24h) ± Ondansetron 및 수액·욕창 간호",
        ],
      },
    ],
  },

  // ===========================================================================
  // 6. 후지마비 · 보행실조 · 척수/혈전 응급 (Ettinger Ch. 43 & Tobias Ch. 31–32)
  // ===========================================================================
  {
    id: "paralysis_ivdd_ate",
    icon: "🦴",
    titleKo: "후지마비 · 보행실조 · 척수/혈전",
    subtitleKo: "고양이 혈전색전증(ATE) 5P 배제 및 Tobias IVDD 심부통각 예후 등급",
    sourceChapter: "Ettinger 9th Ed. Ch. 43 & Tobias Neurosurgery Ch. 31–32",
    branchQuestionKo:
      "대퇴동맥 맥박·발바닥 온도와 척수 통증·심부통각 상태를 선택하세요",
    findings: [
      {
        id: "cold_pulseless_feline_ate",
        labelKo: "초급성 후지마비 + 발바닥 차가움/청색증 + 대퇴맥박 소실 + 극심한 통증 비명",
        englishProblem: "Peracute paraplegia / Absent femoral pulses / Cold cyanotic pads (5 Ps)",
        urgencyBoost: "immediate_life_threatening",
        redFlags: [
          "🚨 디스크가 아닌 '대동맥 안장 혈전색전증(Feline ATE)' 초응급입니다! 첫 1시간 최우선 처치는 강력한 순수 μ-오피오이드 진통(Fentanyl / Methadone / Hydromorphone)이며, 재관류 고칼륨혈증 및 동반 울혈성 심부전(CHF) 유무를 즉시 확인해야 합니다.",
        ],
        differentials: [
          {
            diagnosisKo: "대동맥 혈전색전증 (Feline Saddle Thrombus / ATE)",
            diagnosisEn: "Feline Arterial Thromboembolism (ATE)",
            domain: "emergency",
            priorityBook: "Ettinger 9th Ed. Ch. 234 & Ch. 239 (1순위)",
            likelihood: "high",
            rationaleKo:
              "5P 징후(Pain, Paralysis, Pulselessness, Pallor/Cyanosis, Poikilothermia)와 환측 뒷다리 혈당 감소·젖산 상승이 확진적입니다.",
            keyTestsKo:
              "앞다리 vs 마비된 뒷다리 발바닥 혈당 차이(> 30 mg/dL 시 확정), TFAST/흉부 X-ray(동반 폐수종/흉수 및 좌심방 확장·연기 징후), 혈청 K+/신수치",
            linkedPresetDx: "고양이 대동맥 혈전색전증 (ATE)",
            jumpTab: "treatment",
            jumpLabel: "탭 2 고양이 HCM · ATE 처방 빌더",
          },
        ],
        workupSteps: [
          "순수 μ-오피오이드 즉시 투여 + 산소(동반 CHF 시 Furosemide, 탈수 수액 금기!) + Clopidogrel 부하(75 mg PO) 및 저분자량 헤파린/Rivaroxaban 항혈전 요법",
          "허혈 부위에 직접 핫팩 가열 금지(화상 및 대사 요구량 급증 유발)",
        ],
      },
      {
        id: "ivdd_deep_pain_lost_or_nonambulatory",
        labelKo: "대퇴맥박 정상 + 급성 보행 불능 후지마비(Grade 3~4) 또는 심부통각 소실(Grade 5)",
        englishProblem: "Non-ambulatory paraparesis/paraplegia (T3-L3 myelopathy / IVDD Grade 3-5)",
        urgencyBoost: "immediate_life_threatening",
        redFlags: [
          "🚨 심부통각(Deep Pain: 발가락 뼈를 겸자로 집었을 때 머리를 돌려 반응하는 의식적 통각 — 단순 다리 움츠림 반사 아님!) 소실(Grade 5) 시 골든타임 24~48시간 이내 MRI/CT 및 외과 감압술이 필요합니다! 상행성 골수연화증(피부근 반사 Cutaneous trunci 전방 소실) 진행 여부를 매시간 표시하세요.",
          "⚠️ 스테로이드와 NSAID 중복·교차 투여 절대 금기! 척수 손상에서 고용량 스테로이드는 위장관 천공 위험 대비 신경 회복 이점이 입증되지 않았습니다.",
        ],
        differentials: [
          {
            diagnosisKo: "흉요추 추간판 탈출증 (Hansen Type I IVDD Grade 3~5)",
            diagnosisEn: "Thoracolumbar Intervertebral Disc Extrusion (IVDD)",
            domain: "surgery",
            priorityBook: "Tobias Ch. 32 Thoracolumbar Vertebral Column (1순위)",
            likelihood: "high",
            rationaleKo:
              "연골이영양증 품종(닥스훈트·프렌치불독·비글·페키니즈·말티즈)에서 척추 압통과 UMN 후지마비, 배뇨 장애(UMN 긴장성 방광)가 나타납니다.",
            keyTestsKo:
              "신경학적 병변 국소화(T3-L3 vs L4-S3 반사 소실), 심부통각 정밀 평가, MRI 또는 CT-척수조영(외과 감압 부위 확정)",
            linkedPresetDx: "추간판 질환 (IVDD)",
            jumpTab: "treatment",
            jumpLabel: "탭 2 Tobias IVDD 프로토콜",
          },
          {
            diagnosisKo: "섬유연골 색전증(FCE) / 급성 비압박성 수핵 탈출(ANNPE)",
            diagnosisEn: "Fibrocartilaginous Embolism (FCE) / ANNPE",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 250 (1순위)",
            likelihood: "moderate",
            rationaleKo:
              "운동 중 초급성 비대칭 마비로 발병 후 24시간 이후 악화되지 않으며 척추 압통이 없는 것이 특징입니다(비수술 재활 치료).",
            keyTestsKo: "척추 MRI(수핵 압박 없이 척수 실질 내 T2 고신호 허혈 병변 확인)",
            linkedPresetDx: "섬유연골 색전증 (FCE)",
          },
        ],
        workupSteps: [
          "이동 중 척추 추가 손상 방지를 위한 절대 보정(케이지 격리) + UMN 배뇨 불능 방광 팽만 확인(도뇨/압박 배뇨)",
          "진통: 오피오이드 + Gabapentin (이후 내과 전환 시 NSAID + 위장관 보호제 — 탭 3 병용 빌더 사용)",
        ],
      },
    ],
  },

  // ===========================================================================
  // 7. 황달 · 점막 창백 · 출혈 경향 (Ettinger 9th Ed. Ch. 25, 28, 29, 59)
  // ===========================================================================
  {
    id: "jaundice_pallor_bleeding",
    icon: "🟡",
    titleKo: "황달 · 창백 · 출혈 반점",
    subtitleKo: "황달 3단계(간전성 vs 간성 vs 간후성) 및 1차/2차 지혈 장애 분기",
    sourceChapter: "Ettinger 9th Ed. Ch. 28 (Fig. 28.1, p.140), Ch. 29 & Ch. 59",
    branchQuestionKo:
      "점막 색상 및 출혈 양상(점상출혈 vs 체강 혈종)을 선택하세요",
    findings: [
      {
        id: "icterus_with_anemia_prehepatic",
        labelKo: "공막·점막 황달(tBili > 2.5) + 창백/중등~중증 빈혈(HCT < 30%) + 진한 주황/적갈색 소변",
        englishProblem: "Pre-hepatic icterus / Hemolytic anemia / Hemoglobinuria or Bilirubinuria",
        urgencyBoost: "immediate_life_threatening",
        redFlags: [
          "🚨 황달과 중등도 이상의 빈혈이 동시에 있으면 간질환이 아닌 '급성 용혈성 빈혈(간전성 황달: IMHA, 바베시아, 양파/아세트아미노펜/아연 동전 중독)'이 1순위입니다! (Ettinger Fig. 28.1)",
        ],
        differentials: [
          {
            diagnosisKo: "면역매개성 용혈성 빈혈(IMHA) / 바베시아증 / 산화 독소 용혈",
            diagnosisEn: "Pre-hepatic Jaundice: IMHA / Babesiosis / Heinz-body Hemolysis",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 28 Fig. 28.1 & Ch. 172 (1순위)",
            likelihood: "high",
            rationaleKo:
              "대량 적혈구 파괴로 간 포합 능력을 초과하는 고빌리루빈혈증과 저산소성 이차 간효소 상승이 동반됩니다.",
            keyTestsKo:
              "하단 [정량 혈검 판독기 → 빈혈 탭]에 HCT·망상적혈구·자가응집 입력, 혈액기생충 PCR, 복부 X-ray(아연 금속 동전 배제)",
            linkedPresetDx: "면역매개성 용혈성 빈혈 (IMHA)",
            jumpTab: "transfusion",
            jumpLabel: "탭 5 Ettinger 수혈 계산기",
          },
        ],
        workupSteps: [
          "식염수 1:4 자가응집 시험 + 혈액도말(구상적혈구·하인즈소체·기생충) + 수혈 전 혈액기생충 PCR 채혈",
        ],
      },
      {
        id: "icterus_normal_hct_hepatobiliary",
        labelKo: "황달(tBili > 2.5) + HCT 정상/경미 감소 + 구토·식욕부진·간효소 상승",
        englishProblem: "Hepatic or Post-hepatic icterus / EHBDO vs Cholangitis/Lipidosis",
        urgencyBoost: "urgent_stabilization",
        redFlags: [
          "🚨 초음파에서 담낭 키위 무늬(담낭점액종), 담낭벽 불연속/주위 자유복수, 총담관 완전 폐색이 확인되기 전에는 우르소데옥시콜산(UDCA) 투여가 금기입니다!",
        ],
        differentials: [
          {
            diagnosisKo: "간외담도폐색(담낭점액종 · 급성 췌장염 압박 · 담석) vs 간 실질/담관 질환",
            diagnosisEn: "EHBDO (Gallbladder Mucocele / Pancreatitis) vs Hepatic Lipidosis / Cholangitis",
            domain: "surgery",
            priorityBook: "Ettinger 9th Ed. Ch. 28 Fig. 28.1 & Tobias Hepatobiliary",
            likelihood: "high",
            rationaleKo:
              "빈혈이 없는 황달은 간세포 담즙 배설 장애(고양이 지방간·급성 간독성·렙토스피라) 또는 물리적 담도 폐색(점액종·췌장염)입니다.",
            keyTestsKo:
              "복부 초음파(담낭 점액종 성상·총담관 확장 여부 최우선 확인!), 응고계(PT/aPTT — 비타민 K1 결핍 교정 후 조직검사/수술), 하단 [간효소 정량 판독기] 활용",
            linkedPresetDx: "담낭점액종 / 간담도계 황달",
            jumpTab: "treatment",
            jumpLabel: "탭 2 간 보조제(SAMe·UDCA) 계산기",
          },
        ],
        workupSteps: [
          "하단 [간효소·황달 정량 판독기]에 ALT·ALP·GGT·tBili를 입력해 종별 패턴 확인",
          "시술·수술 전 PT/aPTT 확인 및 비타민 K1(0.5~1.5 mg/kg SC q12h) 선투여로 출혈 합병증 예방",
        ],
      },
      {
        id: "petechiae_or_coagulopathy",
        labelKo: "잇몸/피부 점상·반상출혈(Petechiae), 비출혈 또는 원인 불명 혈복강/혈흉",
        englishProblem: "Primary vs Secondary hemostatic disorder (Petechiae / Cavitary hemorrhage)",
        urgencyBoost: "immediate_life_threatening",
        redFlags: [
          "🚨 경정맥(Jugular vein) 채혈 절대 금지! 지혈이 안 되어 기도 압박 경부 혈종을 유발합니다. 반드시 말초 사지 정맥으로 채혈하고 압박 지혈하세요.",
        ],
        differentials: [
          {
            diagnosisKo: "1차 지혈 장애: 면역매개성 혈소판감소증(IMT) / 진드기 매개 리케차 감염",
            diagnosisEn: "Immune-Mediated Thrombocytopenia (IMT) / Ehrlichia / Anaplasma / SFTS",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 29 & Ch. 59 (1순위)",
            likelihood: "high",
            rationaleKo:
              "점막·피부의 점상출혈(Petechiae)과 반상출혈은 응고인자 결핍이 아닌 심한 혈소판감소증(< 30,000/µL) 또는 혈소판 기능 장애의 특징입니다.",
            keyTestsKo:
              "혈액도말 수동 혈소판 계수(혈소판 응집 위감소증 배제 필수!), SNAP 4Dx / 진드기 매개 PCR(고양이·야외견 SFTS 인수공통감염 주의!)",
            linkedPresetDx: "면역매개성 혈소판감소증 (IMT)",
          },
          {
            diagnosisKo: "2차 응고인자 장애: 항응고 살서제(쥐약) 중독 / DIC",
            diagnosisEn: "Anticoagulant Rodenticide Intoxication / DIC",
            domain: "emergency",
            priorityBook: "Ettinger 9th Ed. Ch. 138 & Ch. 170 (1순위)",
            likelihood: "rule_out",
            rationaleKo:
              "체강 출혈(혈흉·혈복강·종격동 출혈·관절혈종)이 주증상이며 제VII인자 반감기가 가장 짧아 초기에는 PT가 먼저 현저히 연장된 뒤 aPTT도 연장됩니다.",
            keyTestsKo:
              "PT / aPTT 즉시 측정 (혈소판은 정상이거나 경도 감소하면서 PT 고도 연장 시 살서제 강력 시사)",
            linkedPresetDx: "항응고 살서제 중독",
            jumpTab: "transfusion",
            jumpLabel: "탭 5 FFP 신선동결혈장 수혈 계산기",
          },
        ],
        workupSteps: [
          "점상출혈(1차 혈소판) vs 체강 출혈(2차 응고인자 PT/aPTT) 임상 양상 구분",
          "살서제 중독 출혈 시 즉시 신선동결혈장(FFP 10~20 mL/kg, 탭 5 계산)으로 응고인자 즉각 공급 + Vitamin K1(2.5~5 mg/kg/day, 2세대 살서제는 최소 3~4주 유지 후 중단 48시간 뒤 PT 재검!)",
        ],
      },
    ],
  },

  // ===========================================================================
  // 8. 급·만성 설사 · 혈변 · 흑변 (Ettinger 9th Ed. Ch. 49–50)
  // ===========================================================================
  {
    id: "diarrhea_melena_gi",
    icon: "💩",
    titleKo: "설사 · 딸기잼 혈변 · 흑변",
    subtitleKo: "소장성 vs 대장성 분기 및 파보/AHDS(HGE)/단백소실장병증(PLE) 알고리즘",
    sourceChapter: "Ettinger 9th Ed. Ch. 49 (Diarrhea) & Ch. 50 (Melena/Hematochezia)",
    branchQuestionKo:
      "분변 성상(흑변 vs 선홍색 혈변 vs 만성 수양성)과 전신 상태를 선택하세요",
    findings: [
      {
        id: "acute_hemorrhagic_ahds_parvo",
        labelKo: "급성 다량 선홍색/딸기잼 혈변 + 구토 + 혈액농축(HCT ≥ 55~60%) 또는 백혈구감소",
        englishProblem: "Acute hemorrhagic diarrhea / Hemoconcentration or Neutropenia",
        urgencyBoost: "immediate_life_threatening",
        redFlags: [
          "🚨 미접종 자견·자묘 또는 호중구 감소 시 파보바이러스/범백혈구감소증 전염 차단을 위해 즉시 격리 검사하세요!",
          "성견의 급성 출혈성 설사 증후군(AHDS, 구 HGE)은 혈장 누출로 HCT가 60%+까지 치솟는 저혈량 쇼크가 사망 원인입니다 — 공격적 정질액 수액 소생이 핵심이며, 발열·백혈구감소·패혈증 징후가 없는 단순 AHDS에서는 루틴 항생제가 권장되지 않습니다 (Ettinger Ch. 7 & Ch. 261).",
        ],
        differentials: [
          {
            diagnosisKo: "파보바이러스 장염 / 고양이 범백혈구감소증 (미접종·백혈구 감소 시)",
            diagnosisEn: "Canine Parvovirus / Feline Panleukopenia",
            domain: "emergency",
            priorityBook: "Ettinger 9th Ed. Ch. 199 (1순위)",
            likelihood: "rule_out",
            rationaleKo:
              "장 음와 상피 파괴와 골수 억제가 동시 진행되어 패혈증·저혈당·저칼륨·장중첩 위험이 높습니다.",
            keyTestsKo: "분변 CPV Ag 키트/PCR, CBC(호중구·림프구 절대수), 혈당·전해질(K+)·알부민",
            linkedPresetDx: "파보바이러스 장염",
            jumpTab: "treatment",
            jumpLabel: "탭 2 수액 · KCl 보충 계산기",
          },
          {
            diagnosisKo: "급성 출혈성 설사 증후군 (AHDS / 구 HGE)",
            diagnosisEn: "Acute Hemorrhagic Diarrhea Syndrome (AHDS)",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 261 (1순위)",
            likelihood: "high",
            rationaleKo:
              "소형 성견에서 급성 괴사성 점막 투과성 증가로 HCT는 급상승(> 55~60%)하면서 총단백(TP)은 정상~감소하는 해리가 전형적입니다.",
            keyTestsKo:
              "PCV/TP 동시 확인(HCT ↑↑ vs TP 정상/↓), 전해질(애디슨 위기 Na:K < 27 반드시 배제!), 복부 초음파(장중첩 배제)",
            linkedPresetDx: "급성 출혈성 설사 증후군 (AHDS)",
            jumpTab: "treatment",
            jumpLabel: "탭 2 수액 교정 계산기",
          },
        ],
        workupSteps: [
          "PCV/TP + 전해질(Na/K — 애디슨 위기는 AHDS와 임상증상이 똑같습니다!) + 파보 키트 즉시 확인",
          "공격적 정질액 수액 소생 + Maropitant 항구토 + 조기 장관 영양",
        ],
      },
      {
        id: "melena_upper_gi_ulcer",
        labelKo: "검은 타르변(흑변 Melena) ± 커피찌꺼기 토혈 + NSAID/스테로이드 복용력 또는 빈혈",
        englishProblem: "Melena / Upper GI ulceration & hemorrhage",
        urgencyBoost: "urgent_stabilization",
        redFlags: [
          "🚨 복용 중인 NSAID 또는 스테로이드를 즉시 전면 중단하세요! 상부 위장관 출혈로 대량 실혈 쇼크가 올 수 있습니다.",
        ],
        differentials: [
          {
            diagnosisKo: "위·십이지장 궤양 (NSAID/스테로이드 유발 · 위장관 종양 · 비만세포종 · 요독증/간부전)",
            diagnosisEn: "Gastroduodenal Ulceration (Drug-induced / GI Neoplasia / MCT / Uremia)",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 50 & Ch. 258 (1순위)",
            likelihood: "high",
            rationaleKo:
              "위·소장 상부 출혈이 위산과 소화효소에 산화되어 타르 같은 흑변과 BUN/Cr 비율 상승(≥ 27)을 유발합니다.",
            keyTestsKo:
              "PCV/TP 연속 추적, BUN/Cr 비율, 복부 초음파(위·십이지장 벽 비후·분화구 궤양·천공 자유복수 유무), 피부/내장 비만세포종(히스타민 과다 위산 분비) 확인",
            linkedPresetDx: "위·십이지장 궤양",
            jumpTab: "analgesia",
            jumpLabel: "탭 3 PPI q12h · 미소프로스톨 · 수크랄페이트 빌더",
          },
        ],
        workupSteps: [
          "원인 약물 즉시 중단 + Omeprazole/Pantoprazole(1 mg/kg q12h! q24h는 개·고양이에서 산 억제 불충분) + Sucralfate(타 경구약과 2시간 간격)",
        ],
      },
      {
        id: "chronic_diarrhea_ple",
        labelKo: "3주 이상 만성 설사 + 체중 감소 + 저알부민혈증(< 2.0~2.5 g/dL) · 복수/부종",
        englishProblem: "Chronic enteropathy / Protein-losing enteropathy (PLE) / Hypoalbuminemia",
        urgencyBoost: "urgent_stabilization",
        redFlags: [
          "⚠️ PLE 환축은 항트롬빈(Antithrombin III)도 장으로 함께 소실되어 폐·문맥 혈전색전증 위험이 높습니다!",
        ],
        differentials: [
          {
            diagnosisKo: "단백소실성 장병증 (장림프관확장증 · 만성 염증성 장병증 CE/IBD · 소화기 림프종)",
            diagnosisEn: "Protein-Losing Enteropathy (Lymphangiectasia / CE / GI Lymphoma)",
            domain: "internal",
            priorityBook: "Ettinger 9th Ed. Ch. 60 & Ch. 262 (1순위)",
            likelihood: "high",
            rationaleKo:
              "알부민과 글로불린이 동반 감소(범저단백혈증)하고 콜레스테롤·림프구·이온화 칼슘 감소가 흔히 동반됩니다.",
            keyTestsKo:
              "먼저 단백뇨(UPC — PLN 배제)와 간부전(담즙산)을 배제해 PLE 확정 → 혈청 코발라민(B12)/엽산, 기저 Cortisol(비전형 애디슨 배제 필수!), 복부 초음파(점막 줄무늬 Striations) 및 내시경 생검",
            linkedPresetDx: "단백소실성 장병증 (PLE)",
            jumpTab: "treatment",
            jumpLabel: "탭 2 코발라민(B12) 보조제 계산기",
          },
        ],
        workupSteps: [
          "개 림프관확장증 의심 시 초저지방·가수분해 식이 전환이 면역억제제보다 더 중요하고 즉각적인 치료 효과를 보일 수 있습니다!",
          "저코발라민혈증 동반 시 B12 주사/경구 보충 없이는 장 점막이 회복되지 않으므로 탭 2 B12 용량을 함께 처방하세요.",
        ],
      },
    ],
  },
] as const;

/**
 * 선택한 원서 증상 알고리즘 경로 및 임상 소견 체크리스트로부터
 * 즉시(0ms, 오프라인 100%) 구조화된 감별진단 리포트를 합성합니다.
 */
export function runSymptomPathwayAlgorithm({
  pathwayId,
  selectedFindingIds,
  species,
}: {
  pathwayId: string;
  selectedFindingIds: string[];
  species: Species;
}): {
  analysis: DdxAnalysisResponse;
  jumpActions: {
    diagnosisKo: string;
    tabId: ClinicalTabId;
    label: string;
  }[];
} | null {
  const pathway = TEXTBOOK_DIAGNOSTIC_PATHWAYS.find((p) => p.id === pathwayId);
  if (!pathway || selectedFindingIds.length === 0) return null;

  const matchedNodes = pathway.findings.filter(
    (f) =>
      selectedFindingIds.includes(f.id) &&
      (!f.speciesFilter || f.speciesFilter === species),
  );
  if (matchedNodes.length === 0) return null;

  const urgencyRank: Record<TriageUrgency, number> = {
    routine_workup: 1,
    urgent_stabilization: 2,
    immediate_life_threatening: 3,
  };

  let highestUrgency: TriageUrgency = "routine_workup";
  const englishProblemList: string[] = [];
  const redFlags: string[] = [];
  const differentials: DdxDifferentialItem[] = [];
  const workupSteps: string[] = [];
  const jumpActions: {
    diagnosisKo: string;
    tabId: ClinicalTabId;
    label: string;
  }[] = [];

  for (const node of matchedNodes) {
    if (
      node.urgencyBoost &&
      urgencyRank[node.urgencyBoost] > urgencyRank[highestUrgency]
    ) {
      highestUrgency = node.urgencyBoost;
    }
    if (!englishProblemList.includes(node.englishProblem)) {
      englishProblemList.push(node.englishProblem);
    }
    for (const rf of node.redFlags) {
      if (!redFlags.includes(rf)) redFlags.push(rf);
    }
    for (const diff of node.differentials) {
      if (!differentials.some((d) => d.diagnosisKo === diff.diagnosisKo)) {
        differentials.push({
          diagnosisKo: diff.diagnosisKo,
          diagnosisEn: diff.diagnosisEn,
          domain: diff.domain,
          priorityBook: diff.priorityBook,
          likelihood: diff.likelihood,
          rationaleKo: diff.rationaleKo,
          keyTestsKo: diff.keyTestsKo,
          linkedPresetDx: diff.linkedPresetDx,
        });
        if (diff.jumpTab && diff.jumpLabel) {
          jumpActions.push({
            diagnosisKo: diff.diagnosisKo,
            tabId: diff.jumpTab,
            label: diff.jumpLabel,
          });
        }
      }
    }
    for (const step of node.workupSteps) {
      if (!workupSteps.includes(step)) workupSteps.push(step);
    }
  }

  return {
    analysis: {
      source: "deterministic-fallback",
      englishProblemList,
      triageUrgency: highestUrgency,
      redFlags,
      differentials,
      initialWorkupPlan: workupSteps,
    },
    jumpActions,
  };
}
