"use client";

import { useState } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { useClinicStock } from "@/lib/clinic-formulary-defaults";
import {
  calculateOralTabletPlan,
  formatClinicalNumber,
  formatRange,
} from "@/lib/clinical-engine.mjs";
import type { PatientRiskFlag, Species } from "@/lib/clinical-types";
import { useToast } from "./toast-provider";

type OralNsaidChoice =
  | "none"
  | "carprofen"
  | "firocoxib"
  | "meloxicam_po"
  | "robenacoxib"
  | "grapiprant";

export function GiCoprescriptionBuilder({
  species,
  weightKg,
  isWeightValid,
  activeRiskFlags,
  onOpenStockSettings,
}: {
  species: Species;
  weightKg: number;
  isWeightValid: boolean;
  activeRiskFlags: PatientRiskFlag[];
  onOpenStockSettings: () => void;
}) {
  const { showToast } = useToast();
  const stock = useClinicStock();

  // 1. 스테로이드/타 NSAID 중복 복용 워시아웃(Washout) 체크 & 궤양 고위험 인자
  const [recentSteroidOrNsaid, setRecentSteroidOrNsaid] = useState(false);
  const [highGiRiskFactor, setHighGiRiskFactor] = useState(false);

  // 2. 경구 진통제 선택
  const [nsaidChoice, setNsaidChoice] = useState<OralNsaidChoice>(() =>
    species === "cat" ? "robenacoxib" : "carprofen",
  );
  const [prevSpecies, setPrevSpecies] = useState<Species>(species);
  if (species !== prevSpecies) {
    setPrevSpecies(species);
    setNsaidChoice(species === "cat" ? "robenacoxib" : "carprofen");
  }

  const [addGabapentin, setAddGabapentin] = useState(true);
  const [addAmantadine, setAddAmantadine] = useState(false);

  // 3. 위장관 보호제 · 미소프로스톨 · 제토제/장운동제 동반 선택
  const [useMisoprostol, setUseMisoprostol] = useState(species === "dog");
  const [usePpi, setUsePpi] = useState(false);
  const [useFamotidine, setUseFamotidine] = useState(false);
  const [useSucralfate, setUseSucralfate] = useState(false);
  const [useMaropitant, setUseMaropitant] = useState(true);
  const [useProkinetic, setUseProkinetic] = useState(false);

  if (!isWeightValid) {
    return (
      <GlassCard className="p-8 text-center text-sm text-danger">
        올바른 환축 체중(0.1 ~ 120 kg)을 먼저 입력해 주세요.
      </GlassCard>
    );
  }

  const w = weightKg;
  const speciesKor = species === "dog" ? "강아지(개)" : "고양이";
  const hasRenalOrShockContraindication =
    activeRiskFlags.includes("renal_disease") ||
    activeRiskFlags.includes("shock_dehydration");
  const isPregnant = activeRiskFlags.includes("pregnant_lactating");

  const nsaidBlocked = recentSteroidOrNsaid || hasRenalOrShockContraindication;
  const effectiveNsaid: OralNsaidChoice = nsaidBlocked ? "none" : nsaidChoice;

  // 선택된 경구 NSAID 용량 계산 (Fossum 5판 Table 13.2 & Plumb's 7판)
  let nsaidOrderLine: string | null = null;
  let nsaidPatientGuide: string | null = null;

  if (effectiveNsaid === "carprofen" && species === "dog") {
    const tab = stock.carprofen_tab ?? 25;
    const plan = calculateOralTabletPlan({
      weightKg: w,
      targetMgKg: 2.2,
      minMgKg: 2.0,
      maxMgKg: 2.5,
      tabletStrength: tab,
    });
    nsaidOrderLine = `카프로펜(${tab}mg 정) 2.2 mg/kg PO q12h: 1회 ${plan.exactAmount} mg → [${plan.practicalDispenseText}]`;
    nsaidPatientGuide = `소염진통제(카프로펜): 하루 2번(12시간 간격) 반드시 식사 직후에 급여하세요.`;
  } else if (effectiveNsaid === "firocoxib" && species === "dog") {
    const tab = stock.firocoxib_tab ?? 57;
    const plan = calculateOralTabletPlan({
      weightKg: w,
      targetMgKg: 5,
      minMgKg: 4.5,
      maxMgKg: 6.0,
      tabletStrength: tab,
    });
    nsaidOrderLine = `피로콕시브(${tab}mg 정) 5 mg/kg PO q24h: 1회 ${plan.exactAmount} mg → [${plan.practicalDispenseText}]`;
    nsaidPatientGuide = `소염진통제(피로콕시브): 하루 1번 식사와 함께 급여하세요.`;
  } else if (effectiveNsaid === "grapiprant" && species === "dog") {
    const tab = stock.grapiprant_tab ?? 20;
    const plan = calculateOralTabletPlan({
      weightKg: w,
      targetMgKg: 2,
      minMgKg: 1.8,
      maxMgKg: 2.5,
      tabletStrength: tab,
    });
    nsaidOrderLine = `그라피프란트/갤리프란트(${tab}mg 정 · EP4 선택 길항) 2 mg/kg PO q24h: 1회 ${plan.exactAmount} mg → [${plan.practicalDispenseText}]`;
    nsaidPatientGuide = `관절·통증 진통제(갤리프란트): 하루 1번 공복(식전 1시간) 급여 시 흡수가 가장 좋습니다.`;
  } else if (effectiveNsaid === "meloxicam_po") {
    const conc = stock.meloxicam_po ?? 1.5;
    const maintMgKg = species === "cat" ? 0.05 : 0.1;
    const maintMg = Math.round(w * maintMgKg * 100) / 100;
    const maintMl = Math.round((maintMg / conc) * 100) / 100;
    nsaidOrderLine = `멜록시캄 경구현탁액(${conc} mg/mL) 유지 ${maintMgKg} mg/kg PO q24h: 1회 ${maintMl} mL (${maintMg} mg)${species === "cat" ? " [고양이 단기 3~5일 이내·신수치 주의!]" : ""}`;
    nsaidPatientGuide = `소염진통 시럽(멜록시캄): 하루 1번(${maintMl} mL) 사료 위에 뿌리거나 식후 즉시 급여하세요.`;
  } else if (effectiveNsaid === "robenacoxib") {
    const tab = stock.robenacoxib_tab ?? 6;
    if (species === "cat") {
      // Fossum Table 13.2 고양이 온시올 체중표: 2.5~6kg 6mg, 6.1~12kg 12mg (최대 3~6일)
      const catDoseText =
        w < 2.5
          ? `소형묘(<2.5kg) 허가 외 주의: 1~2 mg/kg 정밀 소분 (${formatRange(w * 1, w * 2, "mg")})`
          : w <= 6
            ? `6 mg 1정 PO q24h (실투여 ${formatClinicalNumber(6 / w)} mg/kg, 단기 3~6일)`
            : `6 mg 2정(12 mg) PO q24h (실투여 ${formatClinicalNumber(12 / w)} mg/kg, 단기 3~6일)`;
      nsaidOrderLine = `로베나콕시브/온시올(고양이 6mg 정 · 분할 금지): ${catDoseText}`;
      nsaidPatientGuide = `고양이 소염진통제(온시올): 하루 1번 알약을 쪼개지 말고 통째로 급여하세요(단기 처방 일수 엄수).`;
    } else {
      const plan = calculateOralTabletPlan({
        weightKg: w,
        targetMgKg: 1.5,
        minMgKg: 1,
        maxMgKg: 2,
        tabletStrength: tab,
        allowSplit: false,
      });
      nsaidOrderLine = `로베나콕시브(${tab}mg 정 · 분할 비권장) 1~2 mg/kg PO q24h: [${plan.practicalDispenseText}]`;
      nsaidPatientGuide = `소염진통제(로베나콕시브): 하루 1번 일정한 시간에 급여하세요.`;
    }
  }

  // 보조 신경병증·다중 진통 계산
  const gabaCap = stock.gabapentin_cap ?? 100;
  const gabaPlan = calculateOralTabletPlan({
    weightKg: w,
    targetMgKg: 10,
    minMgKg: 5,
    maxMgKg: 20,
    tabletStrength: gabaCap,
    unitName: "캡슐",
  });

  const amanTab = stock.amantadine_tab ?? 100;
  const amanPlan = calculateOralTabletPlan({
    weightKg: w,
    targetMgKg: 3.5,
    minMgKg: 3,
    maxMgKg: 5,
    tabletStrength: amanTab,
  });

  // 위장관 보호제 · 미소프로스톨 · 제토제 계산 (Ettinger Ch. 261 Box 261.1 p.1677)
  const misoTabMcg = stock.misoprostol_tab ?? 200; // µg 단위!
  const misoPlan = calculateOralTabletPlan({
    weightKg: w,
    targetMgKg: 3, // 3 µg/kg (2~5 µg/kg)
    minMgKg: 2,
    maxMgKg: 5,
    tabletStrength: misoTabMcg,
  });

  const ppiCapMg = stock.omeprazole_cap ?? 20;
  const ppiPlan = calculateOralTabletPlan({
    weightKg: w,
    targetMgKg: 1, // 1 mg/kg q12h!
    minMgKg: 0.7,
    maxMgKg: 1.5,
    tabletStrength: ppiCapMg,
  });

  const famoTabMg = stock.famotidine_tab ?? 20;
  const famoPlan = calculateOralTabletPlan({
    weightKg: w,
    targetMgKg: 1, // 1 mg/kg q12h
    minMgKg: 0.5,
    maxMgKg: 1.3,
    tabletStrength: famoTabMg,
  });

  // 수크랄페이트: 고양이 0.25g(250mg), 개 <15kg 0.5g(500mg), 개 >=15kg 1.0g(1000mg) PO q8h 현탁액
  const sucralfateDoseGram = species === "cat" ? 0.25 : w < 15 ? 0.5 : 1.0;
  const sucralfateStockMg = stock.sucralfate_tab ?? 1000;
  const sucralfateUnits =
    Math.round(((sucralfateDoseGram * 1000) / sucralfateStockMg) * 100) / 100;

  // 마로피탄트(세레니아): 주사 1 mg/kg SC/IV vs 경구 2 mg/kg PO q24h
  const maropInjConc = stock.maropitant_inj ?? 10;
  const maropInjMl = Math.round(((w * 1) / maropInjConc) * 100) / 100;
  const maropTabMg = stock.maropitant_tab ?? 16;
  const maropPoPlan = calculateOralTabletPlan({
    weightKg: w,
    targetMgKg: 2,
    minMgKg: 1.5,
    maxMgKg: 3,
    tabletStrength: maropTabMg,
  });

  // 메토클로프라미드(위장관 운동촉진): 0.35 mg/kg (0.2~0.5 mg/kg) q8h
  const metocloStock = stock.metoclopramide_inj ?? 5;
  const metocloMg = Math.round(w * 0.35 * 100) / 100;
  const metocloUnit = Math.round((metocloMg / metocloStock) * 100) / 100;

  function applySafeWashoutBundle() {
    setNsaidChoice("none");
    setAddGabapentin(true);
    setAddAmantadine(true);
    if (species === "dog" && !isPregnant) {
      setUseMisoprostol(true);
    }
    setUseSucralfate(true);
    showToast(
      "🛡️ NSAID를 제외하고 워시아웃 기간 안전 다중진통(가바펜틴+아만타딘+점막보호) 세트로 전환했습니다.",
      "info",
    );
  }

  function buildEmrLines(): string[] {
    const lines = [
      `[💊 진통 · 위장관 보호 동반 처방] ${speciesKor} · ${w} kg`,
      nsaidBlocked
        ? `- [NSAID 제외됨]: ${recentSteroidOrNsaid ? "스테로이드/타 NSAID 복용 중 (5~7일 워시아웃 필수)" : "신부전/탈수 위험 플래그 활성"}`
        : nsaidOrderLine
          ? `- ${nsaidOrderLine}`
          : "- 경구 NSAID 미선택",
    ];
    if (addGabapentin) {
      lines.push(
        `- 가바펜틴(${gabaCap}mg) 10 mg/kg PO q8~12h: 1회 ${gabaPlan.exactAmount} mg → [${gabaPlan.practicalDispenseText}]`,
      );
    }
    if (addAmantadine) {
      lines.push(
        `- 아만타딘(${amanTab}mg) 3.5 mg/kg PO q12~24h: 1회 ${amanPlan.exactAmount} mg → [${amanPlan.practicalDispenseText}]`,
      );
    }
    if (useMisoprostol && !isPregnant && species === "dog") {
      lines.push(
        `- 미소프로스톨(${misoTabMcg}µg 정) 3 µg/kg PO q8~12h: 1회 ${misoPlan.exactAmount} µg → [${misoPlan.practicalDispenseText}] (NSAID 위궤양 특이 예방)`,
      );
    }
    if (usePpi) {
      lines.push(
        `- 오메프라졸/에스오메프라졸(${ppiCapMg}mg) 1 mg/kg PO q12h(식전 30~60분): 1회 ${ppiPlan.exactAmount} mg → [${ppiPlan.practicalDispenseText}]`,
      );
    }
    if (useFamotidine) {
      lines.push(
        `- 파모티딘(${famoTabMg}mg) 1 mg/kg PO q12h: 1회 ${famoPlan.exactAmount} mg → [${famoPlan.practicalDispenseText}]`,
      );
    }
    if (useSucralfate) {
      lines.push(
        `- 수크랄페이트(${sucralfateStockMg}mg) 1회 ${sucralfateDoseGram} g (${sucralfateUnits}정/포) 물에 녹여 현탁액 PO q8h [⚠️ 타 경구약과 1~2시간 간격 분리]`,
      );
    }
    if (useMaropitant) {
      lines.push(
        `- 마로피탄트(세레니아): 원내 주사(${maropInjConc}mg/mL) ${maropInjMl} mL SC/IV 또는 퇴원 경구(${maropTabMg}mg 정, 2 mg/kg) 1회 ${maropPoPlan.exactAmount} mg [${maropPoPlan.practicalDispenseText}] q24h`,
      );
    }
    if (useProkinetic) {
      lines.push(
        `- 메토클로프라미드(${metocloStock}mg 규격) 0.35 mg/kg: 1회 ${metocloMg} mg (${metocloUnit} mL 또는 정) q8h [기계적 장폐색 배제 확인]`,
      );
    }
    return lines;
  }

  function buildOwnerGuideLines(): string[] {
    const lines = [
      `[🏥 ${speciesKor}(${w} kg) 퇴원 진통 · 위장관 보호 복약 안내]`,
    ];
    if (usePpi) {
      lines.push(
        `1. 위산억제제(오메프라졸): 아침·저녁 식사 30~60분 전(공복)에 하루 2번 먼저 먹여주세요.`,
      );
    }
    if (nsaidPatientGuide && !nsaidBlocked) {
      lines.push(`• ${nsaidPatientGuide}`);
    }
    if (addGabapentin) {
      lines.push(
        `• 신경·수술 통증 보조제(가바펜틴): 하루 2~3번 급여하며 첫 1~2일은 약간 나른하거나 졸려 할 수 있습니다.`,
      );
    }
    if (useMisoprostol && !isPregnant && species === "dog") {
      lines.push(
        `• 위점막 보호제(미소프로스톨): 소염진통제로부터 위장을 보호합니다. ⚠️ [필수 주의] 임산부(여성 보호자)는 자궁 수축 위험이 있으므로 약 가루나 알약을 맨손으로 만지지 마시고 장갑을 착용해 주세요.`,
      );
    }
    if (useSucralfate) {
      lines.push(
        `• 위궤양 코팅제(수크랄페이트): 알약/가루를 소량의 미지근한 물에 풀어 죽(현탁액)처럼 먹이시되, 다른 먹는 약 흡수를 방해하므로 반드시 다른 약과 1~2시간 간격을 띄워 주세요.`,
      );
    }
    if (useMaropitant) {
      lines.push(`• 구토·오심 방지제(세레니아): 하루 1번 급여합니다.`);
    }
    lines.push(
      `🚨 복약 중 구토, 식욕 완전 소실, 검은색 짜장 같은 변(혈변), 기력 저하가 보이면 즉시 진통제 급여를 멈추고 병원으로 연락해 주세요.`,
    );
    return lines;
  }

  async function handleCopyText(kind: "emr" | "owner") {
    const text =
      kind === "emr"
        ? buildEmrLines().join("\n")
        : buildOwnerGuideLines().join("\n");
    try {
      await navigator.clipboard.writeText(text);
      showToast(
        kind === "emr"
          ? "📋 병원 EMR 진통·위장관 동반 처방 오더를 복사했습니다."
          : "📄 보호자용 퇴원 복약안내문을 복사했습니다.",
        "success",
      );
    } catch {
      showToast("클립보드 복사에 실패했습니다.", "error");
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* 좌측: 워시아웃 가드 + 경구 진통제 + 위장관 보호제 선택 */}
      <GlassCard className="space-y-5 p-5 sm:p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="rounded-full bg-emerald-500/15 px-3 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              Ettinger 9판 · ACVIM 컨센서스 · Fossum 5판 연동
            </span>
            <h3 className="mt-1.5 text-base font-bold text-foreground">
              🛡️ 외과·내과 퇴원 진통제 + 미소프로스톨·위장관 보호제 동반 처방 빌더
            </h3>
          </div>
          <GlassButton size="sm" onClick={onOpenStockSettings}>
            ⚙️ 원내 정제 규격 수정
          </GlassButton>
        </div>

        {/* 1) 치명적 천공 방지 워시아웃 & 고위험 체크 */}
        <div className="space-y-2 rounded-2xl border border-border/70 bg-background/60 p-4">
          <p className="text-xs font-bold text-foreground">
            1) 위장관 출혈·천공 위험 및 스테로이드 중복 확인
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-foreground">
              <input
                type="checkbox"
                checked={recentSteroidOrNsaid}
                onChange={(e) => setRecentSteroidOrNsaid(e.target.checked)}
              />
              <span>🚨 최근 5~7일 내 스테로이드(소론도/덱사) 또는 타 NSAID 투여</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-foreground">
              <input
                type="checkbox"
                checked={highGiRiskFactor}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setHighGiRiskFactor(checked);
                  if (checked && species === "dog" && !isPregnant) {
                    setUseMisoprostol(true);
                  }
                }}
              />
              <span>⚠️ 궤양 고위험군 (장기 처방 · 과거 구토/혈변 · 노령 · 마취 중 저혈압)</span>
            </label>
          </div>

          {nsaidBlocked ? (
            <div className="mt-2 rounded-2xl border border-rose-500/45 bg-rose-500/10 p-3.5 text-xs leading-relaxed text-rose-950 dark:text-rose-200">
              <p className="font-bold">
                🚫 [경구 NSAID 처방 자동 잠금 작동 중]
              </p>
              <p className="mt-1">
                {recentSteroidOrNsaid
                  ? "스테로이드 또는 타 NSAID와 중복 투여 시 위십이지장 천공 위험이 급증합니다(최소 5~7일 휴약기 필수 — Ettinger Ch. 143)."
                  : "상단 환자 프로필에 [신부전] 또는 [쇼크/탈수] 위험 플래그가 켜져 있어 NSAID가 자동 차단되었습니다."}
              </p>
              <button
                type="button"
                onClick={applySafeWashoutBundle}
                className="mt-2 min-h-9 rounded-xl bg-danger px-3 text-xs font-bold text-white"
              >
                🛡️ 안전한 대체 다중진통 + 점막보호 세트로 원클릭 세팅
              </button>
            </div>
          ) : !highGiRiskFactor ? (
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              💡 <strong>ACVIM 컨센서스 팁 (Ettinger p.1677):</strong> 위험 인자가 없는 건강한 개의 단기 NSAID 처방에 PPI(오메프라졸)를 루틴 병용하면 소장 세균총 불균형(Dysbiosis)이 생길 수 있습니다. NSAID 특이 예방이 필요할 때는 <strong>미소프로스톨</strong>을, 이미 미란/구토가 있거나 고위험군일 때 <strong>PPI(q12h)</strong>를 선택하세요.
            </p>
          ) : null}
        </div>

        {/* 2) 경구 진통제 & 보조 진통제 선택 */}
        <div className="space-y-3">
          <p className="text-xs font-bold text-foreground">
            2) 경구 소염진통제(NSAID / Piprant) & 다중 진통 보조제
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "none", label: "NSAID 안 씀", dogOnly: false },
                { id: "carprofen", label: "카프로펜 (개 표준)", dogOnly: true },
                { id: "firocoxib", label: "피로콕시브 (프레비콕스)", dogOnly: true },
                { id: "meloxicam_po", label: "멜록시캄 시럽", dogOnly: false },
                { id: "robenacoxib", label: "로베나콕시브 (온시올)", dogOnly: false },
                { id: "grapiprant", label: "갤리프란트 (EP4 · 위장 부담↓)", dogOnly: true },
              ] as const
            )
              .filter((opt) => (species === "cat" ? !opt.dogOnly : true))
              .map((opt) => {
                const active = effectiveNsaid === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={nsaidBlocked && opt.id !== "none"}
                    onClick={() => setNsaidChoice(opt.id)}
                    className={`inline-flex min-h-9 items-center rounded-full px-3 text-xs font-semibold transition-all disabled:opacity-35 ${
                      active
                        ? "bg-accent text-white"
                        : "border border-border/80 bg-background/60 text-foreground/85"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => setAddGabapentin((v) => !v)}
              className={`min-h-9 rounded-xl border px-3 text-xs font-semibold ${
                addGabapentin
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border bg-background/60 text-muted"
              }`}
            >
              {addGabapentin ? "✓ " : "+ "}가바펜틴 병용 (신경·술후 보조 진통)
            </button>
            <button
              type="button"
              onClick={() => setAddAmantadine((v) => !v)}
              className={`min-h-9 rounded-xl border px-3 text-xs font-semibold ${
                addAmantadine
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border bg-background/60 text-muted"
              }`}
            >
              {addAmantadine ? "✓ " : "+ "}아만타딘 병용 (만성통증 NMDA 길항)
            </button>
          </div>
        </div>

        {/* 3) 위장관 보호제 · 미소프로스톨 · 소화제/제토제 체크 */}
        <div className="space-y-2.5">
          <p className="text-xs font-bold text-foreground">
            3) 동반 위장관 보호제 · 미소프로스톨 · 제토제 · 장운동제 선택
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {species === "dog" ? (
              <button
                type="button"
                disabled={isPregnant}
                onClick={() => setUseMisoprostol((v) => !v)}
                className={`rounded-2xl border p-3 text-left text-xs transition-colors disabled:opacity-40 ${
                  useMisoprostol && !isPregnant
                    ? "border-accent bg-accent-soft/50 text-foreground"
                    : "border-border/70 bg-background/60 text-muted"
                }`}
              >
                <div className="font-bold text-foreground">
                  {useMisoprostol && !isPregnant ? "✓ " : "+ "}미소프로스톨 (3 µg/kg q8~12h)
                </div>
                <div className="mt-0.5 text-[11px]">
                  {isPregnant
                    ? "🚫 임신 환축 유산 위험으로 자동 차단됨"
                    : "NSAID 유발 위궤양 특이적 프로스타글란딘(PGE1) 보충"}
                </div>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setUsePpi((v) => !v)}
              className={`rounded-2xl border p-3 text-left text-xs transition-colors ${
                usePpi
                  ? "border-accent bg-accent-soft/50 text-foreground"
                  : "border-border/70 bg-background/60 text-muted"
              }`}
            >
              <div className="font-bold text-foreground">
                {usePpi ? "✓ " : "+ "}PPI · 오메프라졸/에스오메프라졸 (q12h!)
              </div>
              <div className="mt-0.5 text-[11px]">
                궤양·미란 치료 1순위 (개·고양이는 하루 2회 식전 투여 필수)
              </div>
            </button>

            <button
              type="button"
              onClick={() => setUseFamotidine((v) => !v)}
              className={`rounded-2xl border p-3 text-left text-xs transition-colors ${
                useFamotidine
                  ? "border-accent bg-accent-soft/50 text-foreground"
                  : "border-border/70 bg-background/60 text-muted"
              }`}
            >
              <div className="font-bold text-foreground">
                {useFamotidine ? "✓ " : "+ "}파모티딘 (H2 차단제 · 1 mg/kg q12h)
              </div>
              <div className="mt-0.5 text-[11px]">
                경미한 위산 역류·식욕부진 보조 (PPI와 동시 병용은 비권장)
              </div>
            </button>

            <button
              type="button"
              onClick={() => setUseSucralfate((v) => !v)}
              className={`rounded-2xl border p-3 text-left text-xs transition-colors ${
                useSucralfate
                  ? "border-accent bg-accent-soft/50 text-foreground"
                  : "border-border/70 bg-background/60 text-muted"
              }`}
            >
              <div className="font-bold text-foreground">
                {useSucralfate ? "✓ " : "+ "}수크랄페이트 현탁액 ({sucralfateDoseGram} g q8h)
              </div>
              <div className="mt-0.5 text-[11px]">
                궤양면 물리적 코팅 (타 경구약과 1~2시간 간격 분리 필수!)
              </div>
            </button>

            <button
              type="button"
              onClick={() => setUseMaropitant((v) => !v)}
              className={`rounded-2xl border p-3 text-left text-xs transition-colors ${
                useMaropitant
                  ? "border-accent bg-accent-soft/50 text-foreground"
                  : "border-border/70 bg-background/60 text-muted"
              }`}
            >
              <div className="font-bold text-foreground">
                {useMaropitant ? "✓ " : "+ "}마로피탄트 / 세레니아 (제토 · 내장통 보조)
              </div>
              <div className="mt-0.5 text-[11px]">
                마취·오피오이드·진통제 유발 오심·구토 차단 (주사 1mg/kg · 경구 2mg/kg)
              </div>
            </button>

            <button
              type="button"
              onClick={() => setUseProkinetic((v) => !v)}
              className={`rounded-2xl border p-3 text-left text-xs transition-colors ${
                useProkinetic
                  ? "border-accent bg-accent-soft/50 text-foreground"
                  : "border-border/70 bg-background/60 text-muted"
              }`}
            >
              <div className="font-bold text-foreground">
                {useProkinetic ? "✓ " : "+ "}메토클로프라미드 (술후 장운동 촉진)
              </div>
              <div className="mt-0.5 text-[11px]">
                오피오이드·수술 후 기능성 장마비 개선 (기계적 폐색 배제 필수!)
              </div>
            </button>
          </div>

          {/* 약물 상호작용 실시간 경고 (Ettinger p.1677 근거) */}
          {usePpi && useFamotidine ? (
            <div className="rounded-2xl border border-amber-500/45 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-950 dark:text-amber-200">
              ⚠️ <strong>[PPI + 파모티딘 중복 경고 — Ettinger 9판 p.1677]</strong>{" "}
              오메프라졸(PPI)과 파모티딘을 동시에 투여하면 위 pH 상승에 추가 이득이 없고 오히려 벽세포 산 분비 억제로 PPI 활성화를 방해합니다. 둘 중 하나만 단독 처방하세요.
            </div>
          ) : null}
        </div>
      </GlassCard>

      {/* 우측: 완성된 처방 조제 명세서 & 보호자 복약안내문 원클릭 복사 */}
      <GlassCard className="flex flex-col justify-between space-y-4 p-5 sm:p-6 lg:col-span-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-foreground">
              📋 {w} kg 환축 맞춤 조제 명세서
            </h3>
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-bold text-accent">
              정제 분할 자동 검증
            </span>
          </div>

          <ul className="space-y-2 text-xs leading-relaxed">
            {buildEmrLines()
              .slice(1)
              .map((line) => (
                <li
                  key={line}
                  className="rounded-2xl border border-border/70 bg-background/70 p-3 text-foreground"
                >
                  {line.replace(/^- /, "")}
                </li>
              ))}
          </ul>

          {/* 수크랄페이트 및 미소프로스톨 특수 복약 안전 박스 */}
          {useSucralfate ? (
            <div className="rounded-2xl border border-indigo-500/40 bg-indigo-500/10 p-3 text-xs text-indigo-950 dark:text-indigo-200">
              ⏰ <strong>투약 시간표 자동 분리:</strong> 수크랄페이트는 진통제·오메프라졸·항생제를 흡착하므로{" "}
              <strong>[식전 45분 PPI → 식사 직후 진통제 → 식후 2시간 수크랄페이트 현탁액]</strong> 순서로 안내하세요.
            </div>
          ) : null}

          {useMisoprostol && !isPregnant && species === "dog" ? (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-950 dark:text-rose-200">
              🤰 <strong>미소프로스톨 조제·보호자 필수 경고:</strong> 가임기·임산부 스태프와 여성 보호자는 분말 흡입·피부 접촉을 피하고 일회용 장갑을 착용하도록 안내문에 자동 포함되었습니다.
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2">
          <GlassButton
            size="md"
            material="tinted"
            onClick={() => handleCopyText("emr")}
            className="w-full bg-accent text-white"
          >
            📋 EMR 처방 오더 복사
          </GlassButton>
          <GlassButton
            size="md"
            onClick={() => handleCopyText("owner")}
            className="w-full"
          >
            📄 보호자 복약안내 복사
          </GlassButton>
        </div>
      </GlassCard>
    </div>
  );
}
