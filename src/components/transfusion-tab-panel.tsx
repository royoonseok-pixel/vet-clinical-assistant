"use client";

import { useMemo, useState } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import {
  calculateTransfusionPlan,
  type BloodProductType,
} from "@/lib/clinical-engine.mjs";
import type { PatientRiskFlag, Species } from "@/lib/clinical-types";
import { useToast } from "./toast-provider";

const BLOOD_PRODUCTS: readonly {
  id: BloodProductType;
  label: string;
  subLabel: string;
}[] = [
  {
    id: "prbc",
    label: "🩸 농축적혈구 (pRBC)",
    subLabel: "빈혈 교정 1차 선택 (용적 부담 최소)",
  },
  {
    id: "whole_blood",
    label: "🩸 신선/저장 전혈 (Whole Blood)",
    subLabel: "급성 대량 실혈 · 적혈구+혈장 동시 보충",
  },
  {
    id: "ffp",
    label: "🟡 신선동결혈장 (FFP)",
    subLabel: "응고인자 결핍 (살서제·DIC·간부전)",
  },
] as const;

const BLOOD_PRODUCT_TAB_OPTIONS = BLOOD_PRODUCTS.map((prod) => ({
  value: prod.id,
  label: prod.label,
}));

export function TransfusionTabPanel({
  species,
  weightKg,
  isWeightValid,
  activeRiskFlags,
}: {
  species: Species;
  weightKg: number;
  isWeightValid: boolean;
  activeRiskFlags: PatientRiskFlag[];
}) {
  const { showToast } = useToast();

  const [productType, setProductType] = useState<BloodProductType>("prbc");
  const [currentPcv, setCurrentPcv] = useState<string>("12");
  const [targetPcv, setTargetPcv] = useState<string>("25");
  const [donorPcvText, setDonorPcvText] = useState<string>("65");
  const [plasmaDoseMlKg, setPlasmaDoseMlKg] = useState<number>(15);

  const [priorAllergicReaction, setPriorAllergicReaction] =
    useState<boolean>(false);
  const [diphenConc, setDiphenConc] = useState<number>(50);
  const [manualOverloadCaution, setManualOverloadCaution] =
    useState<boolean>(false);

  const hasOverloadRisk =
    manualOverloadCaution ||
    activeRiskFlags.includes("heart_disease") ||
    activeRiskFlags.includes("renal_disease");

  function handleSelectProduct(next: BloodProductType) {
    setProductType(next);
    if (next === "prbc") {
      setDonorPcvText("65");
    } else if (next === "whole_blood") {
      setDonorPcvText(species === "dog" ? "45" : "38");
    }
  }

  const activeProductMeta =
    BLOOD_PRODUCTS.find((p) => p.id === productType) ?? BLOOD_PRODUCTS[0];

  const calculation = useMemo(() => {
    if (!isWeightValid) {
      return { plan: null, error: "환축 체중(0.1 ~ 120 kg)을 먼저 확인해 주세요." };
    }
    try {
      const plan = calculateTransfusionPlan({
        species,
        weightKg,
        productType,
        currentPcv: parseFloat(currentPcv),
        targetPcv: parseFloat(targetPcv),
        donorPcv: parseFloat(donorPcvText),
        plasmaDoseMlKg,
        hasCardiacOrOverloadRisk: hasOverloadRisk,
        hasPriorAllergicHistory: priorAllergicReaction,
        diphenhydramineConcMgMl: diphenConc,
      });
      return { plan, error: null };
    } catch (err) {
      return {
        plan: null,
        error:
          err instanceof Error
            ? err.message
            : "PCV 입력값을 다시 확인해 주세요.",
      };
    }
  }, [
    isWeightValid,
    species,
    weightKg,
    productType,
    currentPcv,
    targetPcv,
    donorPcvText,
    plasmaDoseMlKg,
    hasOverloadRisk,
    priorAllergicReaction,
    diphenConc,
  ]);

  async function handleCopyTransfusionOrder() {
    const plan = calculation.plan;
    if (!plan) return;

    const prodName =
      productType === "prbc"
        ? "농축적혈구(pRBC)"
        : productType === "whole_blood"
          ? "전혈(Whole Blood)"
          : "신선동결혈장(FFP)";

    const lines = [
      `[수혈 오더 시트 — Ettinger 기준] ${species === "dog" ? "개" : "고양이"} · ${weightKg} kg`,
      `- 선택 제제: ${prodName}`,
      productType !== "ffp"
        ? `- PCV 목표: 현재 ${currentPcv}% → 목표 ${targetPcv}% (공혈팩 PCV ${plan.donorPcv}% / 순환혈액량 상수 ${plan.bloodVolumeMlKg} mL/kg)`
        : `- 혈장 용량 기준: ${plasmaDoseMlKg} mL/kg`,
      `- 총 필요 수혈량: 【${plan.totalVolumeMl} mL】${plan.ruleOfThumbVolumeMl ? ` (간편식 교차검증: 약 ${plan.ruleOfThumbVolumeMl} mL)` : ""}`,
      `- [초기 30분 관찰 속도]: 【${plan.initial30MinRateMlHr} mL/hr】 (0.5 mL/kg/hr · 15분 간격 활력징후 체크)`,
      `- [30분 이후 본 유속]: 【${plan.maintenanceRateMlHr} mL/hr】 (${plan.maintenanceRateMlKgHr} mL/kg/hr · 예상 총 소요 약 ${plan.estimatedTotalHours}시간)`,
      plan.premedication.recommended
        ? `- [수혈 20~30분 전 전처치]: Diphenhydramine ${plan.premedication.volumeMl} mL (${plan.premedication.totalMg} mg, 농도 ${diphenConc} mg/mL) IM`
        : "- [전처치]: 루틴 예방적 전처치 생략 (혈액형·교차시험 확인 및 초기 30분 집중 모니터링)",
    ];

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast("📋 수혈 오더 및 속도 프로토콜을 클립보드에 복사했습니다.", "success");
    } catch {
      showToast("클립보드 복사에 실패했습니다.", "error");
    }
  }

  return (
    <section
      aria-label="Ettinger 기준 반려동물 수혈량·속도·전처치 계산기"
      className="space-y-5"
    >
      {/* 상단 혈액 제제 선택 및 종별 혈액형 핵심 경고 */}
      <GlassCard className="p-5 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="rounded-full bg-accent-soft px-3 py-0.5 text-xs font-semibold text-accent">
              Ettinger Textbook of Veterinary Internal Medicine & ACVIM 기준
            </span>
            <h2 className="mt-1.5 text-lg font-semibold text-foreground">
              🩸 수혈 필요량 · 시간대별 주입 속도 · 전처치 통합 프로토콜
            </h2>
          </div>

          {calculation.plan ? (
            <GlassButton size="sm" onClick={handleCopyTransfusionOrder}>
              📋 수혈 오더 시트 복사
            </GlassButton>
          ) : null}
        </div>

        {/* 혈액 제제 3종 Liquid Glass 슬라이딩 렌즈 탭 */}
        <div className="mt-4 max-w-full overflow-x-auto pb-1">
          <GlassTabs
            size="lg"
            aria-label="수혈 혈액 제제 선택"
            value={productType}
            onValueChange={handleSelectProduct}
            options={BLOOD_PRODUCT_TAB_OPTIONS}
            className="min-w-max sm:w-full sm:*:flex-1"
          />
        </div>
        <p className="mt-2 text-xs text-muted">
          선택 제제 적응증: <strong className="text-foreground">{activeProductMeta.subLabel}</strong>
        </p>

        {/* 개 vs 고양이 혈액형 · 교차시험 필수 안전 경고 (Ettinger 핵심!) */}
        {species === "cat" ? (
          <div className="mt-3.5 rounded-2xl border border-rose-500/45 bg-rose-500/10 p-3.5 text-xs leading-relaxed text-rose-900 dark:text-rose-200">
            🚨 <strong>[고양이 수혈 절대 원칙 — Ettinger]:</strong> 고양이는 자연
            발생 동종항체(특히 <strong>B형 묘의 강력한 항-A 항체</strong>)를
            가지고 있어 부적합 혈액 1 mL만 주입되어도 치명적인 급성 용혈 쇼크가
            발생합니다. <strong>생애 첫 수혈이라도 반드시 혈액형(A/B/AB) 검사와
            교차반응검사(Crossmatch)를 시행</strong>하세요!
          </div>
        ) : (
          <div className="mt-3.5 rounded-2xl border border-border/70 bg-background/65 p-3.5 text-xs leading-relaxed text-muted">
            🐕 <strong className="text-foreground">[강아지 적합성 검사 원칙 — Ettinger]:</strong>{" "}
            <strong>DEA 1</strong> 혈액형 확인을 권장하며(DEA 1 음성견에는 음성
            혈액 권장),{" "}
            <strong className="text-foreground">
              첫 수혈 후 4일 이상 지난 재수혈 환축은 감작 항체가 형성되었을 수
              있으므로 반드시 Major/Minor 교차시험(Crossmatch)을 시행
            </strong>
            해야 합니다.
          </div>
        )}
      </GlassCard>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 좌측: PCV / 용량 입력 및 전처치(Premedication) 판단 설정 */}
        <GlassCard className="space-y-5 p-5 sm:p-6 lg:col-span-6">
          {productType !== "ffp" ? (
            <div>
              <h3 className="text-base font-semibold text-foreground">
                1) 환축 PCV 및 공혈 혈액백 PCV 입력
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                Ettinger 공식:{" "}
                <code>
                  체중({weightKg} kg) × 순환혈액량({species === "dog" ? "90" : "60"}{" "}
                  mL/kg) × ((목표 PCV - 현재 PCV) ÷ 공혈백 PCV)
                </code>
              </p>

              <div className="mt-3 grid grid-cols-3 gap-2.5">
                <div>
                  <label
                    htmlFor="curr-pcv"
                    className="block text-xs font-semibold text-muted"
                  >
                    현재 PCV (%)
                  </label>
                  <input
                    id="curr-pcv"
                    type="number"
                    inputMode="decimal"
                    min={3}
                    max={50}
                    step={1}
                    value={currentPcv}
                    onChange={(e) => setCurrentPcv(e.target.value)}
                    className="mt-1 min-h-11 w-full rounded-xl border border-border bg-background/80 px-3 text-center text-base font-bold tabular-nums text-foreground"
                  />
                </div>

                <div>
                  <label
                    htmlFor="target-pcv"
                    className="block text-xs font-semibold text-muted"
                  >
                    목표 PCV (%)
                  </label>
                  <input
                    id="target-pcv"
                    type="number"
                    inputMode="decimal"
                    min={10}
                    max={55}
                    step={1}
                    value={targetPcv}
                    onChange={(e) => setTargetPcv(e.target.value)}
                    className="mt-1 min-h-11 w-full rounded-xl border border-border bg-background/80 px-3 text-center text-base font-bold tabular-nums text-accent"
                  />
                </div>

                <div>
                  <label
                    htmlFor="donor-pcv"
                    className="block text-xs font-semibold text-muted"
                  >
                    공혈팩 PCV (%)
                  </label>
                  <input
                    id="donor-pcv"
                    type="number"
                    inputMode="decimal"
                    min={20}
                    max={85}
                    step={1}
                    value={donorPcvText}
                    onChange={(e) => setDonorPcvText(e.target.value)}
                    className="mt-1 min-h-11 w-full rounded-xl border border-border bg-background/80 px-3 text-center text-base font-bold tabular-nums text-foreground"
                  />
                </div>
              </div>
              <p className="mt-2 text-[11px] text-muted">
                💡 일반적인 공혈팩 PCV 기준값: 농축적혈구(pRBC) 60~70%(기본 65%),
                개 전혈 45%, 고양이 전혈 38% (혈액팩 라벨에 표기된 실제 Hct가
                있으면 수정하세요).
              </p>
            </div>
          ) : (
            <div>
              <h3 className="text-base font-semibold text-foreground">
                1) 신선동결혈장(FFP) 투여 용량 설정
              </h3>
              <div className="mt-3 rounded-2xl border border-border/70 bg-background/60 p-4">
                <label
                  htmlFor="ffp-dose-slider"
                  className="flex justify-between text-xs font-semibold text-foreground"
                >
                  <span>혈장 목표 용량 (Ettinger 권장 10 ~ 20 mL/kg)</span>
                  <span className="font-mono font-bold tabular-nums text-accent">
                    {plasmaDoseMlKg} mL/kg
                  </span>
                </label>
                <input
                  id="ffp-dose-slider"
                  type="range"
                  min={10}
                  max={30}
                  step={1}
                  value={plasmaDoseMlKg}
                  onChange={(e) => setPlasmaDoseMlKg(Number(e.target.value))}
                  className="mt-2 w-full accent-accent"
                />
                <p className="mt-2 break-keep text-[11px] leading-relaxed text-muted">
                  • 응고인자 보충 표준: <strong>10 ~ 20 mL/kg</strong> (37℃ 미온수
                  중탕 해동 후 혈액 필터를 통해 3~4시간 이내 투여)
                  <br />• 주의: 저알부민혈증 단독 교정에는 알부민 0.5 g/dL 상승당
                  약 22.5 mL/kg의 대량 FFP가 필요하므로 용적 과부하에 유의하세요.
                </p>
              </div>
            </div>
          )}

          {/* 순환 과부하(TACO) 고위험 체크 */}
          <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={hasOverloadRisk}
                onChange={(e) => setManualOverloadCaution(e.target.checked)}
                className="mt-0.5 size-4 accent-accent"
              />
              <span className="text-xs leading-relaxed">
                <strong className="text-foreground">
                  심장병 · 신부전 · 만성 중증 빈혈 환축 (TACO 순환 과부하 방어
                  모드)
                </strong>
                <span className="mt-0.5 block break-keep text-muted">
                  체크 시(또는 상단 `심장병`/`신부전` 태그 활성 시) 본 주입 속도를{" "}
                  <strong>2 mL/kg/hr 이하</strong>로 안전하게 제한하고 4시간 초과
                  시 냉장 소분 수혈 가이드를 표시합니다.
                </span>
              </span>
            </label>
          </div>

          {/* 수혈 전처치(Premedication) 판단 섹션 */}
          <div className="space-y-3 rounded-2xl border border-border/80 bg-background/65 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                2) 수혈 전처치 (Premedication) 판단 — Ettinger 근거
              </h3>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-surface/90 p-3 shadow-2xs">
              <input
                type="checkbox"
                checked={priorAllergicReaction}
                onChange={(e) => setPriorAllergicReaction(e.target.checked)}
                className="mt-0.5 size-4 accent-accent"
              />
              <span className="text-xs leading-relaxed">
                <strong className="text-foreground">
                  과거 수혈 시 두드러기·소양감 등 알레르기 반응 병력이 있음 (또는
                  다회 수혈 알레르기 고위험군)
                </strong>
              </span>
            </label>

            {calculation.plan ? (
              calculation.plan.premedication.recommended ? (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-amber-900 dark:text-amber-200">
                      💉 전처치 권장: Diphenhydramine (2 mg/kg IM)
                    </span>
                    <select
                      aria-label="디펜히드라민 농도"
                      value={diphenConc}
                      onChange={(e) => setDiphenConc(Number(e.target.value))}
                      className="rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-semibold text-foreground"
                    >
                      <option value={50}>50 mg/mL (표준)</option>
                      <option value={10}>10 mg/mL</option>
                    </select>
                  </div>
                  <p className="mt-2 text-lg font-bold tabular-nums text-accent">
                    수혈 20~30분 전 근육주사(IM):{" "}
                    {calculation.plan.premedication.volumeMl} mL{" "}
                    <span className="text-xs font-normal text-muted">
                      ({calculation.plan.premedication.totalMg} mg)
                    </span>
                  </p>
                  <p className="mt-1 break-keep text-[11px] text-muted">
                    ※ 급속 정맥(IV) 투여 시 저혈압을 유발할 수 있으므로 IM 경로를
                    권장합니다. 스테로이드 예방 투여는 용혈 방어 효과가 없어
                    권장하지 않습니다.
                  </p>
                </div>
              ) : (
                <p className="break-keep rounded-xl bg-surface/80 p-3 text-xs leading-relaxed text-muted">
                  ✅ <strong>루틴 전처치 생략 권장 (Ettinger & ACVIM):</strong>{" "}
                  {calculation.plan.premedication.timingNote}
                </p>
              )
            ) : null}
          </div>
        </GlassCard>

        {/* 우측: 총 필요 수혈량 · 시간대별 펌프 속도 · 부작용 응급 대응 카드 */}
        <GlassCard className="space-y-4 p-5 sm:p-6 lg:col-span-6">
          <h3 className="text-base font-semibold text-foreground">
            📊 {weightKg} kg {species === "dog" ? "강아지" : "고양이"} 수혈 실행
            프로토콜
          </h3>

          {calculation.error || !calculation.plan ? (
            <div
              role="alert"
              className="rounded-2xl border border-danger/40 bg-rose-500/10 p-4 text-xs font-semibold text-danger"
            >
              ⚠️ {calculation.error}
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* 총 필요 수혈량 */}
              <div className="rounded-2xl bg-accent-soft p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-accent">
                    총 필요 수혈량 (Ettinger 정밀 공식)
                  </span>
                  {calculation.plan.ruleOfThumbVolumeMl !== null ? (
                    <span className="text-[11px] tabular-nums text-accent/80">
                      간편식 참고: 약 {calculation.plan.ruleOfThumbVolumeMl} mL
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums text-accent">
                  {calculation.plan.totalVolumeMl} mL
                </p>
              </div>

              {/* 시간대별 펌프 주입 속도 2단계 */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
                  <span className="text-[11px] font-bold text-amber-800 uppercase dark:text-amber-300">
                    STEP 1 · 처음 15 ~ 30분 (관찰기)
                  </span>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                    {calculation.plan.initial30MinRateMlHr} mL/hr
                  </p>
                  <p className="mt-1 break-keep text-[11px] leading-relaxed text-muted">
                    0.5 mL/kg/hr 저속 시작 (30분간 약{" "}
                    {calculation.plan.initial30MinDeliveredMl} mL 주입) ·
                    체온·심박·호흡·구토·두드러기 15분 간격 체크!
                  </p>
                </div>

                <div className="rounded-2xl border border-border/80 bg-background/70 p-4">
                  <span className="text-[11px] font-bold text-accent uppercase">
                    STEP 2 · 30분 이후 본 주입 속도
                  </span>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-accent">
                    {calculation.plan.maintenanceRateMlHr} mL/hr
                  </p>
                  <p className="mt-1 break-keep text-[11px] leading-relaxed text-muted">
                    {calculation.plan.maintenanceRateMlKgHr} mL/kg/hr · 총 예상
                    소요 약{" "}
                    <strong>{calculation.plan.estimatedTotalHours}시간</strong>
                  </p>
                </div>
              </div>

              {/* 4시간 초과 시 냉장 소분(Aliquot) 수혈 경고 */}
              {calculation.plan.requiresSplitAliquot ? (
                <div className="rounded-2xl border border-rose-500/45 bg-rose-500/10 p-3.5 text-xs leading-relaxed text-rose-900 dark:text-rose-200">
                  🚨 <strong>[실온 4시간 제한 초과 — 무균 소분(Aliquot) 필수!]:</strong>{" "}
                  심장·신장 보호 저속 수혈로 인해 총 소요 시간(
                  {calculation.plan.estimatedTotalHours}시간)이{" "}
                  <strong>세균 증식 안전 한계인 4시간을 초과</strong>합니다.
                  수혈 시작 전 혈액백을 무균적으로 2회분으로 소분하여 첫 절반만
                  먼저 걸고, 나머지는 냉장(1~6℃) 보관 후 이어서 수혈하세요!
                </div>
              ) : null}

              {/* 수혈 라인 금기 및 급성 부작용 응급 대응 용량 */}
              <div className="rounded-2xl border border-border/80 bg-background/65 p-4 text-xs leading-relaxed">
                <p className="font-semibold text-foreground">
                  🚨 수혈 라인 규칙 & 급성 부작용 발생 시 응급 용량 ({weightKg}{" "}
                  kg 기준)
                </p>
                <ul className="mt-2 space-y-1.5 break-keep text-muted">
                  <li>
                    • <strong>전용 필터 & 수액 금기:</strong> 반드시{" "}
                    <strong>170~260 µm 혈액 필터</strong>를 사용하세요.{" "}
                    <strong className="text-danger">
                      하트만/LRS(칼슘 함유 → 라인 내 응고!) 및 포도당 수액(적혈구
                      용혈!)은 동일 라인 연결 절대 금지
                    </strong>
                    이며 오직 <code>0.9% 생리식염수</code>만 함께 연결할 수
                    있습니다.
                  </li>
                  <li>
                    • <strong>급성 용혈 / 아나필락시스 쇼크 시:</strong> 즉시
                    수혈 중단 + <strong>수액 줄까지 새 세트로 교체</strong> +
                    0.9% NS 소생 +{" "}
                    <strong className="text-foreground">
                      Epinephrine (1 mg/mL):{" "}
                      <span className="tabular-nums text-danger">
                        {calculation.plan.emergencyRescue.epinephrine1MgMlVolume}{" "}
                        mL
                      </span>{" "}
                      IV
                    </strong>
                  </li>
                  <li>
                    • <strong>시트르산 중독 (대량 수혈 저칼슘혈증 떨림·저혈압):</strong>{" "}
                    별도 정맥 라인으로{" "}
                    <strong className="text-foreground">
                      10% Calcium Gluconate:{" "}
                      <span className="tabular-nums text-accent">
                        {
                          calculation.plan.emergencyRescue
                            .calciumGluconate10VolumeRangeText
                        }
                      </span>{" "}
                      (10~15분간 완속 IV · ECG 감시 필수)
                    </strong>
                  </li>
                </ul>
              </div>
            </div>
          )}
        </GlassCard>
      </div>
    </section>
  );
}
