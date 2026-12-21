"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import { BSAVA_DRUGS } from "@/lib/bsava-drugs";
import {
  calculateFluidTherapyPlan,
  evaluateClinicalSafetyAlerts,
  validateWeightKg,
} from "@/lib/clinical-engine.mjs";
import {
  PATIENT_RISK_FLAGS,
  SEX_NEUTER_OPTIONS,
  type ActivePatientProfile,
  type ClinicalTabId,
  type PatientRiskFlag,
  type SexNeuter,
  type Species,
} from "@/lib/clinical-types";
import { AnalgesiaTabPanel } from "./analgesia-tab-panel";
import { AnesthesiaTabPanel } from "./anesthesia-tab-panel";
import { ClinicFormularyModal } from "./clinic-formulary-modal";
import { CriHypertonicTabPanel } from "./cri-hypertonic-tab-panel";
import { DdxTriagePanel } from "./ddx-triage-panel";
import type { SyringeCriPresetTarget } from "./emergency-seizure-board";
import { InternalCardiacPanel } from "./internal-cardiac-panel";
import { SurgicalPlumbsPanel } from "./surgical-plumbs-panel";
import { useToast } from "./toast-provider";
import { TransfusionTabPanel } from "./transfusion-tab-panel";
import type { DdxAnalysisResponse } from "@/lib/clinical-protocols";
import {
  countCustomStockOverrides,
  useClinicStock,
} from "@/lib/clinic-formulary-defaults";

const QUICK_WEIGHTS: Record<Species, number[]> = {
  dog: [2.5, 5, 10, 15, 25, 35],
  cat: [2, 3, 4, 5, 6, 7],
};

const SPECIES_TAB_OPTIONS: readonly { value: Species; label: string }[] = [
  { value: "dog", label: "🐕 강아지 (개)" },
  { value: "cat", label: "🐈 고양이" },
];

const CLINICAL_TABS: readonly {
  id: ClinicalTabId;
  step: string;
  label: string;
  subLabel: string;
}[] = [
  {
    id: "ddx",
    step: "1",
    label: "문진 · 감별진단",
    subLabel: "Ettinger · Tobias 기반 문진 및 우선순위 감별진단",
  },
  {
    id: "treatment",
    step: "2",
    label: "내·외과 플랜",
    subLabel: "수액 속도 · 심장(ACVIM·토르세미드) · KCl(Kmax) · 장기별 핵심 보조제",
  },
  {
    id: "analgesia",
    step: "3",
    label: "진통 · 위장관보호",
    subLabel: "퇴원 진통제 + 미소프로스톨·PPI·수크랄페이트 동반처방 & 주사 진통·국소마취",
  },
  {
    id: "cri",
    step: "4",
    label: "CRI · 시린지펌프",
    subLabel: "도부타민·노르에피·에피·라식스·인슐린 시린지 CRI & BLK·MLK·고장성 식염수",
  },
  {
    id: "transfusion",
    step: "5",
    label: "수혈 (Ettinger)",
    subLabel: "pRBC · 전혈 · FFP 필요 수혈량, 초기 30분 관찰 속도 및 전처치",
  },
  {
    id: "anesthesia",
    step: "6",
    label: "응급·발작 · 마취",
    subLabel: "1초 발작 중첩증(SE)·초응급 보드 & 전마취·마취중·역전 3단계 계산기",
  },
] as const;

const CLINICAL_TAB_OPTIONS = CLINICAL_TABS.map((tab) => ({
  value: tab.id,
  label: `${tab.step}. ${tab.label}`,
}));

const COMMON_DIAGNOSIS_PRESETS = [
  "자궁축농증 (Pyometra)",
  "급성 췌장염 (Acute Pancreatitis)",
  "이첨판 폐쇄부전증 (MMVD B2/C)",
  "고양이 하부요로계 폐색 (UO)",
  "위확장-염전 (GDV)",
  "소장 선형 이물 폐색",
  "만성 신장병 (IRIS CKD Stage 2-3)",
  "추간판 질환 (IVDD)",
] as const;

function createInitialConcentrations(): Record<string, number> {
  const map: Record<string, number> = {};
  for (const drug of BSAVA_DRUGS) {
    map[drug.id] = drug.concentrations[0].value;
  }
  return map;
}

