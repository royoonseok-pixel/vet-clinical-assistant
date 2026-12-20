"use client";

import { useMemo, useState } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import {
  ANALGESIA_DRUGS,
  ANALGESIA_GROUPS,
  type AnalgesiaSubgroup,
} from "@/lib/bsava-drugs";
import { calculateDrugVolumeRange } from "@/lib/clinical-engine.mjs";
import type { PatientRiskFlag, Species } from "@/lib/clinical-types";
import { BsavaDrugCard } from "./bsava-drug-card";
import { GiCoprescriptionBuilder } from "./gi-coprescription-builder";
import { useToast } from "./toast-provider";

type AnalgesiaViewMode = "coprescribe_gi" | "injectable_local";

const ANALGESIA_VIEW_OPTIONS: readonly {
  value: AnalgesiaViewMode;
  label: string;
}[] = [
  {
    value: "coprescribe_gi",
    label: "💊 1. 퇴원 진통제 + 위장관 보호·미소프로스톨 동반처방",
  },
  {
    value: "injectable_local",
    label: "💉 2. 주사 진통(오피오이드·NSAIDs) & 국소마취 한계",
  },
];

const ANALGESIA_TAB_OPTIONS = ANALGESIA_GROUPS.map((grp) => ({
  value: grp.id,
  label: grp.label,
}));

export function AnalgesiaTabPanel({
  species,
  weightKg,
  isWeightValid,
  activeRiskFlags,
  selectedDiagnoses,
  selectedConcentrations,
  onChangeConcentration,
  onJumpToPostAnesthesiaAntagonist,
  onOpenStockSettings,
}: {
  species: Species;
  weightKg: number;
  isWeightValid: boolean;
  activeRiskFlags: PatientRiskFlag[];
  selectedDiagnoses: string[];
  selectedConcentrations: Record<string, number>;
  onChangeConcentration: (drugId: string, nextConc: number) => void;
  onJumpToPostAnesthesiaAntagonist: (antagonistId: string) => void;
  onOpenStockSettings: () => void;
}) {
  const { showToast } = useToast();
  const [viewMode, setViewMode] = useState<AnalgesiaViewMode>("coprescribe_gi");
  const [groupFilter, setGroupFilter] = useState<"all" | AnalgesiaSubgroup>(
    "all",
  );
  const [searchQuery, setSearchQuery] = useState("");

  const filteredDrugs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ANALGESIA_DRUGS.filter((drug) => {
      if (groupFilter !== "all" && drug.analgesiaGroup !== groupFilter) {
        return false;
      }
      if (!q) return true;
      return (
        drug.name.toLowerCase().includes(q) ||
        drug.drugClass.toLowerCase().includes(q) ||
        drug.species[species].note.toLowerCase().includes(q)
      );
    });
  }, [groupFilter, searchQuery, species]);

  const activeGroupMeta =
    ANALGESIA_GROUPS.find((g) => g.id === groupFilter) ?? ANALGESIA_GROUPS[0];

  async function handleCopyAnalgesiaSummary() {
    if (!isWeightValid) {
      showToast("올바른 환축 체중(0.1 ~ 120 kg)을 먼저 입력해 주세요.", "warning");
      return;
    }

    const speciesKor = species === "dog" ? "강아지(개)" : "고양이";
    const lines = [
      `[진통 · 국소마취 용량 요약] ${speciesKor} · ${weightKg} kg (BSAVA 제3판 기준)`,
      selectedDiagnoses.length > 0
        ? `- 연관 진단: ${selectedDiagnoses.join(", ")}`
        : "",
    ].filter(Boolean);

    filteredDrugs.forEach((drug) => {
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
      showToast("📋 진통·국소마취 용량 요약을 클립보드에 복사했습니다.", "success");
    } catch {
      showToast("클립보드 복사에 실패했습니다.", "error");
    }
  }

  return (
    <section
      aria-label="내과·외과 공통 진통제, 위장관 보호 동반처방 및 국소마취 계산기"
      className="space-y-4"
    >
      {/* 최상단 서브 모드 전환 */}
      <div className="max-w-full overflow-x-auto pb-1">
        <GlassTabs
          size="md"
          aria-label="진통 모듈 종류 선택"
          value={viewMode}
          onValueChange={setViewMode}
          options={ANALGESIA_VIEW_OPTIONS}
          className="min-w-max sm:w-full sm:*:flex-1"
        />
      </div>

      {viewMode === "coprescribe_gi" ? (
        <GiCoprescriptionBuilder
          species={species}
          weightKg={weightKg}
          isWeightValid={isWeightValid}
          activeRiskFlags={activeRiskFlags}
          onOpenStockSettings={onOpenStockSettings}
        />
      ) : (
        <>
      {/* 상단 필터 및 검색 컨트롤 카드 */}
      <GlassCard className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-accent-soft px-3 py-0.5 text-xs font-semibold text-accent">
                내과 · 외과 공통 통증관리
              </span>
              {selectedDiagnoses.length > 0 ? (
                <span className="text-xs text-muted">
                  연동 진단: <strong>{selectedDiagnoses.join(", ")}</strong>
                </span>
              ) : null}
            </div>
            <h2 className="mt-1.5 text-lg font-semibold text-foreground">
              🛡️ 전신 진통제(오피오이드 · NSAIDs) & 국소마취 안전 한계
            </h2>
            <p className="mt-0.5 break-keep text-xs leading-relaxed text-muted">
              {activeGroupMeta.description}
            </p>
          </div>

          <GlassButton size="sm" onClick={handleCopyAnalgesiaSummary}>
            📋 현재 진통 목록 복사
          </GlassButton>
        </div>

        {/* 서브 카테고리 슬라이딩 렌즈 탭 + Liquid Glass 검색창 */}
        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-full overflow-x-auto pb-1">
            <GlassTabs
              size="md"
              aria-label="진통제 세부 분류"
              value={groupFilter}
              onValueChange={setGroupFilter}
              options={ANALGESIA_TAB_OPTIONS}
            />
          </div>

          <div className="w-full lg:w-76">
            <GlassInput
              type="search"
              size="md"
              value={searchQuery}
              onValueChange={setSearchQuery}
              clearLabel="검색어 지우기"
              placeholder="진통제·적응증 검색 (예: 메타돈, 췌장염, 치과)"
              aria-label="진통제 검색"
              className="w-full"
            />
          </div>
        </div>
      </GlassCard>

      {/* 약물 카드 그리드 (다수 카드 렌더링 60fps 보장을 위해 경량 프로스티드 카드 유지) */}
      {filteredDrugs.length === 0 ? (
        <GlassCard className="p-10 text-center text-sm text-muted">
          &lsquo;{searchQuery}&rsquo; 검색어와 일치하는 진통·국소마취 약물이
          없습니다.
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredDrugs.map((drug) => (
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
              onJumpToAntagonist={onJumpToPostAnesthesiaAntagonist}
            />
          ))}
        </div>
      )}
        </>
      )}
    </section>
  );
}
