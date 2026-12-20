"use client";

import type { BsavaDrugItem } from "@/lib/bsava-drugs";
import {
  calculateDrugVolumeRange,
  MICRO_VOLUME_THRESHOLD_ML,
} from "@/lib/clinical-engine.mjs";
import {
  PATIENT_RISK_FLAGS,
  type PatientRiskFlag,
  type Species,
} from "@/lib/clinical-types";

export function BsavaDrugCard({
  drug,
  species,
  weightKg,
  isWeightValid,
  selectedConc,
  onChangeConc,
  activeRiskFlags,
  highlighted = false,
  onJumpToAntagonist,
}: {
  drug: BsavaDrugItem;
  species: Species;
  weightKg: number;
  isWeightValid: boolean;
  selectedConc: number;
  onChangeConc: (drugId: string, nextConc: number) => void;
  activeRiskFlags: PatientRiskFlag[];
  highlighted?: boolean;
  onJumpToAntagonist?: (antagonistId: string) => void;
}) {
  const specData = drug.species[species];
  const speciesLabel = species === "dog" ? "강아지" : "고양이";

  const matchedCautions = drug.cautionFlags.filter((f) =>
    activeRiskFlags.includes(f),
  );
  const matchedRecommended =
    matchedCautions.length === 0
      ? (drug.recommendedForFlags ?? []).filter((f) =>
          activeRiskFlags.includes(f),
        )
      : [];

  let calcResult: ReturnType<typeof calculateDrugVolumeRange> | null = null;
  if (isWeightValid) {
    try {
      calcResult = calculateDrugVolumeRange({
        weightKg,
        minMgKg: specData.minMgKg,
        maxMgKg: specData.maxMgKg,
        concentrationMgMl: selectedConc,
      });
    } catch {
      calcResult = null;
    }
  }

  const cautionNames = matchedCautions
    .map(
      (id) =>
        PATIENT_RISK_FLAGS.find((meta) => meta.id === id)?.shortLabel ?? id,
    )
    .join(", ");

  const recommendedNames = matchedRecommended
    .map(
      (id) =>
        PATIENT_RISK_FLAGS.find((meta) => meta.id === id)?.shortLabel ?? id,
    )
    .join(", ");

  const isLocalMaxCard = drug.analgesiaGroup === "local";

  return (
    <article
      id={`bsava-drug-card-${drug.id}`}
      className={`flex flex-col rounded-3xl border p-5 transition-all ${
        highlighted
          ? "border-accent bg-accent-soft/40 ring-2 ring-accent shadow-lg"
          : matchedCautions.length > 0
            ? "border-rose-500/45 bg-rose-500/[0.04] shadow-xs"
            : matchedRecommended.length > 0
              ? "border-emerald-500/45 bg-emerald-500/[0.04] shadow-xs"
              : "border-border/80 bg-surface/90 shadow-xs"
      }`}
    >
      {/* 상단 약물명 · 분류 · 투여 경로 */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {matchedCautions.length > 0 ? (
              <span className="inline-flex items-center rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-600 dark:text-rose-300">
                🔴 {cautionNames} 주의/금기
              </span>
            ) : matchedRecommended.length > 0 ? (
              <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                🟢 {recommendedNames} 우선 고려
              </span>
            ) : null}
          </div>
          <h3 className="mt-1 break-keep text-[15px] font-semibold leading-snug text-foreground">
            {drug.name}
          </h3>
          <p className="mt-0.5 text-xs text-muted">{drug.drugClass}</p>
        </div>
        <span className="shrink-0 rounded-full border border-border/80 bg-background/80 px-2.5 py-1 text-[11px] font-semibold text-foreground/85">
          {specData.route}
        </span>
      </div>

      {/* 핵심 주사 부피(mL) 결과 박스 */}
      <div
        className={`mt-3.5 rounded-2xl px-4 py-3 ${
          isLocalMaxCard
            ? "border border-amber-500/35 bg-amber-500/10"
            : "bg-accent-soft/75 dark:bg-accent-soft/50"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-muted">
            {isLocalMaxCard
              ? `🛡️ ${speciesLabel} 절대 누적 안전 상한`
              : `${speciesLabel} (${weightKg} kg) 주사 부피`}
          </span>
          <span className="text-xs font-medium tabular-nums text-muted">
            {calcResult ? `총량 ${calcResult.massText}` : "체중 확인 필요"}
          </span>
        </div>

        <div className="mt-1 flex items-baseline justify-between gap-2">
          <strong
            className={`text-2xl font-bold tracking-tight tabular-nums ${
              isLocalMaxCard
                ? "text-amber-800 dark:text-amber-300"
                : "text-accent"
            }`}
          >
            {calcResult ? calcResult.volumeText : "-- mL"}
          </strong>
        </div>

        {calcResult?.isMicroVolume ? (
          <p className="mt-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
            💉 극소량({MICRO_VOLUME_THRESHOLD_ML} mL 미만) · 인슐린 주사기 또는
            1:10 식염수 희석 투여 권장
          </p>
        ) : null}
      </div>

      {/* 권장 단위 용량 및 바이알 농도 선택 */}
      <div className="mt-3.5 space-y-2 rounded-2xl border border-border/60 bg-background/55 p-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="shrink-0 font-medium text-muted">권장 용량</span>
          <span className="text-right font-semibold tabular-nums text-foreground">
            {specData.doseText}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={`conc-${drug.id}`}
            className="shrink-0 font-medium text-muted"
          >
            바이알 농도
          </label>
          {drug.concentrations.length === 1 ? (
            <span className="text-right font-medium text-foreground">
              {drug.concentrations[0].label}
            </span>
          ) : (
            <select
              id={`conc-${drug.id}`}
              value={selectedConc}
              onChange={(e) =>
                onChangeConc(drug.id, parseFloat(e.target.value))
              }
              className="min-h-8 max-w-[210px] rounded-xl border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
            >
              {drug.concentrations.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* 임상 주의 노트 */}
      <p className="mt-3 flex-1 break-keep text-xs leading-relaxed text-foreground/80">
        {specData.note}
      </p>

      {/* 하단 BSAVA 출처 및 길항제 바로가기 */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-[11px]">
        <span className="text-muted">{drug.bsavaRef}</span>

        {drug.reversesLabel ? (
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
            {drug.reversesLabel}
          </span>
        ) : drug.antagonistId && onJumpToAntagonist ? (
          <button
            type="button"
            onClick={() => onJumpToAntagonist(drug.antagonistId!)}
            className="inline-flex min-h-7 items-center rounded-full bg-accent-soft px-2.5 py-0.5 font-semibold text-accent transition-opacity hover:opacity-85"
          >
            길항제: {drug.antagonistName} →
          </button>
        ) : (
          <span className="text-muted/80">특이 길항제 없음</span>
        )}
      </div>
    </article>
  );
}
