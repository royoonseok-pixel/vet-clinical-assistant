"use client";

import { useEffect, useMemo, useState } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import {
  ANESTHESIA_DRUGS,
  ANESTHESIA_STAGES,
  INTRA_SUBGROUPS,
  type AnesthesiaStage,
  type IntraAnesthesiaSubgroup,
} from "@/lib/bsava-drugs";
import { calculateDrugVolumeRange } from "@/lib/clinical-engine.mjs";
import type { PatientRiskFlag, Species } from "@/lib/clinical-types";
import { BsavaDrugCard } from "./bsava-drug-card";
import { ClinicalTimerCard } from "./clinical-timer-card";
import {
  EmergencySeizureBoard,
  type SyringeCriPresetTarget,
} from "./emergency-seizure-board";
import { useToast } from "./toast-provider";

type AnesthesiaSubView = "emergency_board" | "anesthesia_drugs";

const SUB_VIEW_OPTIONS: readonly { value: AnesthesiaSubView; label: string }[] =
  [
    {
      value: "emergency_board",
      label: "🚨 1초 응급 · 발작 중첩증 액션 보드",
    },
    {
      value: "anesthesia_drugs",
      label: "💉 마취 3단계(전마취 · 마취중 · 역전) 약물 & 타이머",
    },
  ];

