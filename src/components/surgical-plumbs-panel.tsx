"use client";

import { useMemo, useState } from "react";
import type { SyringeCriPresetTarget } from "@/components/emergency-seizure-board";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import {
  calculateBodySurfaceAreaM2,
  calculateInjectionVolume,
  calculateOralTabletPlan,
} from "@/lib/clinical-engine.mjs";
import {
  PLUMBS_DOMAIN_LABELS,
  PLUMBS_FORMULARY_DRUGS,
  TOBIAS_SURGICAL_PROTOCOLS,
  type PlumbsDrugDomain,
} from "@/lib/clinical-protocols";
import type { ClinicalTabId, PatientRiskFlag, Species } from "@/lib/clinical-types";
import { useToast } from "./toast-provider";

export function SurgicalPlumbsPanel({
  species,
  weightKg,
  isWeightValid,
  activeRiskFlags,
  selectedDiagnoses,
  onSwitchTab,
  onJumpToSyringeCri,
}: {
  species: Species;
  weightKg: number;
  isWeightValid: boolean;
  activeRiskFlags: PatientRiskFlag[];
  selectedDiagnoses: string[];
  onSwitchTab: (tab: ClinicalTabId) => void;
  onJumpToSyringeCri: (presetId: SyringeCriPresetTarget) => void;
}) {
  const { showToast } = useToast();

  // 선택된 진단명과 자동 매칭되는 외과 프로토콜 탐색
  const matchedProtocolId = useMemo(() => {
    const joined = selectedDiagnoses.join(" ").toLowerCase();
    if (!joined) return null;
    const hit = TOBIAS_SURGICAL_PROTOCOLS.find((p) =>
      p.diagnosisMatchKeywords.some((kw) => joined.includes(kw)),
    );
    return hit?.id ?? null;
  }, [selectedDiagnoses]);

  const [manualProtocolId, setManualProtocolId] = useState<string>("pyometra");
  const activeProtocolId = matchedProtocolId ?? manualProtocolId;
  const activeProtocol =
    TOBIAS_SURGICAL_PROTOCOLS.find((p) => p.id === activeProtocolId) ??
    TOBIAS_SURGICAL_PROTOCOLS[0];

  // Plumb's 약물 검색 및 도메인 필터 상태
  const [domainFilter, setDomainFilter] = useState<"all" | PlumbsDrugDomain>("all");
  const [drugQuery, setDrugQuery] = useState("");
  const [customStrengths, setCustomStrengths] = useState<Record<string, number>>({});

  const w = isWeightValid ? weightKg : 10;

  const cefazolinProphylaxis = useMemo(() => {
    if (!isWeightValid || !activeProtocol.prophylacticAntibiotic.recommended) {
      return null;
    }
    return calculateInjectionVolume({
      weightKg: w,
      doseMgKg: activeProtocol.prophylacticAntibiotic.doseMgKg,
      concentrationMgMl: 100, // 표준 재구성 1g / 10mL = 100 mg/mL
    });
  }, [isWeightValid, w, activeProtocol]);

  const filteredPlumbs = useMemo(() => {
    const q = drugQuery.trim().toLowerCase();
    return PLUMBS_FORMULARY_DRUGS.filter((drug) => {
      if (domainFilter !== "all" && drug.domain !== domainFilter) return false;
      if (!q) return true;
      return (
        drug.nameKo.toLowerCase().includes(q) ||
        drug.nameEn.toLowerCase().includes(q) ||
        drug.clinicalWarning.toLowerCase().includes(q)
      );
    });
  }, [domainFilter, drugQuery]);

  const bsaM2 = useMemo(
    () =>
      isWeightValid
        ? calculateBodySurfaceAreaM2({ species, weightKg: w })
        : 0.469,
    [isWeightValid, species, w],
  );

  async function handleCopyPlumbsItem(line: string) {
    try {
      await navigator.clipboard.writeText(line);
      showToast("📋 선택한 Plumb's 약물 처방을 클립보드에 복사했습니다.", "success");
    } catch {
      showToast("복사에 실패했습니다.", "error");
    }
  }

  return (
    <div className="space-y-5">
      {/* 1. Tobias (> Fossum) 외과 술전 판단 · 예방적 항생제 · 술기 카드 */}
      <GlassCard className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-foreground">
            🔪 외과 술전 안정화 · 수술 적기 & 예방적 항생제
          </h2>
          <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            {activeProtocol.sourceBook}
          </span>
        </div>

        {activeRiskFlags.includes("shock_dehydration") ||
        activeRiskFlags.includes("renal_disease") ? (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs leading-relaxed text-rose-900 dark:text-rose-200">
            🚨 <strong>[술전 안정화 최우선 — Tobias 원칙]</strong> 쇼크/탈수 또는
            신부전 플래그가 켜져 있습니다. 활동성 동맥 출혈이나 GDV 위감압을 제외하면,
            즉시 마취 유도를 피하고 수액·전해질·혈압을 먼저 교정한 뒤 마취에 진입하세요.
          </div>
        ) : null}

        {/* 외과 질환 선택 칩 */}
        <div className="flex flex-wrap gap-1.5">
          {TOBIAS_SURGICAL_PROTOCOLS.map((proto) => {
            const active = activeProtocol.id === proto.id;
            return (
              <button
                key={proto.id}
                type="button"
                onClick={() => setManualProtocolId(proto.id)}
                className={`min-h-8 rounded-full px-3 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-emerald-600 text-white"
                    : "border border-border bg-background/60 text-foreground/85 hover:bg-background"
                }`}
              >
                {proto.titleKo.split(" (")[0]}
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-border/70 bg-background/70 p-4 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-foreground">
              {activeProtocol.titleKo}
            </p>
            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 dark:text-amber-300">
              ⏱ {activeProtocol.timingVerdict}
            </span>
          </div>

          <div>
            <p className="font-bold text-foreground">① 술전 안정화 핵심 목표</p>
            <ul className="mt-1 space-y-1 text-muted">
              {activeProtocol.stabilizationGoals.map((g) => (
                <li key={g}>• {g}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl bg-accent-soft/65 p-3">
            <p className="font-bold text-accent">② 예방적 항생제 타이밍 & 체중별 용량</p>
            <p className="mt-0.5 font-semibold text-foreground">
              {activeProtocol.prophylacticAntibiotic.drugName}
            </p>
            {cefazolinProphylaxis ? (
              <p className="mt-0.5 font-mono text-sm font-extrabold text-accent">
                세파졸린(100 mg/mL 희석 기준): 1회 {cefazolinProphylaxis.volumeMl} mL (
                {cefazolinProphylaxis.totalMg} mg) 완속 IV
              </p>
            ) : null}
            <p className="mt-0.5 text-[11px] text-foreground/80">
              • {activeProtocol.prophylacticAntibiotic.timingRule}
            </p>
          </div>

          <div>
            <p className="font-bold text-foreground">③ 술중·술후 Tobias 체크포인트</p>
            <ul className="mt-1 space-y-1 text-muted">
              {activeProtocol.surgicalPearls.map((p) => (
                <li key={p}>• {p}</li>
              ))}
            </ul>
          </div>

          {activeProtocol.linkedCriPreset ? (
            <GlassButton
              size="sm"
              onClick={() => onJumpToSyringeCri(activeProtocol.linkedCriPreset!)}
              className="w-full"
            >
              💉 연관 응급 시린지 CRI ({activeProtocol.linkedCriPreset}) 조제 열기 →
            </GlassButton>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <GlassButton size="sm" onClick={() => onSwitchTab("analgesia")}>
            🛡️ 퇴원 진통+위장관보호 →
          </GlassButton>
          <GlassButton size="sm" onClick={() => onSwitchTab("cri")}>
            💧 CRI · 시린지펌프 →
          </GlassButton>
          <GlassButton size="sm" onClick={() => onSwitchTab("transfusion")}>
            🩸 수혈 (Ettinger) →
          </GlassButton>
          <GlassButton
            size="sm"
            material="tinted"
            onClick={() => onSwitchTab("anesthesia")}
            className="bg-accent text-white"
          >
            💉 마취 · 응급 →
          </GlassButton>
        </div>
      </GlassCard>

      {/* 2. Plumb's 7판 다빈도 내·외과 정형 약물 즉시 검색 & 계산기 */}
      <GlassCard className="space-y-4 p-5 sm:p-6">
        <div>
          <span className="rounded-full bg-accent-soft px-3 py-0.5 text-xs font-semibold text-accent">
            Plumb&apos;s 제7판 정형 약전 ({PLUMBS_FORMULARY_DRUGS.length}종 핵심 수록)
          </span>
          <h3 className="mt-1 text-base font-bold text-foreground">
            💊 내·외과 다빈도 항생제 · 면역억제제 · 혈압/지혈 · 해독제 계산기
          </h3>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setDomainFilter("all")}
            className={`min-h-8 rounded-full px-3 text-xs font-semibold ${
              domainFilter === "all"
                ? "bg-accent text-white"
                : "border border-border bg-background/60 text-foreground"
            }`}
          >
            전체
          </button>
          {(Object.keys(PLUMBS_DOMAIN_LABELS) as PlumbsDrugDomain[]).map((dom) => (
            <button
              key={dom}
              type="button"
              onClick={() => setDomainFilter(dom)}
              className={`min-h-8 rounded-full px-3 text-xs font-semibold ${
                domainFilter === dom
                  ? "bg-accent text-white"
                  : "border border-border bg-background/60 text-foreground"
              }`}
            >
              {PLUMBS_DOMAIN_LABELS[dom]}
            </button>
          ))}
        </div>

        <GlassInput
          type="search"
          size="md"
          value={drugQuery}
          onValueChange={setDrugQuery}
          clearLabel="검색어 지우기"
          placeholder="약물·적응증 검색 (예: 바이트릴, 독시사이클린, 소론도, 암로디핀, 트라넥삼산, 활성탄)"
          aria-label="Plumb's 약물 검색"
          className="w-full"
        />

        <div className="max-h-112 space-y-2.5 overflow-y-auto pr-1">
          {filteredPlumbs.map((drug) => {
            const specDose =
              species === "cat" ? drug.catDoseMgKg : drug.dogDoseMgKg;
            const strength =
              customStrengths[drug.id] ?? drug.defaultStrengthMg;
            const flagHit = (drug.contraindicationFlags ?? []).some((f) =>
              activeRiskFlags.includes(f),
            );

            if (!specDose) {
              return (
                <div
                  key={drug.id}
                  className="rounded-2xl border border-rose-500/35 bg-rose-500/5 p-3.5 text-xs"
                >
                  <p className="font-bold text-danger">
                    🚫 {drug.nameKo} — 현재 선택 종({species === "cat" ? "고양이" : "개"}) 투여 금기
                  </p>
                  <p className="mt-1 text-muted">{drug.clinicalWarning}</p>
                </div>
              );
            }

            // 대형견 면역억제 프레드니솔론 BSA 상한(일일 50 mg/m² => q12h 1회 25 mg/m²) 보호
            const isLargeDogImmunoPred =
              drug.id === "prednisolone_immuno" && species === "dog" && w >= 25;
            const bsaCappedTargetMgKg = isLargeDogImmunoPred
              ? Math.min(specDose.target, (bsaM2 * 25) / w)
              : specDose.target;

            const isLiquid = drug.strengthUnit === "mg/mL";
            const injCalc = isLiquid
              ? calculateInjectionVolume({
                  weightKg: w,
                  doseMgKg: bsaCappedTargetMgKg,
                  concentrationMgMl: strength,
                })
              : null;
            const tabCalc = !isLiquid
              ? calculateOralTabletPlan({
                  weightKg: w,
                  targetMgKg: bsaCappedTargetMgKg,
                  minMgKg: Math.min(specDose.min, bsaCappedTargetMgKg),
                  maxMgKg: specDose.max,
                  tabletStrength: strength,
                  allowSplit: drug.allowSplit ?? true,
                  unitName: drug.strengthUnit === "mg/캡슐" ? "캡슐" : "정",
                })
              : null;

            const dispenseHeadline = isLiquid && injCalc
              ? `1회 ${injCalc.volumeMl} mL (${injCalc.totalMg} mg)`
              : tabCalc
                ? `1회 ${tabCalc.exactAmount} mg → ${tabCalc.practicalDispenseText}`
                : "";

            const copySummary = `[Plumb's 처방] ${drug.nameKo} (${strength}${drug.strengthUnit}): ${dispenseHeadline} [${drug.routeAndFreq}]`;

            return (
              <div
                key={drug.id}
                className={`rounded-2xl border p-3.5 text-xs ${
                  flagHit
                    ? "border-rose-500/50 bg-rose-500/10"
                    : "border-border/70 bg-background/70"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      {drug.nameKo}
                    </p>
                    <p className="text-[11px] text-muted">
                      {drug.nameEn} · 권장 {specDose.min}~{specDose.max} mg/kg ·{" "}
                      <strong>{drug.routeAndFreq}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyPlumbsItem(copySummary)}
                    className="min-h-8 rounded-xl border border-border bg-surface px-2.5 text-[11px] font-semibold text-foreground hover:border-accent"
                  >
                    복사
                  </button>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-accent-soft/60 px-3 py-2">
                  <span className="font-mono text-sm font-extrabold text-accent">
                    {dispenseHeadline}
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-muted">규격:</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0.1}
                      step="any"
                      aria-label={`${drug.nameKo} 규격 수정`}
                      value={strength}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v > 0) {
                          setCustomStrengths((prev) => ({
                            ...prev,
                            [drug.id]: v,
                          }));
                        }
                      }}
                      className="min-h-7 w-16 rounded-lg border border-border bg-surface px-1.5 text-right font-mono text-xs font-bold text-foreground"
                    />
                    <span className="text-[11px] text-muted">
                      {drug.strengthUnit}
                    </span>
                  </div>
                </div>

                {isLargeDogImmunoPred ? (
                  <p className="mt-1.5 font-bold text-accent">
                    💡 대형견({w} kg, BSA {bsaM2} m²) 부작용 방지를 위해 일일 50 mg/m²(1회 25 mg/m²) 상한으로 자동 감량 계산되었습니다.
                  </p>
                ) : null}
                <p className="mt-1.5 break-keep text-[11px] leading-relaxed text-muted">
                  {drug.clinicalWarning}
                </p>
              </div>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );
}
