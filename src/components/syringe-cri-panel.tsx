"use client";

import { useMemo, useState } from "react";
import type { SyringeCriPresetTarget } from "@/components/emergency-seizure-board";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { useClinicStock } from "@/lib/clinic-formulary-defaults";
import {
  calculateDkaInsulinCri,
  calculateSyringePumpCri,
  type SyringeCriDoseUnit,
} from "@/lib/clinical-engine.mjs";
import type { Species } from "@/lib/clinical-types";
import { useToast } from "./toast-provider";

interface SyringeDrugDef {
  id: Exclude<SyringeCriPresetTarget, "DKA_INSULIN">;
  badge: string;
  group: "vasoactive" | "cardiac" | "seizure";
  title: string;
  stockKey: string;
  doseUnit: SyringeCriDoseUnit;
  unitLabel: string;
  dogDefaultDose: number;
  catDefaultDose: number;
  minDose: number;
  maxDose: number;
  catMaxWarnDose?: number;
  defaultSyringeMl: 25 | 50;
  defaultPumpRateMlHr: number;
  recommendedDiluent: "0.9% NaCl 또는 5% 포도당(D5W)" | "5% 포도당(D5W) 권장!" | "0.9% NaCl (생리식염수)";
  lightSensitive: boolean;
  felineContraindicated?: boolean;
  loadingHint: string | null;
  clinicalNote: string;
  dogTitrationSteps: number[];
  catTitrationSteps: number[];
}

