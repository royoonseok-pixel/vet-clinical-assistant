"use client";

import { useMemo, useState } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import {
  evaluateAnemiaMechanismAlgorithm,
  evaluateAzotemiaAndIrisAlgorithm,
  evaluateEffusionBiochemistryAlgorithm,
  evaluateElectrolyteAndAddisonAlgorithm,
  evaluateHepaticPatternAlgorithm,
} from "@/lib/clinical-engine.mjs";
import {
  buildDeterministicDdxFallback,
  type DdxAnalysisResponse,
} from "@/lib/clinical-protocols";
import type { ActivePatientProfile, ClinicalTabId } from "@/lib/clinical-types";
import {
  runSymptomPathwayAlgorithm,
  TEXTBOOK_DIAGNOSTIC_PATHWAYS,
} from "@/lib/diagnostic-algorithms";
import { useToast } from "./toast-provider";

type DiagMode = "pathway" | "lab" | "freetext";
type LabModuleId = "azotemia" | "electrolyte" | "anemia" | "hepatic" | "effusion";

const DIAG_MODE_OPTIONS: readonly { value: DiagMode; label: string }[] = [
  { value: "pathway", label: "🧭 증상별 원서 플로우차트" },
  { value: "lab", label: "🔬 혈검·요·흉복수 정량 판독" },
  { value: "freetext", label: "✍️ 자유 메모 · AI 보조" },
];

const LAB_MODULE_OPTIONS: readonly { value: LabModuleId; label: string }[] = [
  { value: "azotemia", label: "신장·USG·IRIS" },
  { value: "electrolyte", label: "Na:K·애디슨" },
  { value: "anemia", label: "빈혈·IMHA" },
  { value: "hepatic", label: "간효소·황달" },
  { value: "effusion", label: "흉·복수 천자액" },
];

const QUICK_SCENARIO_CHIPS: readonly {
  label: string;
  history: string;
  vitals: string;
}[] = [
  {
    label: "🧠 지속 경련 · 의식저하",
    history: "20분 전부터 전신 강직-간대성 발작 3회 연속 발생, 발작 사이 의식 회복 안 됨",
    vitals: "체온 40.2℃, 빈맥 170회, 유연(침흘림)",
  },
  {
    label: "🫁 심잡음 · 야간기침 · 빈호흡",
    history: "기존 심잡음 있던 노령 환축, 어젯밤부터 눕지 못하고 기침 및 분홍빛 거품 가래",
    vitals: "호흡수 66회/분, 수포음(Crackles) 청진, 심잡음 5/6기",
  },
  {
    label: "🦠 발정 후 다음다뇨 · 구토",
    history: "생리 종료 4주 후부터 물을 많이 마시고 어제부터 구토 4회, 기력 저하",
    vitals: "체온 39.6℃, 점막 건조, 복부 경미 팽만",
  },
  {
    label: "⚡ 화장실 들락날락 · 무뇨",
    history: "어제 저녁부터 화장실에서 힘만 주고 소변을 한 방울도 못 봄, 구토 2회",
    vitals: "방광 단단하게 팽만 촉진, 심박수 110회(서맥 경향), 기면",
  },
  {
    label: "🎈 헛구역질 · 급성 복부팽만",
    history: "식후 1시간 뒤부터 토물은 안 나오는 헛구역질 반복, 침흘림, 배가 북처럼 부풀어 오름",
    vitals: "점막 창백, CRT > 2.5초, 심박수 185회, 복부 고창음",
  },
];

function parseOptionalNumber(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : undefined;
}

