"use client";

import { useEffect, useMemo, useState } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import {
  calculateCriMixture,
  calculateHypertonicSalineRecipe,
} from "@/lib/clinical-engine.mjs";
import type { SyringeCriPresetTarget } from "@/components/emergency-seizure-board";
import type { PatientRiskFlag, Species } from "@/lib/clinical-types";
import { SyringeCriPanel } from "./syringe-cri-panel";
import { useToast } from "./toast-provider";

type SubMode = "syringe_cri" | "cri" | "hypertonic";
type CriPresetId =
  | "BLK"
  | "TLK"
  | "MLK"
  | "FLK"
  | "FENTANYL"
  | "KETAMINE"
  | "LIDOCAINE"
  | "METOCLOPRAMIDE";

interface PresetIngredientDef {
  id: string;
  name: string;
  defaultDoseMgKgHr: number;
  minDoseMgKgHr: number;
  maxDoseMgKgHr: number;
  doseHint: string;
  loadingDoseMgKg: number | null;
  concentrations: readonly { value: number; label: string }[];
  felineContraindicated?: boolean;
}

interface CriPresetDef {
  id: CriPresetId;
  badge: string;
  title: string;
  catTitle?: string;
  description: string;
  ingredients: readonly PresetIngredientDef[];
}

const SUB_MODE_OPTIONS: readonly { value: SubMode; label: string }[] = [
  {
    value: "syringe_cri",
    label: "💉 1. 시린지 특수 CRI (도부타민·노르에피·라식스·인슐린)",
  },
  {
    value: "cri",
    label: "💧 2. 수액백 진통 CRI (BLK · TLK · MLK · FLK)",
  },
  {
    value: "hypertonic",
    label: "🧂 3. 고장성 식염수 (Hypertonic Saline) 조제",
  },
];