const SYRINGE_CRI_DEFS: readonly SyringeDrugDef[] = [
  {
    id: "DOBUTAMINE",
    badge: "도부타민 (강심)",
    group: "vasoactive",
    title: "Dobutamine (도부타민 · β1 강심제)",
    stockKey: "dobutamine_inj",
    doseUnit: "mcg_kg_min",
    unitLabel: "µg/kg/min",
    dogDefaultDose: 5,
    catDefaultDose: 2.5,
    minDose: 1,
    maxDose: 15,
    catMaxWarnDose: 5,
    defaultSyringeMl: 50,
    defaultPumpRateMlHr: 2,
    recommendedDiluent: "0.9% NaCl 또는 5% 포도당(D5W)",
    lightSensitive: false,
    loadingHint: null,
    clinicalNote:
      "심원성 쇼크·급성 폐수종 저혈압·DCM 수축력 저하의 1차 강심제입니다. 중탄산나트륨(알칼리 수액)과 혼합 금지! 고양이는 5 µg/kg/min 초과 시 경련·빈맥 위험이 급증합니다. (Ettinger Box 229.2)",
    dogTitrationSteps: [2.5, 5, 7.5, 10, 15],
    catTitrationSteps: [1, 2, 2.5, 4, 5],
  },
  {
    id: "NOREPINEPHRINE",
    badge: "노르에피네프린 (1차 승압)",
    group: "vasoactive",
    title: "Norepinephrine (노르에피네프린 · α1 1차 승압제)",
    stockKey: "norepinephrine_inj",
    doseUnit: "mcg_kg_min",
    unitLabel: "µg/kg/min",
    dogDefaultDose: 0.2,
    catDefaultDose: 0.2,
    minDose: 0.05,
    maxDose: 2.0,
    defaultSyringeMl: 50,
    defaultPumpRateMlHr: 2,
    recommendedDiluent: "5% 포도당(D5W) 권장!",
    lightSensitive: true,
    loadingHint: null,
    clinicalNote:
      "패혈성 쇼크·전신 혈관확장성 저혈압의 1차 승압제입니다. 산화 방지를 위해 5% 포도당(D5W) 또는 포도당 함유 수액 희석을 권장하며(Ettinger p.374), 혈관 외 유출(일혈) 시 심각한 피부 괴사를 유발하므로 카테터 개통성을 수시로 확인하세요.",
    dogTitrationSteps: [0.05, 0.1, 0.2, 0.5, 1.0, 2.0],
    catTitrationSteps: [0.05, 0.1, 0.2, 0.5, 1.0, 2.0],
  },
  {
    id: "EPINEPHRINE",
    badge: "에피네프린",
    group: "vasoactive",
    title: "Epinephrine (에피네프린 · 아나필락시스/ROSC 후)",
    stockKey: "epinephrine_inj",
    doseUnit: "mcg_kg_min",
    unitLabel: "µg/kg/min",
    dogDefaultDose: 0.05,
    catDefaultDose: 0.05,
    minDose: 0.01,
    maxDose: 1.0,
    defaultSyringeMl: 50,
    defaultPumpRateMlHr: 2,
    recommendedDiluent: "0.9% NaCl 또는 5% 포도당(D5W)",
    lightSensitive: true,
    loadingHint: "아나필락시스 초기 0.01 mg/kg IM 볼루스 선행",
    clinicalNote:
      "아나필락시스 쇼크, 심정지 자발순환회복(ROSC) 직후 중증 저혈압 및 서맥 동반 쇼크에 사용합니다. β2 자극으로 혈중 젖산(Lactate)이 일시 상승할 수 있으며 부정맥·빈맥을 감시하세요. (Ettinger Table 121.3 / BSAVA Fig 17.10)",
    dogTitrationSteps: [0.02, 0.05, 0.1, 0.25, 0.5, 1.0],
    catTitrationSteps: [0.02, 0.05, 0.1, 0.25, 0.5, 1.0],
  },
  {
    id: "DOPAMINE",
    badge: "도파민",
    group: "vasoactive",
    title: "Dopamine (도파민 · 용량 구간별 강심/승압)",
    stockKey: "dopamine_inj",
    doseUnit: "mcg_kg_min",
    unitLabel: "µg/kg/min",
    dogDefaultDose: 7,
    catDefaultDose: 7,
    minDose: 2,
    maxDose: 20,
    defaultSyringeMl: 50,
    defaultPumpRateMlHr: 2,
    recommendedDiluent: "0.9% NaCl 또는 5% 포도당(D5W)",
    lightSensitive: true,
    loadingHint: null,
    clinicalNote:
      "2~5 µg/kg/min(도파민 수용체), 5~10 µg/kg/min(β1 심근 수축·심박수 증가), 10~20 µg/kg/min(α1 말초 혈관수축)으로 용량에 따라 작용이 전환됩니다. (BSAVA 17장 p.231)",
    dogTitrationSteps: [3, 5, 7, 10, 15, 20],
    catTitrationSteps: [3, 5, 7, 10, 15],
  },
  {
    id: "VASOPRESSIN",
    badge: "바소프레신 (불응성 쇼크)",
    group: "vasoactive",
    title: "Vasopressin (바소프레신 · 카테콜아민 불응성 혈관확장 쇼크)",
    stockKey: "vasopressin_inj",
    doseUnit: "mu_kg_min",
    unitLabel: "mU/kg/min",
    dogDefaultDose: 1.0,
    catDefaultDose: 1.0,
    minDose: 0.5,
    maxDose: 5.0,
    defaultSyringeMl: 50,
    defaultPumpRateMlHr: 2,
    recommendedDiluent: "0.9% NaCl 또는 5% 포도당(D5W)",
    lightSensitive: false,
    loadingHint: null,
    clinicalNote:
      "산증·패혈증으로 알파 수용체 반응이 둔화되었을 때도 V1 수용체를 통해 혈압을 회복시킵니다. 단위가 U가 아닌 mU/kg/min(밀리유닛)임에 주의하세요! (Ettinger Table 121.3: 0.5~5 mU/kg/min)",
    dogTitrationSteps: [0.5, 1.0, 2.0, 3.0, 5.0],
    catTitrationSteps: [0.5, 1.0, 2.0, 3.0, 5.0],
  },
  {
    id: "FUROSEMIDE_CRI",
    badge: "푸로세미드(라식스) CRI",
    group: "cardiac",
    title: "Furosemide (푸로세미드 · 급성 폐수종 최소부피 CRI)",
    stockKey: "furosemide_inj",
    doseUnit: "mg_kg_hr",
    unitLabel: "mg/kg/hr",
    dogDefaultDose: 0.66,
    catDefaultDose: 0.5,
    minDose: 0.25,
    maxDose: 1.0,
    defaultSyringeMl: 25,
    defaultPumpRateMlHr: 1,
    recommendedDiluent: "0.9% NaCl (생리식염수)",
    lightSensitive: true,
    loadingHint: "개 2 mg/kg (고양이 1~2 mg/kg) IV 볼루스 선행 후 시작",
    clinicalNote:
      "급성 울혈성 심부전(폐수종)에서 간헐 볼루스 대비 혈역학 변동이 적고 이뇨 효율이 우수합니다. 수액 과부하 방지를 위해 25 mL 주사기 @ 1 mL/hr(또는 원액 단독)로 조제하며 차광이 필수입니다. 일일 총량 12 mg/kg/day 초과 주의! (Ettinger Box 77.2 & Box 229.2)",
    dogTitrationSteps: [0.3, 0.5, 0.66, 1.0],
    catTitrationSteps: [0.25, 0.4, 0.5, 0.75],
  },
  {
    id: "NITROPRUSSIDE",
    badge: "니트로프루시드",
    group: "cardiac",
    title: "Sodium Nitroprusside (급성 폐수종 후부하 감소)",
    stockKey: "nitroprusside_inj",
    doseUnit: "mcg_kg_min",
    unitLabel: "µg/kg/min",
    dogDefaultDose: 1.5,
    catDefaultDose: 1.0,
    minDose: 0.5,
    maxDose: 5.0,
    defaultSyringeMl: 50,
    defaultPumpRateMlHr: 2,
    recommendedDiluent: "5% 포도당(D5W) 권장!",
    lightSensitive: true,
    loadingHint: "0.5~1 µg/kg/min 저용량 시작 후 15분마다 혈압 보며 증량",
    clinicalNote:
      "전격성 폐수종에서 동·정맥을 동시에 확장해 좌심방압을 즉각 낮춥니다. 반드시 5% 포도당(D5W)에만 희석하고 주사기와 수액줄 전체를 은박지로 철저히 차광하며 연속 혈압 감시(목표 MAP ≥ 65~70 mmHg)가 필수입니다. (Ettinger Box 229.2)",
    dogTitrationSteps: [0.5, 1.0, 2.0, 3.0, 5.0],
    catTitrationSteps: [0.5, 1.0, 1.5, 2.5, 4.0],
  },
  {
    id: "LIDOCAINE_VT",
    badge: "리도카인 (심실빈맥)",
    group: "cardiac",
    title: "Lidocaine 2% (GDV·심근허혈 심실성 빈맥 항부정맥 CRI)",
    stockKey: "lidocaine_inj",
    doseUnit: "mcg_kg_min",
    unitLabel: "µg/kg/min",
    dogDefaultDose: 50,
    catDefaultDose: 25,
    minDose: 25,
    maxDose: 80,
    defaultSyringeMl: 50,
    defaultPumpRateMlHr: 2,
    recommendedDiluent: "0.9% NaCl 또는 5% 포도당(D5W)",
    lightSensitive: false,
    felineContraindicated: true,
    loadingHint: "개: 2 mg/kg 완속 IV 볼루스 (최대 3~4회, 누적 8 mg/kg 상한)",
    clinicalNote:
      "반드시 에피네프린이 없는 순수 2% 리도카인을 사용하세요! 동성 리듬 전환 후 재발 방지 목적으로 유지하며, 근육 떨림·오심·기면 발생 시 감량합니다. 고양이에서는 심각한 심혈관·신경 독성 때문에 정맥 CRI 금기입니다. (Ettinger Table 77.1)",
    dogTitrationSteps: [25, 40, 50, 65, 80],
    catTitrationSteps: [],
  },
  {
    id: "MIDAZOLAM_SEIZURE",
    badge: "미다졸람 (항경련)",
    group: "seizure",
    title: "Midazolam (군발·중첩 발작 억제 CRI)",
    stockKey: "midazolam_inj",
    doseUnit: "mg_kg_hr",
    unitLabel: "mg/kg/hr",
    dogDefaultDose: 0.25,
    catDefaultDose: 0.25,
    minDose: 0.1,
    maxDose: 0.5,
    defaultSyringeMl: 50,
    defaultPumpRateMlHr: 2,
    recommendedDiluent: "0.9% NaCl (생리식염수)",
    lightSensitive: true,
    loadingHint: "0.25 ~ 0.5 mg/kg IV 볼루스 선행",
    clinicalNote:
      "디아제팜과 달리 프로필렌글리콜 용매 부작용과 플라스틱 흡착이 적어 지속 정맥 주입(CRI)에 훨씬 적합합니다. 차광을 유지하고 발작 소실 12~24시간 후 서서히 감량(Weaning)하세요. (Ettinger Table 77.1 & Fig 125.2)",
    dogTitrationSteps: [0.1, 0.2, 0.25, 0.35, 0.5],
    catTitrationSteps: [0.1, 0.2, 0.25, 0.35, 0.5],
  },
  {
    id: "KETAMINE_SEIZURE",
    badge: "케타민 (난치 발작)",
    group: "seizure",
    title: "Ketamine (난치성 경련 중첩증 NMDA 차단 CRI)",
    stockKey: "ketamine_inj",
    doseUnit: "mg_kg_hr",
    unitLabel: "mg/kg/hr",
    dogDefaultDose: 0.3,
    catDefaultDose: 0.25,
    minDose: 0.1,
    maxDose: 0.5,
    defaultSyringeMl: 50,
    defaultPumpRateMlHr: 2,
    recommendedDiluent: "0.9% NaCl (생리식염수)",
    lightSensitive: false,
    loadingHint: "3 ~ 5 mg/kg IV 볼루스 선행 (Ettinger Fig 125.2)",
    clinicalNote:
      "30분 이상 지속된 불응성 발작에서는 GABA 수용체가 감소하고 흥분성 NMDA 수용체가 과발현되므로, 케타민 CRI가 호흡 억제 부담을 줄이면서 뇌 신경세포 흥분독성을 차단합니다.",
    dogTitrationSteps: [0.1, 0.2, 0.3, 0.4, 0.5],
    catTitrationSteps: [0.1, 0.2, 0.3, 0.4, 0.5],
  },
  {
    id: "PROPOFOL_SEIZURE",
    badge: "프로포폴 (난치 발작)",
    group: "seizure",
    title: "Propofol (불응성 경련 마취 CRI · 기도 삽관 필수)",
    stockKey: "propofol_inj",
    doseUnit: "mcg_kg_min",
    unitLabel: "µg/kg/min",
    dogDefaultDose: 150,
    catDefaultDose: 100,
    minDose: 100,
    maxDose: 500,
    defaultSyringeMl: 50,
    defaultPumpRateMlHr: 2,
    recommendedDiluent: "0.9% NaCl (생리식염수)",
    lightSensitive: false,
    loadingHint: "2 ~ 6 mg/kg 완속 IV 유도 및 기관 삽관 선행",
    clinicalNote:
      "0.1 ~ 0.5 mg/kg/min (= 100 ~ 500 µg/kg/min). 무호흡·저혈압이 흔하므로 반드시 기관 삽관 및 산소·환기 보조를 준비하고, 미생물 오염 방지를 위해 조제 후 6~12시간마다 주사기·라인을 교체하세요(고양이 연일 투여 시 하인즈소체 빈혈 감시).",
    dogTitrationSteps: [100, 150, 200, 300, 400, 500],
    catTitrationSteps: [100, 150, 200, 300],
  },
  {
    id: "DEXMED_ICU",
    badge: "덱스메데 (ICU 진정)",
    group: "seizure",
    title: "Dexmedetomidine (ICU 마이크로 용량 진정 · 불안 · 보조 진통 CRI)",
    stockKey: "dexmedetomidine_inj",
    doseUnit: "mg_kg_hr",
    unitLabel: "mg/kg/hr",
    dogDefaultDose: 0.001, // 1 µg/kg/hr
    catDefaultDose: 0.001,
    minDose: 0.0005, // 0.5 µg/kg/hr
    maxDose: 0.003, // 3 µg/kg/hr
    defaultSyringeMl: 50,
    defaultPumpRateMlHr: 2,
    recommendedDiluent: "0.9% NaCl (생리식염수)",
    lightSensitive: false,
    loadingHint: "필요 시 0.5 ~ 1 µg/kg 완속 IV 선행",
    clinicalNote:
      "0.0005 ~ 0.002 mg/kg/hr (= 0.5 ~ 2 µg/kg/hr). 입원 중 회복기 섬망·극심한 불안·호흡기 상부기도 폐색 환축의 저용량 안정 진정에 유용합니다(심부전·서맥·쇼크 환축은 주의 — Ettinger Table 77.1).",
    dogTitrationSteps: [0.0005, 0.001, 0.0015, 0.002, 0.003],
    catTitrationSteps: [0.0005, 0.001, 0.0015, 0.002],
  },
  {
    id: "ESMOLOL_SVT",
    badge: "에스몰롤 (급성 빈맥)",
    group: "cardiac",
    title: "Esmolol (초단시간 β1 차단 · 급성 빈맥/고양이 VT 제어 CRI)",
    stockKey: "esmolol_inj",
    doseUnit: "mcg_kg_min",
    unitLabel: "µg/kg/min",
    dogDefaultDose: 50,
    catDefaultDose: 50,
    minDose: 25,
    maxDose: 200,
    defaultSyringeMl: 50,
    defaultPumpRateMlHr: 2,
    recommendedDiluent: "0.9% NaCl 또는 5% 포도당(D5W)",
    lightSensitive: false,
    loadingHint: "250 ~ 500 µg/kg (0.25~0.5 mg/kg) 1~2분 완속 IV 선행",
    clinicalNote:
      "반감기가 수 분에 불과해 혈압 저하 시 중단하면 빠르게 회복됩니다. 심근 수축력이 저하된 비대상성 울혈성 심부전(CHF) 환축에서는 급성 심원성 쇼크 위험으로 주의하세요.",
    dogTitrationSteps: [25, 50, 100, 150, 200],
    catTitrationSteps: [25, 50, 75, 100, 150],
  },
  {
    id: "FAMOTIDINE_GI",
    badge: "파모티딘 (출혈 산억제)",
    group: "cardiac",
    title: "Famotidine (상부위장관 궤양 출혈 지속 산억제 CRI)",
    stockKey: "famotidine_inj",
    doseUnit: "mg_kg_hr",
    unitLabel: "mg/kg/hr",
    dogDefaultDose: 0.33, // 8 mg/kg/day
    catDefaultDose: 0.33,
    minDose: 0.2,
    maxDose: 0.4,
    defaultSyringeMl: 50,
    defaultPumpRateMlHr: 2,
    recommendedDiluent: "0.9% NaCl (생리식염수)",
    lightSensitive: false,
    loadingHint: "1 mg/kg 완속 IV 볼루스 선행 (Ettinger Table 77.1 & Box 261.1)",
    clinicalNote:
      "8 mg/kg/day (= 0.33 mg/kg/hr). 간헐 정맥 투여 대비 위내 pH 유지력이 높으며, 경구/정맥 PPI 단독 요법과 중복 투여하지 마세요(고양이 빠른 IV 시 용혈 보고 주의).",
    dogTitrationSteps: [0.25, 0.33, 0.4],
    catTitrationSteps: [0.25, 0.33],
  },
] as const;

