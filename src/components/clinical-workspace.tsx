"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import {
  createLocalEncounter,
  createLocalPatient,
  deleteLocalEncounter,
  deleteLocalPatient,
  updateLocalPatient,
  useLocalEncounters,
  useLocalPatients,
  type LocalClinicalEncounter,
  type LocalClinicalPatient,
} from "@/lib/local-clinical-storage";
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
import { ClinicOnboardingForm } from "./clinic-onboarding-gate";
import type { ClinicSafeSummary } from "@/lib/clinic-onboarding";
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

function createQuickEmergencyProfile(
  species: Species = "dog",
): ActivePatientProfile {
  return {
    id: null,
    isQuickEmergencyMode: true,
    chartNo: "",
    name: "⚡ 응급 빠른 계산 환축",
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

function patientRowToProfile(row: LocalClinicalPatient): ActivePatientProfile {
  return {
    id: row.id,
    isQuickEmergencyMode: false,
    chartNo: row.chartNo ?? "",
    name: row.name,
    species: row.species === "cat" ? "cat" : "dog",
    breed: row.breed ?? "",
    sexNeuter: row.sexNeuter ?? "CM",
    ageText: row.ageText ?? "",
    weightKg: row.weightKg,
    bcs: row.bcs ?? null,
    riskFlags: Array.isArray(row.riskFlags) ? row.riskFlags : [],
    memo: row.memo ?? "",
    selectedDiagnoses: [],
  };
}

export function ClinicalWorkspace({
  clinicSummary,
  isSystemOwner = false,
  userEmail,
}: {
  clinicSummary?: ClinicSafeSummary | null;
  isSystemOwner?: boolean;
  userEmail?: string | null;
} = {}) {
  const { showToast } = useToast();

  const storageScope = clinicSummary?.clinicId ?? userEmail ?? "local";
  const patients = useLocalPatients(storageScope);
  const allEncounters = useLocalEncounters(storageScope);
  const [patientSearch, setPatientSearch] = useState("");
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [showNewPatientModal, setShowNewPatientModal] = useState(false);
  const [showStockModal, setShowStockModal] = useState(false);
  const [showClinicOnboardingModal, setShowClinicOnboardingModal] =
    useState(false);
  const [archivingCloud, setArchivingCloud] = useState(false);
  const [lastNotionUrl, setLastNotionUrl] = useState<string | null>(null);

  const clinicStock = useClinicStock();
  const customStockCount = countCustomStockOverrides(clinicStock);

  const [activeTab, setActiveTab] = useState<ClinicalTabId>("ddx");
  const [activePatient, setActivePatient] = useState<ActivePatientProfile>(() =>
    createQuickEmergencyProfile("dog"),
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

  // 탭 1 문진·진단 입력 상태 및 감별진단 결과 + 로컬 진료 세션 히스토리
  const [historyText, setHistoryText] = useState("");
  const [vitalsText, setVitalsText] = useState("");
  const [customDxInput, setCustomDxInput] = useState("");
  const [ddxAnalysis, setDdxAnalysis] = useState<DdxAnalysisResponse | null>(
    null,
  );
  const encounters = useMemo(
    () =>
      activePatient.id
        ? allEncounters.filter((e) => e.patientId === activePatient.id)
        : [],
    [allEncounters, activePatient.id],
  );

  // 탭 2 수액 계산 상태
  const [dehydrationPercent, setDehydrationPercent] = useState<number>(5);
  const [correctionHours, setCorrectionHours] = useState<number>(24);

  // 새 환자 등록 폼 상태
  const [newName, setNewName] = useState("");
  const [newChartNo, setNewChartNo] = useState("");
  const [newSpecies, setNewSpecies] = useState<Species>("dog");
  const [newBreed, setNewBreed] = useState("");
  const [newSex, setNewSex] = useState<SexNeuter>("CM");
  const [newAge, setNewAge] = useState("");
  const [newWeight, setNewWeight] = useState("5");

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

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.chartNo ?? "").toLowerCase().includes(q) ||
        (p.breed ?? "").toLowerCase().includes(q),
    );
  }, [patients, patientSearch]);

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

  function handleSelectSavedPatient(row: LocalClinicalPatient) {
    const profile = patientRowToProfile(row);
    setActivePatient(profile);
    setWeightInputText(String(profile.weightKg));
    setHistoryText("");
    setVitalsText("");
    setDdxAnalysis(null);
    setSidebarOpenMobile(false);
    showToast(`'${row.name}' 환축 프로필을 불러왔습니다.`, "info");
  }

  function handleDeleteSavedPatient(row: LocalClinicalPatient) {
    deleteLocalPatient(row.id, storageScope);
    if (activePatient.id === row.id) {
      const quick = createQuickEmergencyProfile(row.species);
      setActivePatient(quick);
      setWeightInputText(String(quick.weightKg));
    }
    showToast(`'${row.name}' 환축 기록을 기기에서 삭제했습니다.`, "info");
  }

  async function handleArchiveToNotionAndCentralDrive() {
    if (!weightValidation.ok) {
      showToast(weightValidation.error, "warning");
      return;
    }
    setArchivingCloud(true);
    try {
      const fluidSummary = fluidPlan
        ? `${dehydrationPercent}% 탈수 (${correctionHours}h 교정) — 유지 ${fluidPlan.maintenanceMlPerHr} + 교정 ${fluidPlan.deficitMlPerHr} = 총 ${fluidPlan.totalMlPerHr} mL/hr`
        : "";

      const res = await fetch("/api/archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientName: activePatient.name,
          chartNo: activePatient.chartNo,
          species: activePatient.species,
          breed: activePatient.breed,
          sexNeuter: activePatient.sexNeuter,
          ageText: activePatient.ageText,
          weightKg: effectiveWeightKg,
          riskFlags: activeRiskDetails.map((f) => f.shortLabel),
          selectedDiagnoses: activePatient.selectedDiagnoses,
          chiefComplaint: historyText,
          vitalsAndLabs: vitalsText,
          ddxAnalysis,
          fluidPlanSummary: fluidSummary,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        notionPageUrl?: string;
        centralDriveBackedUp?: boolean;
        error?: string;
      } | null;

      if (!res.ok || !data?.notionPageUrl) {
        showToast(
          data?.error ??
            "Notion 저장에 실패했습니다. [🔑 병원 연동]에서 Notion 키와 데이터베이스 연결을 확인해 주세요.",
          "error",
        );
        return;
      }

      setLastNotionUrl(data.notionPageUrl);
      if (activePatient.id) {
        createLocalEncounter(
          {
            patientId: activePatient.id,
            weightAtVisitKg: effectiveWeightKg,
            chiefComplaint: historyText,
            vitalsAndLabs: vitalsText,
            ddxSnapshot: ddxAnalysis,
            selectedDiagnoses: activePatient.selectedDiagnoses,
            medicalPlan: fluidPlan
              ? {
                  dehydrationPercent,
                  correctionHours,
                  totalFluidMlPerHr: fluidPlan.totalMlPerHr,
                }
              : null,
          },
          storageScope,
        );
      }
      showToast(
        "✅ 소속 병원 Notion 차트 저장 및 중앙 아카이브 백업이 완료되었습니다!",
        "success",
      );
    } catch {
      showToast("네트워크 오류로 Notion 차트 저장을 완료하지 못했습니다.", "error");
    } finally {
      setArchivingCloud(false);
    }
  }

  function handleSaveEncounterRecord() {
    if (!activePatient.id) {
      showToast("먼저 상단 [➕ 이 환축을 차트로 저장]을 눌러 환축을 등록해 주세요.", "warning");
      return;
    }
    if (!weightValidation.ok) {
      showToast(weightValidation.error, "warning");
      return;
    }
    createLocalEncounter(
      {
        patientId: activePatient.id,
        weightAtVisitKg: effectiveWeightKg,
        chiefComplaint: historyText,
        vitalsAndLabs: vitalsText,
        ddxSnapshot: ddxAnalysis,
        selectedDiagnoses: activePatient.selectedDiagnoses,
        medicalPlan: fluidPlan
          ? {
              dehydrationPercent,
              correctionHours,
              totalFluidMlPerHr: fluidPlan.totalMlPerHr,
            }
          : null,
      },
      storageScope,
    );
    showToast("💾 오늘 내원 진료 기록을 앱 내부에 즉시 저장했습니다.", "success");
  }

  function handleRestoreEncounter(enc: LocalClinicalEncounter) {
    setHistoryText(enc.chiefComplaint ?? "");
    setVitalsText(enc.vitalsAndLabs ?? "");
    setWeightInputText(String(enc.weightAtVisitKg));
    setActivePatient((prev) => ({
      ...prev,
      weightKg: enc.weightAtVisitKg,
      selectedDiagnoses: Array.isArray(enc.selectedDiagnoses)
        ? enc.selectedDiagnoses
        : [],
    }));
    if (enc.ddxSnapshot && typeof enc.ddxSnapshot === "object") {
      setDdxAnalysis(enc.ddxSnapshot as DdxAnalysisResponse);
    }
    showToast("📂 선택한 과거 내원 기록을 현재 화면에 복원했습니다.", "info");
  }

  function handleActivateQuickEmergency() {
    const quick = createQuickEmergencyProfile(activePatient.species);
    setActivePatient(quick);
    setWeightInputText(String(quick.weightKg));
    setActiveTab("anesthesia");
    setSidebarOpenMobile(false);
    showToast("⚡ 1초 응급 계산 모드로 전환했습니다.", "info");
  }

  function handleSpeciesSwitch(nextSpecies: Species) {
    const nextDefaultWeight =
      activePatient.isQuickEmergencyMode &&
      (effectiveWeightKg === 10 || effectiveWeightKg === 4)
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
    showToast(`진단명 '${cleaned}'을(를) 현재 세션에 연결했습니다.`, "success");
  }

  function handleSaveActivePatientChanges() {
    if (!activePatient.id) {
      setNewSpecies(activePatient.species);
      setNewWeight(String(effectiveWeightKg));
      setShowNewPatientModal(true);
      return;
    }

    if (!weightValidation.ok) {
      showToast(weightValidation.error, "error");
      return;
    }

    const updated = updateLocalPatient(
      activePatient.id,
      {
        species: activePatient.species,
        sexNeuter: activePatient.sexNeuter,
        weightKg: weightValidation.weightKg,
        riskFlags: activePatient.riskFlags,
      },
      storageScope,
    );
    if (!updated) {
      showToast("환축 기록을 찾을 수 없습니다.", "error");
      return;
    }
    showToast(
      `'${activePatient.name}' 환축의 최신 체중·위험 태그를 기기에 저장했습니다.`,
      "success",
    );
  }

  function handleCreatePatient(e: FormEvent) {
    e.preventDefault();
    const check = validateWeightKg(newWeight);
    if (!check.ok) {
      showToast(check.error, "error");
      return;
    }
    if (!newName.trim()) {
      showToast("환축 이름을 입력해 주세요.", "warning");
      return;
    }

    const created = createLocalPatient(
      {
        name: newName.trim(),
        chartNo: newChartNo.trim() || null,
        species: newSpecies,
        breed: newBreed.trim() || null,
        sexNeuter: newSex,
        ageText: newAge.trim() || null,
        weightKg: check.weightKg,
        riskFlags: activePatient.isQuickEmergencyMode
          ? activePatient.riskFlags
          : [],
      },
      storageScope,
    );

    const profile = patientRowToProfile(created);
    setActivePatient({
      ...profile,
      selectedDiagnoses: activePatient.selectedDiagnoses,
    });
    setWeightInputText(String(profile.weightKg));
    setShowNewPatientModal(false);
    setNewName("");
    setNewChartNo("");
    setNewBreed("");
    setNewAge("");
    showToast(`'${created.name}' 환축이 기기 내 차트에 즉시 저장되었습니다.`, "success");
  }

  async function handleCopyChartSummary() {
    const speciesLabel =
      activePatient.species === "dog" ? "개(Canine)" : "고양이(Feline)";
    const flagsLabel =
      activeRiskDetails.map((f) => f.shortLabel).join(", ") ||
      "특이 위험 플래그 없음";
    const dxLabel =
      activePatient.selectedDiagnoses.join(", ") || "미지정 (문진 진행 중)";

    const summary = [
      `[임상 요약] ${activePatient.name}${activePatient.chartNo ? ` (#${activePatient.chartNo})` : ""}`,
      `- 환축 정보: ${speciesLabel} / ${activePatient.breed || "품종 미기입"} / ${activePatient.sexNeuter} / ${effectiveWeightKg} kg`,
      `- 위험 플래그: ${flagsLabel}`,
      `- 잠정/확정 진단: ${dxLabel}`,
      fluidPlan
        ? `- 수액 플랜(${dehydrationPercent}% 탈수, ${correctionHours}h 교정): 유지 ${fluidPlan.maintenanceMlPerHr} mL/hr + 교정 ${fluidPlan.deficitMlPerHr} mL/hr = 총 ${fluidPlan.totalMlPerHr} mL/hr`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(summary);
      showToast(
        "환자 임상 요약을 클립보드에 복사했습니다. (차트·노션 붙여넣기용)",
        "success",
      );
    } catch {
      showToast(
        "클립보드 복사에 실패했습니다. 브라우저 권한을 확인해 주세요.",
        "error",
      );
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-5 sm:px-6 lg:flex-row lg:items-start lg:py-6">
      {/* =================================================================== */}
      {/* 좌측 사이드바: 환자 목록 & ⚡ 1초 응급 계산 모드                    */}
      {/* =================================================================== */}
      <aside className="w-full shrink-0 lg:sticky lg:top-20 lg:w-72">
        <div className="flex items-center justify-between gap-2 lg:hidden">
          <GlassButton
            size="lg"
            onClick={() => setSidebarOpenMobile((v) => !v)}
            className="flex-1 justify-between"
          >
            <span>📁 환자 차트 목록 ({patients.length}명)</span>
            <span className="text-xs text-accent">
              {sidebarOpenMobile ? "접기 ▲" : "열기 ▼"}
            </span>
          </GlassButton>
          <GlassButton
            size="lg"
            material={activePatient.isQuickEmergencyMode ? "tinted" : "clear"}
            onClick={handleActivateQuickEmergency}
            className={
              activePatient.isQuickEmergencyMode
                ? "bg-rose-600 text-white"
                : "text-rose-600 dark:text-rose-300"
            }
          >
            ⚡ 1초 응급
          </GlassButton>
        </div>

        <GlassCard
          className={`${
            sidebarOpenMobile ? "mt-3 block" : "hidden"
          } p-4 lg:block`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              환자 워크스페이스
            </h2>
            <GlassButton
              size="sm"
              material="tinted"
              onClick={() => setShowNewPatientModal(true)}
              className="bg-accent text-white"
            >
              + 새 환자
            </GlassButton>
          </div>

          <button
            type="button"
            onClick={handleActivateQuickEmergency}
            className={`mt-3 flex min-h-11 w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-left text-xs font-semibold transition-all ${
              activePatient.isQuickEmergencyMode
                ? "bg-rose-600 text-white shadow-sm"
                : "border border-rose-500/30 bg-rose-500/10 text-rose-700 hover:bg-rose-500/15 dark:text-rose-300"
            }`}
          >
            <span>⚡ 1초 응급 빠른 계산 모드</span>
            <span className="opacity-85">미등록 즉시</span>
          </button>

          <div className="mt-3">
            <GlassInput
              type="search"
              size="md"
              value={patientSearch}
              onValueChange={setPatientSearch}
              clearLabel="검색어 지우기"
              placeholder="환축명 · 차트번호 · 품종 검색"
              aria-label="저장된 환자 검색"
              className="w-full"
            />
          </div>

          <div className="mt-3 max-h-80 space-y-1.5 overflow-y-auto pr-0.5">
            {filteredPatients.length === 0 ? (
              <p className="rounded-2xl bg-background/60 px-3 py-6 text-center text-xs leading-relaxed text-muted">
                {patients.length === 0
                  ? "아직 저장된 환자가 없습니다. '+ 새 환자'로 등록해 두면 내과·외과·진통·마취 기록을 이어서 볼 수 있습니다."
                  : "검색 조건에 맞는 환자가 없습니다."}
              </p>
            ) : (
              filteredPatients.map((p) => {
                const isSelected = activePatient.id === p.id;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-1 rounded-2xl px-3 py-2 transition-colors ${
                      isSelected
                        ? "bg-accent-soft text-accent ring-1 ring-accent/40"
                        : "hover:bg-background/80"
                    }`}
                  >
                    <button
                      type="button"
                      data-glass-pick=""
                      onClick={() => handleSelectSavedPatient(p)}
                      className="flex min-w-0 flex-1 flex-col text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {p.species === "cat" ? "🐈" : "🐕"} {p.name}
                        </span>
                        <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground/80">
                          {p.weightKg} kg
                        </span>
                      </div>
                      <span className="mt-0.5 truncate text-[11px] text-muted">
                        {[p.chartNo ? `#${p.chartNo}` : null, p.breed, p.sexNeuter]
                          .filter(Boolean)
                          .join(" · ") || "기본 프로필"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSavedPatient(p)}
                      aria-label={`${p.name} 삭제`}
                      title="기기에서 이 환축 기록 삭제"
                      className="ml-1 inline-flex size-7 shrink-0 items-center justify-center rounded-full text-xs text-muted hover:bg-rose-500/15 hover:text-danger"
                    >
                      ×
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </GlassCard>
      </aside>

      {/* =================================================================== */}
      {/* 우측 메인 임상 캔버스 (고정 환자 컨텍스트 바 + Liquid Glass 6-Tab)  */}
      {/* =================================================================== */}
      <div className="min-w-0 flex-1 space-y-5">
        {/* 1. 상단 환축 컨텍스트 Liquid Glass 카드 (6개 탭 전체 공유) */}
        <GlassCard
          role="region"
          aria-label="현재 진료 환축 정보 및 위험 플래그"
          className="p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    activePatient.isQuickEmergencyMode
                      ? "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                      : "bg-accent-soft text-accent"
                  }`}
                >
                  {activePatient.isQuickEmergencyMode
                    ? "⚡ 미등록 빠른 계산 중"
                    : `차트 환자${activePatient.chartNo ? ` #${activePatient.chartNo}` : ""}`}
                </span>
                <h1 className="truncate text-xl font-semibold tracking-tight text-foreground">
                  {activePatient.name}
                </h1>
                {activePatient.breed ? (
                  <span className="text-xs text-muted">
                    ({activePatient.breed} · {activePatient.sexNeuter}
                    {activePatient.ageText ? ` · ${activePatient.ageText}` : ""})
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <GlassButton
                size="md"
                onClick={() => setActiveTab("anesthesia")}
                className="border border-rose-500/35 text-danger"
              >
                🚨 1초 발작·응급
              </GlassButton>
              <GlassButton
                size="md"
                onClick={() => setShowClinicOnboardingModal(true)}
                title="병원 Gemini·Notion 키 설정 및 소속 수의사 초대코드 확인"
              >
                🔑 {clinicSummary ? clinicSummary.clinicName : isSystemOwner ? "관리자 병원 연동" : "병원 연동"}
              </GlassButton>
              <GlassButton size="md" onClick={handleOpenStockModal}>
                ⚙️ 원내 구비 규격{customStockCount > 0 ? ` (${customStockCount})` : ""}
              </GlassButton>
              <GlassButton
                size="md"
                disabled={archivingCloud}
                onClick={handleArchiveToNotionAndCentralDrive}
                className="border border-accent/40 text-accent"
              >
                {archivingCloud ? "⏳ Notion 전송 중..." : "☁️ Notion 저장"}
              </GlassButton>
              <GlassButton size="md" onClick={handleCopyChartSummary}>
                📋 차트 요약 복사
              </GlassButton>
              <GlassButton
                size="md"
                material="tinted"
                onClick={handleSaveActivePatientChanges}
                className="bg-accent text-white"
              >
                {activePatient.id
                  ? "💾 현재 상태 저장"
                  : "➕ 이 환축을 차트로 저장"}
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

            {/* 환축별 진료 세션(Encounter) 기기 내장 저장 & 병원 Notion / 중앙 백업 카드 */}
            <GlassCard className="space-y-3 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-foreground">
                  🗂️ 진료 기록 저장 · 병원 Notion 아카이빙
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  <GlassButton
                    size="sm"
                    disabled={archivingCloud}
                    onClick={handleArchiveToNotionAndCentralDrive}
                    className="border border-accent/40 text-accent"
                  >
                    {archivingCloud ? "전송 중..." : "☁️ Notion 전송"}
                  </GlassButton>
                  <GlassButton
                    size="sm"
                    material="tinted"
                    disabled={!activePatient.id}
                    onClick={handleSaveEncounterRecord}
                    className="bg-accent text-white"
                  >
                    💾 기기 내 저장
                  </GlassButton>
                </div>
              </div>

              {lastNotionUrl ? (
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs">
                  <span className="font-semibold text-emerald-800 dark:text-emerald-200">
                    ✅ 소속 병원 Notion 데이터베이스 저장 완료
                  </span>
                  <a
                    href={lastNotionUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-accent underline"
                  >
                    Notion 페이지 열기 ↗
                  </a>
                </div>
              ) : null}

              {!activePatient.id ? (
                <p className="text-xs text-muted">
                  상단 <strong>[➕ 이 환축을 차트로 저장]</strong>으로 등록하면 내원할 때마다
                  문진·감별진단·체중 변화를 외부 DB 없이 기기 안에 즉시 저장하고 다시 불러올 수 있습니다.
                </p>
              ) : encounters.length === 0 ? (
                <p className="text-xs text-muted">
                  아직 저장된 내원 히스토리가 없습니다. 문진·감별진단 작성 후 우측 상단
                  저장 버튼을 눌러 첫 기록을 남겨 보세요.
                </p>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {encounters.map((enc) => (
                    <div
                      key={enc.id}
                      className="flex items-start justify-between gap-2 rounded-2xl border border-border/70 bg-background/70 p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground">
                          {new Date(enc.createdAt).toLocaleDateString("ko-KR")} ·{" "}
                          {enc.weightAtVisitKg} kg
                        </p>
                        <p className="mt-0.5 truncate text-muted">
                          {enc.chiefComplaint ||
                            (Array.isArray(enc.selectedDiagnoses) &&
                            enc.selectedDiagnoses.length > 0
                              ? enc.selectedDiagnoses.join(", ")
                              : "진료 스냅샷")}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleRestoreEncounter(enc)}
                          className="min-h-7 rounded-lg border border-border bg-surface px-2.5 text-[11px] font-semibold text-accent hover:border-accent"
                        >
                          불러오기
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteLocalEncounter(enc.id, storageScope)}
                          aria-label="내원 기록 삭제"
                          className="inline-flex size-7 items-center justify-center rounded-lg text-muted hover:bg-rose-500/15 hover:text-danger"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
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

      {/* =================================================================== */}
      {/* 새 환자 차트 등록 Liquid Glass 모달 (GlassDialog)                   */}
      {/* =================================================================== */}
      <GlassDialog
        open={showNewPatientModal}
        onOpenChange={(open) => setShowNewPatientModal(open)}
      >
        <GlassDialogContent>
          <form onSubmit={handleCreatePatient} className="flex flex-col gap-3.5">
            <GlassDialogTitle>새 환자 차트 등록</GlassDialogTitle>
            <GlassDialogDescription>
              내과·외과·진통·마취 어느 탭에서든 이어서 진료할 수 있도록 기본
              프로필을 저장합니다.
            </GlassDialogDescription>

            <div className="mt-1 space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold opacity-75">
                    환축 이름 *
                  </label>
                  <GlassInput
                    type="text"
                    size="md"
                    required
                    value={newName}
                    onValueChange={setNewName}
                    clearLabel="이름 지우기"
                    placeholder="예: 초코"
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold opacity-75">
                    차트번호 (선택)
                  </label>
                  <GlassInput
                    type="text"
                    size="md"
                    value={newChartNo}
                    onValueChange={setNewChartNo}
                    clearLabel="차트번호 지우기"
                    placeholder="예: 2026-0412"
                    className="w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold opacity-75">
                    동물 종 *
                  </label>
                  <GlassTabs
                    size="md"
                    aria-label="등록 환축 동물 종"
                    value={newSpecies}
                    onValueChange={setNewSpecies}
                    options={SPECIES_TAB_OPTIONS}
                    className="w-full *:flex-1"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold opacity-75">
                    체중 (kg) *
                  </label>
                  <input
                    type="number"
                    required
                    inputMode="decimal"
                    min={0.1}
                    max={120}
                    step={0.1}
                    value={newWeight}
                    onChange={(e) => setNewWeight(e.target.value)}
                    className="min-h-10 w-full rounded-full border border-black/15 bg-white/70 px-4 text-base font-semibold tabular-nums text-neutral-900 focus:outline-none sm:text-sm dark:border-white/20 dark:bg-neutral-900/70 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-1">
                  <label className="mb-1 block text-xs font-semibold opacity-75">
                    성별
                  </label>
                  <select
                    value={newSex}
                    onChange={(e) => setNewSex(e.target.value as SexNeuter)}
                    className="min-h-10 w-full rounded-full border border-black/15 bg-white/70 px-3 text-base text-neutral-900 focus:outline-none sm:text-xs dark:border-white/20 dark:bg-neutral-900/70 dark:text-white"
                  >
                    {SEX_NEUTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.short}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-1">
                  <label className="mb-1 block text-xs font-semibold opacity-75">
                    품종
                  </label>
                  <GlassInput
                    type="text"
                    size="md"
                    clearable={false}
                    value={newBreed}
                    onValueChange={setNewBreed}
                    placeholder="말티즈"
                    className="w-full"
                  />
                </div>
                <div className="col-span-1">
                  <label className="mb-1 block text-xs font-semibold opacity-75">
                    나이
                  </label>
                  <GlassInput
                    type="text"
                    size="md"
                    clearable={false}
                    value={newAge}
                    onValueChange={setNewAge}
                    placeholder="7세"
                    className="w-full"
                  />
                </div>
              </div>
            </div>

            <GlassDialogFooter>
              <GlassDialogClose variant="quiet">취소</GlassDialogClose>
              <GlassDialogClose variant="solid" type="submit">
                차트 생성
              </GlassDialogClose>
            </GlassDialogFooter>
          </form>
        </GlassDialogContent>
      </GlassDialog>

      {/* 원내 구비 약품 · 보조제 규격 설정 모달 */}
      <ClinicFormularyModal
        open={showStockModal}
        onOpenChange={setShowStockModal}
      />

      {/* 병원별 BYOK (Gemini · Notion · 초대코드) 설정 모달 */}
      <GlassDialog
        open={showClinicOnboardingModal}
        onOpenChange={setShowClinicOnboardingModal}
      >
        <GlassDialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
          <GlassDialogTitle>🔑 소속 동물병원 AI · Notion 연동 및 초대코드</GlassDialogTitle>
          <GlassDialogDescription>
            대표원장님은 병원의 Gemini API 키와 Notion 데이터베이스를 관리하고 소속 수의사용 초대코드를 복사·재발급할 수 있습니다.
          </GlassDialogDescription>
          <div className="mt-3">
            <ClinicOnboardingForm
              initialSummary={clinicSummary}
              userEmail={userEmail}
              onCompleted={() => setShowClinicOnboardingModal(false)}
            />
          </div>
          <GlassDialogFooter>
            <GlassDialogClose variant="quiet">닫기</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </div>
  );
}
