"use client";

import { useMemo, useState } from "react";
import type { SyringeCriPresetTarget } from "@/components/emergency-seizure-board";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import { useClinicStock } from "@/lib/clinic-formulary-defaults";
import {
  calculateBicarbonateDeficit,
  calculateDigoxinBsaPlan,
  calculateOmega3SupplementPlan,
  calculateOralTabletPlan,
  calculatePhosphateAndMagnesiumPlan,
  calculatePotassiumSupplementation,
  calculateTorsemideConversion,
  formatClinicalNumber,
  formatRange,
  type Omega3Indication,
} from "@/lib/clinical-engine.mjs";
import type { Species } from "@/lib/clinical-types";
import { useToast } from "./toast-provider";

type InternalSubTab = "cardiology" | "electrolytes" | "supplements";
type DogMmvdStage = "B2" | "C_CHRONIC" | "D_REFRACTORY";

const SUB_TAB_OPTIONS: readonly { value: InternalSubTab; label: string }[] = [
  { value: "cardiology", label: "❤️ 심장내과 (ACVIM · 토르세미드)" },
  { value: "electrolytes", label: "⚡ 수액 전해질 (KCl · 중탄산염)" },
  { value: "supplements", label: "🌿 장기별 보조제 (간·신장·오메가3·B12)" },
];