export function SyringeCriPanel({
  species,
  weightKg,
  isWeightValid,
  initialPreset,
  onOpenStockSettings,
}: {
  species: Species;
  weightKg: number;
  isWeightValid: boolean;
  initialPreset?: SyringeCriPresetTarget | null;
  onOpenStockSettings: () => void;
}) {
  const { showToast } = useToast();
  const stock = useClinicStock();

  const [selectedId, setSelectedId] = useState<SyringeCriPresetTarget>(
    () => initialPreset ?? "DOBUTAMINE",
  );
  const [prevInitialPreset, setPrevInitialPreset] = useState<
    SyringeCriPresetTarget | null | undefined
  >(initialPreset);

  if (initialPreset !== prevInitialPreset) {
    setPrevInitialPreset(initialPreset);
    if (initialPreset) {
      setSelectedId(initialPreset);
    }
  }

  const [syringeVolumeMl, setSyringeVolumeMl] = useState<number>(50);
  const [desiredPumpRateMlHr, setDesiredPumpRateMlHr] = useState<number>(2);
  const [forceUndiluted, setForceUndiluted] = useState<boolean>(false);
  const [customDoseMap, setCustomDoseMap] = useState<Record<string, number>>({});

  // DKA 인슐린 전용 상태
  const [dkaContainerMl, setDkaContainerMl] = useState<48 | 250>(48);
  const [dkaMaintBagMl, setDkaMaintBagMl] = useState<number>(500);

  const activeDef = useMemo(
    () =>
      SYRINGE_CRI_DEFS.find((d) => d.id === selectedId) ?? SYRINGE_CRI_DEFS[0],
    [selectedId],
  );

  const doseKey = `${selectedId}:${species}`;
  const currentDose =
    customDoseMap[doseKey] ??
    (species === "cat" ? activeDef.catDefaultDose : activeDef.dogDefaultDose);

  const stockConc = stock[activeDef.stockKey] ?? 1;

  const syringeCalc = useMemo(() => {
    if (!isWeightValid || selectedId === "DKA_INSULIN") return null;
    if (species === "cat" && activeDef.felineContraindicated) return null;
    try {
      return calculateSyringePumpCri({
        weightKg,
        doseValue: currentDose,
        doseUnit: activeDef.doseUnit,
        stockConcentration: stockConc,
        syringeVolumeMl,
        desiredPumpRateMlHr,
        forceUndiluted,
        titrationSteps:
          species === "cat"
            ? activeDef.catTitrationSteps
            : activeDef.dogTitrationSteps,
      });
    } catch {
      return null;
    }
  }, [
    isWeightValid,
    selectedId,
    species,
    activeDef,
    weightKg,
    currentDose,
    stockConc,
    syringeVolumeMl,
    desiredPumpRateMlHr,
    forceUndiluted,
  ]);

  const dkaCalc = useMemo(() => {
    if (!isWeightValid || selectedId !== "DKA_INSULIN") return null;
    try {
      return calculateDkaInsulinCri({
        species,
        weightKg,
        insulinStockUnitsMl: stock.regular_insulin_inj ?? 100,
        totalVolumeMl: dkaContainerMl,
        maintenanceBagMl: dkaMaintBagMl,
        dextroseStockPercent: stock.dextrose_50_inj ?? 50,
      });
    } catch {
      return null;
    }
  }, [isWeightValid, selectedId, species, weightKg, stock, dkaContainerMl, dkaMaintBagMl]);

  function selectDrugPreset(nextId: SyringeCriPresetTarget) {
    setSelectedId(nextId);
    if (nextId !== "DKA_INSULIN") {
      const found = SYRINGE_CRI_DEFS.find((d) => d.id === nextId);
      if (found) {
        setSyringeVolumeMl(found.defaultSyringeMl);
        setDesiredPumpRateMlHr(found.defaultPumpRateMlHr);
        setForceUndiluted(nextId === "PROPOFOL_SEIZURE");
      }
    }
  }

  async function handleCopySyringeOrder() {
    if (!isWeightValid) return;
    const speciesKor = species === "dog" ? "강아지(개)" : "고양이";

    if (selectedId === "DKA_INSULIN" && dkaCalc) {
      const lines = [
        `[💉 DKA 속효성 인슐린 CRI 조제 오더] ${speciesKor} · ${weightKg} kg (${dkaCalc.dailyUnitsPerKg} U/kg/24h)`,
        `- 조제: 0.9% NaCl ${dkaCalc.salineVolumeMl} mL + 휴물린R(${stock.regular_insulin_inj ?? 100} U/mL) ${dkaCalc.insulinVolumeText} => 총 ${dkaCalc.totalVolumeMl} mL`,
        `- 주의: ${dkaCalc.plasticFlushWarning}`,
        `- 초기 속도(BG > 250): ${dkaCalc.baseRateMlHr} mL/hr (BG ≤ 250 도달 시 유지 수액을 2.5% 포도당으로 전환)`,
      ];
      try {
        await navigator.clipboard.writeText(lines.join("\n"));
        showToast("📋 DKA 인슐린 CRI 오더를 복사했습니다.", "success");
      } catch {
        showToast("복사에 실패했습니다.", "error");
      }
      return;
    }

    if (!syringeCalc) return;
    const prepLine = syringeCalc.isUndiluted
      ? `- 조제(원액 단독 구동): 원액(${stockConc} mg/mL) ${syringeCalc.syringeVolumeMl} mL 주사기 충전 (희석 없음)`
      : `- 조제(${syringeCalc.syringeVolumeMl} mL 주사기): [${activeDef.recommendedDiluent}] ${syringeCalc.diluentVolumeText} + 원액(${stockConc} mg/mL) ${syringeCalc.drugVolumeText} 혼합 (총 약물 ${syringeCalc.totalAmountText})`;
    const titrLine = syringeCalc.titrationTable
      .map((t) => `${t.dose} ${activeDef.unitLabel} = ${t.pumpRateMlHr} mL/hr`)
      .join(" | ");

    const lines = [
      `[💉 시린지 펌프 CRI 오더 — ${activeDef.title}] ${speciesKor} · ${weightKg} kg`,
      prepLine,
      `- 목표 용량 및 시작 속도: ${currentDose} ${activeDef.unitLabel} => 펌프 ${syringeCalc.pumpRateMlHr} mL/hr (약 ${syringeCalc.durationHours}시간 지속)${activeDef.lightSensitive ? " [⚠️ 차광 필수]" : ""}`,
      titrLine ? `- 단계별 속도표: ${titrLine}` : "",
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast("📋 시린지 펌프 CRI 조제 및 속도표를 복사했습니다.", "success");
    } catch {
      showToast("복사에 실패했습니다.", "error");
    }
  }

  // 도파민 현재 수용체 작동 구간 배지
  const dopamineZoneText =
    selectedId === "DOPAMINE"
      ? currentDose <= 5
        ? "현재 구간: 저용량 도파민 수용체 구간 (2~5 µg/kg/min)"
        : currentDose <= 10
          ? "현재 구간: β1 심근 수축력·심박출 증가 강심 구간 (5~10 µg/kg/min)"
          : "현재 구간: α1 말초 혈관수축 승압 구간 (10~20 µg/kg/min)"
      : null;

  const catDobutamineHighWarning =
    species === "cat" &&
    activeDef.catMaxWarnDose !== undefined &&
    currentDose > activeDef.catMaxWarnDose;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* 좌측 약물 선택 & 조제 조건 설정 */}
      <GlassCard className="space-y-5 p-5 sm:p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-muted">
              1) 승압 · 강심 · 이뇨 · 항경련 · DKA 특수 CRI 선택
            </span>
          </div>
          <GlassButton size="sm" onClick={onOpenStockSettings}>
            ⚙️ 원내 원액 농도 수정
          </GlassButton>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SYRINGE_CRI_DEFS.map((item) => {
            const active = selectedId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectDrugPreset(item.id)}
                className={`inline-flex min-h-9 items-center rounded-full px-3 text-xs font-semibold transition-all ${
                  active
                    ? "bg-accent text-white shadow-xs"
                    : "border border-border/80 bg-background/60 text-foreground/85 hover:bg-background"
                }`}
              >
                {item.badge}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => selectDrugPreset("DKA_INSULIN")}
            className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-xs font-semibold transition-all ${
              selectedId === "DKA_INSULIN"
                ? "bg-emerald-600 text-white shadow-xs"
                : "border border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
            }`}
          >
            🩸 DKA 속효성 인슐린 CRI
          </button>
        </div>

        {/* DKA 인슐린 전용 설정 vs 일반 시린지 CRI 설정 */}
        {selectedId === "DKA_INSULIN" ? (
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-bold text-foreground">
                🩸 DKA 저용량 속효성 인슐린(Regular Insulin) CRI (Ettinger 9판 Ch. 290)
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                개 표준 <strong>2.2 U/kg/24h</strong>, 고양이 표준{" "}
                <strong>1.1 U/kg/24h</strong>를 유지 수액과 분리된 단독 라인으로 주입하며,
                혈당이 250 mg/dL 이하로 내려오면 인슐린을 끄지 않고{" "}
                <strong>유지 수액에 2.5~5% 포도당을 추가해 케톤 생성을 끝까지 억제</strong>합니다.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-border/70 bg-background/60 p-3.5">
                <span className="text-xs font-semibold text-foreground">
                  조제 용기 선택
                </span>
                <div className="mt-2 flex gap-2">
                  {([48, 250] as const).map((vol) => (
                    <button
                      key={vol}
                      type="button"
                      onClick={() => setDkaContainerMl(vol)}
                      className={`min-h-10 flex-1 rounded-xl text-xs font-semibold ${
                        dkaContainerMl === vol
                          ? "bg-accent text-white"
                          : "border border-border bg-surface text-foreground"
                      }`}
                    >
                      {vol === 48
                        ? "48 mL 주사기 (2 mL/hr)"
                        : "250 mL 수액백 (10 mL/hr)"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-border/70 bg-background/60 p-3.5">
                <span className="text-xs font-semibold text-foreground">
                  포도당 섞을 유지 수액백 크기
                </span>
                <div className="mt-2 flex gap-2">
                  {[500, 1000].map((bag) => (
                    <button
                      key={bag}
                      type="button"
                      onClick={() => setDkaMaintBagMl(bag)}
                      className={`min-h-10 flex-1 rounded-xl text-xs font-semibold ${
                        dkaMaintBagMl === bag
                          ? "bg-accent text-white"
                          : "border border-border bg-surface text-foreground"
                      }`}
                    >
                      {bag} mL 수액백
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {dkaCalc ? (
              <div className="overflow-x-auto rounded-2xl border border-border/70">
                <table className="w-full text-left text-xs">
                  <thead className="bg-background/80 text-muted">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">혈당(BG) 구간</th>
                      <th className="px-3 py-2.5 font-semibold">인슐린 펌프 속도</th>
                      <th className="px-3 py-2.5 font-semibold">병행 유지수액 포도당 조성</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {dkaCalc.slidingScale.map((row) => (
                      <tr key={row.bgRange} className="bg-surface/60">
                        <td className="px-3 py-2.5 font-mono font-bold text-foreground">
                          {row.bgRange}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-bold text-accent">
                          {row.insulinPumpRateMlHr} mL/hr
                        </td>
                        <td className="px-3 py-2.5 text-muted">
                          {row.fluidDextrose}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-foreground">
                  {activeDef.title}
                </h3>
                {activeDef.lightSensitive ? (
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    🌑 차광 필수
                  </span>
                ) : null}
                <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                  희석액: {activeDef.recommendedDiluent}
                </span>
              </div>
              <p className="mt-1.5 break-keep text-xs leading-relaxed text-muted">
                {activeDef.clinicalNote}
              </p>
              {activeDef.loadingHint ? (
                <p className="mt-1 text-xs font-semibold text-accent">
                  💡 선행 부하(Loading): {activeDef.loadingHint}
                </p>
              ) : null}
            </div>

            {species === "cat" && activeDef.felineContraindicated ? (
              <div className="rounded-2xl border border-rose-500/45 bg-rose-500/10 p-4 text-xs font-semibold text-rose-950 dark:text-rose-200">
                🚨 고양이(Feline)에서는 전신 리도카인 CRI 투여가 중증 서맥·심정지·경련
                독성 위험으로 금기입니다!
              </div>
            ) : (
              <>
                {/* 목표 용량 슬라이더 & 직접 입력 */}
                <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="syringe-dose-input"
                      className="text-xs font-bold text-foreground"
                    >
                      2) 시작 목표 용량 ({activeDef.minDose} ~ {activeDef.maxDose}{" "}
                      {activeDef.unitLabel})
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="syringe-dose-input"
                        type="number"
                        inputMode="decimal"
                        min={activeDef.minDose}
                        max={activeDef.maxDose * 2}
                        step="any"
                        value={currentDose}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v > 0) {
                            setCustomDoseMap((prev) => ({
                              ...prev,
                              [doseKey]: v,
                            }));
                          }
                        }}
                        className="min-h-9 w-24 rounded-xl border border-border bg-surface px-2.5 text-right font-mono text-base font-bold tabular-nums text-accent sm:text-sm"
                      />
                      <span className="text-xs font-semibold text-muted">
                        {activeDef.unitLabel}
                      </span>
                    </div>
                  </div>

                  <input
                    type="range"
                    min={activeDef.minDose}
                    max={
                      species === "cat" && activeDef.catMaxWarnDose
                        ? activeDef.catMaxWarnDose
                        : activeDef.maxDose
                    }
                    step={
                      activeDef.maxDose <= 2
                        ? 0.05
                        : activeDef.maxDose <= 20
                          ? 0.5
                          : 10
                    }
                    value={Math.min(currentDose, activeDef.maxDose)}
                    onChange={(e) =>
                      setCustomDoseMap((prev) => ({
                        ...prev,
                        [doseKey]: Number(e.target.value),
                      }))
                    }
                    className="mt-2.5 w-full accent-accent"
                  />

                  {dopamineZoneText ? (
                    <p className="mt-1.5 text-xs font-semibold text-accent">
                      • {dopamineZoneText}
                    </p>
                  ) : null}
                  {catDobutamineHighWarning ? (
                    <p className="mt-1.5 text-xs font-bold text-danger">
                      🚨 고양이는 도부타민 5 µg/kg/min 초과 시 경련·빈맥 위험이 매우 높습니다!
                    </p>
                  ) : null}
                </div>

                {/* 주사기 규격 & 기준 펌프 속도 설정 */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-border/70 bg-background/60 p-3.5">
                    <span className="text-xs font-semibold text-foreground">
                      3) 시린지 / 소형 백 총 부피
                    </span>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[20, 25, 50, 100].map((vol) => (
                        <button
                          key={vol}
                          type="button"
                          onClick={() => setSyringeVolumeMl(vol)}
                          className={`min-h-9 flex-1 rounded-xl px-2 text-xs font-semibold ${
                            syringeVolumeMl === vol
                              ? "bg-accent text-white"
                              : "border border-border bg-surface text-foreground"
                          }`}
                        >
                          {vol} mL
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border/70 bg-background/60 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-foreground">
                        4) 기준 주입 속도 (희석 역산)
                      </span>
                      <label className="flex items-center gap-1 text-[11px] font-semibold text-muted">
                        <input
                          type="checkbox"
                          checked={forceUndiluted}
                          onChange={(e) => setForceUndiluted(e.target.checked)}
                        />
                        원액 단독
                      </label>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[1, 2, 5, 10].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          disabled={forceUndiluted}
                          onClick={() => setDesiredPumpRateMlHr(rate)}
                          className={`min-h-9 flex-1 rounded-xl px-2 text-xs font-semibold disabled:opacity-40 ${
                            !forceUndiluted && desiredPumpRateMlHr === rate
                              ? "bg-accent text-white"
                              : "border border-border bg-surface text-foreground"
                          }`}
                        >
                          {rate} mL/hr
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </GlassCard>

      {/* 우측 시린지 조제 레시피 & 1초 티트레이션 조견표 */}
      <GlassCard className="flex flex-col justify-between space-y-4 p-5 sm:p-6 lg:col-span-5">
        {selectedId === "DKA_INSULIN" && dkaCalc ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-emerald-500/15 px-3 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                Ettinger 9판 DKA 표준 조제
              </span>
              <GlassButton size="sm" onClick={handleCopySyringeOrder}>
                📋 오더 복사
              </GlassButton>
            </div>

            <div className="rounded-2xl bg-accent-soft/75 p-4">
              <p className="text-xs font-semibold text-accent">
                1. {dkaCalc.totalVolumeMl} mL 용기 조제 레시피 (원액{" "}
                {stock.regular_insulin_inj ?? 100} U/mL)
              </p>
              <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-foreground">
                휴물린R {dkaCalc.insulinVolumeText}
              </p>
              <p className="mt-1 text-xs text-foreground/85">
                + <strong>0.9% 생리식염수 {dkaCalc.salineVolumeMl} mL</strong> 혼합
                (총 {dkaCalc.totalVolumeMl} mL)
              </p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/70 p-4">
              <p className="text-xs text-muted">초기 시린지/인퓨전 펌프 시작 속도</p>
              <p className="mt-1 font-mono text-3xl font-extrabold tabular-nums text-accent">
                {dkaCalc.baseRateMlHr} mL/hr
              </p>
              <p className="mt-1 text-xs text-muted">
                매 1~2시간마다 혈당을 측정해 좌측 표에 따라 속도와 포도당 농도를 조절하세요.
              </p>
            </div>

            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-950 dark:text-amber-200">
              ⚠️ <strong>필수 플라스틱 흡착 처리:</strong> {dkaCalc.plasticFlushWarning}
            </div>
          </div>
        ) : syringeCalc ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-accent-soft px-3 py-0.5 text-xs font-bold text-accent">
                원액 {stockConc}{" "}
                {activeDef.doseUnit === "mu_kg_min" ? "U/mL" : "mg/mL"} 기준
              </span>
              <GlassButton size="sm" onClick={handleCopySyringeOrder}>
                📋 조제·속도표 복사
              </GlassButton>
            </div>

            <div className="rounded-2xl bg-accent-soft/75 p-4">
              <p className="text-xs font-semibold text-accent">
                {syringeCalc.isUndiluted
                  ? `원액 단독 충전 (${syringeCalc.syringeVolumeMl} mL 주사기)`
                  : `${syringeCalc.syringeVolumeMl} mL 주사기 조제 레시피`}
              </p>
              {syringeCalc.isUndiluted ? (
                <p className="mt-1.5 text-lg font-extrabold text-foreground">
                  희석 없이 원액 {syringeCalc.syringeVolumeMl} mL 단독 장착
                </p>
              ) : (
                <>
                  <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-foreground">
                    원액 {syringeCalc.drugVolumeText} + 희석액{" "}
                    {syringeCalc.diluentVolumeText}
                  </p>
                  <p className="mt-1 text-xs text-foreground/80">
                    희석 수액: <strong>{activeDef.recommendedDiluent}</strong> (총 약물{" "}
                    {syringeCalc.totalAmountText})
                  </p>
                </>
              )}
              {syringeCalc.autoSwitchedToUndiluted ? (
                <p className="mt-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  💡 필요 원액 부피가 주사기 용량을 초과하여 안전하게 원액 단독 구동 속도로 자동 전환되었습니다.
                </p>
              ) : null}
              {syringeCalc.isMicroDrugVolume ? (
                <p className="mt-1.5 text-xs font-semibold text-danger">
                  ⚠️ 뽑아야 할 원액이 0.1 mL 미만입니다! 인슐린 주사기로 정밀 계량하거나 기준 주입 속도(예: 5 mL/hr)를 높여 조제 오차를 줄이세요.
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-border/70 bg-background/70 p-3.5">
                <p className="text-xs text-muted">현재 목표 펌프 속도</p>
                <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-accent">
                  {syringeCalc.pumpRateMlHr} mL/hr
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  ({currentDose} {activeDef.unitLabel})
                </p>
              </div>
              <div className="rounded-2xl border border-border/70 bg-background/70 p-3.5">
                <p className="text-xs text-muted">1시린지 지속 시간</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-foreground">
                  약 {syringeCalc.durationHours} 시간
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  10~15분 간격 혈압 재평가
                </p>
              </div>
            </div>

            {/* 1초 티트레이션 조견표 */}
            {syringeCalc.titrationTable.length > 0 ? (
              <div className="rounded-2xl border border-border/70 bg-background/60 p-3.5">
                <p className="text-xs font-bold text-foreground">
                  ⚡ 위 조제 주사기 그대로 쓸 수 있는 1초 속도 조절(Titration) 표
                </p>
                <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {syringeCalc.titrationTable.map((step) => {
                    const isCurrent = step.dose === currentDose;
                    return (
                      <button
                        key={step.dose}
                        type="button"
                        onClick={() =>
                          setCustomDoseMap((prev) => ({
                            ...prev,
                            [doseKey]: step.dose,
                          }))
                        }
                        className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                          isCurrent
                            ? "border-accent bg-accent text-white"
                            : "border-border/70 bg-surface/80 text-foreground hover:border-accent/50"
                        }`}
                      >
                        <div className="text-[11px] opacity-85">
                          {step.dose} {activeDef.unitLabel}
                        </div>
                        <div className="font-mono text-sm font-extrabold tabular-nums">
                          → {step.pumpRateMlHr} mL/hr
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-muted">
            유효한 체중과 허용된 동물 종 조합을 확인해 주세요.
          </div>
        )}
      </GlassCard>
    </div>
  );
}