function createQuickCalculatorProfile(
  species: Species = "dog",
): ActivePatientProfile {
  return {
    id: null,
    isQuickEmergencyMode: true,
    chartNo: "",
    name: "진료 환축",
    species,
    breed: "",
    sexNeuter: "CM",
    ageText: "",
    weightKg: species === "dog" ? 10 : 4,
    bcs: 5,
    riskFlags: [],
    memo: "",
    selectedDiagnoses: [],
  };
}

export function ClinicalWorkspace() {
  const { showToast } = useToast();
  const [showStockModal, setShowStockModal] = useState(false);

  const clinicStock = useClinicStock();
  const customStockCount = countCustomStockOverrides(clinicStock);

  const [activeTab, setActiveTab] = useState<ClinicalTabId>("ddx");
  const [activePatient, setActivePatient] = useState<ActivePatientProfile>(() =>
    createQuickCalculatorProfile("dog"),
  );
  const [weightInputText, setWeightInputText] = useState<string>("10");

  // 진통·마취 탭 공통 약물 바이알 농도 선택 상태 + 길항제 크로스-탭 점프 타겟
  const [selectedConcentrations, setSelectedConcentrations] = useState<
    Record<string, number>
  >(createInitialConcentrations);
  const [pendingAntagonistJump, setPendingAntagonistJump] = useState<
    string | null
  >(null);
  const [pendingSyringeCriPreset, setPendingSyringeCriPreset] =
    useState<SyringeCriPresetTarget | null>(null);

  // 탭 1 원서 알고리즘 사전 선택 상태
  const [historyText, setHistoryText] = useState("");
  const [vitalsText, setVitalsText] = useState("");
  const [customDxInput, setCustomDxInput] = useState("");
  const [ddxAnalysis, setDdxAnalysis] = useState<DdxAnalysisResponse | null>(
    null,
  );

  // 탭 2 수액 계산 상태
  const [dehydrationPercent, setDehydrationPercent] = useState<number>(5);
  const [correctionHours, setCorrectionHours] = useState<number>(24);

  const activeTabMeta =
    CLINICAL_TABS.find((t) => t.id === activeTab) ?? CLINICAL_TABS[0];

  const handleConcentrationChange = useCallback(
    (drugId: string, nextConc: number) => {
      if (!Number.isFinite(nextConc) || nextConc <= 0) return;
      setSelectedConcentrations((prev) => ({ ...prev, [drugId]: nextConc }));
    },
    [],
  );

  const handleJumpFromAnalgesiaToAntagonist = useCallback(
    (antagonistId: string) => {
      setActiveTab("anesthesia");
      setPendingAntagonistJump(antagonistId);
    },
    [],
  );

  const handleClearExternalJump = useCallback(() => {
    setPendingAntagonistJump(null);
  }, []);

  const handleJumpToSyringeCri = useCallback(
    (presetId: SyringeCriPresetTarget) => {
      setPendingSyringeCriPreset(presetId);
      setActiveTab("cri");
    },
    [],
  );

  const handleClearSyringeCriJump = useCallback(() => {
    setPendingSyringeCriPreset(null);
  }, []);

  const handleOpenStockModal = useCallback(() => {
    setShowStockModal(true);
  }, []);

  const weightValidation = useMemo(
    () => validateWeightKg(weightInputText),
    [weightInputText],
  );

  const effectiveWeightKg = weightValidation.ok
    ? weightValidation.weightKg
    : activePatient.weightKg;

  const safetyAlerts = useMemo(
    () =>
      evaluateClinicalSafetyAlerts({
        species: activePatient.species,
        weightKg: effectiveWeightKg,
        bcs: activePatient.bcs,
        riskFlags: activePatient.riskFlags,
      }),
    [
      activePatient.species,
      effectiveWeightKg,
      activePatient.bcs,
      activePatient.riskFlags,
    ],
  );

  const activeRiskDetails = useMemo(
    () =>
      PATIENT_RISK_FLAGS.filter((meta) =>
        activePatient.riskFlags.includes(meta.id),
      ),
    [activePatient.riskFlags],
  );

  const fluidPlan = useMemo(() => {
    try {
      return calculateFluidTherapyPlan({
        species: activePatient.species,
        weightKg: effectiveWeightKg,
        dehydrationPercent,
        correctionHours,
      });
    } catch {
      return null;
    }
  }, [
    activePatient.species,
    effectiveWeightKg,
    dehydrationPercent,
    correctionHours,
  ]);

  function handleResetSession() {
    const quick = createQuickCalculatorProfile(activePatient.species);
    setActivePatient(quick);
    setWeightInputText(String(quick.weightKg));
    setHistoryText("");
    setVitalsText("");
    setDdxAnalysis(null);
    showToast("계산 값을 기본 상태로 초기화했습니다.", "info");
  }

  function handleSpeciesSwitch(nextSpecies: Species) {
    const nextDefaultWeight =
      effectiveWeightKg === 10 || effectiveWeightKg === 4
        ? nextSpecies === "dog"
          ? 10
          : 4
        : effectiveWeightKg;

    setActivePatient((prev) => ({
      ...prev,
      species: nextSpecies,
      weightKg: nextDefaultWeight,
    }));
    setWeightInputText(String(nextDefaultWeight));
  }

  function handleWeightTextChange(raw: string) {
    setWeightInputText(raw);
    const check = validateWeightKg(raw);
    if (check.ok) {
      setActivePatient((prev) => ({ ...prev, weightKg: check.weightKg }));
    }
  }

  function toggleRiskFlag(flagId: PatientRiskFlag) {
    setActivePatient((prev) => {
      const exists = prev.riskFlags.includes(flagId);
      const nextFlags = exists
        ? prev.riskFlags.filter((f) => f !== flagId)
        : [...prev.riskFlags, flagId];
      return { ...prev, riskFlags: nextFlags };
    });
  }

  function toggleDiagnosis(dx: string) {
    setActivePatient((prev) => {
      const exists = prev.selectedDiagnoses.includes(dx);
      const nextDx = exists
        ? prev.selectedDiagnoses.filter((d) => d !== dx)
        : [...prev.selectedDiagnoses, dx];
      return { ...prev, selectedDiagnoses: nextDx };
    });
  }

  function handleAddCustomDiagnosis(e: FormEvent) {
    e.preventDefault();
    const cleaned = customDxInput.trim();
    if (!cleaned) return;
    if (!activePatient.selectedDiagnoses.includes(cleaned)) {
      setActivePatient((prev) => ({
        ...prev,
        selectedDiagnoses: [...prev.selectedDiagnoses, cleaned],
      }));
    }
    setCustomDxInput("");
    showToast(`진단명 '${cleaned}'을(를) 현재 계산에 반영했습니다.`, "success");
  }

  async function handleCopyChartSummary() {
    const speciesLabel =
      activePatient.species === "dog" ? "개(Canine)" : "고양이(Feline)";
    const flagsLabel =
      activeRiskDetails.map((f) => f.shortLabel).join(", ") ||
      "특이 위험 플래그 없음";
    const dxLabel =
      activePatient.selectedDiagnoses.join(", ") || "미지정";

    const summary = [
      `[임상 계산 메모] ${speciesLabel} / ${activePatient.sexNeuter} / ${effectiveWeightKg} kg`,
      `- 주의 플래그: ${flagsLabel}`,
      `- 선택 진단: ${dxLabel}`,
      fluidPlan
        ? `- 수액(${dehydrationPercent}% 탈수, ${correctionHours}h 교정): 유지 ${fluidPlan.maintenanceMlPerHr} + 교정 ${fluidPlan.deficitMlPerHr} = 총 ${fluidPlan.totalMlPerHr} mL/hr`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(summary);
      showToast("계산 요약을 클립보드에 복사했습니다.", "success");
    } catch {
      showToast("클립보드 복사에 실패했습니다.", "error");
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-3.5 py-4 sm:gap-5 sm:px-6 sm:py-6">
      <div className="min-w-0 flex-1 space-y-4 sm:space-y-5">
        <GlassCard
          role="region"
          aria-label="동물 종·체중·주의 플래그 빠른 입력"
          className="p-4 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-bold text-accent">
                ⚡ 오프라인 원서 사전 · 즉시 계산
              </span>
              <span className="hidden text-xs text-muted sm:inline">
                환자 데이터 저장·전송 없음
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <GlassButton
                size="sm"
                onClick={() => setActiveTab("anesthesia")}
                className="border border-rose-500/35 text-danger"
              >
                🚨 1초 발작·응급
              </GlassButton>
              <GlassButton size="sm" onClick={handleOpenStockModal}>
                ⚙️ 원내 약품 규격{customStockCount > 0 ? ` (${customStockCount})` : ""}
              </GlassButton>
              <GlassButton size="sm" onClick={handleCopyChartSummary}>
                📋 요약 복사
              </GlassButton>
              <GlassButton size="sm" onClick={handleResetSession}>
                초기화
              </GlassButton>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
            <div className="md:col-span-4">
              <GlassTabs
                size="lg"
                aria-label="동물 종류 선택"
                value={activePatient.species}
                onValueChange={handleSpeciesSwitch}
                options={SPECIES_TAB_OPTIONS}
                className="w-full *:flex-1"
              />
            </div>

            <div className="md:col-span-5">
              <div
                className={`flex min-h-12 items-center rounded-full border bg-background/75 px-4 transition-colors ${
                  weightValidation.ok
                    ? "border-border focus-within:border-accent"
                    : "border-danger bg-rose-500/5"
                }`}
              >
                <label
                  htmlFor="patient-weight-kg"
                  className="mr-3 shrink-0 text-xs font-semibold text-muted"
                >
                  체중
                </label>
                <input
                  id="patient-weight-kg"
                  type="number"
                  inputMode="decimal"
                  min={0.1}
                  max={120}
                  step={0.1}
                  value={weightInputText}
                  onChange={(e) => handleWeightTextChange(e.target.value)}
                  className="w-full bg-transparent text-right text-lg font-semibold tabular-nums text-foreground focus:outline-none"
                />
                <span className="ml-2 shrink-0 text-sm font-semibold text-muted">
                  kg
                </span>
              </div>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="patient-sex-select" className="sr-only">
                성별 및 중성화 여부
              </label>
              <select
                id="patient-sex-select"
                value={activePatient.sexNeuter}
                onChange={(e) =>
                  setActivePatient((prev) => ({
                    ...prev,
                    sexNeuter: e.target.value as SexNeuter,
                  }))
                }
                className="min-h-12 w-full rounded-full border border-border bg-background/75 px-4 text-base font-medium text-foreground focus:border-accent focus:outline-none sm:text-xs"
              >
                {SEX_NEUTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-muted">
              빠른 체중:
            </span>
            {QUICK_WEIGHTS[activePatient.species].map((kg) => {
              const active = effectiveWeightKg === kg && weightValidation.ok;
              return (
                <button
                  key={kg}
                  type="button"
                  data-glass-pick=""
                  onClick={() => handleWeightTextChange(String(kg))}
                  className={`inline-flex min-h-8 items-center rounded-full px-3 text-xs font-semibold tabular-nums transition-colors ${
                    active
                      ? "bg-accent text-white"
                      : "border border-border/80 bg-background/60 text-foreground/80 hover:bg-background"
                  }`}
                >
                  {kg} kg
                </button>
              );
            })}
          </div>

          <div className="mt-4 border-t border-border/60 pt-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-muted">
                기저질환·주의 플래그:
              </span>
              {PATIENT_RISK_FLAGS.map((flag) => {
                const enabled = activePatient.riskFlags.includes(flag.id);
                return (
                  <button
                    key={flag.id}
                    type="button"
                    data-glass-pick=""
                    aria-pressed={enabled}
                    onClick={() => toggleRiskFlag(flag.id)}
                    className={`inline-flex min-h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold transition-all ${
                      enabled
                        ? "bg-amber-500 text-white shadow-xs"
                        : "border border-border/80 bg-background/50 text-muted hover:text-foreground"
                    }`}
                  >
                    <span>{enabled ? "⚠️" : "+"}</span>
                    <span>{flag.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {!weightValidation.ok ? (
            <div
              role="alert"
              className="mt-3 rounded-2xl border border-danger/40 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-danger"
            >
              ⚠️ {weightValidation.error}
            </div>
          ) : safetyAlerts.length > 0 || activeRiskDetails.length > 0 ? (
            <div
              role="status"
              className="mt-3 space-y-1.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-950 dark:text-amber-200"
            >
              {safetyAlerts.map((msg) => (
                <p key={msg} className="break-keep">
                  • {msg}
                </p>
              ))}
              {activeRiskDetails.map((flag) => (
                <p key={flag.id} className="break-keep">
                  • <strong>[{flag.shortLabel}]</strong> {flag.clinicalWarning}
                </p>
              ))}
            </div>
          ) : null}
        </GlassCard>

        {/* 2. Apple Liquid Glass 6-탭 슬라이딩 렌즈 네비게이션 */}
        <nav aria-label="임상 모듈별 탭 전환" className="space-y-1.5">
          <div className="max-w-full overflow-x-auto pb-1">
            <GlassTabs
              size="lg"
              aria-label="임상 모듈별 탭 전환"
              value={activeTab}
              onValueChange={setActiveTab}
              options={CLINICAL_TAB_OPTIONS}
              className="min-w-max xl:w-full xl:*:flex-1"
            />
          </div>
          <p className="px-2 text-xs text-muted">
            현재 모듈:{" "}
            <strong className="text-foreground">
              {activeTabMeta.step}. {activeTabMeta.label}
            </strong>{" "}
            — {activeTabMeta.subLabel}
          </p>
        </nav>

        {/* ================================================================= */}
        {/* [탭 1] 문진 · 감별진단 (History & Ettinger / Tobias DDx)          */}
        {/* ================================================================= */}
        {activeTab === "ddx" ? (
          <section
            aria-label="문진 및 교과서 기반 감별진단"
            className="grid grid-cols-1 gap-5 lg:grid-cols-12"
          >
            <div className="lg:col-span-7">
              <DdxTriagePanel
                patient={activePatient}
                effectiveWeightKg={effectiveWeightKg}
                historyText={historyText}
                onChangeHistoryText={setHistoryText}
                vitalsText={vitalsText}
                onChangeVitalsText={setVitalsText}
                analysis={ddxAnalysis}
                onChangeAnalysis={setDdxAnalysis}
                onAddDiagnosis={(dx) => {
                  if (!activePatient.selectedDiagnoses.includes(dx)) {
                    toggleDiagnosis(dx);
                    showToast(`✓ '${dx}' 진단을 환축에 연결했습니다.`, "success");
                  }
                }}
                onNavigateToTreatment={() => setActiveTab("treatment")}
                onNavigateToEmergency={() => setActiveTab("anesthesia")}
                onNavigateToTab={setActiveTab}
              />
            </div>

            <div className="space-y-4 lg:col-span-5">
            <GlassCard className="space-y-4 p-5 sm:p-6">
              <h2 className="text-base font-semibold text-foreground">
                잠정 · 확정 진단 선택 (전 탭 연동)
              </h2>
              <p className="break-keep text-xs leading-relaxed text-muted">
                의심·확정 질환을 선택하거나 직접 추가하면{" "}
                <strong>내·외과 플랜</strong>, <strong>진통제</strong>,{" "}
                <strong>마취 계산기</strong>에 환자 맥락이 그대로 전달됩니다.
              </p>

              <form
                onSubmit={handleAddCustomDiagnosis}
                className="flex items-center gap-2"
              >
                <GlassInput
                  type="text"
                  size="md"
                  value={customDxInput}
                  onValueChange={setCustomDxInput}
                  clearLabel="입력 지우기"
                  placeholder="진단명 직접 검색·추가"
                  aria-label="진단명 직접 검색 또는 추가"
                  className="min-w-0 flex-1"
                />
                <GlassButton
                  type="submit"
                  size="md"
                  material="tinted"
                  className="bg-accent text-white"
                >
                  추가
                </GlassButton>
              </form>

              <div className="flex flex-wrap gap-1.5">
                {COMMON_DIAGNOSIS_PRESETS.map((dx) => {
                  const selected = activePatient.selectedDiagnoses.includes(dx);
                  return (
                    <button
                      key={dx}
                      type="button"
                      data-glass-pick=""
                      aria-pressed={selected}
                      onClick={() => toggleDiagnosis(dx)}
                      className={`inline-flex min-h-9 items-center rounded-full px-3 text-xs font-medium transition-colors ${
                        selected
                          ? "bg-accent text-white"
                          : "border border-border bg-background/60 text-foreground/85 hover:bg-background"
                      }`}
                    >
                      {selected ? "✓ " : "+ "}
                      {dx}
                    </button>
                  );
                })}
              </div>

              {activePatient.selectedDiagnoses.length > 0 ? (
                <div className="rounded-2xl bg-accent-soft/70 p-3.5">
                  <p className="text-xs font-semibold text-accent">
                    현재 선택된 진단 ({activePatient.selectedDiagnoses.length}개)
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {activePatient.selectedDiagnoses.map((dx) => (
                      <span
                        key={dx}
                        className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-xs font-semibold text-foreground shadow-2xs"
                      >
                        {dx}
                        <button
                          type="button"
                          onClick={() => toggleDiagnosis(dx)}
                          aria-label={`${dx} 제거`}
                          className="text-muted hover:text-danger"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <GlassButton
                    size="md"
                    material="tinted"
                    onClick={() => setActiveTab("treatment")}
                    className="mt-3 w-full bg-accent text-white"
                  >
                    탭 2: 내·외과 플랜 & 약물로 이어서 보기 →
                  </GlassButton>
                </div>
              ) : null}
            </GlassCard>
            </div>
          </section>
        ) : null}

        {/* ================================================================= */}
        {/* [탭 2] 내·외과 통합 플랜 & Plumb's 약물 계산                      */}
        {/* ================================================================= */}
        {activeTab === "treatment" ? (
          <section
            aria-label="내과·외과 통합 플랜 및 수액·약물 계산"
            className="grid grid-cols-1 gap-5 lg:grid-cols-12"
          >
            <GlassCard className="space-y-4 p-5 sm:p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-foreground">
                  💧 내과 수액 요법 & Plumb&apos;s 약물 처방
                </h2>
                <span className="rounded-full bg-accent-soft px-3 py-1 text-[11px] font-semibold text-accent">
                  결정론적 수식 계산
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-2xl border border-border/70 bg-background/60 p-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="dehydration-range"
                    className="flex justify-between text-xs font-semibold text-foreground"
                  >
                    <span>추정 탈수율 (%)</span>
                    <span className="tabular-nums text-accent">
                      {dehydrationPercent}%
                    </span>
                  </label>
                  <input
                    id="dehydration-range"
                    type="range"
                    min={0}
                    max={12}
                    step={1}
                    value={dehydrationPercent}
                    onChange={(e) =>
                      setDehydrationPercent(Number(e.target.value))
                    }
                    className="mt-2 w-full accent-accent"
                  />
                  <p className="mt-1 text-[11px] text-muted">
                    0%(정상 유지) · 5%(경도) · 7~8%(중등도) · 10%+(중증 쇼크)
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="correction-hours"
                    className="block text-xs font-semibold text-foreground"
                  >
                    탈수 교정 목표 시간
                  </label>
                  <select
                    id="correction-hours"
                    value={correctionHours}
                    onChange={(e) => setCorrectionHours(Number(e.target.value))}
                    className="mt-1.5 min-h-10 w-full rounded-xl border border-border bg-surface px-3 text-base font-medium text-foreground sm:text-xs"
                  >
                    <option value={12}>12시간 급속~중속 교정</option>
                    <option value={24}>24시간 표준 교정 (권장)</option>
                    <option value={36}>
                      36시간 완속 교정 (심장·신장 주의 환축)
                    </option>
                    <option value={48}>48시간 초완속 교정</option>
                  </select>
                </div>
              </div>

              {fluidPlan ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-border/70 bg-background/70 p-4">
                    <p className="text-xs text-muted">유지 수액 속도</p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                      {fluidPlan.maintenanceMlPerHr} mL/hr
                    </p>
                    <p className="mt-0.5 text-[11px] tabular-nums text-muted">
                      일일 {fluidPlan.maintenanceMlPerDay} mL/day
                    </p>
                  </div>
                  <div className="rounded-2xl border border-border/70 bg-background/70 p-4">
                    <p className="text-xs text-muted">
                      탈수 결손량 ({dehydrationPercent}%)
                    </p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                      +{fluidPlan.deficitMlPerHr} mL/hr
                    </p>
                    <p className="mt-0.5 text-[11px] tabular-nums text-muted">
                      총 결손 {fluidPlan.deficitMl} mL / {correctionHours}h
                    </p>
                  </div>
                  <div className="rounded-2xl bg-accent-soft p-4">
                    <p className="text-xs font-semibold text-accent">
                      총 권장 주입 속도
                    </p>
                    <p className="mt-1 text-2xl font-bold tabular-nums text-accent">
                      {fluidPlan.totalMlPerHr} mL/hr
                    </p>
                    <p className="mt-0.5 text-[11px] text-accent/80">
                      지속 손실(구토·설사) 별도 가산
                    </p>
                  </div>
                </div>
              ) : null}

              {activePatient.riskFlags.includes("heart_disease") ? (
                <div className="rounded-2xl border border-rose-500/45 bg-rose-500/10 p-3.5 text-xs font-semibold text-rose-950 dark:text-rose-200">
                  🚨 [심장병 플래그 경고 — Ettinger 9판 p.1280] 활동성 폐수종·울혈성
                  심부전 환축에게는 정맥 유지 수액(IV Fluid)이 금기입니다! 탈수가
                  확실한 비울혈 상태에서만 보수적으로 감량 적용하세요.
                </div>
              ) : null}

              <InternalCardiacPanel
                species={activePatient.species}
                weightKg={effectiveWeightKg}
                isWeightValid={weightValidation.ok}
                currentFluidRateMlHr={fluidPlan?.totalMlPerHr ?? 0}
                onJumpToSyringeCri={handleJumpToSyringeCri}
                onOpenStockSettings={handleOpenStockModal}
              />
            </GlassCard>

            <div className="lg:col-span-5">
              <SurgicalPlumbsPanel
                species={activePatient.species}
                weightKg={effectiveWeightKg}
                isWeightValid={weightValidation.ok}
                activeRiskFlags={activePatient.riskFlags}
                selectedDiagnoses={activePatient.selectedDiagnoses}
                onSwitchTab={setActiveTab}
                onJumpToSyringeCri={handleJumpToSyringeCri}
              />
            </div>
          </section>
        ) : null}

        {/* ================================================================= */}
        {/* [탭 3] 독립 진통 · 국소마취 전용 탭 (내과 · 외과 공통 9종)        */}
        {/* ================================================================= */}
        {activeTab === "analgesia" ? (
          <AnalgesiaTabPanel
            species={activePatient.species}
            weightKg={effectiveWeightKg}
            isWeightValid={weightValidation.ok}
            activeRiskFlags={activePatient.riskFlags}
            selectedDiagnoses={activePatient.selectedDiagnoses}
            selectedConcentrations={selectedConcentrations}
            onChangeConcentration={handleConcentrationChange}
            onJumpToPostAnesthesiaAntagonist={
              handleJumpFromAnalgesiaToAntagonist
            }
            onOpenStockSettings={handleOpenStockModal}
          />
        ) : null}

        {/* ================================================================= */}
        {/* [탭 4] 시린지 특수 CRI · 500mL/100mL 진통 CRI & 고장성 식염수      */}
        {/* ================================================================= */}
        {activeTab === "cri" ? (
          <CriHypertonicTabPanel
            species={activePatient.species}
            weightKg={effectiveWeightKg}
            isWeightValid={weightValidation.ok}
            activeRiskFlags={activePatient.riskFlags}
            externalSyringePreset={pendingSyringeCriPreset}
            onClearExternalSyringePreset={handleClearSyringeCriJump}
            onOpenStockSettings={handleOpenStockModal}
          />
        ) : null}

        {/* ================================================================= */}
        {/* [탭 5] Ettinger 기준 수혈량 · 속도 · 전처치 · 부작용 프로토콜      */}
        {/* ================================================================= */}
        {activeTab === "transfusion" ? (
          <TransfusionTabPanel
            species={activePatient.species}
            weightKg={effectiveWeightKg}
            isWeightValid={weightValidation.ok}
            activeRiskFlags={activePatient.riskFlags}
          />
        ) : null}

        {/* ================================================================= */}
        {/* [탭 6] 1초 응급·발작 보드 및 전마취·마취중·마취후 3단계 계산기     */}
        {/* ================================================================= */}
        {activeTab === "anesthesia" ? (
          <AnesthesiaTabPanel
            species={activePatient.species}
            weightKg={effectiveWeightKg}
            isWeightValid={weightValidation.ok}
            activeRiskFlags={activePatient.riskFlags}
            selectedDiagnoses={activePatient.selectedDiagnoses}
            selectedConcentrations={selectedConcentrations}
            onChangeConcentration={handleConcentrationChange}
            externalJumpTarget={pendingAntagonistJump}
            onClearExternalJump={handleClearExternalJump}
            onSwitchToAnalgesiaTab={() => setActiveTab("analgesia")}
            onJumpToSyringeCri={handleJumpToSyringeCri}
            onOpenStockSettings={handleOpenStockModal}
          />
        ) : null}
      </div>

      {/* 원내 구비 약품 · 보조제 규격 설정 모달 */}
      <ClinicFormularyModal
        open={showStockModal}
        onOpenChange={setShowStockModal}
      />
    </div>
  );
}