export function InternalCardiacPanel({
  species,
  weightKg,
  isWeightValid,
  currentFluidRateMlHr,
  onJumpToSyringeCri,
  onOpenStockSettings,
}: {
  species: Species;
  weightKg: number;
  isWeightValid: boolean;
  currentFluidRateMlHr: number;
  onJumpToSyringeCri: (presetId: SyringeCriPresetTarget) => void;
  onOpenStockSettings: () => void;
}) {
  const { showToast } = useToast();
  const stock = useClinicStock();

  const [subTab, setSubTab] = useState<InternalSubTab>("cardiology");

  // 1) 심장내과 상태
  const [dogStage, setDogStage] = useState<DogMmvdStage>("C_CHRONIC");
  const [catHasLvoto, setCatHasLvoto] = useState<boolean>(false);
  const [catHighThrombusRisk, setCatHighThrombusRisk] = useState<boolean>(false);
  const [addSildenafil, setAddSildenafil] = useState<boolean>(false);
  const [hasAtrialFib, setHasAtrialFib] = useState<boolean>(false);
  const [ascitesDiscountPct, setAscitesDiscountPct] = useState<number>(10);
  // 토르세미드 전환기 상태
  const [prevFuroMgPerDose, setPrevFuroMgPerDose] = useState<number>(() =>
    Math.max(5, Math.round(weightKg * 2)),
  );
  const [prevFuroFreq, setPrevFuroFreq] = useState<number>(2);
  const [torDivisor, setTorDivisor] = useState<10 | 12>(10);

  // 2) 수액 전해질(KCl, NaHCO3, KPO4, MgSO4) 상태
  const [serumK, setSerumK] = useState<number>(3.2);
  const [kBagVolume, setKBagVolume] = useState<number>(500);
  const [serumHco3, setSerumHco3] = useState<number>(10);
  const [serumPo4, setSerumPo4] = useState<number>(2.1);
  const [serumMg, setSerumMg] = useState<number>(1.4);

  // 3) 보조제 상태
  const [omegaIndication, setOmegaIndication] =
    useState<Omega3Indication>("cardiac_renal");
  const [catCkdStatus, setCatCkdStatus] = useState<boolean>(false);

  const w = isWeightValid ? weightKg : 10;

  // 심장내과 계산 (Ettinger 9판 Ch. 229, 232, 234)
  const pimoPlan = useMemo(
    () =>
      calculateOralTabletPlan({
        weightKg: w,
        targetMgKg: 0.25,
        minMgKg: 0.2,
        maxMgKg: 0.3,
        tabletStrength: stock.pimobendan_tab ?? 2.5,
      }),
    [w, stock.pimobendan_tab],
  );

  const furoOralPlan = useMemo(
    () =>
      calculateOralTabletPlan({
        weightKg: w,
        targetMgKg: species === "cat" ? 1.25 : 2.0,
        minMgKg: 1.0,
        maxMgKg: species === "cat" ? 2.0 : 3.0,
        tabletStrength: stock.furosemide_tab ?? 40,
      }),
    [w, species, stock.furosemide_tab],
  );

  const benazeprilPlan = useMemo(
    () =>
      calculateOralTabletPlan({
        weightKg: w,
        targetMgKg: 0.35,
        minMgKg: 0.25,
        maxMgKg: 0.5,
        tabletStrength: stock.benazepril_tab ?? 5,
      }),
    [w, stock.benazepril_tab],
  );

  const spironolactonePlan = useMemo(
    () =>
      calculateOralTabletPlan({
        weightKg: w,
        targetMgKg: 2.0,
        minMgKg: 1.5,
        maxMgKg: 2.5,
        tabletStrength: stock.spironolactone_tab ?? 25,
      }),
    [w, stock.spironolactone_tab],
  );

  const sildenafilPlan = useMemo(
    () =>
      calculateOralTabletPlan({
        weightKg: w,
        targetMgKg: 1.5,
        minMgKg: 1.0,
        maxMgKg: 2.0,
        tabletStrength: stock.sildenafil_tab ?? 20,
      }),
    [w, stock.sildenafil_tab],
  );

  const torsemideConv = useMemo(() => {
    if (!isWeightValid || prevFuroMgPerDose <= 0) return null;
    try {
      return calculateTorsemideConversion({
        weightKg: w,
        furosemideMgPerDose: prevFuroMgPerDose,
        furosemideTimesPerDay: prevFuroFreq,
        conversionDivisor: torDivisor,
        torsemideTabletMg: stock.torsemide_tab ?? 2.5,
      });
    } catch {
      return null;
    }
  }, [isWeightValid, w, prevFuroMgPerDose, prevFuroFreq, torDivisor, stock.torsemide_tab]);

  // 전해질 계산
  const kPlan = useMemo(() => {
    if (!isWeightValid) return null;
    try {
      return calculatePotassiumSupplementation({
        weightKg: w,
        serumPotassiumMeqL: serumK,
        bagVolumeMl: kBagVolume,
        currentFluidRateMlHr,
        kclStockMeqMl: stock.kcl_inj ?? 2,
      });
    } catch {
      return null;
    }
  }, [isWeightValid, w, serumK, kBagVolume, currentFluidRateMlHr, stock.kcl_inj]);

  const bicarbPlan = useMemo(() => {
    if (!isWeightValid) return null;
    try {
      return calculateBicarbonateDeficit({
        weightKg: w,
        currentHco3MeqL: serumHco3,
        nahco3StockMeqMl: stock.nahco3_inj ?? 1,
      });
    } catch {
      return null;
    }
  }, [isWeightValid, w, serumHco3, stock.nahco3_inj]);

  const digoxinPlan = useMemo(() => {
    if (!isWeightValid || species !== "dog") return null;
    try {
      return calculateDigoxinBsaPlan({
        weightKg: w,
        ascitesOrObesityDiscountPct: ascitesDiscountPct,
        tabletStrengthMg: stock.digoxin_tab ?? 0.25,
      });
    } catch {
      return null;
    }
  }, [isWeightValid, species, w, ascitesDiscountPct, stock.digoxin_tab]);

  const po4MgPlan = useMemo(() => {
    if (!isWeightValid) return null;
    try {
      return calculatePhosphateAndMagnesiumPlan({
        weightKg: w,
        serumPhosphateMgDl: serumPo4,
        serumMagnesiumMgDl: serumMg,
      });
    } catch {
      return null;
    }
  }, [isWeightValid, w, serumPo4, serumMg]);

  // 내과 보조제 계산 (SAMe 장용정 분할 금지, UDCA, 오메가-3, 코발라민 B12, RER)
  const samePlan = useMemo(
    () =>
      calculateOralTabletPlan({
        weightKg: w,
        targetMgKg: 20,
        minMgKg: 17,
        maxMgKg: 25,
        tabletStrength: stock.same_tab ?? 90,
        allowSplit: false,
      }),
    [w, stock.same_tab],
  );

  const udcaPlan = useMemo(
    () =>
      calculateOralTabletPlan({
        weightKg: w,
        targetMgKg: 12.5,
        minMgKg: 10,
        maxMgKg: 15,
        tabletStrength: stock.udca_tab ?? 100,
      }),
    [w, stock.udca_tab],
  );

  const omegaPlan = useMemo(
    () =>
      calculateOmega3SupplementPlan({
        species,
        weightKg: w,
        indication: omegaIndication,
        capsuleEpaDhaMg: stock.omega3_epa_dha_cap ?? 300,
      }),
    [species, w, omegaIndication, stock.omega3_epa_dha_cap],
  );

  // Texas A&M GI Lab 코발라민(비타민 B12) 체중별 주 1회 SC & 일일 경구 용량
  const cobalaminWeeklyMcg =
    species === "cat" || w < 5
      ? 250
      : w < 10
        ? 400
        : w < 20
          ? 600
          : w < 30
            ? 800
            : w < 40
              ? 1000
              : 1200;
  const cobalaminDailyOralMcg = species === "cat" || w < 10 ? 250 : w < 25 ? 500 : 1000;
  const cobalaminScMl =
    Math.round((cobalaminWeeklyMcg / (stock.cobalamin_inj ?? 1000)) * 100) / 100;

  // RER (70 * kg^0.75) 고양이 지방간·급성 췌장염 피딩튜브 단계별 급여량
  const rerKcal = Math.round(70 * Math.pow(w, 0.75));

  async function handleCopyCardiacPrescription() {
    const speciesKor = species === "dog" ? "강아지(개)" : "고양이";
    const lines = [`[❤️ 심장내과 처방 오더] ${speciesKor} · ${w} kg (Ettinger 9판)`];
    if (species === "cat") {
      lines.push(
        `- 푸로세미드(${stock.furosemide_tab ?? 40}mg 정) 보수적 1~2 mg/kg PO q12h: 1회 ${furoOralPlan.exactAmount} mg [${furoOralPlan.practicalDispenseText}]`,
        `- 항혈전(LA 확장/ATE 예방): 클로피도그렐 18.75 mg/cat PO q24h (75mg 정의 1/4정 · 공캡슐 급여 권장)${catHighThrombusRisk ? " + 리바록사반 2.5 mg/cat PO q24h 병용" : ""}`,
        catHasLvoto
          ? "- [유출로 폐색(SAM/DLVOTO) 체크됨]: 피모벤단 투여 주의/제외"
          : `- (수축기능 저하 동반 시) 피모벤단(${stock.pimobendan_tab ?? 2.5}mg) 1회 ${pimoPlan.exactAmount} mg [${pimoPlan.practicalDispenseText}] q12h 식전 1시간`,
      );
    } else if (dogStage === "B2") {
      lines.push(
        `- [ACVIM Stage B2] 피모벤단(${stock.pimobendan_tab ?? 2.5}mg) 0.25~0.3 mg/kg PO q12h(식전 1시간): 1회 ${pimoPlan.exactAmount} mg → [${pimoPlan.practicalDispenseText}]`,
      );
    } else if (dogStage === "C_CHRONIC") {
      lines.push(
        `- [ACVIM 만성 Stage C 표준 4제]`,
        `  1) 푸로세미드(${stock.furosemide_tab ?? 40}mg) 2 mg/kg PO q12h: 1회 ${furoOralPlan.exactAmount} mg → [${furoOralPlan.practicalDispenseText}]`,
        `  2) 피모벤단(${stock.pimobendan_tab ?? 2.5}mg) 0.25 mg/kg PO q12h(식전 1시간): 1회 ${pimoPlan.exactAmount} mg → [${pimoPlan.practicalDispenseText}]`,
        `  3) 베나제프릴(${stock.benazepril_tab ?? 5}mg) 0.25~0.5 mg/kg PO q12~24h: 1회 ${benazeprilPlan.exactAmount} mg → [${benazeprilPlan.practicalDispenseText}]`,
        `  4) 스피로노락톤(${stock.spironolactone_tab ?? 25}mg) 2 mg/kg PO q24h: 1회 ${spironolactonePlan.exactAmount} mg → [${spironolactonePlan.practicalDispenseText}]`,
      );
    } else if (torsemideConv) {
      lines.push(
        `- [ACVIM 난치성 Stage D 토르세미드 전환] (기존 푸로세미드 ${torsemideConv.totalDailyFurosemideMg} mg/day 완전 중단!)`,
        `  1) 토르세미드(${stock.torsemide_tab ?? 2.5}mg · 1/${torDivisor} 전환): 일일 ${torsemideConv.targetDailyTorsemideMg} mg → q12h 분복 시 1회 ${torsemideConv.q12hSplitDoseMg} mg [${torsemideConv.q12hTabletText}]`,
        `  2) 피모벤단 + 베나제프릴 + 스피로노락톤 유지 (3~5일 후 신수치·전해질·혈압 필수 재검)`,
      );
    }
    if (addSildenafil) {
      lines.push(
        `- [폐고혈압 동반] 실데나필(${stock.sildenafil_tab ?? 20}mg) 1~2 mg/kg PO q8~12h: 1회 ${sildenafilPlan.exactAmount} mg → [${sildenafilPlan.practicalDispenseText}]`,
      );
    }

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast("📋 심장내과 처방 오더를 클립보드에 복사했습니다.", "success");
    } catch {
      showToast("복사에 실패했습니다.", "error");
    }
  }

  return (
    <GlassCard className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="rounded-full bg-accent-soft px-3 py-0.5 text-xs font-semibold text-accent">
            Ettinger 내과학 제9판 실전 모듈
          </span>
          <h3 className="mt-1 text-base font-bold text-foreground">
            🩺 내과 심장 · 수액 전해질(Kmax) · 장기별 핵심 보조제 워크벤치
          </h3>
        </div>
        <GlassButton size="sm" onClick={onOpenStockSettings}>
          ⚙️ 원내 정제·오메가3 규격 수정
        </GlassButton>
      </div>

      <div className="max-w-full overflow-x-auto pb-1">
        <GlassTabs
          size="md"
          aria-label="내과 세부 모듈 선택"
          value={subTab}
          onValueChange={setSubTab}
          options={SUB_TAB_OPTIONS}
        />
      </div>

      {/* =================================================================== */}
      {/* 1. 심장내과 ACVIM 스테이지 & 토르세미드 전환 · 고양이 HCM/ATE       */}
      {/* =================================================================== */}
      {subTab === "cardiology" ? (
        <div className="space-y-4">
          {/* 급성 폐수종 입원 시 원클릭 CRI 점프 바 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs">
            <span className="font-semibold text-rose-950 dark:text-rose-200">
              🚨 급성 폐수종 입원 중인가요? (일반 IV 수액 금기 · 시린지 CRI 바로가기)
            </span>
            <div className="flex flex-wrap gap-1.5">
              <GlassButton
                size="sm"
                onClick={() => onJumpToSyringeCri("FUROSEMIDE_CRI")}
              >
                라식스 CRI →
              </GlassButton>
              <GlassButton
                size="sm"
                onClick={() => onJumpToSyringeCri("DOBUTAMINE")}
              >
                도부타민 CRI →
              </GlassButton>
              <GlassButton
                size="sm"
                onClick={() => onJumpToSyringeCri("NITROPRUSSIDE")}
              >
                니트로프루시드 CRI →
              </GlassButton>
            </div>
          </div>

          {species === "dog" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "B2", label: "Stage B2 (무증상 심비대 · 피모벤단 시작)" },
                    { id: "C_CHRONIC", label: "Stage C (만성 심부전 표준 4제)" },
                    { id: "D_REFRACTORY", label: "Stage D (난치성 · 토르세미드 1/10 전환)" },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setDogStage(st.id)}
                    className={`min-h-9 rounded-full px-3 text-xs font-semibold ${
                      dogStage === st.id
                        ? "bg-accent text-white"
                        : "border border-border bg-background/60 text-foreground"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {dogStage === "D_REFRACTORY" ? (
                <div className="space-y-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
                  <p className="text-xs font-bold text-foreground">
                    🔄 푸로세미드 → 토르세미드 전환 계산기 (Ettinger 9판 Box 229.1)
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-muted">
                        현재 1회 푸로세미드(mg)
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={1}
                        step="any"
                        value={prevFuroMgPerDose}
                        onChange={(e) =>
                          setPrevFuroMgPerDose(Number(e.target.value) || 0)
                        }
                        className="mt-1 min-h-9 w-full rounded-xl border border-border bg-surface px-2.5 text-sm font-bold text-foreground"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-muted">
                        일일 복용 횟수
                      </label>
                      <select
                        value={prevFuroFreq}
                        onChange={(e) => setPrevFuroFreq(Number(e.target.value))}
                        className="mt-1 min-h-9 w-full rounded-xl border border-border bg-surface px-2 text-xs font-semibold text-foreground"
                      >
                        <option value={2}>하루 2회 (q12h)</option>
                        <option value={3}>하루 3회 (q8h)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-muted">
                        전환 비율
                      </label>
                      <select
                        value={torDivisor}
                        onChange={(e) =>
                          setTorDivisor(Number(e.target.value) as 10 | 12)
                        }
                        className="mt-1 min-h-9 w-full rounded-xl border border-border bg-surface px-2 text-xs font-semibold text-foreground"
                      >
                        <option value={10}>1/10 (Ettinger 표준)</option>
                        <option value={12}>1/12 (신장 주의 보수적)</option>
                      </select>
                    </div>
                  </div>

                  {torsemideConv ? (
                    <div className="rounded-xl bg-surface/90 p-3 text-xs leading-relaxed">
                      <p className="font-bold text-foreground">
                        기존 일일 푸로세미드 {torsemideConv.totalDailyFurosemideMg} mg (
                        {torsemideConv.dailyFurosemideMgKg} mg/kg/day) 중단 →{" "}
                        <span className="text-accent">
                          토르세미드 일일 총 {torsemideConv.targetDailyTorsemideMg} mg (
                          {torsemideConv.dailyTorsemideMgKg} mg/kg/day)
                        </span>
                      </p>
                      <p className="mt-1 text-muted">
                        • <strong>q12h(하루 2회 분할 권장)</strong>: 1회{" "}
                        <strong>{torsemideConv.q12hSplitDoseMg} mg</strong> [
                        {torsemideConv.q12hTabletText}]
                        <br />• <strong>q24h(하루 1회)</strong>: 1회{" "}
                        <strong>{torsemideConv.q24hOnceDailyMg} mg</strong> [
                        {torsemideConv.q24hTabletText}]
                      </p>
                      {torsemideConv.exceedsMaxRecommended ? (
                        <p className="mt-1 font-bold text-danger">
                          ⚠️ 일일 0.6 mg/kg 상한을 초과합니다! 질소혈증·저칼륨 위험이 높으므로 0.2~0.3 mg/kg/day 수준에서 시작 후 증량을 권장합니다.
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="space-y-2 text-xs">
                <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
                  <strong>피모벤단 ({stock.pimobendan_tab ?? 2.5}mg 정 · 식전 1시간 q12h)</strong>:{" "}
                  1회 <span className="font-mono font-bold text-accent">{pimoPlan.exactAmount} mg</span>{" "}
                  → {pimoPlan.practicalDispenseText}
                </div>
                {dogStage !== "B2" ? (
                  <>
                    {dogStage === "C_CHRONIC" ? (
                      <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
                        <strong>푸로세미드 ({stock.furosemide_tab ?? 40}mg 정 · 1~2 mg/kg q12h)</strong>:{" "}
                        1회 <span className="font-mono font-bold text-accent">{furoOralPlan.exactAmount} mg</span>{" "}
                        → {furoOralPlan.practicalDispenseText} (안정 후 최소 유효 용량으로 감량)
                      </div>
                    ) : null}
                    <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
                      <strong>베나제프릴 ({stock.benazepril_tab ?? 5}mg 정 · 0.25~0.5 mg/kg q12~24h)</strong>:{" "}
                      1회 <span className="font-mono font-bold text-foreground">{benazeprilPlan.exactAmount} mg</span>{" "}
                      → {benazeprilPlan.practicalDispenseText}
                    </div>
                    <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
                      <strong>스피로노락톤 ({stock.spironolactone_tab ?? 25}mg 정 · 항알도스테론 2 mg/kg q24h)</strong>:{" "}
                      1회 <span className="font-mono font-bold text-foreground">{spironolactonePlan.exactAmount} mg</span>{" "}
                      → {spironolactonePlan.practicalDispenseText}
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          ) : (
            /* 고양이 심근병증(HCM / RCM) & 혈전색전증(ATE) 전용 안전 뷰 */
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-2">
                <label className="flex items-center gap-1.5 rounded-xl border border-border bg-background/60 px-3 py-2 font-semibold text-foreground">
                  <input
                    type="checkbox"
                    checked={catHasLvoto}
                    onChange={(e) => setCatHasLvoto(e.target.checked)}
                  />
                  <span>⚠️ 좌심실 유출로 폐색(SAM / DLVOTO) 있음 (피모벤단 주의)</span>
                </label>
                <label className="flex items-center gap-1.5 rounded-xl border border-border bg-background/60 px-3 py-2 font-semibold text-foreground">
                  <input
                    type="checkbox"
                    checked={catHighThrombusRisk}
                    onChange={(e) => setCatHighThrombusRisk(e.target.checked)}
                  />
                  <span>🩸 심한 LA 확장 / 자발성 에코(SEC) / ATE 병력 (이중 항혈전)</span>
                </label>
              </div>

              <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
                <strong>고양이 보수적 푸로세미드 (1~2 mg/kg PO q12~24h)</strong>: 1회{" "}
                <span className="font-mono font-bold text-accent">
                  {furoOralPlan.exactAmount} mg
                </span>{" "}
                → {furoOralPlan.practicalDispenseText} (고양이는 과이뇨 시 급성 질소혈증이 쉽게 오므로 수면 호흡수 &lt; 30회/분 달성 시 최소량 유지!)
              </div>

              <div className="rounded-2xl border border-rose-500/35 bg-rose-500/5 p-3">
                <strong>고양이 혈전색전증(ATE) 예방 표준 (FATCAT / SUPERCAT)</strong>:
                <br />• <strong>클로피도그렐 18.75 mg/cat PO q24h</strong> ({stock.clopidogrel_tab ?? 75}mg 정의 <strong>정확히 1/4정</strong> 고정 · 심한 쓴맛 침흘림 방지 위해 공캡슐 급여)
                {catHighThrombusRisk ? (
                  <>
                    <br />• <strong>+ 리바록사반(자렐토) 2.5 mg/cat PO q24h</strong> (10mg 정의 1/4정 병용 Dual Therapy)
                  </>
                ) : null}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <input
                type="checkbox"
                checked={addSildenafil}
                onChange={(e) => setAddSildenafil(e.target.checked)}
              />
              <span>
                폐고혈압(PH) 동반 실데나필 추가 (1회 {sildenafilPlan.exactAmount} mg →{" "}
                {sildenafilPlan.practicalDispenseText} q8~12h)
              </span>
            </label>
            <GlassButton
              size="sm"
              material="tinted"
              onClick={handleCopyCardiacPrescription}
              className="bg-accent text-white"
            >
              📋 심장 처방 복사
            </GlassButton>
          </div>

          {/* 개 심방세동(AF) 디곡신 BSA·복수 차감 안전 계산기 & 심신증후군 가이드 */}
          {species === "dog" ? (
            <div className="rounded-2xl border border-border/70 bg-background/60 p-3.5 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 font-bold text-foreground">
                  <input
                    type="checkbox"
                    checked={hasAtrialFib}
                    onChange={(e) => setHasAtrialFib(e.target.checked)}
                  />
                  <span>
                    💓 심방세동(AF) 동반: 딜티아젬 + 디곡신(BSA 0.22 mg/m² · 0.25mg 상한) 계산
                  </span>
                </label>
                {hasAtrialFib ? (
                  <select
                    value={ascitesDiscountPct}
                    onChange={(e) => setAscitesDiscountPct(Number(e.target.value))}
                    className="min-h-8 rounded-lg border border-border bg-surface px-2 text-xs font-semibold text-foreground"
                  >
                    <option value={0}>복수 없음 (0% 차감)</option>
                    <option value={10}>경~중등도 복수 (-10% 차감)</option>
                    <option value={15}>심한 복수/비만 (-15% 차감)</option>
                  </select>
                ) : null}
              </div>

              {hasAtrialFib && digoxinPlan ? (
                <div className="rounded-xl bg-surface/85 p-3 space-y-1">
                  <p className="font-semibold text-foreground">
                    • 제지방 체중 {digoxinPlan.leanWeightKg} kg (BSA {digoxinPlan.bsaM2} m²) →{" "}
                    <strong className="text-accent">
                      디곡신({stock.digoxin_tab ?? 0.25}mg 정) 1회 {digoxinPlan.recommendedDoseMg} mg PO q12h [{digoxinPlan.practicalDispenseText}]
                    </strong>
                    {digoxinPlan.cappedByCeiling ? " (⚠️ 대형견 0.25mg 상한 캡 적용됨)" : ""}
                  </p>
                  <p className="text-foreground">
                    • <strong>+ 딜티아젬 병용 (Dual Rate Control)</strong>: 일반정 0.5~1.5 mg/kg (1회{" "}
                    <strong>{formatRange(w * 0.5, w * 1.5, "mg")}</strong>) PO q8h
                  </p>
                  <p className="text-[11px] text-muted">💡 {digoxinPlan.monitoringNote}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="rounded-2xl border border-border/60 bg-background/50 p-3 text-[11px] leading-relaxed text-muted">
            🩺 <strong>[심신증후군 Cardiorenal 관리 — Ettinger Ch. 223]</strong> 이뇨제 개시·증량 후 경도의 Cre 상승(예: &lt;30% 상승)이 있더라도 호흡수가 안정적이고 식욕·활력이 정상이면 성급히 수액을 틀지 말고 최소 유효 이뇨 용량을 찾으세요. 구토·무기력·심한 질소혈증 발생 시 이뇨제 25~50% 감량 및 K+·Mg2+·혈압을 먼저 확인합니다.
          </div>
        </div>
      ) : null}

      {/* =================================================================== */}
      {/* 2. 입원 수액 염화칼륨(KCl + Kmax 잠금) & 중탄산나트륨(NaHCO3)       */}
      {/* =================================================================== */}
      {subTab === "electrolytes" ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
            <p className="text-xs font-bold text-foreground">
              ⚡ 수액백 KCl 첨가량 & Kmax(0.5 mEq/kg/hr) 심정지 방어 계산기 (현재 수액 속도{" "}
              <span className="text-accent">{currentFluidRateMlHr} mL/hr</span> 자동 연동)
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-semibold text-muted">
                  환축 혈청 칼륨 K+ (mEq/L)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min={1.0}
                  max={10.0}
                  step={0.1}
                  value={serumK}
                  onChange={(e) => setSerumK(Number(e.target.value) || 3.5)}
                  className="mt-1 min-h-10 w-full rounded-xl border border-border bg-surface px-3 font-mono text-base font-bold text-foreground sm:text-sm"
                />
              </div>
              <div>
                <span className="block text-[11px] font-semibold text-muted">
                  첨가할 수액백 크기 (원액 {stock.kcl_inj ?? 2} mEq/mL 기준)
                </span>
                <div className="mt-1 flex gap-2">
                  {[500, 1000].map((vol) => (
                    <button
                      key={vol}
                      type="button"
                      onClick={() => setKBagVolume(vol)}
                      className={`min-h-10 flex-1 rounded-xl text-xs font-semibold ${
                        kBagVolume === vol
                          ? "bg-accent text-white"
                          : "border border-border bg-surface text-foreground"
                      }`}
                    >
                      {vol} mL 백
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {kPlan ? (
              <div className="mt-3 space-y-2">
                <div className="rounded-xl bg-accent-soft/75 p-3.5">
                  <p className="text-xs font-semibold text-accent">
                    {kPlan.tierLabel}
                  </p>
                  <p className="mt-1 font-mono text-xl font-extrabold tabular-nums text-foreground">
                    {kPlan.bagVolumeMl} mL 수액백에 KCl{" "}
                    <span className="text-accent">{kPlan.kclMlToAddToBag} mL</span>{" "}
                    ({kPlan.meqToAddToBag} mEq) 주입 후 반드시 위아래로 충분히 흔들어 혼합!
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    현재 수액 속도({currentFluidRateMlHr} mL/hr) 시 칼륨 주입 속도:{" "}
                    <strong>
                      {kPlan.deliveredMeqKgHr} / {kPlan.kmaxLimitMeqKgHr} mEq/kg/hr
                    </strong>
                  </p>
                </div>

                {kPlan.exceedsKmax ? (
                  <div className="rounded-xl border border-rose-500 bg-rose-500/15 p-3.5 text-xs font-bold text-danger">
                    🚨 [심정지 위험 경보 — Kmax 0.5 mEq/kg/hr 초과!] 현재 수액 속도({currentFluidRateMlHr} mL/hr)로 이 백을 틀면 치명적 부정맥이 발생합니다. 이 수액백의 최대 안전 속도는{" "}
                    <span className="underline">
                      {kPlan.maxSafeFluidRateMlHr} mL/hr 이하
                    </span>
                    입니다!
                  </div>
                ) : null}

                {kPlan.refractoryMgNote ? (
                  <p className="text-[11px] text-muted">💡 {kPlan.refractoryMgNote}</p>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* 중탄산나트륨 반량 완속 교정 */}
          <div className="rounded-2xl border border-border/70 bg-background/60 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-foreground">
                🧪 중증 대사성 산증(HCO3- &lt; 12) 중탄산나트륨 반량(1/2) 6시간 교정
              </p>
              <div className="flex items-center gap-1.5">
                <span className="text-muted">현재 HCO3-:</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={2}
                  max={28}
                  step={0.5}
                  value={serumHco3}
                  onChange={(e) => setSerumHco3(Number(e.target.value) || 12)}
                  className="min-h-8 w-20 rounded-lg border border-border bg-surface px-2 text-right font-mono font-bold text-foreground"
                />
                <span className="text-muted">mEq/L</span>
              </div>
            </div>
            {bicarbPlan ? (
              <p className="mt-2 leading-relaxed text-muted">
                {bicarbPlan.indicated ? (
                  <>
                    총 결손량 {bicarbPlan.totalDeficitMeq} mEq 중{" "}
                    <strong className="text-accent">
                      초기 6시간 반량: {bicarbPlan.first6HrHalfDoseMeq} mEq = 8.4% 비본{" "}
                      {bicarbPlan.first6HrVolumeMl} mL (시간당 {bicarbPlan.hourlyRateMlHr} mL/hr)
                    </strong>{" "}
                    — {bicarbPlan.guidance}
                  </>
                ) : (
                  bicarbPlan.guidance
                )}
              </p>
            ) : null}
          </div>

          {/* DKA · 재급식 증후군 저인산혈증(KPO4) & 불응성 저칼륨 동반 저마그네슘혈증(MgSO4) */}
          <div className="rounded-2xl border border-border/70 bg-background/60 p-4 text-xs space-y-2.5">
            <p className="font-bold text-foreground">
              🧬 DKA·재급식 용혈 방지 인산염(KPO4) & 부정맥·불응성 저칼륨 마그네슘(MgSO4)
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2">
                <span className="font-semibold text-muted">혈청 인(PO4, mg/dL)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0.3}
                  max={15}
                  step={0.1}
                  value={serumPo4}
                  onChange={(e) => setSerumPo4(Number(e.target.value) || 2.5)}
                  className="min-h-7 w-20 rounded-lg border border-border bg-background px-2 text-right font-mono font-bold text-foreground"
                />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2">
                <span className="font-semibold text-muted">혈청 Mg2+ (mg/dL)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0.3}
                  max={6}
                  step={0.1}
                  value={serumMg}
                  onChange={(e) => setSerumMg(Number(e.target.value) || 1.8)}
                  className="min-h-7 w-20 rounded-lg border border-border bg-background px-2 text-right font-mono font-bold text-foreground"
                />
              </div>
            </div>

            {po4MgPlan ? (
              <div className="space-y-1.5 leading-relaxed">
                <p className="text-foreground">
                  • <strong>{po4MgPlan.phosphate.statusLabel}</strong>
                  {po4MgPlan.phosphate.indicated ? (
                    <>
                      {" "}
                      → KPO4(3 mmol P + 4.4 mEq K/mL 기준) 시간당{" "}
                      <strong className="text-accent">
                        {po4MgPlan.phosphate.hourlyKpo4Ml} mL/hr (24시간 총{" "}
                        {po4MgPlan.phosphate.total24hKpo4Ml} mL)
                      </strong>{" "}
                      [KPO4 자체 칼륨 기여: {po4MgPlan.phosphate.potassiumContributedMeqKgHr} mEq/kg/hr]
                    </>
                  ) : null}
                </p>
                {po4MgPlan.phosphate.indicated ? (
                  <p className="text-[11px] font-semibold text-danger">
                    ⚠️ {po4MgPlan.phosphate.calciumFreeFluidWarning}
                  </p>
                ) : null}
                <p className="text-foreground">
                  • <strong>{po4MgPlan.magnesium.statusLabel}</strong>
                  {po4MgPlan.magnesium.indicated ? (
                    <>
                      {" "}
                      → 50% MgSO4(4 mEq/mL 기준) 일일 총{" "}
                      <strong className="text-accent">
                        {po4MgPlan.magnesium.dailyMgso4Ml} mL ({po4MgPlan.magnesium.dailyTotalMeq} mEq/day)
                      </strong>{" "}
                      ({po4MgPlan.magnesium.compatibilityNote})
                    </>
                  ) : null}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* =================================================================== */}
      {/* 3. 내과 장기별 보조제 (간 SAMe/UDCA · 신장 인결합제 · 오메가3 · B12) */}
      {/* =================================================================== */}
      {subTab === "supplements" ? (
        <div className="space-y-3.5 text-xs">
          {/* 오메가-3 EPA+DHA 원내 캡슐 역산기 */}
          <div className="rounded-2xl border border-accent/40 bg-accent-soft/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-foreground">
                🐟 오메가-3 (EPA + DHA 유효 함량 합산) 원내 캡슐 역산기
              </p>
              <select
                value={omegaIndication}
                onChange={(e) =>
                  setOmegaIndication(e.target.value as Omega3Indication)
                }
                className="min-h-8 rounded-xl border border-border bg-surface px-2.5 text-xs font-semibold text-foreground"
              >
                <option value="cardiac_renal">심장 악액질 · 만성신부전(CKD)</option>
                <option value="osteoarthritis">퇴행성 관절염(OA 고용량)</option>
                <option value="general_hepatic">간담도 · 피부 일반 보조</option>
              </select>
            </div>
            <p className="mt-1.5 font-mono text-lg font-extrabold tabular-nums text-accent">
              목표 EPA+DHA {omegaPlan.targetDailyEpaDhaMg} mg/일 →{" "}
              {omegaPlan.practicalCapsulesText}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              • 원내 설정 규격(1캡슐당 EPA+DHA 합산{" "}
              <strong>{omegaPlan.capsuleEpaDhaMg} mg</strong>) 기준 · {omegaPlan.rationale} (간유 Cod liver oil은 비타민 A·D 독성으로 사용 금지!)
            </p>
          </div>

          {/* 간·담도 보조제 (SAMe 장용정 분할 금지 + UDCA + NAC) */}
          <div className="rounded-2xl border border-border/70 bg-background/70 p-3.5 space-y-1.5">
            <p className="text-sm font-bold text-foreground">
              🫀 간·담도 보호 보조제 (Ettinger Ch. 154 & Ch. 270)
            </p>
            <p className="text-foreground">
              • <strong>SAMe ({stock.same_tab ?? 90}mg 장용정 · 20 mg/kg 공복 · 분할 절대 금지!)</strong>:{" "}
              목표 {samePlan.exactAmount} mg →{" "}
              <strong className="text-accent">{samePlan.practicalDispenseText}</strong> q24h
            </p>
            <p className="text-foreground">
              • <strong>UDCA / 우루사 ({stock.udca_tab ?? 100}mg 정 · 10~15 mg/kg 식후)</strong>:{" "}
              목표 {udcaPlan.exactAmount} mg →{" "}
              <strong>{udcaPlan.practicalDispenseText}</strong> q24h (또는 2회 분복 ·{" "}
              <span className="text-danger">초음파상 총담관 완전 폐색 배제 필수!</span>)
            </p>
            <p className="text-muted">
              • <strong>급성 독성 간손상(자일리톨 등) NAC</strong>: 초기 부하{" "}
              <strong>{formatClinicalNumber(w * 140)} mg</strong> (140 mg/kg) → 이후 6시간마다{" "}
              <strong>{formatClinicalNumber(w * 70)} mg</strong> (70 mg/kg) × 7회
            </p>
            <p className="text-muted">
              • <strong>간성뇌증(HE) 락툴로오스</strong>: 1회{" "}
              <strong>{formatClinicalNumber(w * 0.5)} mL</strong> (0.5 mL/kg PO q8~12h, 하루 2~3회 부드러운 변 유지) ·{" "}
              <strong>구리 축적 간염 D-페니실라민</strong>: 1회{" "}
              <strong>{formatRange(w * 10, w * 15, "mg")}</strong> PO q12h (식전 · 아연 제제와 동시 투여 금지!)
            </p>
          </div>

          {/* 심장 영양 보조제 (타우린 · L-카르니틴 · 코엔자임Q10 — Ettinger Ch. 157) */}
          <div className="rounded-2xl border border-border/70 bg-background/70 p-3.5 space-y-1.5">
            <p className="text-sm font-bold text-foreground">
              ❤️ 심장 영양 보조제 (식이성·품종성 DCM & 심부전 — Ettinger Ch. 157)
            </p>
            <p className="text-foreground">
              • <strong>타우린 (Taurine)</strong>:{" "}
              {species === "cat"
                ? "고양이 DCM 필수 125 ~ 250 mg/cat PO q12h"
                : w < 20
                  ? "소·중형견 250 ~ 500 mg/dog PO q8~12h (코카스파니엘·골든리트리버·그레인프리 식이)"
                  : "대형견 500 ~ 1,000 mg/dog PO q8~12h"}
            </p>
            <p className="text-foreground">
              • <strong>L-카르니틴 (L-Carnitine)</strong>:{" "}
              {species === "dog"
                ? `개 50~100 mg/kg (1회 ${formatRange(w * 50, w * 100, "mg")}) PO q8h`
                : "고양이 250 ~ 500 mg/cat PO q24h"}
            </p>
            <p className="text-muted">
              • <strong>코엔자임 Q10 (유비퀴논/유비퀴놀)</strong>:{" "}
              {w < 15 ? "30 mg PO q12h" : "60 ~ 90 mg PO q12h"} (식사와 함께 급여 시 흡수 증가)
            </p>
          </div>

          {/* 신장 CKD 인결합제 · 경구 칼륨 · 미르타자핀 */}
          <div className="rounded-2xl border border-border/70 bg-background/70 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-foreground">
                🫘 만성 신장병(IRIS CKD) 보조제 · 식욕 촉진
              </p>
              {species === "cat" ? (
                <label className="flex items-center gap-1 text-[11px] font-semibold text-accent">
                  <input
                    type="checkbox"
                    checked={catCkdStatus}
                    onChange={(e) => setCatCkdStatus(e.target.checked)}
                  />
                  고양이 CKD 격일 모드
                </label>
              ) : null}
            </div>
            <p className="text-foreground">
              • <strong>수산화알루미늄 인 결합제 (30~90 mg/kg/day)</strong>: 일일 총{" "}
              <strong>{formatRange(w * 30, w * 90, "mg")}</strong>를{" "}
              <strong>반드시 매 식사/사료에 섞어서</strong> 분복 (공복 투여 시 효과 없음!)
            </p>
            <p className="text-foreground">
              • <strong>경구 칼륨 · 산증 동시 교정</strong>: 글루콘산칼륨{" "}
              <strong>{formatClinicalNumber((w / 4.5) * 2)} mEq</strong> PO q12h 또는 구연산칼륨(Potassium citrate · 대사성 산증 동반 시){" "}
              <strong>{formatRange(w * 40, w * 75, "mg")}</strong> PO q12h
            </p>
            <p className="text-muted">
              • <strong>미르타자핀 식욕촉진</strong>:{" "}
              {species === "cat"
                ? catCkdStatus
                  ? "고양이 CKD에서는 배설이 지연되므로 반드시 1.88 mg(15mg 정의 1/8)을 【48시간(격일) 간격】으로 투여하세요!"
                  : "정상 신기능 고양이 1.88 mg q24h (CKD 동반 시 반드시 48시간 격일 투여!)"
                : `개 0.6 mg/kg (약 ${formatClinicalNumber(w * 0.6)} mg, 최대 15~30 mg/dog) PO q24h`}
            </p>
          </div>

          {/* 소화기 코발라민(B12) & 피딩튜브 RER 단계별 스케줄 */}
          <div className="rounded-2xl border border-border/70 bg-background/70 p-3.5 space-y-1.5">
            <p className="text-sm font-bold text-foreground">
              🥣 만성장병증 코발라민(B12) & 췌장염·지방간 피딩튜브 RER 스케줄
            </p>
            <p className="text-foreground">
              • <strong>비타민 B12 (Texas A&amp;M 프로토콜)</strong>: 주 1회(6주간) 피하주사(SC){" "}
              <strong className="text-accent">
                {cobalaminScMl} mL ({cobalaminWeeklyMcg} µg)
              </strong>{" "}
              또는 매일 경구 시아노코발라민 <strong>{cobalaminDailyOralMcg} µg/day</strong>
            </p>
            <p className="text-muted">
              • <strong>기초 휴식 에너지 요구량(RER = 70 × kg^0.75): {rerKcal} kcal/일</strong>{" "}
              → 장기 절식·고양이 지방간 재급식 증후군 방지 증량표: [1일차 25%{" "}
              <strong>{Math.round(rerKcal * 0.25)} kcal</strong> → 2일차 50%{" "}
              <strong>{Math.round(rerKcal * 0.5)} kcal</strong> → 3일차 75%{" "}
              <strong>{Math.round(rerKcal * 0.75)} kcal</strong> → 4일차 100%{" "}
              <strong>{rerKcal} kcal</strong>]
            </p>
          </div>
        </div>
      ) : null}
    </GlassCard>
  );
}