const CRI_PRESETS: readonly CriPresetDef[] = [
  {
    id: "BLK",
    badge: "BLK",
    title: "BLK (부토르파놀 + 리도카인 + 케타민)",
    catTitle: "BK (부토르파놀 + 케타민 · 고양이 리도카인 제외)",
    description:
      "향정·마약류 관리 부담을 줄이면서 내장통·연부조직 수술 전후 다중 진통(Multimodal analgesia)을 제공하는 실전 다빈도 조합입니다.",
    ingredients: [
      {
        id: "butorphanol",
        name: "Butorphanol (부토르파놀)",
        defaultDoseMgKgHr: 0.2,
        minDoseMgKgHr: 0.1,
        maxDoseMgKgHr: 0.4,
        doseHint: "0.1 ~ 0.4 mg/kg/hr (부하 0.1 mg/kg IV)",
        loadingDoseMgKg: 0.1,
        concentrations: [
          { value: 10, label: "10 mg/mL (표준)" },
          { value: 2, label: "2 mg/mL" },
        ],
      },
      {
        id: "lidocaine",
        name: "Lidocaine 2% (리도카인 · 무에피네프린!)",
        defaultDoseMgKgHr: 1.5,
        minDoseMgKgHr: 0.6,
        maxDoseMgKgHr: 3.0,
        doseHint: "1.5 mg/kg/hr (= 25 µg/kg/min, 범위 10~50 µg/kg/min)",
        loadingDoseMgKg: 1.0,
        concentrations: [{ value: 20, label: "20 mg/mL (2% 무에피네프린)" }],
        felineContraindicated: true,
      },
      {
        id: "ketamine",
        name: "Ketamine (케타민)",
        defaultDoseMgKgHr: 0.6,
        minDoseMgKgHr: 0.12,
        maxDoseMgKgHr: 1.2,
        doseHint: "0.6 mg/kg/hr (= 10 µg/kg/min · 술후 유지 0.12~0.3)",
        loadingDoseMgKg: 0.5,
        concentrations: [
          { value: 50, label: "50 mg/mL (국내 5% 표준)" },
          { value: 100, label: "100 mg/mL (10% 원서 표기)" },
        ],
      },
    ],
  },
  {
    id: "TLK",
    badge: "TLK",
    title: "TLK (트라마돌 + 리도카인 + 케타민)",
    catTitle: "TK (트라마돌 + 케타민 · 고양이 리도카인 제외)",
    description:
      "주사용 트라마돌에 리도카인·케타민(NMDA 길항)을 결합하여 중추 감작(Wind-up)을 억제하는 다중 진통 CRI 조합입니다.",
    ingredients: [
      {
        id: "tramadol",
        name: "Tramadol (트라마돌 주사제)",
        defaultDoseMgKgHr: 0.2,
        minDoseMgKgHr: 0.1,
        maxDoseMgKgHr: 1.0,
        doseHint: "0.1 ~ 0.5 mg/kg/hr (부하 1.0 mg/kg 완속 IV)",
        loadingDoseMgKg: 1.0,
        concentrations: [{ value: 50, label: "50 mg/mL (50mg/1mL 앰플 표준)" }],
      },
      {
        id: "lidocaine",
        name: "Lidocaine 2% (리도카인 · 무에피네프린!)",
        defaultDoseMgKgHr: 1.5,
        minDoseMgKgHr: 0.6,
        maxDoseMgKgHr: 3.0,
        doseHint: "1.5 mg/kg/hr (= 25 µg/kg/min, 범위 10~50 µg/kg/min)",
        loadingDoseMgKg: 1.0,
        concentrations: [{ value: 20, label: "20 mg/mL (2% 무에피네프린)" }],
        felineContraindicated: true,
      },
      {
        id: "ketamine",
        name: "Ketamine (케타민)",
        defaultDoseMgKgHr: 0.6,
        minDoseMgKgHr: 0.12,
        maxDoseMgKgHr: 1.2,
        doseHint: "0.6 mg/kg/hr (= 10 µg/kg/min · 술후 유지 0.12~0.3)",
        loadingDoseMgKg: 0.5,
        concentrations: [
          { value: 50, label: "50 mg/mL (국내 5% 표준)" },
          { value: 100, label: "100 mg/mL (10% 원서 표기)" },
        ],
      },
    ],
  },
  {
    id: "MLK",
    badge: "MLK",
    title: "MLK (모르핀 + 리도카인 + 케타민 · Muir/BSAVA 표준)",
    catTitle: "MK (모르핀 + 케타민 · 고양이 리도카인 제외)",
    description:
      "중증 정형외과·개복술 수술 중 흡입마취제 MAC을 최대 45% 절감하고 강력한 술후 진통을 제공하는 교과서 표준 프로토콜입니다.",
    ingredients: [
      {
        id: "morphine",
        name: "Morphine (모르핀)",
        defaultDoseMgKgHr: 0.12,
        minDoseMgKgHr: 0.05,
        maxDoseMgKgHr: 0.24,
        doseHint: "Muir 표준 0.12 mg/kg/hr (500mL 백 @ 1mL/kg/hr 기준 60 mg)",
        loadingDoseMgKg: 0.15,
        concentrations: [
          { value: 10, label: "10 mg/mL (표준)" },
          { value: 1, label: "1 mg/mL" },
        ],
      },
      {
        id: "lidocaine",
        name: "Lidocaine 2% (리도카인 · 무에피네프린!)",
        defaultDoseMgKgHr: 1.0,
        minDoseMgKgHr: 0.6,
        maxDoseMgKgHr: 3.0,
        doseHint: "Muir 표준 1.0 mg/kg/hr (500mL 백 @ 1mL/kg/hr 기준 25 mL)",
        loadingDoseMgKg: 1.0,
        concentrations: [{ value: 20, label: "20 mg/mL (2% 무에피네프린)" }],
        felineContraindicated: true,
      },
      {
        id: "ketamine",
        name: "Ketamine (케타민)",
        defaultDoseMgKgHr: 0.12,
        minDoseMgKgHr: 0.12,
        maxDoseMgKgHr: 1.2,
        doseHint: "Muir 표준 0.12 mg/kg/hr (2 µg/kg/min · 수술 중 최대 0.6)",
        loadingDoseMgKg: 0.25,
        concentrations: [
          { value: 50, label: "50 mg/mL (국내 5% 표준)" },
          { value: 100, label: "100 mg/mL (10% 원서 표기)" },
        ],
      },
    ],
  },
  {
    id: "FLK",
    badge: "FLK",
    title: "FLK (펜타닐 + 리도카인 + 케타민)",
    catTitle: "FK (펜타닐 + 케타민 · 고양이 리도카인 제외)",
    description:
      "중증 급성 췌장염·복막염 내과 통증 및 심혈관 불안정 수술 환축에서 히스타민 분비 없이 신속히 조절되는 최상위 다중 진통 CRI입니다.",
    ingredients: [
      {
        id: "fentanyl",
        name: "Fentanyl (펜타닐)",
        defaultDoseMgKgHr: 0.003,
        minDoseMgKgHr: 0.001,
        maxDoseMgKgHr: 0.01,
        doseHint: "0.003 mg/kg/hr (= 3 µg/kg/hr · 범위 2~10 µg/kg/hr)",
        loadingDoseMgKg: 0.002,
        concentrations: [{ value: 0.05, label: "0.05 mg/mL (50 µg/mL 표준)" }],
      },
      {
        id: "lidocaine",
        name: "Lidocaine 2% (리도카인 · 무에피네프린!)",
        defaultDoseMgKgHr: 1.5,
        minDoseMgKgHr: 0.6,
        maxDoseMgKgHr: 3.0,
        doseHint: "1.5 mg/kg/hr (= 25 µg/kg/min)",
        loadingDoseMgKg: 1.0,
        concentrations: [{ value: 20, label: "20 mg/mL (2% 무에피네프린)" }],
        felineContraindicated: true,
      },
      {
        id: "ketamine",
        name: "Ketamine (케타민)",
        defaultDoseMgKgHr: 0.6,
        minDoseMgKgHr: 0.12,
        maxDoseMgKgHr: 1.2,
        doseHint: "0.6 mg/kg/hr (= 10 µg/kg/min · 입원 유지 0.12~0.3)",
        loadingDoseMgKg: 0.5,
        concentrations: [
          { value: 50, label: "50 mg/mL (국내 5% 표준)" },
          { value: 100, label: "100 mg/mL (10% 원서 표기)" },
        ],
      },
    ],
  },
  {
    id: "FENTANYL",
    badge: "펜타닐 단독",
    title: "Fentanyl 단독 정밀 진통 CRI",
    description:
      "개·고양이 모두 안전하게 사용할 수 있는 1차 중환자·술후 진통 단독 CRI입니다. (2 ~ 10 µg/kg/hr)",
    ingredients: [
      {
        id: "fentanyl",
        name: "Fentanyl (펜타닐)",
        defaultDoseMgKgHr: 0.003,
        minDoseMgKgHr: 0.001,
        maxDoseMgKgHr: 0.012,
        doseHint: "0.003 mg/kg/hr (= 3 µg/kg/hr · 수술 중 최대 10 µg/kg/hr)",
        loadingDoseMgKg: 0.002,
        concentrations: [{ value: 0.05, label: "0.05 mg/mL (50 µg/mL 표준)" }],
      },
    ],
  },
  {
    id: "KETAMINE",
    badge: "케타민 단독",
    title: "Ketamine 저용량 항통각과민(NMDA 차단) 단독 CRI",
    description:
      "오피오이드 단독으로 잘 잡히지 않는 신경병증성 통증·만성 통증 악화(Wind-up) 차단 보조용 저용량 CRI입니다.",
    ingredients: [
      {
        id: "ketamine",
        name: "Ketamine (케타민)",
        defaultDoseMgKgHr: 0.3,
        minDoseMgKgHr: 0.12,
        maxDoseMgKgHr: 1.2,
        doseHint: "입원 진통 0.12 ~ 0.6 mg/kg/hr (2 ~ 10 µg/kg/min)",
        loadingDoseMgKg: 0.5,
        concentrations: [
          { value: 50, label: "50 mg/mL (국내 5% 표준)" },
          { value: 100, label: "100 mg/mL (10%)" },
        ],
      },
    ],
  },
  {
    id: "LIDOCAINE",
    badge: "리도카인 단독",
    title: "Lidocaine 단독 CRI (개 전용: 장운동 촉진 · 심실빈맥 · 내장통)",
    description:
      "개에서 급성 복증·GDV 수술 후 장마비 예방, 항산화·항염증 및 심실성 부정맥(VT) 유지 치료에 사용합니다. (고양이 금기!)",
    ingredients: [
      {
        id: "lidocaine",
        name: "Lidocaine 2% (무에피네프린!)",
        defaultDoseMgKgHr: 1.5,
        minDoseMgKgHr: 0.6,
        maxDoseMgKgHr: 4.8,
        doseHint: "진통·장운동 1.5 mg/kg/hr (25 µg/kg/min) · 부정맥 1.5~4.8",
        loadingDoseMgKg: 1.5,
        concentrations: [{ value: 20, label: "20 mg/mL (2% 무에피네프린)" }],
        felineContraindicated: true,
      },
    ],
  },
  {
    id: "METOCLOPRAMIDE",
    badge: "항구토 CRI",
    title: "Metoclopramide (메토클로프라미드 위장관 운동·항구토 CRI)",
    description:
      "반감기가 짧아 간헐 투여보다 수액백 CRI(1 ~ 2 mg/kg/day = 0.04 ~ 0.08 mg/kg/hr)로 투여할 때 효과가 훨씬 뛰어난 내과 다빈도 CRI입니다. (기계적 장폐색 배제 필수!)",
    ingredients: [
      {
        id: "metoclopramide",
        name: "Metoclopramide (메토클로프라미드)",
        defaultDoseMgKgHr: 0.06,
        minDoseMgKgHr: 0.04,
        maxDoseMgKgHr: 0.09,
        doseHint: "0.06 mg/kg/hr (약 1.5 mg/kg/day · 범위 1~2 mg/kg/day)",
        loadingDoseMgKg: 0.2,
        concentrations: [{ value: 5, label: "5 mg/mL (10mg/2mL 앰플 표준)" }],
      },
    ],
  },
] as const;