export function AnesthesiaTabPanel({
  species,
  weightKg,
  isWeightValid,
  activeRiskFlags,
  selectedDiagnoses,
  selectedConcentrations,
  onChangeConcentration,
  externalJumpTarget,
  onClearExternalJump,
  onSwitchToAnalgesiaTab,
  onJumpToSyringeCri,
  onOpenStockSettings,
}: {
  species: Species;
  weightKg: number;
  isWeightValid: boolean;
  activeRiskFlags: PatientRiskFlag[];
  selectedDiagnoses: string[];
  selectedConcentrations: Record<string, number>;
  onChangeConcentration: (drugId: string, nextConc: number) => void;
  externalJumpTarget: string | null;
  onClearExternalJump: () => void;
  onSwitchToAnalgesiaTab: () => void;
  onJumpToSyringeCri: (presetId: SyringeCriPresetTarget) => void;
  onOpenStockSettings: () => void;
}) {
  const { showToast } = useToast();

  const [subView, setSubView] = useState<AnesthesiaSubView>("emergency_board");
  const [activeStage, setActiveStage] = useState<AnesthesiaStage | "all">(
    "pre",
  );
  const [intraSubFilter, setIntraSubFilter] = useState<
    "all" | IntraAnesthesiaSubgroup
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedDrugId, setHighlightedDrugId] = useState<string | null>(
    null,
  );
  const [prevJumpTarget, setPrevJumpTarget] = useState<string | null>(null);

  // 진통 탭 등에서 길항제(예: Naloxone) 점프 요청이 들어왔을 때 첫 렌더에서 즉시 단계·하이라이트 반영
  if (externalJumpTarget !== prevJumpTarget) {
    setPrevJumpTarget(externalJumpTarget);
    if (externalJumpTarget) {
      const targetDrug = ANESTHESIA_DRUGS.find(
        (d) => d.id === externalJumpTarget,
      );
      if (targetDrug) {
        setSubView("anesthesia_drugs");
        setSearchQuery("");
        setActiveStage(targetDrug.anesthesiaStage ?? "post");
        if (targetDrug.anesthesiaStage === "intra") {
          setIntraSubFilter("all");
        }
        setHighlightedDrugId(targetDrug.id);
      }
    }
  }

  // 외부 점프 시 해당 약물 카드로 부드럽게 스크롤한 뒤 부모 점프 플래그 해제
  useEffect(() => {
    if (!externalJumpTarget) return;
    const targetDrug = ANESTHESIA_DRUGS.find(
      (d) => d.id === externalJumpTarget,
    );

    const scrollTimer = window.setTimeout(() => {
      if (targetDrug) {
        const el = document.getElementById(`bsava-drug-card-${targetDrug.id}`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      onClearExternalJump();
    }, 80);

    return () => {
      window.clearTimeout(scrollTimer);
    };
  }, [externalJumpTarget, onClearExternalJump]);

  // 하이라이트된 약물 카드는 2.4초 뒤 자동으로 강조 해제
  useEffect(() => {
    if (!highlightedDrugId) return;
    const clearTimer = window.setTimeout(() => {
      setHighlightedDrugId(null);
    }, 2400);
    return () => {
      window.clearTimeout(clearTimer);
    };
  }, [highlightedDrugId]);

  function handleInternalJumpToDrug(targetId: string) {
    const targetDrug = ANESTHESIA_DRUGS.find((d) => d.id === targetId);
    if (!targetDrug) return;

    setSearchQuery("");
    setActiveStage(targetDrug.anesthesiaStage ?? "post");
    if (targetDrug.anesthesiaStage === "intra") {
      setIntraSubFilter("all");
    }
    setHighlightedDrugId(targetId);

    window.setTimeout(() => {
      const el = document.getElementById(`bsava-drug-card-${targetId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
  }

  const stageCounts = useMemo(
    () => ({
      pre: ANESTHESIA_DRUGS.filter((d) => d.anesthesiaStage === "pre").length,
      intra: ANESTHESIA_DRUGS.filter((d) => d.anesthesiaStage === "intra")
        .length,
      post: ANESTHESIA_DRUGS.filter((d) => d.anesthesiaStage === "post").length,
    }),
    [],
  );

  const stageTabOptions = useMemo(
    () =>
      ANESTHESIA_STAGES.map((st) => ({
        value: st.id,
        label: `${st.stepBadge}: ${st.label} (${stageCounts[st.id]})`,
      })),
    [stageCounts],
  );

  const visibleDrugs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ANESTHESIA_DRUGS.filter((drug) => {
      // 검색어가 입력된 경우에는 전마취·마취중·마취후 전 단계에서 놓침 없이 검색
      if (!q) {
        if (activeStage !== "all" && drug.anesthesiaStage !== activeStage) {
          return false;
        }
        if (
          activeStage === "intra" &&
          intraSubFilter !== "all" &&
          drug.intraGroup !== intraSubFilter
        ) {
          return false;
        }
      }

      if (!q) return true;
      return (
        drug.name.toLowerCase().includes(q) ||
        drug.drugClass.toLowerCase().includes(q) ||
        (drug.reversesLabel ?? "").toLowerCase().includes(q) ||
        drug.species[species].note.toLowerCase().includes(q)
      );
    });
  }, [activeStage, intraSubFilter, searchQuery, species]);

  const currentStageMeta =
    ANESTHESIA_STAGES.find((s) => s.id === activeStage) ?? null;

  async function handleCopyAnesthesiaSummary() {
    if (!isWeightValid) {
      showToast("올바른 환축 체중(0.1 ~ 120 kg)을 먼저 입력해 주세요.", "warning");
      return;
    }

    const speciesKor = species === "dog" ? "강아지(개)" : "고양이";
    const stageTitle = currentStageMeta
      ? `${currentStageMeta.stepBadge} ${currentStageMeta.label}`
      : "전마취 · 마취중 · 마취후 전체";

    const lines = [
      `[마취 · 응급 주사량 요약 (${stageTitle})] ${speciesKor} · ${weightKg} kg (BSAVA 제3판)`,
      selectedDiagnoses.length > 0
        ? `- 연관 진단: ${selectedDiagnoses.join(", ")}`
        : "",
    ].filter(Boolean);

    visibleDrugs.forEach((drug) => {
      const spec = drug.species[species];
      const conc =
        selectedConcentrations[drug.id] ?? drug.concentrations[0].value;
      const calc = calculateDrugVolumeRange({
        weightKg,
        minMgKg: spec.minMgKg,
        maxMgKg: spec.maxMgKg,
        concentrationMgMl: conc,
      });
      lines.push(
        `- ${drug.name}: ${calc.volumeText} (총량 ${calc.massText}, 농도 ${conc} mg/mL, ${spec.route})`,
      );
    });

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast(
        `📋 '${stageTitle}' 약물 주사량 요약을 클립보드에 복사했습니다.`,
        "success",
      );
    } catch {
      showToast("클립보드 복사에 실패했습니다.", "error");
    }
  }

  return (
    <section
      aria-label="1초 응급·발작 코드 및 3단계 마취 약물 계산기"
      className="space-y-5"
    >
      {/* 최상단 서브 뷰 전환: 1초 응급·발작 보드 vs 마취 3단계 약물 */}
      <div className="max-w-full overflow-x-auto pb-1">
        <GlassTabs
          size="md"
          aria-label="응급 보드 및 마취 약물 뷰 전환"
          value={subView}
          onValueChange={setSubView}
          options={SUB_VIEW_OPTIONS}
          className="min-w-max sm:w-full sm:*:flex-1"
        />
      </div>

      {subView === "emergency_board" ? (
        <EmergencySeizureBoard
          species={species}
          weightKg={weightKg}
          isWeightValid={isWeightValid}
          onJumpToSyringeCri={onJumpToSyringeCri}
          onOpenStockSettings={onOpenStockSettings}
        />
      ) : (
        <>
      {/* 상단 마취 타임라인 3단계 구분 컨트롤 */}
      <GlassCard className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="rounded-full bg-accent-soft px-3 py-0.5 text-xs font-semibold text-accent">
              BSAVA 제3판 마취 타임라인 ({ANESTHESIA_DRUGS.length}종)
            </span>
            <h2 className="mt-1.5 text-lg font-semibold text-foreground">
              💉 마취 단계별 약물 계산기 (전마취 → 마취중 → 마취후)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <GlassButton
              size="sm"
              material={activeStage === "all" ? "tinted" : "clear"}
              onClick={() =>
                setActiveStage((prev) => (prev === "all" ? "pre" : "all"))
              }
              className={
                activeStage === "all" ? "bg-accent text-white" : undefined
              }
            >
              {activeStage === "all"
                ? "✓ 전 단계 펼쳐보는 중"
                : "전체 37종 한눈에 보기"}
            </GlassButton>
            <GlassButton size="sm" onClick={handleCopyAnesthesiaSummary}>
              📋 현재 단계 요약 복사
            </GlassButton>
          </div>
        </div>

        {/* 핵심: ① 전마취 | ② 마취중 | ③ 마취후 Liquid Glass 슬라이딩 렌즈 탭 */}
        <div className="mt-4 max-w-full overflow-x-auto pb-1">
          <GlassTabs
            size="lg"
            aria-label="마취 단계 선택 (전마취, 마취중, 마취후)"
            value={
              activeStage === "all" || searchQuery.trim() ? null : activeStage
            }
            onValueChange={(nextStage) => {
              setSearchQuery("");
              setActiveStage(nextStage);
            }}
            options={stageTabOptions}
            className="min-w-max sm:w-full sm:*:flex-1"
          />
        </div>

        {/* 현재 선택된 단계 임상 가이드 + 검색창 */}
        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <p className="break-keep text-xs leading-relaxed text-muted">
            {searchQuery.trim()
              ? `🔍 '${searchQuery}' 검색 결과: 전마취·마취중·마취후 전체에서 ${visibleDrugs.length}종 일치`
              : currentStageMeta
                ? currentStageMeta.description
                : "전마취(6종) · 마취중(26종) · 마취후(5종) 전체 약물을 한 화면에서 확인하고 있습니다."}
          </p>

          <div className="w-full shrink-0 lg:w-80">
            <GlassInput
              type="search"
              size="md"
              value={searchQuery}
              onValueChange={setSearchQuery}
              clearLabel="검색어 지우기"
              placeholder="마취·응급 검색 (예: 알팍살론, CPR, 만니톨, 역전)"
              aria-label="마취 및 응급 약물 검색"
              className="w-full"
            />
          </div>
        </div>

        {/* '2단계: 마취중' 선택 시에만 나타나는 상황별 빠른 서브 필터 */}
        {activeStage === "intra" && !searchQuery.trim() ? (
          <div className="mt-3.5 max-w-full overflow-x-auto border-t border-border/60 pt-3.5 pb-1">
            <GlassTabs
              size="sm"
              aria-label="마취중 세부 상황 필터"
              value={intraSubFilter}
              onValueChange={setIntraSubFilter}
              options={INTRA_SUBGROUPS.map((sub) => ({
                value: sub.id,
                label: sub.label,
              }))}
            />
          </div>
        ) : null}

        {/* '3단계: 마취후' 선택 시 회복기 안전 체크 배너 */}
        {activeStage === "post" && !searchQuery.trim() ? (
          <div className="mt-3.5 flex flex-col gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/[0.07] p-3.5 text-xs leading-relaxed sm:flex-row sm:items-center sm:justify-between">
            <p className="break-keep text-foreground/90">
              💡 <strong>마취후 각성 · 발관 포인트:</strong> 아티파메졸이나
              날록손 투여 시 기존 진통 효과도 함께 사라질 수 있으므로{" "}
              <strong>[3. 진통 · 국소마취]</strong> 탭에서 술후 진통을 반드시
              유지하세요.
              {activeRiskFlags.includes("brachycephalic")
                ? " (⚠️ 단두종 환축: 연하반사·자발호흡이 완전히 돌아올 때까지 최대한 늦게 발관하세요!)"
                : ""}
            </p>
            <div className="flex shrink-0 flex-wrap gap-1.5">
              <GlassButton size="sm" onClick={onSwitchToAnalgesiaTab}>
                술후 진통제 확인 →
              </GlassButton>
              <GlassButton
                size="sm"
                onClick={() => handleInternalJumpToDrug("dexamethasone-airway")}
              >
                발관 후 기도부종(덱사메타손) →
              </GlassButton>
            </div>
          </div>
        ) : null}
      </GlassCard>

      {/* 약물 카드 그리드 (37종 동시 렌더링 시에도 60fps 유지되도록 CSS 프로스티드 카드 사용) */}
      {visibleDrugs.length === 0 ? (
        <GlassCard className="p-10 text-center text-sm text-muted">
          &lsquo;{searchQuery}&rsquo; 검색어와 일치하는 마취·응급 약물이 없습니다.
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleDrugs.map((drug) => (
            <BsavaDrugCard
              key={drug.id}
              drug={drug}
              species={species}
              weightKg={weightKg}
              isWeightValid={isWeightValid}
              selectedConc={
                selectedConcentrations[drug.id] ??
                drug.concentrations[0].value
              }
              onChangeConc={onChangeConcentration}
              activeRiskFlags={activeRiskFlags}
              highlighted={highlightedDrugId === drug.id}
              onJumpToAntagonist={handleInternalJumpToDrug}
            />
          ))}
        </div>
      )}
        </>
      )}

      {/* 하단 처치 대기 & 다목적 웹 타이머 (발작·칼슘 완속투여·마취 대기 공용) */}
      <ClinicalTimerCard />
    </section>
  );
}