export function DdxTriagePanel({
  patient,
  effectiveWeightKg,
  historyText,
  onChangeHistoryText,
  vitalsText,
  onChangeVitalsText,
  analysis,
  onChangeAnalysis,
  onAddDiagnosis,
  onNavigateToTreatment,
  onNavigateToEmergency,
  onNavigateToTab,
}: {
  patient: ActivePatientProfile;
  effectiveWeightKg: number;
  historyText: string;
  onChangeHistoryText: (v: string) => void;
  vitalsText: string;
  onChangeVitalsText: (v: string) => void;
  analysis: DdxAnalysisResponse | null;
  onChangeAnalysis: (next: DdxAnalysisResponse | null) => void;
  onAddDiagnosis: (dx: string) => void;
  onNavigateToTreatment: () => void;
  onNavigateToEmergency: () => void;
  onNavigateToTab?: (tabId: ClinicalTabId) => void;
}) {
  const { showToast } = useToast();
  const [diagMode, setDiagMode] = useState<DiagMode>("pathway");
  const [selectedPathwayId, setSelectedPathwayId] = useState<string>(
    TEXTBOOK_DIAGNOSTIC_PATHWAYS[0].id,
  );
  const [selectedFindingIds, setSelectedFindingIds] = useState<string[]>([]);
  const [jumpActions, setJumpActions] = useState<
    { diagnosisKo: string; tabId: ClinicalTabId; label: string }[]
  >([]);

  // 정량 혈검·요·흉복수 판독기 상태
  const [labModule, setLabModule] = useState<LabModuleId>("azotemia");

  // 1) 신장 Azotemia / USG / IRIS
  const [crInput, setCrInput] = useState("2.6");
  const [bunInput, setBunInput] = useState("58");
  const [sdmaInput, setSdmaInput] = useState("22");
  const [usgInput, setUsgInput] = useState("1.012");
  const [isObstructed, setIsObstructed] = useState(false);

  // 2) 전해질 Na:K 애디슨
  const [naInput, setNaInput] = useState("131");
  const [kInput, setKInput] = useState("6.2");

  // 3) 빈혈 HCT / Retic / TP / Bili
  const [hctInput, setHctInput] = useState("16");
  const [reticInput, setReticInput] = useState("145000");
  const [tpInput, setTpInput] = useState("6.8");
  const [biliAnemiaInput, setBiliAnemiaInput] = useState("3.4");
  const [hasSpherocytes, setHasSpherocytes] = useState(true);
  const [hasHeinz, setHasHeinz] = useState(false);

  // 4) 간효소 ALT / ALP / GGT / Bili
  const [altInput, setAltInput] = useState("320");
  const [alpInput, setAlpInput] = useState("780");
  const [ggtInput, setGgtInput] = useState("11");
  const [biliHepaticInput, setBiliHepaticInput] = useState("4.1");
  const [hasSteroidHx, setHasSteroidHx] = useState(false);

  // 5) 흉수·복수 천자액 정량 생화학
  const [cavityType, setCavityType] = useState<"abdominal" | "pleural">("abdominal");
  const [fluidTpInput, setFluidTpInput] = useState("3.8");
  const [fluidTnccInput, setFluidTnccInput] = useState("18000");
  const [bloodGluInput, setBloodGluInput] = useState("108");
  const [fluidGluInput, setFluidGluInput] = useState("62");
  const [fluidLacInput, setFluidLacInput] = useState("4.2");
  const [serumCrEffInput, setSerumCrEffInput] = useState("");
  const [fluidCrEffInput, setFluidCrEffInput] = useState("");
  const [serumBiliEffInput, setSerumBiliEffInput] = useState("");
  const [fluidBiliEffInput, setFluidBiliEffInput] = useState("");
  const [fluidTgInput, setFluidTgInput] = useState("");
  const [fluidPcvInput, setFluidPcvInput] = useState("");

  // 온라인 AI 선택 호출 상태
  const [analyzingAi, setAnalyzingAi] = useState(false);

  const activePathway = useMemo(
    () =>
      TEXTBOOK_DIAGNOSTIC_PATHWAYS.find((p) => p.id === selectedPathwayId) ??
      TEXTBOOK_DIAGNOSTIC_PATHWAYS[0],
    [selectedPathwayId],
  );

  const visibleFindings = useMemo(
    () =>
      activePathway.findings.filter(
        (f) => !f.speciesFilter || f.speciesFilter === patient.species,
      ),
    [activePathway, patient.species],
  );

  function jumpToTab(tabId: ClinicalTabId) {
    if (onNavigateToTab) {
      onNavigateToTab(tabId);
      return;
    }
    if (tabId === "anesthesia") {
      onNavigateToEmergency();
    } else {
      onNavigateToTreatment();
    }
  }

  function handleSelectPathway(pathwayId: string) {
    setSelectedPathwayId(pathwayId);
    setSelectedFindingIds([]);
    setJumpActions([]);
  }

  function handleToggleFinding(findingId: string) {
    const exists = selectedFindingIds.includes(findingId);
    const nextIds = exists
      ? selectedFindingIds.filter((id) => id !== findingId)
      : [...selectedFindingIds, findingId];
    setSelectedFindingIds(nextIds);

    if (nextIds.length === 0) {
      onChangeAnalysis(null);
      setJumpActions([]);
      return;
    }

    const result = runSymptomPathwayAlgorithm({
      pathwayId: activePathway.id,
      selectedFindingIds: nextIds,
      species: patient.species,
    });

    if (result) {
      onChangeAnalysis(result.analysis);
      setJumpActions(result.jumpActions);
      const selectedLabels = activePathway.findings
        .filter((f) => nextIds.includes(f.id))
        .map((f) => f.labelKo);
      onChangeHistoryText(`[${activePathway.titleKo}] ${selectedLabels.join(" / ")}`);
    }
  }

  // 정량 혈검 계산 메모이제이션 (0ms 실시간 판독)
  const azotemiaEval = useMemo(() => {
    try {
      return evaluateAzotemiaAndIrisAlgorithm({
        species: patient.species,
        creatinineMgDl: parseOptionalNumber(crInput),
        bunMgDl: parseOptionalNumber(bunInput),
        sdmaUgDl: parseOptionalNumber(sdmaInput),
        usg: parseOptionalNumber(usgInput),
        isOliguricOrObstructed: isObstructed,
      });
    } catch {
      return null;
    }
  }, [patient.species, crInput, bunInput, sdmaInput, usgInput, isObstructed]);

  const electrolyteEval = useMemo(() => {
    try {
      const na = parseOptionalNumber(naInput);
      const k = parseOptionalNumber(kInput);
      if (na === undefined || k === undefined) return null;
      return evaluateElectrolyteAndAddisonAlgorithm({
        sodiumMeqL: na,
        potassiumMeqL: k,
      });
    } catch {
      return null;
    }
  }, [naInput, kInput]);

  const anemiaEval = useMemo(() => {
    try {
      const hct = parseOptionalNumber(hctInput);
      if (hct === undefined) return null;
      return evaluateAnemiaMechanismAlgorithm({
        species: patient.species,
        hctPct: hct,
        reticulocyteCountPerUl: parseOptionalNumber(reticInput),
        totalProteinGDl: parseOptionalNumber(tpInput),
        totalBilirubinMgDl: parseOptionalNumber(biliAnemiaInput),
        hasSpherocytesOrAgglutination: hasSpherocytes,
        hasHeinzOrEccentrocytes: hasHeinz,
      });
    } catch {
      return null;
    }
  }, [
    patient.species,
    hctInput,
    reticInput,
    tpInput,
    biliAnemiaInput,
    hasSpherocytes,
    hasHeinz,
  ]);

  const hepaticEval = useMemo(() => {
    try {
      return evaluateHepaticPatternAlgorithm({
        species: patient.species,
        altUL: parseOptionalNumber(altInput),
        alpUL: parseOptionalNumber(alpInput),
        ggtUL: parseOptionalNumber(ggtInput),
        totalBilirubinMgDl: parseOptionalNumber(biliHepaticInput),
        hasSteroidOrPhenobarbHistory: hasSteroidHx,
      });
    } catch {
      return null;
    }
  }, [
    patient.species,
    altInput,
    alpInput,
    ggtInput,
    biliHepaticInput,
    hasSteroidHx,
  ]);

  const effusionEval = useMemo(() => {
    try {
      return evaluateEffusionBiochemistryAlgorithm({
        species: patient.species,
        cavity: cavityType,
        fluidTpGDl: parseOptionalNumber(fluidTpInput),
        fluidTnccPerUl: parseOptionalNumber(fluidTnccInput),
        bloodGlucoseMgDl: parseOptionalNumber(bloodGluInput),
        fluidGlucoseMgDl: parseOptionalNumber(fluidGluInput),
        fluidLactateMmolL: parseOptionalNumber(fluidLacInput),
        serumCreatinineMgDl: parseOptionalNumber(serumCrEffInput),
        fluidCreatinineMgDl: parseOptionalNumber(fluidCrEffInput),
        serumBilirubinMgDl: parseOptionalNumber(serumBiliEffInput),
        fluidBilirubinMgDl: parseOptionalNumber(fluidBiliEffInput),
        fluidTriglycerideMgDl: parseOptionalNumber(fluidTgInput),
        fluidPcvPct: parseOptionalNumber(fluidPcvInput),
      });
    } catch {
      return null;
    }
  }, [
    patient.species,
    cavityType,
    fluidTpInput,
    fluidTnccInput,
    bloodGluInput,
    fluidGluInput,
    fluidLacInput,
    serumCrEffInput,
    fluidCrEffInput,
    serumBiliEffInput,
    fluidBiliEffInput,
    fluidTgInput,
    fluidPcvInput,
  ]);

  async function handleCopyLabReport(title: string, lines: string[]) {
    const speciesKor = patient.species === "dog" ? "개" : "고양이";
    const text = [
      `[🔬 ${title}] ${patient.name} (${speciesKor}, ${effectiveWeightKg} kg)`,
      ...lines,
    ].join("\n");
    onChangeVitalsText(lines[0] ?? "");
    try {
      await navigator.clipboard.writeText(text);
      showToast("📋 정량 혈검 알고리즘 판독 노트를 클립보드에 복사했습니다.", "success");
    } catch {
      showToast("클립보드 복사에 실패했습니다.", "error");
    }
  }

  function handleRunOfflineFreeTextDdx() {
    if (!historyText.trim() && !vitalsText.trim()) {
      showToast("주증상(병력) 또는 신체검사 소견을 먼저 입력해 주세요.", "warning");
      return;
    }
    const localResult = buildDeterministicDdxFallback({
      species: patient.species,
      weightKg: effectiveWeightKg,
      sexNeuter: patient.sexNeuter,
      historyText,
      vitalsText,
    });
    setJumpActions([]);
    onChangeAnalysis(localResult);
    showToast("⚡ 오프라인 원서 트리아지 알고리즘으로 즉시 감별진단을 산출했습니다.", "success");
  }

  async function handleRunOptionalOnlineAiDdx() {
    if (!historyText.trim() && !vitalsText.trim()) {
      showToast("주증상(병력) 또는 신체검사 소견을 먼저 입력해 주세요.", "warning");
      return;
    }

    setAnalyzingAi(true);
    try {
      const res = await fetch("/api/ddx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          species: patient.species,
          weightKg: effectiveWeightKg,
          breed: patient.breed,
          sexNeuter: patient.sexNeuter,
          ageText: patient.ageText,
          riskFlags: patient.riskFlags,
          historyText,
          vitalsText,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        analysis?: DdxAnalysisResponse;
        error?: string;
      } | null;

      if (!res.ok || !data?.analysis) {
        handleRunOfflineFreeTextDdx();
        return;
      }

      setJumpActions([]);
      onChangeAnalysis(data.analysis);
      showToast(
        data.analysis.source === "gemini-4-hydrogen"
          ? "🤖 Gemini 4 Hydrogen 보조 감별진단이 완료되었습니다."
          : "⚡ 오프라인 원서 규칙 기반으로 감별진단을 산출했습니다.",
        "success",
      );
    } catch {
      handleRunOfflineFreeTextDdx();
    } finally {
      setAnalyzingAi(false);
    }
  }

  async function handleCopyDdxReport() {
    if (!analysis) return;
    const speciesKor = patient.species === "dog" ? "개" : "고양이";
    const lines = [
      `[🩺 원서 알고리즘 감별진단(DDx) 노트] ${patient.name} (${speciesKor}, ${effectiveWeightKg} kg, ${patient.sexNeuter})`,
      `- 주증상/소견: ${historyText || "-"}`,
      vitalsText ? `- 검사 메모: ${vitalsText}` : "",
      `- Problem List (EN): ${analysis.englishProblemList.join(" / ")}`,
      `- Red Flags: ${analysis.redFlags.join(" | ")}`,
      `[우선순위 감별진단]`,
      ...analysis.differentials.map(
        (d, idx) =>
          `${idx + 1}. ${d.diagnosisKo} (${d.diagnosisEn}) [${d.priorityBook}] — ${d.rationaleKo} (필수 검사: ${d.keyTestsKo})`,
      ),
      `[1차 진단·처치 워크업] ${analysis.initialWorkupPlan.join(" / ")}`,
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast("📋 감별진단 리포트를 클립보드에 복사했습니다 (EMR 붙여넣기용).", "success");
    } catch {
      showToast("클립보드 복사에 실패했습니다.", "error");
    }
  }

  return (
    <div className="space-y-4">
      <GlassCard className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              원서 기반 즉시 진단 알고리즘 엔진
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              외부 DB·인터넷 없이 <strong>Ettinger 9판(Section II·III)</strong> 및{" "}
              <strong>Tobias 외과학</strong> 의사결정 트리로 0.01초 만에 감별진단과 처방 탭을 연결합니다.
            </p>
          </div>
          <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            ⚡ 100% 오프라인 · 할루시네이션 0%
          </span>
        </div>

        <GlassTabs
          size="md"
          aria-label="진단 알고리즘 모드 선택"
          value={diagMode}
          onValueChange={setDiagMode}
          options={DIAG_MODE_OPTIONS}
          className="w-full *:flex-1"
        />

        {/* ================================================================= */}
        {/* 모드 1: 증상별 원서 플로우차트 (Ettinger Section II & Tobias)     */}
        {/* ================================================================= */}
        {diagMode === "pathway" ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TEXTBOOK_DIAGNOSTIC_PATHWAYS.map((pw) => {
                const active = pw.id === activePathway.id;
                return (
                  <button
                    key={pw.id}
                    type="button"
                    onClick={() => handleSelectPathway(pw.id)}
                    className={`flex flex-col items-start rounded-2xl border p-3 text-left transition-all ${
                      active
                        ? "border-accent bg-accent-soft ring-1 ring-accent/40"
                        : "border-border/70 bg-background/65 hover:bg-background"
                    }`}
                  >
                    <span className="text-base">{pw.icon}</span>
                    <span className="mt-1 text-xs font-bold text-foreground">
                      {pw.titleKo}
                    </span>
                    <span className="mt-0.5 line-clamp-1 text-[10px] text-muted">
                      {pw.sourceChapter}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-border/80 bg-background/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-accent">
                    {activePathway.icon} {activePathway.titleKo} — {activePathway.sourceChapter}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-foreground">
                    {activePathway.branchQuestionKo}
                  </p>
                </div>
                {selectedFindingIds.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFindingIds([]);
                      setJumpActions([]);
                      onChangeAnalysis(null);
                    }}
                    className="text-[11px] font-semibold text-muted hover:text-danger"
                  >
                    선택 초기화
                  </button>
                ) : null}
              </div>

              <div className="mt-3 space-y-2">
                {visibleFindings.map((node) => {
                  const checked = selectedFindingIds.includes(node.id);
                  return (
                    <button
                      key={node.id}
                      type="button"
                      aria-pressed={checked}
                      onClick={() => handleToggleFinding(node.id)}
                      className={`flex w-full items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-all ${
                        checked
                          ? "border-accent bg-accent text-white shadow-xs"
                          : "border-border/70 bg-surface/80 text-foreground hover:border-accent/50"
                      }`}
                    >
                      <span className="mt-0.5 font-bold">
                        {checked ? "☑" : "☐"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold leading-snug">{node.labelKo}</p>
                        <p
                          className={`mt-0.5 font-mono text-[10px] ${
                            checked ? "text-white/85" : "text-muted"
                          }`}
                        >
                          {node.englishProblem}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {/* ================================================================= */}
        {/* 모드 2: 혈검 · 요 · 흉복수 정량 판독기 (Ettinger Section III)     */}
        {/* ================================================================= */}
        {diagMode === "lab" ? (
          <div className="space-y-4">
            <div className="overflow-x-auto pb-1">
              <GlassTabs
                size="sm"
                aria-label="정량 혈검 알고리즘 선택"
                value={labModule}
                onValueChange={setLabModule}
                options={LAB_MODULE_OPTIONS}
                className="min-w-max sm:w-full sm:*:flex-1"
              />
            </div>

            {/* 2-1. 신장 Azotemia · USG · IRIS */}
            {labModule === "azotemia" ? (
              <div className="space-y-3 rounded-2xl border border-border/80 bg-background/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-foreground">
                    🧪 고질소혈증(신전성 vs 신성 vs 신후성) & IRIS 병기 판독
                  </p>
                  <span className="text-[11px] text-accent">
                    Ettinger Ch. 62 Fig. 62.1 ({patient.species === "cat" ? "고양이 농축 ≥ 1.035" : "개 농축 ≥ 1.030"})
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      Creatinine (mg/dL)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={crInput}
                      onChange={(e) => setCrInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      BUN (mg/dL)
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={bunInput}
                      onChange={(e) => setBunInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      SDMA (µg/dL)
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={sdmaInput}
                      onChange={(e) => setSdmaInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      수액 전 요비중 (USG)
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      value={usgInput}
                      onChange={(e) => setUsgInput(e.target.value)}
                      placeholder="1.012"
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={isObstructed}
                    onChange={(e) => setIsObstructed(e.target.checked)}
                    className="size-4 accent-accent"
                  />
                  <span>무뇨 · 배뇨곤란 · 방광 팽만 또는 요복증 의심 동반 (신후성 체크)</span>
                </label>

                {azotemiaEval ? (
                  <div className="space-y-2 rounded-xl border border-accent/30 bg-surface/90 p-3.5 text-xs">
                    <p className="font-bold text-foreground">{azotemiaEval.headlineKo}</p>
                    {azotemiaEval.irisStageNote ? (
                      <p className="font-semibold text-accent">
                        • 추정 병기: {azotemiaEval.irisStageNote}
                      </p>
                    ) : null}
                    {azotemiaEval.bunToCrRatio !== null ? (
                      <p className="text-muted">
                        • BUN / Creatinine 비율: <strong>{azotemiaEval.bunToCrRatio}</strong>
                      </p>
                    ) : null}
                    <ul className="space-y-1 text-muted">
                      {azotemiaEval.interpretationPoints.map((pt) => (
                        <li key={pt}>• {pt}</li>
                      ))}
                    </ul>
                    <div className="border-t border-border/60 pt-2">
                      <p className="font-semibold text-foreground">필수 다음 검사·처치:</p>
                      <ul className="mt-0.5 space-y-0.5 text-muted">
                        {azotemiaEval.nextWorkupSteps.map((st) => (
                          <li key={st}>→ {st}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <GlassButton
                        size="sm"
                        material="tinted"
                        onClick={() => jumpToTab("treatment")}
                        className="bg-accent text-white"
                      >
                        탭 2 수액 · 인 흡착제 계산기로 이동 →
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        onClick={() =>
                          handleCopyLabReport("신장·고질소혈증 정량 판독", [
                            `- 결론: ${azotemiaEval.headlineKo}`,
                            azotemiaEval.irisStageNote
                              ? `- IRIS 참고: ${azotemiaEval.irisStageNote}`
                              : "",
                            ...azotemiaEval.interpretationPoints.map((p) => `- ${p}`),
                            `- 권장 워크업: ${azotemiaEval.nextWorkupSteps.join(" / ")}`,
                          ].filter(Boolean))
                        }
                      >
                        📋 판독 복사
                      </GlassButton>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* 2-2. 전해질 Na:K · 애디슨 알고리즘 */}
            {labModule === "electrolyte" ? (
              <div className="space-y-3 rounded-2xl border border-border/80 bg-background/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-foreground">
                    ⚡ Na:K 비율 · 애디슨병(Addison&apos;s) & 칼륨 심독성 판독
                  </p>
                  <span className="text-[11px] text-accent">
                    Ettinger Ch. 67–68 & Ch. 295 (기준 &lt; 27 경계 · &lt; 24 강력)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      혈청 Na+ (mEq/L)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={naInput}
                      onChange={(e) => setNaInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      혈청 K+ (mEq/L)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={kInput}
                      onChange={(e) => setKInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                </div>

                {electrolyteEval ? (
                  <div className="space-y-2 rounded-xl border border-accent/30 bg-surface/90 p-3.5 text-xs">
                    <p className="font-bold text-foreground">{electrolyteEval.headlineKo}</p>
                    {electrolyteEval.redFlags.map((rf) => (
                      <p
                        key={rf}
                        className="rounded-lg bg-rose-500/10 p-2 font-semibold text-rose-900 dark:text-rose-200"
                      >
                        {rf}
                      </p>
                    ))}
                    <ul className="space-y-0.5 text-muted">
                      {electrolyteEval.differentials.map((d) => (
                        <li key={d}>• {d}</li>
                      ))}
                    </ul>
                    <div className="border-t border-border/60 pt-2">
                      <p className="font-semibold text-foreground">권장 진단·처치:</p>
                      <ul className="mt-0.5 space-y-0.5 text-muted">
                        {electrolyteEval.nextWorkupSteps.map((st) => (
                          <li key={st}>→ {st}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <GlassButton
                        size="sm"
                        material="tinted"
                        onClick={() => jumpToTab("anesthesia")}
                        className="bg-rose-600 text-white"
                      >
                        탭 6 고칼륨 심장보호 보드 →
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        onClick={() => jumpToTab("treatment")}
                      >
                        탭 2 KCl 수액 보충기 →
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        onClick={() =>
                          handleCopyLabReport("전해질 Na:K 판독", [
                            `- ${electrolyteEval.headlineKo}`,
                            ...electrolyteEval.redFlags.map((r) => `- ${r}`),
                            ...electrolyteEval.nextWorkupSteps.map((s) => `- ${s}`),
                          ])
                        }
                      >
                        📋 판독 복사
                      </GlassButton>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* 2-3. 빈혈 · 용혈 기전 알고리즘 */}
            {labModule === "anemia" ? (
              <div className="space-y-3 rounded-2xl border border-border/80 bg-background/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-foreground">
                    🩸 빈혈 기전 분기 (실혈 vs IMHA vs 산화독소 vs 비재생성)
                  </p>
                  <span className="text-[11px] text-accent">
                    Ettinger Ch. 28 Fig. 28.1 & Ch. 57 Box 57.1
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      HCT / PCV (%)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={hctInput}
                      onChange={(e) => setHctInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      절대 망상적혈구 (/µL)
                    </label>
                    <input
                      type="number"
                      step="5000"
                      value={reticInput}
                      onChange={(e) => setReticInput(e.target.value)}
                      placeholder="60000"
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      총단백 TP (g/dL)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={tpInput}
                      onChange={(e) => setTpInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      총빌리루빈 (mg/dL)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={biliAnemiaInput}
                      onChange={(e) => setBiliAnemiaInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 text-xs">
                  <label className="flex items-center gap-1.5 font-medium">
                    <input
                      type="checkbox"
                      checked={hasSpherocytes}
                      onChange={(e) => {
                        setHasSpherocytes(e.target.checked);
                        if (e.target.checked) setHasHeinz(false);
                      }}
                      className="size-4 accent-accent"
                    />
                    <span>구상적혈구(Spherocytes) 또는 식염수 자가응집(+)</span>
                  </label>
                  <label className="flex items-center gap-1.5 font-medium">
                    <input
                      type="checkbox"
                      checked={hasHeinz}
                      onChange={(e) => {
                        setHasHeinz(e.target.checked);
                        if (e.target.checked) setHasSpherocytes(false);
                      }}
                      className="size-4 accent-accent"
                    />
                    <span>하인즈소체(Heinz body) · 편심적혈구(+)</span>
                  </label>
                </div>

                {anemiaEval ? (
                  <div className="space-y-2 rounded-xl border border-accent/30 bg-surface/90 p-3.5 text-xs">
                    <p className="font-bold text-foreground">{anemiaEval.headlineKo}</p>
                    <ul className="space-y-1 text-muted">
                      {anemiaEval.interpretationPoints.map((pt) => (
                        <li key={pt}>• {pt}</li>
                      ))}
                    </ul>
                    <div className="border-t border-border/60 pt-2">
                      <p className="font-semibold text-foreground">필수 확정·배제 검사:</p>
                      <ul className="mt-0.5 space-y-0.5 text-muted">
                        {anemiaEval.nextWorkupSteps.map((st) => (
                          <li key={st}>→ {st}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <GlassButton
                        size="sm"
                        material="tinted"
                        onClick={() => jumpToTab("transfusion")}
                        className="bg-accent text-white"
                      >
                        탭 5 Ettinger 수혈량 · 초기속도 계산기 →
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        onClick={() =>
                          handleCopyLabReport("빈혈 기전 정량 판독", [
                            `- ${anemiaEval.headlineKo}`,
                            ...anemiaEval.interpretationPoints.map((p) => `- ${p}`),
                            `- 권장 검사: ${anemiaEval.nextWorkupSteps.join(" / ")}`,
                          ])
                        }
                      >
                        📋 판독 복사
                      </GlassButton>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* 2-4. 간효소 · 황달 패턴 알고리즘 */}
            {labModule === "hepatic" ? (
              <div className="space-y-3 rounded-2xl border border-border/80 bg-background/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-foreground">
                    🟡 간효소(ALT · ALP · GGT) 상승 배수 및 황달 패턴 분기
                  </p>
                  <span className="text-[11px] text-accent">
                    Ettinger Ch. 65 Fig. 65.2 (고양이 지방간 ALP/GGT 해리 자동 감지)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      ALT (U/L)
                    </label>
                    <input
                      type="number"
                      value={altInput}
                      onChange={(e) => setAltInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      ALP (U/L)
                    </label>
                    <input
                      type="number"
                      value={alpInput}
                      onChange={(e) => setAlpInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      GGT (U/L)
                    </label>
                    <input
                      type="number"
                      value={ggtInput}
                      onChange={(e) => setGgtInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      총빌리루빈 (mg/dL)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={biliHepaticInput}
                      onChange={(e) => setBiliHepaticInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                </div>

                {patient.species === "dog" ? (
                  <label className="flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={hasSteroidHx}
                      onChange={(e) => setHasSteroidHx(e.target.checked)}
                      className="size-4 accent-accent"
                    />
                    <span>스테로이드(프레드니솔론 등) 또는 페노바르비탈 최근 투여력 있음</span>
                  </label>
                ) : null}

                {hepaticEval ? (
                  <div className="space-y-2 rounded-xl border border-accent/30 bg-surface/90 p-3.5 text-xs">
                    <p className="font-bold text-foreground">{hepaticEval.headlineKo}</p>
                    <p className="text-[11px] text-accent">
                      상승 배수(ULN 대비): ALT {hepaticEval.folds.altFold}배 · ALP{" "}
                      {hepaticEval.folds.alpFold}배 · GGT {hepaticEval.folds.ggtFold}배
                    </p>
                    <ul className="space-y-1 text-muted">
                      {hepaticEval.interpretationPoints.map((pt) => (
                        <li key={pt}>• {pt}</li>
                      ))}
                    </ul>
                    <div className="border-t border-border/60 pt-2">
                      <p className="font-semibold text-foreground">권장 다음 워크업:</p>
                      <ul className="mt-0.5 space-y-0.5 text-muted">
                        {hepaticEval.nextWorkupSteps.map((st) => (
                          <li key={st}>→ {st}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <GlassButton
                        size="sm"
                        material="tinted"
                        onClick={() => jumpToTab("treatment")}
                        className="bg-accent text-white"
                      >
                        탭 2 간 보조제(SAMe·UDCA·NAC)·RER 계산기 →
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        onClick={() =>
                          handleCopyLabReport("간효소·황달 패턴 판독", [
                            `- ${hepaticEval.headlineKo}`,
                            ...hepaticEval.interpretationPoints.map((p) => `- ${p}`),
                            `- 권장 워크업: ${hepaticEval.nextWorkupSteps.join(" / ")}`,
                          ])
                        }
                      >
                        📋 판독 복사
                      </GlassButton>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* 2-5. 흉수 · 복수 천자액 생화학 판독기 */}
            {labModule === "effusion" ? (
              <div className="space-y-3 rounded-2xl border border-border/80 bg-background/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-foreground">
                    💉 흉수 · 복수 천자액 생화학 응급 수술 판독기
                  </p>
                  <div className="flex gap-1">
                    {(["abdominal", "pleural"] as const).map((cav) => (
                      <button
                        key={cav}
                        type="button"
                        onClick={() => setCavityType(cav)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          cavityType === cav
                            ? "bg-accent text-white"
                            : "border border-border bg-surface text-muted"
                        }`}
                      >
                        {cav === "abdominal" ? "복수(AFAST)" : "흉수(TFAST)"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      천자액 TP (g/dL)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={fluidTpInput}
                      onChange={(e) => setFluidTpInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      세포수 TNCC (/µL)
                    </label>
                    <input
                      type="number"
                      step="500"
                      value={fluidTnccInput}
                      onChange={(e) => setFluidTnccInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      혈당 BG (mg/dL)
                    </label>
                    <input
                      type="number"
                      value={bloodGluInput}
                      onChange={(e) => setBloodGluInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      천자액 포도당 (mg/dL)
                    </label>
                    <input
                      type="number"
                      value={fluidGluInput}
                      onChange={(e) => setFluidGluInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      천자액 Lactate (mmol/L)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={fluidLacInput}
                      onChange={(e) => setFluidLacInput(e.target.value)}
                      className="min-h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      혈청 / 복수 Cr (요복증)
                    </label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        step="0.1"
                        placeholder="혈청"
                        value={serumCrEffInput}
                        onChange={(e) => setSerumCrEffInput(e.target.value)}
                        className="min-h-9 w-1/2 rounded-xl border border-border bg-surface px-2 text-xs tabular-nums"
                      />
                      <input
                        type="number"
                        step="0.1"
                        placeholder="복수"
                        value={fluidCrEffInput}
                        onChange={(e) => setFluidCrEffInput(e.target.value)}
                        className="min-h-9 w-1/2 rounded-xl border border-border bg-surface px-2 text-xs tabular-nums"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      혈청 / 복수 Bili (담즙)
                    </label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        step="0.1"
                        placeholder="혈청"
                        value={serumBiliEffInput}
                        onChange={(e) => setSerumBiliEffInput(e.target.value)}
                        className="min-h-9 w-1/2 rounded-xl border border-border bg-surface px-2 text-xs tabular-nums"
                      />
                      <input
                        type="number"
                        step="0.1"
                        placeholder="복수"
                        value={fluidBiliEffInput}
                        onChange={(e) => setFluidBiliEffInput(e.target.value)}
                        className="min-h-9 w-1/2 rounded-xl border border-border bg-surface px-2 text-xs tabular-nums"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-muted">
                      TG(유미) / PCV%(혈성)
                    </label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        placeholder="TG"
                        value={fluidTgInput}
                        onChange={(e) => setFluidTgInput(e.target.value)}
                        className="min-h-9 w-1/2 rounded-xl border border-border bg-surface px-2 text-xs tabular-nums"
                      />
                      <input
                        type="number"
                        placeholder="PCV%"
                        value={fluidPcvInput}
                        onChange={(e) => setFluidPcvInput(e.target.value)}
                        className="min-h-9 w-1/2 rounded-xl border border-border bg-surface px-2 text-xs tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {effusionEval ? (
                  <div className="space-y-2 rounded-xl border border-accent/30 bg-surface/90 p-3.5 text-xs">
                    <p className="font-bold text-foreground">
                      성상 분류: {effusionEval.effusionClass}
                    </p>
                    {effusionEval.computedRatios.length > 0 ? (
                      <p className="font-mono text-[11px] text-accent">
                        {effusionEval.computedRatios.join(" · ")}
                      </p>
                    ) : null}
                    {effusionEval.surgicalAlerts.map((al) => (
                      <p
                        key={al}
                        className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 font-semibold text-rose-950 dark:text-rose-200"
                      >
                        {al}
                      </p>
                    ))}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <GlassButton
                        size="sm"
                        material="tinted"
                        onClick={() => jumpToTab("treatment")}
                        className="bg-accent text-white"
                      >
                        탭 2 Tobias 외과 수술 프로토콜 →
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        onClick={() =>
                          handleCopyLabReport(`${effusionEval.cavityKo} 정량 생화학 판독`, [
                            `- 성상: ${effusionEval.effusionClass}`,
                            ...effusionEval.computedRatios.map((r) => `- ${r}`),
                            ...effusionEval.surgicalAlerts.map((a) => `- ${a}`),
                          ])
                        }
                      >
                        📋 판독 복사
                      </GlassButton>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* ================================================================= */}
        {/* 모드 3: 자유 문진 메모 (오프라인 규칙 즉시 분석 + 선택적 온라인 AI) */}
        {/* ================================================================= */}
        {diagMode === "freetext" ? (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-muted">빠른 예시:</span>
              {QUICK_SCENARIO_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    onChangeHistoryText(chip.history);
                    onChangeVitalsText(chip.vitals);
                  }}
                  className="inline-flex min-h-8 items-center rounded-full border border-border/80 bg-background/60 px-2.5 text-[11px] font-medium text-foreground/85 hover:bg-background"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div>
              <label
                htmlFor="cc-history-input"
                className="block text-xs font-semibold text-muted"
              >
                주증상(CC) 및 병력 메모
              </label>
              <textarea
                id="cc-history-input"
                rows={3}
                value={historyText}
                onChange={(e) => onChangeHistoryText(e.target.value)}
                placeholder="예: 8세 미중성화 암컷, 생리 종료 3주 후부터 다음다뇨(PU/PD), 식욕부진, 오늘 아침부터 구토 3회"
                className="mt-1.5 w-full rounded-2xl border border-border bg-background/75 p-3.5 text-base leading-relaxed text-foreground placeholder:text-muted focus:border-accent focus:outline-none sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="vitals-labs-input"
                className="mb-1.5 block text-xs font-semibold text-muted"
              >
                신체검사 · 주요 검사 소견 (선택)
              </label>
              <GlassInput
                id="vitals-labs-input"
                type="text"
                size="lg"
                value={vitalsText}
                onValueChange={onChangeVitalsText}
                clearLabel="소견 지우기"
                placeholder="예: 체온 39.7℃, 심박 150회, 점막 창백, 초음파 자궁 확장"
                className="w-full"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <GlassButton
                size="md"
                material="tinted"
                onClick={handleRunOfflineFreeTextDdx}
                className="bg-accent text-white"
              >
                ⚡ 오프라인 원서 규칙 즉시 분석 (0.01초)
              </GlassButton>
              <GlassButton
                size="md"
                disabled={analyzingAi}
                onClick={handleRunOptionalOnlineAiDdx}
              >
                {analyzingAi
                  ? "⏳ AI 보조 해석 중..."
                  : "🤖 온라인 AI 보조 해석 (선택)"}
              </GlassButton>
            </div>
          </div>
        ) : null}
      </GlassCard>

      {/* =================================================================== */}
      {/* 감별진단(DDx) 알고리즘 결과 & 원클릭 처방 탭 점프 카드              */}
      {/* =================================================================== */}
      {analysis ? (
        <GlassCard className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  analysis.triageUrgency === "immediate_life_threatening"
                    ? "bg-rose-500 text-white"
                    : analysis.triageUrgency === "urgent_stabilization"
                      ? "bg-amber-500 text-white"
                      : "bg-emerald-600 text-white"
                }`}
              >
                {analysis.triageUrgency === "immediate_life_threatening"
                  ? "🚨 초응급 · 즉각 생명 구조 개입"
                  : analysis.triageUrgency === "urgent_stabilization"
                    ? "⚡ 당일 선행 내과 안정화 및 정밀 감별"
                    : "🩺 표준 내·외과 진단 워크업"}
              </span>
              <span className="text-[11px] text-muted">
                {analysis.source === "gemini-4-hydrogen"
                  ? "🤖 Gemini 4 Hydrogen 보조 해석"
                  : "📘 Ettinger 9판 · Tobias 내장 알고리즘"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <GlassButton size="sm" onClick={handleCopyDdxReport}>
                📋 감별진단 노트 복사
              </GlassButton>
              {analysis.triageUrgency === "immediate_life_threatening" ? (
                <GlassButton
                  size="sm"
                  onClick={() => jumpToTab("anesthesia")}
                  className="border border-rose-500/40 text-danger"
                >
                  🚨 1초 응급·발작 보드 →
                </GlassButton>
              ) : null}
            </div>
          </div>

          {/* 한·영 변환된 Problem List */}
          {analysis.englishProblemList.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-foreground">
                🌐 Problem List:
              </span>
              {analysis.englishProblemList.map((prob) => (
                <span
                  key={prob}
                  className="rounded-full border border-border/80 bg-background/70 px-2.5 py-0.5 font-mono text-[11px] text-foreground"
                >
                  {prob}
                </span>
              ))}
            </div>
          ) : null}

          {/* Red Flags 즉시 배제 경고 */}
          {analysis.redFlags.length > 0 ? (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs leading-relaxed text-rose-950 dark:text-rose-200">
              <p className="font-bold">🚨 즉시 확인 · 응급 처치 금기/주의 (Red Flags)</p>
              <ul className="mt-1 space-y-1">
                {analysis.redFlags.map((flag) => (
                  <li key={flag}>• {flag}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* 우선순위 감별진단(DDx) 카드 목록 */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold text-foreground">
              📘 원서 우선순위 감별진단 ({analysis.differentials.length}건)
            </p>
            {analysis.differentials.map((item) => {
              const targetDx = item.linkedPresetDx || item.diagnosisKo;
              const alreadyAdded = patient.selectedDiagnoses.includes(targetDx);
              const linkedJump = jumpActions.find(
                (j) => j.diagnosisKo === item.diagnosisKo,
              );

              return (
                <div
                  key={`${item.diagnosisKo}-${item.diagnosisEn}`}
                  className="rounded-2xl border border-border/70 bg-background/70 p-3.5"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            item.likelihood === "high"
                              ? "bg-accent text-white"
                              : item.likelihood === "rule_out"
                                ? "bg-rose-500/15 text-danger"
                                : "bg-background text-muted"
                          }`}
                        >
                          {item.likelihood === "high"
                            ? "1순위 의심"
                            : item.likelihood === "rule_out"
                              ? "필수 응급 배제"
                              : "중등도 감별"}
                        </span>
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                          {item.priorityBook}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-foreground">
                        {item.diagnosisKo}{" "}
                        <span className="text-xs font-normal text-muted">
                          ({item.diagnosisEn})
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {linkedJump ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (!alreadyAdded) onAddDiagnosis(targetDx);
                            jumpToTab(linkedJump.tabId);
                          }}
                          className="min-h-8 shrink-0 rounded-full bg-accent px-3 text-xs font-semibold text-white shadow-2xs hover:opacity-90"
                        >
                          ⚡ {linkedJump.label} →
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          if (!alreadyAdded) {
                            onAddDiagnosis(targetDx);
                          }
                        }}
                        className={`min-h-8 shrink-0 rounded-full px-3 text-xs font-semibold transition-colors ${
                          alreadyAdded
                            ? "bg-emerald-600 text-white"
                            : "border border-accent bg-accent-soft text-accent hover:bg-accent hover:text-white"
                        }`}
                      >
                        {alreadyAdded ? "✓ 진단 적용됨" : "+ 진단에 적용"}
                      </button>
                    </div>
                  </div>

                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    {item.rationaleKo}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-foreground/85">
                    🔬 <strong>확정·배제 검사:</strong> {item.keyTestsKo}
                  </p>
                </div>
              );
            })}
          </div>

          {/* 1차 진단 워크업 & 탭 2 이동 */}
          <div className="rounded-2xl border border-border/70 bg-background/60 p-3.5 text-xs">
            <p className="font-bold text-foreground">✅ 권장 1차 진단 · 초기 처치 워크업</p>
            <ul className="mt-1 space-y-1 text-muted">
              {analysis.initialWorkupPlan.map((step) => (
                <li key={step}>• {step}</li>
              ))}
            </ul>
            <GlassButton
              size="md"
              material="tinted"
              onClick={onNavigateToTreatment}
              className="mt-3 w-full bg-accent text-white"
            >
              탭 2: 내·외과 처방 · 수액 · 심장 · 보조제 계산기로 이동 →
            </GlassButton>
          </div>
        </GlassCard>
      ) : null}
    </div>
  );
}