const BAG_VOLUMES = [
  { ml: 500, label: "500 mL 수액백" },
  { ml: 100, label: "100 mL 수액백" },
  { ml: 50, label: "50 mL 시린지" },
  { ml: 250, label: "250 mL 수액백" },
] as const;

const FLUID_RATES_ML_KG_HR = [1, 2, 3, 5] as const;

export function CriHypertonicTabPanel({
  species,
  weightKg,
  isWeightValid,
  activeRiskFlags,
  externalSyringePreset,
  onClearExternalSyringePreset,
  onOpenStockSettings,
}: {
  species: Species;
  weightKg: number;
  isWeightValid: boolean;
  activeRiskFlags: PatientRiskFlag[];
  externalSyringePreset?: SyringeCriPresetTarget | null;
  onClearExternalSyringePreset?: () => void;
  onOpenStockSettings: () => void;
}) {
  const { showToast } = useToast();
  const [subMode, setSubMode] = useState<SubMode>("syringe_cri");
  const [activeSyringePreset, setActiveSyringePreset] =
    useState<SyringeCriPresetTarget | null>(() => externalSyringePreset ?? null);
  const [prevExtPreset, setPrevExtPreset] = useState<
    SyringeCriPresetTarget | null | undefined
  >(null);

  if (externalSyringePreset !== prevExtPreset) {
    setPrevExtPreset(externalSyringePreset);
    if (externalSyringePreset) {
      setSubMode("syringe_cri");
      setActiveSyringePreset(externalSyringePreset);
    }
  }

  useEffect(() => {
    if (!externalSyringePreset) return;
    onClearExternalSyringePreset?.();
  }, [externalSyringePreset, onClearExternalSyringePreset]);

  // ---------------------------------------------------------------------------
  // 1. CRI 조제 상태
  // ---------------------------------------------------------------------------
  const [presetId, setPresetId] = useState<CriPresetId>("BLK");
  const [bagVolumeMl, setBagVolumeMl] = useState<number>(500);
  const [fluidRateMlKgHr, setFluidRateMlKgHr] = useState<number>(1);
  const [customDoses, setCustomDoses] = useState<Record<string, number>>({});
  const [customConcs, setCustomConcs] = useState<Record<string, number>>({});

  const activePreset =
    CRI_PRESETS.find((p) => p.id === presetId) ?? CRI_PRESETS[0];

  // 고양이에서는 리도카인 성분을 자동으로 제외(BSAVA·Plumb's 안전 규칙)
  const activeIngredients = useMemo(() => {
    return activePreset.ingredients.filter((ing) =>
      species === "cat" ? !ing.felineContraindicated : true,
    );
  }, [activePreset, species]);

  const felineLidocaineExcluded =
    species === "cat" &&
    activePreset.ingredients.some((ing) => ing.felineContraindicated);

  const criResult = useMemo(() => {
    if (!isWeightValid || activeIngredients.length === 0) return null;
    try {
      return calculateCriMixture({
        weightKg,
        bagVolumeMl,
        fluidRateMlKgHr,
        ingredients: activeIngredients.map((ing) => {
          const key = `${activePreset.id}:${ing.id}`;
          return {
            id: ing.id,
            name: ing.name,
            doseMgKgHr: customDoses[key] ?? ing.defaultDoseMgKgHr,
            concentrationMgMl:
              customConcs[key] ?? ing.concentrations[0].value,
            loadingDoseMgKg: ing.loadingDoseMgKg,
          };
        }),
      });
    } catch {
      return null;
    }
  }, [
    isWeightValid,
    activeIngredients,
    weightKg,
    bagVolumeMl,
    fluidRateMlKgHr,
    activePreset.id,
    customDoses,
    customConcs,
  ]);

  // ---------------------------------------------------------------------------
  // 2. 고장성 식염수(Hypertonic Saline) 조제 & 용량 상태
  // ---------------------------------------------------------------------------
  const [htsTargetPct, setHtsTargetPct] = useState<number>(7.2);
  const [htsStockPct, setHtsStockPct] = useState<number>(10);
  const [htsBasePct, setHtsBasePct] = useState<number>(0.9);
  const [htsMakeVolumeMl, setHtsMakeVolumeMl] = useState<number>(100);
  const [htsDoseMlKg, setHtsDoseMlKg] = useState<number>(
    species === "cat" ? 3 : 4,
  );
  const [htsInfusionMin, setHtsInfusionMin] = useState<number>(15);

  const htsResult = useMemo(() => {
    if (!isWeightValid) return null;
    try {
      return calculateHypertonicSalineRecipe({
        weightKg,
        targetPercent: htsTargetPct,
        totalMakeVolumeMl: htsMakeVolumeMl,
        stockPercent: htsStockPct,
        basePercent: htsBasePct,
        doseMlKg: htsDoseMlKg,
        infusionMinutes: htsInfusionMin,
      });
    } catch {
      return null;
    }
  }, [
    isWeightValid,
    weightKg,
    htsTargetPct,
    htsMakeVolumeMl,
    htsStockPct,
    htsBasePct,
    htsDoseMlKg,
    htsInfusionMin,
  ]);

  async function handleCopyCriLabel() {
    if (!criResult) return;
    const title =
      species === "cat" && activePreset.catTitle
        ? activePreset.catTitle
        : activePreset.title;
    const lines = [
      `[CRI 조제 라벨] ${title} (${species === "dog" ? "개" : "고양이"} · ${weightKg} kg)`,
      `- 기준 용기: ${criResult.bagVolumeMl} mL (먼저 빼낼 수액량: ${criResult.fluidToWithdrawMl} mL)`,
      ...criResult.items.map(
        (it) =>
          `- 첨가 약물: ${it.name} (${it.concentrationMgMl} mg/mL) → 【${it.volumeText}】 (${it.totalMassText}, 속도 ${it.doseMgKgHr} mg/kg/hr)`,
      ),
      `- 인퓨전 펌프 세팅 속도: 【${criResult.pumpRateMlHr} mL/hr】 (${criResult.fluidRateMlKgHr} mL/kg/hr · 약 ${criResult.durationHours}시간 지속)`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast("📋 수액백 부착용 CRI 조제 레시피를 복사했습니다.", "success");
    } catch {
      showToast("클립보드 복사에 실패했습니다.", "error");
    }
  }

  async function handleCopyHtsRecipe() {
    if (!htsResult) return;
    const baseName =
      htsResult.basePercent === 0 ? "멸균증류수(0%)" : "0.9% 생리식염수";
    const lines = [
      `[${htsResult.targetPercent}% 고장성 식염수 조제 & 투여] ${species === "dog" ? "개" : "고양이"} · ${weightKg} kg`,
      `- 조제 총량 ${htsResult.totalMakeVolumeMl} mL 만드는 법: ${baseName} ${htsResult.baseVolumeMl} mL + ${htsResult.stockPercent}% NaCl 원액 ${htsResult.stockVolumeMl} mL`,
      `  (${htsResult.totalMakeVolumeMl} mL 수액백 사용 시: 백에서 ${htsResult.withdrawFromBaseBagMl} mL를 뽑아 버린 후 ${htsResult.stockPercent}% NaCl ${htsResult.stockVolumeMl} mL 주입)`,
      `- 환축 1회 투여량(${htsDoseMlKg} mL/kg): 【${htsResult.patientDoseMl} mL】를 ${htsResult.infusionMinutes}분간 완속 IV (펌프 속도 ${htsResult.pumpRateMlHr} mL/hr)`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast("📋 고장성 식염수 조제법과 투여량을 복사했습니다.", "success");
    } catch {
      showToast("클립보드 복사에 실패했습니다.", "error");
    }
  }

  return (
    <section
      aria-label="500mL·100mL CRI 조제 및 고장성 식염수 조제 계산기"
      className="space-y-5"
    >
      {/* 상단 서브 모드 선택 (CRI 수액백 조제 vs 고장성 식염수 조제) */}
      <GlassCard className="p-4 sm:p-5">
        <div className="max-w-full overflow-x-auto pb-1">
          <GlassTabs
            size="lg"
            aria-label="수액 혼합 계산기 종류 선택"
            value={subMode}
            onValueChange={setSubMode}
            options={SUB_MODE_OPTIONS}
            className="min-w-max sm:w-full sm:*:flex-1"
          />
        </div>
        <p className="mt-2 text-center text-xs text-muted">
          {subMode === "syringe_cri"
            ? "유지 수액과 분리된 시린지 펌프(µg/kg/min · mg/kg/hr · U/kg/24h) 희석 레시피와 혈압·혈당 단계별 1초 속도 조절표를 계산합니다."
            : subMode === "cri"
              ? "500 mL / 100 mL / 50 mL 기준 먼저 빼낼 수액량 · 첨가 약물 mL · 인퓨전 펌프 속도를 정확히 계산합니다."
              : "10% · 20% · 23.4% NaCl 원액과 0.9% 식염수(기존 염분 포함) 질량 보존 교차식으로 희석 부피와 투여량을 계산합니다."}
        </p>
      </GlassCard>

      {/* =================================================================== */}
      {/* [모드 0] 시린지 펌프 특수 CRI (승압·강심·푸로세미드·항경련·DKA)      */}
      {/* =================================================================== */}
      {subMode === "syringe_cri" ? (
        <SyringeCriPanel
          species={species}
          weightKg={weightKg}
          isWeightValid={isWeightValid}
          initialPreset={activeSyringePreset}
          onOpenStockSettings={onOpenStockSettings}
        />
      ) : subMode === "cri" ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* 좌측 설정 패널 */}
          <GlassCard className="space-y-5 p-5 sm:p-6 lg:col-span-7">
            <div>
              <span className="text-xs font-semibold text-muted">
                1) CRI 조합 프리셋 선택
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {CRI_PRESETS.map((p) => {
                  const selected = presetId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPresetId(p.id)}
                      className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-xs font-semibold transition-all ${
                        selected
                          ? "bg-accent text-white shadow-xs"
                          : "border border-border/80 bg-background/60 text-foreground/85 hover:bg-background"
                      }`}
                    >
                      {p.badge}
                    </button>
                  );
                })}
              </div>
              <h3 className="mt-3 text-base font-semibold text-foreground">
                {species === "cat" && activePreset.catTitle
                  ? activePreset.catTitle
                  : activePreset.title}
              </h3>
              <p className="mt-1 break-keep text-xs leading-relaxed text-muted">
                {activePreset.description}
              </p>
            </div>

            {/* 고양이 리도카인 CRI 자동 차단 배너 */}
            {felineLidocaineExcluded ? (
              <div
                role="status"
                className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs leading-relaxed text-rose-900 dark:text-rose-200"
              >
                🚨 <strong>고양이(Feline) 안전 보호 작동 중:</strong> 고양이는
                전신 리도카인 CRI 투여 시 심각한 심혈관 억제·서맥·중추신경 독성
                위험이 높아 BSAVA 및 Plumb&apos;s 지침에 따라{" "}
                <strong>리도카인을 자동 제외한 고양이 안전 조합</strong>으로
                조제량을 계산합니다.
              </div>
            ) : null}

            {/* 수액백 용량(500mL / 100mL 등) 및 수액 속도(mL/kg/hr) 선택 */}
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border/70 bg-background/60 p-4 sm:grid-cols-2">
              <div>
                <span className="block text-xs font-semibold text-foreground">
                  2) 조제할 수액백 · 시린지 규격
                </span>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {BAG_VOLUMES.map((bag) => {
                    const active = bagVolumeMl === bag.ml;
                    return (
                      <button
                        key={bag.ml}
                        type="button"
                        onClick={() => setBagVolumeMl(bag.ml)}
                        className={`inline-flex min-h-10 items-center justify-center rounded-xl px-2.5 text-xs font-semibold tabular-nums transition-all ${
                          active
                            ? "bg-accent text-white shadow-2xs"
                            : "border border-border bg-surface text-foreground/85 hover:bg-background"
                        }`}
                      >
                        {bag.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="cri-fluid-rate"
                  className="block text-xs font-semibold text-foreground"
                >
                  3) 목표 주입 수액 속도 (mL/kg/hr)
                </label>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {FLUID_RATES_ML_KG_HR.map((rate) => {
                    const active = fluidRateMlKgHr === rate;
                    return (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => setFluidRateMlKgHr(rate)}
                        className={`inline-flex min-h-10 flex-1 items-center justify-center rounded-xl px-2 text-xs font-semibold tabular-nums transition-all ${
                          active
                            ? "bg-accent text-white"
                            : "border border-border bg-surface text-foreground/85"
                        }`}
                      >
                        {rate} mL/kg/h
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[11px] text-muted">
                  1 mL/kg/h: 단독 보조라인 권장 · 2~5 mL/kg/h: 유지/마취수액 겸용
                </p>
              </div>
            </div>

            {/* 성분별 목표 용량(mg/kg/hr) 및 보유 농도(mg/mL) 조정 */}
            {activeIngredients.length === 0 ? (
              <div className="rounded-2xl border border-rose-500/45 bg-rose-500/10 p-5 text-sm font-semibold text-rose-800 dark:text-rose-200">
                🚫 리도카인 단독 CRI는 고양이에게 전신 독성 위험으로 금기입니다.
                펜타닐 단독, 케타민 단독, 또는 BK/FK 조합을 선택해 주세요.
              </div>
            ) : (
              <div className="space-y-3">
                <span className="block text-xs font-semibold text-foreground">
                  4) 성분별 CRI 용량(mg/kg/hr) 및 보유 바이알 농도 확인
                </span>
                {activeIngredients.map((ing) => {
                  const key = `${activePreset.id}:${ing.id}`;
                  const currentDose =
                    customDoses[key] ?? ing.defaultDoseMgKgHr;
                  const currentConc =
                    customConcs[key] ?? ing.concentrations[0].value;

                  return (
                    <div
                      key={ing.id}
                      className="rounded-2xl border border-border/70 bg-background/60 p-3.5"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-sm font-semibold text-foreground">
                            {ing.name}
                          </p>
                          <p className="text-[11px] text-muted">
                            {ing.doseHint}
                          </p>
                        </div>

                        {ing.concentrations.length > 1 ? (
                          <select
                            aria-label={`${ing.name} 농도 선택`}
                            value={currentConc}
                            onChange={(e) =>
                              setCustomConcs((prev) => ({
                                ...prev,
                                [key]: parseFloat(e.target.value),
                              }))
                            }
                            className="min-h-9 rounded-xl border border-border bg-surface px-2.5 text-xs font-semibold text-foreground"
                          >
                            {ing.concentrations.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs font-medium text-muted">
                            {ing.concentrations[0].label}
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center gap-3">
                        <input
                          type="range"
                          min={ing.minDoseMgKgHr}
                          max={ing.maxDoseMgKgHr}
                          step={
                            ing.maxDoseMgKgHr <= 0.02
                              ? 0.0005
                              : ing.maxDoseMgKgHr <= 0.5
                                ? 0.01
                                : 0.05
                          }
                          value={currentDose}
                          onChange={(e) =>
                            setCustomDoses((prev) => ({
                              ...prev,
                              [key]: parseFloat(e.target.value),
                            }))
                          }
                          className="flex-1 accent-accent"
                        />
                        <span className="w-28 shrink-0 text-right font-mono text-xs font-bold tabular-nums text-accent">
                          {currentDose} mg/kg/h
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>

          {/* 우측: 처치실 실전 3-Step CRI 조제 레시피 & 인퓨전 펌프 세팅 결과 */}
          <GlassCard className="space-y-4 p-5 sm:p-6 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-foreground">
                🧪 {bagVolumeMl} mL 기준 실전 조제 레시피
              </h3>
              {criResult ? (
                <GlassButton size="sm" onClick={handleCopyCriLabel}>
                  📋 조제 라벨 복사
                </GlassButton>
              ) : null}
            </div>

            {!criResult ? (
              <p className="rounded-2xl bg-background/70 p-6 text-center text-xs text-muted">
                올바른 체중과 CRI 프로토콜을 선택하면 조제 순서가 계산됩니다.
              </p>
            ) : (
              <div className="space-y-3.5">
                {criResult.isOverflow ? (
                  <div
                    role="alert"
                    className="rounded-2xl border border-danger/45 bg-rose-500/10 p-3.5 text-xs font-semibold text-danger"
                  >
                    ⚠️ 첨가 약물 총 부피({criResult.fluidToWithdrawMl} mL)가{" "}
                    {criResult.bagVolumeMl} mL 용기에 비해 너무 큽니다! 500 mL
                    수액백을 선택하거나 주입 속도(mL/kg/hr)를 높여 주세요.
                  </div>
                ) : null}

                {/* STEP 1: 수액 먼저 빼내기 */}
                <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4">
                  <p className="text-[11px] font-bold tracking-wide text-amber-800 uppercase dark:text-amber-300">
                    STEP 1 · 수액 먼저 빼내기 (농도 오차 방지 필수!)
                  </p>
                  <p className="mt-1 break-keep text-sm font-semibold text-foreground">
                    <strong>{criResult.bagVolumeMl} mL</strong> 기본 수액(0.9%
                    NS 또는 하트만)에서{" "}
                    <strong className="text-base tabular-nums text-amber-800 underline dark:text-amber-300">
                      {criResult.fluidToWithdrawMl} mL
                    </strong>
                    를 먼저 뽑아 버리세요.
                  </p>
                  <p className="mt-1 text-[11px] text-muted">
                    (시린지 조제 시에는 기본 수액을{" "}
                    {criResult.baseFluidRemainingMl} mL만 뽑으시면 됩니다.)
                  </p>
                </div>

                {/* STEP 2: 각 약물 첨가 부피 */}
                <div className="rounded-2xl border border-border/80 bg-background/65 p-4">
                  <p className="text-[11px] font-bold tracking-wide text-accent uppercase">
                    STEP 2 · 수액백에 주입할 각 약물 부피 (총{" "}
                    {criResult.bagVolumeMl} mL 완성)
                  </p>
                  <ul className="mt-2.5 divide-y divide-border/60">
                    {criResult.items.map((item) => (
                      <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground">
                            {item.name}
                          </span>
                          <span className="text-lg font-bold tabular-nums text-accent">
                            + {item.volumeText}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap justify-between gap-1 text-[11px] text-muted">
                          <span>
                            백 내 총량 {item.totalMassText} (농도{" "}
                            {item.concentrationMgMl} mg/mL)
                          </span>
                          {item.loadingText ? (
                            <span className="font-medium text-foreground/80">
                              선택 부하(IV): {item.loadingText}
                            </span>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* STEP 3: 환축 인퓨전 펌프 세팅 */}
                <div className="rounded-2xl bg-accent-soft p-4">
                  <p className="text-[11px] font-bold tracking-wide text-accent uppercase">
                    STEP 3 · {weightKg} kg 환축 인퓨전 펌프 세팅 속도
                  </p>
                  <div className="mt-1.5 flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-foreground/85">
                      시간당 펌프 유속 ({criResult.fluidRateMlKgHr} mL/kg/hr)
                    </span>
                    <strong className="text-2xl font-bold tabular-nums text-accent">
                      {criResult.pumpRateMlHr} mL/hr
                    </strong>
                  </div>
                  <p className="mt-1.5 break-keep text-[11px] leading-relaxed text-foreground/80">
                    • 이 백 1개({criResult.bagVolumeMl} mL)로 약{" "}
                    <strong className="tabular-nums">
                      {criResult.durationHours}시간
                    </strong>{" "}
                    투여 가능합니다.
                    <br />• <strong>주의:</strong> 조제 후 수액 속도를 임의로
                    올리면 진통제·리도카인도 같이 과량 투여되므로 반드시 별도
                    인퓨전 펌프를 사용하고 차광(호일/포장) 후 약물 라벨을
                    부착하세요.
                  </p>
                </div>

                {activeRiskFlags.includes("heart_disease") &&
                fluidRateMlKgHr >= 3 ? (
                  <p className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs font-medium text-rose-800 dark:text-rose-200">
                    🔴 [심장병 플래그 주의] 현재 CRI 수액 속도(
                    {fluidRateMlKgHr} mL/kg/hr)가 높습니다. 용적 과부하 방지를
                    위해 <strong>1 mL/kg/hr</strong> 고농도 조제를 권장합니다.
                  </p>
                ) : null}
              </div>
            )}
          </GlassCard>
        </div>
      ) : (
        /* =================================================================== */
        /* [모드 2] 고장성 식염수(Hypertonic Saline) 직접 조제 & 환축 투여량   */
        /* =================================================================== */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <GlassCard className="space-y-4 p-5 sm:p-6 lg:col-span-7">
            <h3 className="text-base font-semibold text-foreground">
              🧂 고장성 식염수(3% · 7.2% · 7.5%) 정밀 희석 설정
            </h3>
            <p className="break-keep text-xs leading-relaxed text-muted">
              베이스 수액이 <code>0.9% 생리식염수</code>일 때 들어 있는 기존
              염분까지 정확히 반영한 질량 보존 교차식(
              <code>C₁V₁ + C₂V₂ = C_target·V_total</code>)으로 오차 없이
              계산합니다.
            </p>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <span className="block text-xs font-semibold text-foreground">
                  1) 만들고자 하는 목표 농도
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {[
                    { pct: 7.2, label: "7.2% (BSAVA)" },
                    { pct: 7.5, label: "7.5% (응급)" },
                    { pct: 3.0, label: "3.0% (완속)" },
                  ].map((t) => (
                    <button
                      key={t.pct}
                      type="button"
                      onClick={() => setHtsTargetPct(t.pct)}
                      className={`min-h-10 rounded-xl px-2 text-xs font-semibold tabular-nums ${
                        htsTargetPct === t.pct
                          ? "bg-accent text-white"
                          : "border border-border bg-background/70 text-foreground"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-foreground">
                  2) 병원 보유 고농도 NaCl 원액
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {[
                    { pct: 10, label: "10% NaCl" },
                    { pct: 20, label: "20% NaCl" },
                    { pct: 23.4, label: "23.4% NaCl" },
                  ].map((s) => (
                    <button
                      key={s.pct}
                      type="button"
                      onClick={() => setHtsStockPct(s.pct)}
                      className={`min-h-10 rounded-xl px-2 text-xs font-semibold tabular-nums ${
                        htsStockPct === s.pct
                          ? "bg-accent text-white"
                          : "border border-border bg-background/70 text-foreground"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-foreground">
                  3) 희석할 베이스 수액
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {[
                    { pct: 0.9, label: "0.9% 생리식염수" },
                    { pct: 0, label: "멸균증류수 (0%)" },
                  ].map((b) => (
                    <button
                      key={b.pct}
                      type="button"
                      onClick={() => setHtsBasePct(b.pct)}
                      className={`min-h-10 rounded-xl px-2.5 text-xs font-semibold ${
                        htsBasePct === b.pct
                          ? "bg-accent text-white"
                          : "border border-border bg-background/70 text-foreground"
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-foreground">
                  4) 조제할 총 부피 (시린지 / 백)
                </span>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  {[50, 100, 250, 500].map((vol) => (
                    <button
                      key={vol}
                      type="button"
                      onClick={() => setHtsMakeVolumeMl(vol)}
                      className={`min-h-10 rounded-xl px-1.5 text-xs font-semibold tabular-nums ${
                        htsMakeVolumeMl === vol
                          ? "bg-accent text-white"
                          : "border border-border bg-background/70 text-foreground"
                      }`}
                    >
                      {vol} mL
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 환축 투여 용량(mL/kg) 및 주입 시간(분) */}
            <div className="grid grid-cols-1 gap-3.5 rounded-2xl border border-border/70 bg-background/60 p-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="hts-dose-slider"
                  className="flex justify-between text-xs font-semibold text-foreground"
                >
                  <span>환축 투여 용량 (mL/kg)</span>
                  <span className="font-mono font-bold tabular-nums text-accent">
                    {htsDoseMlKg} mL/kg
                  </span>
                </label>
                <input
                  id="hts-dose-slider"
                  type="range"
                  min={1}
                  max={6}
                  step={0.5}
                  value={htsDoseMlKg}
                  onChange={(e) => setHtsDoseMlKg(parseFloat(e.target.value))}
                  className="mt-2 w-full accent-accent"
                />
                <p className="mt-1 text-[11px] text-muted">
                  7.2~7.5% 권장: 개 4 mL/kg (2~5) · 고양이 2~3.5 mL/kg (BSAVA
                  28·31장)
                </p>
              </div>

              <div>
                <label
                  htmlFor="hts-minutes"
                  className="block text-xs font-semibold text-foreground"
                >
                  완속 정맥 투여 시간 (급속 투여 금기!)
                </label>
                <select
                  id="hts-minutes"
                  value={htsInfusionMin}
                  onChange={(e) => setHtsInfusionMin(Number(e.target.value))}
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground"
                >
                  <option value={10}>10분 완속 투여 (출혈성 쇼크 응급)</option>
                  <option value={15}>15분 표준 완속 투여 (두부외상·ICP 권장)</option>
                  <option value={20}>20분 안전 완속 투여 (고양이·노령 환축 권장)</option>
                </select>
              </div>
            </div>
          </GlassCard>

          {/* 우측: 고장성 식염수 조제 레시피 & 환축 투여 결과 */}
          <GlassCard className="space-y-4 p-5 sm:p-6 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-foreground">
                📋 {htsTargetPct}% 고장성 식염수 조제 & 투여 결과
              </h3>
              {htsResult ? (
                <GlassButton size="sm" onClick={handleCopyHtsRecipe}>
                  📋 복사
                </GlassButton>
              ) : null}
            </div>

            {htsResult ? (
              <div className="space-y-3.5">
                {htsResult.insufficientBatchWarning ? (
                  <div className="rounded-2xl border border-amber-500/45 bg-amber-500/10 p-3 text-xs font-semibold text-amber-900 dark:text-amber-200">
                    ⚠️ 환축 1회 필요 투여량({htsResult.patientDoseMl} mL)이 현재
                    조제 총량({htsResult.totalMakeVolumeMl} mL)보다 많습니다. 더
                    큰 조제 총량(250~500 mL)을 선택하세요.
                  </div>
                ) : null}

                {/* 조제 레시피 카드 */}
                <div className="rounded-2xl border border-border/80 bg-background/65 p-4">
                  <p className="text-[11px] font-bold tracking-wide text-accent uppercase">
                    1) {htsResult.targetPercent}% 고장성 식염수{" "}
                    {htsResult.totalMakeVolumeMl} mL 만드는 법
                  </p>

                  <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-surface p-3 shadow-2xs">
                      <span className="text-[11px] text-muted">
                        {htsResult.basePercent === 0
                          ? "멸균증류수 (0%)"
                          : "0.9% 생리식염수"}
                      </span>
                      <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                        {htsResult.baseVolumeMl} mL
                      </p>
                    </div>
                    <div className="rounded-xl bg-surface p-3 shadow-2xs">
                      <span className="text-[11px] text-muted">
                        {htsResult.stockPercent}% NaCl 고농도 원액
                      </span>
                      <p className="mt-1 text-xl font-bold tabular-nums text-accent">
                        + {htsResult.stockVolumeMl} mL
                      </p>
                    </div>
                  </div>

                  {htsResult.basePercent === 0.9 ? (
                    <p className="mt-2.5 break-keep rounded-xl bg-amber-500/10 p-2.5 text-xs leading-relaxed text-amber-950 dark:text-amber-200">
                      💡 <strong>수액백 활용 팁:</strong>{" "}
                      {htsResult.totalMakeVolumeMl} mL 생리식염수 백에서{" "}
                      <strong className="tabular-nums">
                        {htsResult.withdrawFromBaseBagMl} mL
                      </strong>
                      를 먼저 뽑아 버리고, {htsResult.stockPercent}% NaCl 원액{" "}
                      <strong className="tabular-nums">
                        {htsResult.stockVolumeMl} mL
                      </strong>
                      를 주입하면 정확히{" "}
                      <strong>
                        {htsResult.targetPercent}% {htsResult.totalMakeVolumeMl}{" "}
                        mL
                      </strong>
                      가 됩니다!
                    </p>
                  ) : null}
                </div>

                {/* 환축 실제 투여량 카드 */}
                <div className="rounded-2xl bg-accent-soft p-4">
                  <p className="text-[11px] font-bold tracking-wide text-accent uppercase">
                    2) {weightKg} kg {species === "dog" ? "강아지" : "고양이"}{" "}
                    실제 투여량 ({htsDoseMlKg} mL/kg)
                  </p>
                  <div className="mt-1.5 flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-foreground/85">
                      총 투여 부피 ({htsResult.infusionMinutes}분간 완속 IV)
                    </span>
                    <strong className="text-2xl font-bold tabular-nums text-accent">
                      {htsResult.patientDoseMl} mL
                    </strong>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between text-xs">
                    <span className="text-muted">시린지/수액 펌프 유속 세팅</span>
                    <span className="font-bold tabular-nums text-foreground">
                      {htsResult.pumpRateMlHr} mL/hr (목표량{" "}
                      {htsResult.patientDoseMl} mL 제한)
                    </span>
                  </div>
                </div>

                {/* 금기 및 후속 수액 주의 */}
                <div className="rounded-2xl border border-border/70 bg-background/60 p-3.5 text-xs leading-relaxed text-muted">
                  <strong className="text-foreground">
                    🛡️ 임상 안전 수칙 (Ettinger · BSAVA):
                  </strong>
                  <ul className="mt-1 list-inside list-disc space-y-0.5 break-keep">
                    <li>
                      급속 볼루스 투여 시 미주신경 반사성 서맥·저혈압이 발생하므로
                      반드시 <strong>10~20분에 걸쳐 완속 투여</strong>하세요.
                    </li>
                    <li>
                      고나트륨혈증(Na⁺ &gt; 155 mEq/L), 심한 세포내 탈수, 심인성
                      폐수종 환축에는 금기입니다.
                    </li>
                    <li>
                      혈관 내 확장 효과를 유지하기 위해 투여 후{" "}
                      <strong>등장성 수액(0.9% NS / 하트만) 유지 요법</strong>을
                      이어주세요.
                    </li>
                  </ul>
                </div>
              </div>
            ) : null}
          </GlassCard>
        </div>
      )}
    </section>
  );
}
