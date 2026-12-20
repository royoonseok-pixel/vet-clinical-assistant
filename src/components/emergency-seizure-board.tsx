"use client";

import { useState } from "react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import { useClinicStock } from "@/lib/clinic-formulary-defaults";
import {
  calculateDrugVolumeRange,
  calculateInjectionVolume,
  formatClinicalNumber,
  formatRange,
} from "@/lib/clinical-engine.mjs";
import type { Species } from "@/lib/clinical-types";
import { useToast } from "./toast-provider";

export type EmergencyCodeId =
  | "seizure"
  | "hyperkalemia"
  | "acute_chf"
  | "anaphylaxis_vt";

export type SyringeCriPresetTarget =
  | "DOBUTAMINE"
  | "NOREPINEPHRINE"
  | "EPINEPHRINE"
  | "DOPAMINE"
  | "VASOPRESSIN"
  | "FUROSEMIDE_CRI"
  | "NITROPRUSSIDE"
  | "MIDAZOLAM_SEIZURE"
  | "PROPOFOL_SEIZURE"
  | "KETAMINE_SEIZURE"
  | "LIDOCAINE_VT"
  | "DEXMED_ICU"
  | "ESMOLOL_SVT"
  | "FAMOTIDINE_GI"
  | "DKA_INSULIN";

const CODE_TAB_OPTIONS: readonly { value: EmergencyCodeId; label: string }[] = [
  { value: "seizure", label: "🧠 발작 중첩증(SE) 스텝퍼" },
  { value: "hyperkalemia", label: "⚡ 고칼륨혈증 (UO·애디슨)" },
  { value: "acute_chf", label: "🫁 급성 폐수종 (FONP)" },
  { value: "anaphylaxis_vt", label: "🐝 아나필락시스 · 심실빈맥" },
];

export function EmergencySeizureBoard({
  species,
  weightKg,
  isWeightValid,
  onJumpToSyringeCri,
  onOpenStockSettings,
}: {
  species: Species;
  weightKg: number;
  isWeightValid: boolean;
  onJumpToSyringeCri: (presetId: SyringeCriPresetTarget) => void;
  onOpenStockSettings: () => void;
}) {
  const { showToast } = useToast();
  const stock = useClinicStock();

  const [activeCode, setActiveCode] = useState<EmergencyCodeId>("seizure");
  const [phenoBolusCount, setPhenoBolusCount] = useState<number>(0);

  // Small Animal Coma Scale (MGCS: 각 1~6점, 합계 3~18점 — Ettinger Box 125.1)
  const [mgcsMotor, setMgcsMotor] = useState<number>(6);
  const [mgcsBrainstem, setMgcsBrainstem] = useState<number>(6);
  const [mgcsConsciousness, setMgcsConsciousness] = useState<number>(6);

  if (!isWeightValid) {
    return (
      <GlassCard className="p-8 text-center text-sm text-danger">
        상단 환자 바에 올바른 체중(0.1 ~ 120 kg)을 입력하면 1초 응급·발작 투여량이
        즉시 계산됩니다.
      </GlassCard>
    );
  }

  const w = weightKg;
  const speciesKor = species === "dog" ? "강아지(개)" : "고양이";

  // 1) 발작 Step 1~4 실시간 계산값 (원내 구비 규격 연동)
  const midazolamConc = stock.midazolam_inj ?? 5;
  const diazepamConc = stock.diazepam_inj ?? 5;
  const levetiracetamConc = stock.levetiracetam_inj ?? 100;
  const phenoConc = stock.phenobarbital_inj ?? 100;
  const propofolConc = stock.propofol_inj ?? 10;
  const ketamineConc = stock.ketamine_inj ?? 50;
  const dexPercent = stock.dextrose_50_inj ?? 50;
  const caGluConc = stock.ca_gluconate_inj ?? 100;
  const furoConc = stock.furosemide_inj ?? 10;
  const epiConc = stock.epinephrine_inj ?? 1;
  const lidoConc = stock.lidocaine_inj ?? 20;

  const midazolamIv = calculateDrugVolumeRange({
    weightKg: w,
    minMgKg: 0.25,
    maxMgKg: 0.5,
    concentrationMgMl: midazolamConc,
  });
  const midazolamIn = calculateDrugVolumeRange({
    weightKg: w,
    minMgKg: 0.25,
    maxMgKg: 0.5,
    concentrationMgMl: midazolamConc,
  });
  const diazepamIv = calculateDrugVolumeRange({
    weightKg: w,
    minMgKg: 0.5,
    maxMgKg: 1.0,
    concentrationMgMl: diazepamConc,
  });
  const diazepamPr = calculateDrugVolumeRange({
    weightKg: w,
    minMgKg: 1.0,
    maxMgKg: 2.0,
    concentrationMgMl: diazepamConc,
  });

  // 저혈당 발작 응급: 포도당 0.25 ~ 0.5 g/kg -> 50% 기준 0.5 ~ 1 mL/kg + 1:3 생리식염수 희석
  const dexGramPerMl = dexPercent / 100;
  const dexStockMinMl = (w * 0.25) / dexGramPerMl;
  const dexStockMaxMl = (w * 0.5) / dexGramPerMl;
  const dexSalineDiluentMinMl = dexStockMinMl * 3;
  const dexSalineDiluentMaxMl = dexStockMaxMl * 3;

  // 저칼슘/고칼륨 심근 보호: 10% Ca gluconate (100 mg/mL) 50~100 mg/kg (= 0.5~1.0 mL/kg)
  const caRescue = calculateDrugVolumeRange({
    weightKg: w,
    minMgKg: 50,
    maxMgKg: 100,
    concentrationMgMl: caGluConc,
  });

  // Step 2: 레베티라세탐(30~60 mg/kg IV) & 페노바르비탈(3~5 mg/kg IV, 속도 <= 1 mg/kg/min)
  const keppraLoad = calculateDrugVolumeRange({
    weightKg: w,
    minMgKg: 30,
    maxMgKg: 60,
    concentrationMgMl: levetiracetamConc,
  });
  const phenoSingle = calculateInjectionVolume({
    weightKg: w,
    doseMgKg: 4,
    concentrationMgMl: phenoConc,
  });
  const phenoMinInfusionMinutes = Math.max(3, Math.ceil(4)); // 4 mg/kg at <= 1 mg/kg/min => 최소 4분 이상 완속
  const phenoCumulativeMgKg = phenoBolusCount * 4;

  // Step 3: 난치성 발작 유도 볼루스
  const propofolBolus = calculateDrugVolumeRange({
    weightKg: w,
    minMgKg: 2,
    maxMgKg: 6,
    concentrationMgMl: propofolConc,
  });
  const ketamineSeBolus = calculateDrugVolumeRange({
    weightKg: w,
    minMgKg: 3,
    maxMgKg: 5,
    concentrationMgMl: ketamineConc,
  });

  // Step 4: 뇌부종 만니톨 20%(200mg/mL) 0.5~1 g/kg = 500~1000 mg/kg & MGCS 합산
  const mannitolBolus = calculateDrugVolumeRange({
    weightKg: w,
    minMgKg: 500,
    maxMgKg: 1000,
    concentrationMgMl: 200,
  });
  const mgcsTotal = mgcsMotor + mgcsBrainstem + mgcsConsciousness;

  // 고칼륨혈증 인슐린+포도당 계산 (Regular Insulin 0.25~0.5 U/kg + 1 U당 2g 포도당)
  const hyperKInsulinUnits = Math.round(w * 0.25 * 100) / 100;
  const hyperKDextroseGrams = Math.round(hyperKInsulinUnits * 2 * 100) / 100;
  const hyperKDextroseStockMl =
    Math.round((hyperKDextroseGrams / dexGramPerMl) * 100) / 100;

  // 급성 심원성 폐수종 FONP 계산 (고양이는 1~2 mg/kg 보수적 투여!)
  const furoAcuteBolus = calculateDrugVolumeRange({
    weightKg: w,
    minMgKg: species === "cat" ? 1 : 2,
    maxMgKg: species === "cat" ? 2 : 4,
    concentrationMgMl: furoConc,
  });
  const butorphanolSedation = calculateDrugVolumeRange({
    weightKg: w,
    minMgKg: 0.2,
    maxMgKg: 0.25,
    concentrationMgMl: 10,
  });

  // 아나필락시스 & GDV 심실빈맥 계산
  const epiAnaphylaxisIm = calculateInjectionVolume({
    weightKg: w,
    doseMgKg: 0.01,
    concentrationMgMl: epiConc,
  });
  const shockFluidAliquotMl = Math.round(w * (species === "dog" ? 20 : 10));
  const lidocaineVtBolus = calculateInjectionVolume({
    weightKg: w,
    doseMgKg: 2,
    concentrationMgMl: lidoConc,
  });

  async function handleCopySeizureProtocol() {
    const lines = [
      `[🚨 발작 중첩증(SE) 응급 오더] ${speciesKor} · ${w} kg (Ettinger 9판 Fig. 125.2)`,
      `1. 1차 즉각 제압: 미다졸람(${midazolamConc}mg/mL) ${midazolamIv.volumeText} IV/IM/비강(IN) 또는 디아제팜(${diazepamConc}mg/mL) ${diazepamIv.volumeText} IV (직장 PR 시 ${diazepamPr.volumeText})`,
      `   - 저혈당 동반 시: ${dexPercent}% 포도당 ${formatRange(dexStockMinMl, dexStockMaxMl, "mL")} + 생리식염수 ${formatRange(dexSalineDiluentMinMl, dexSalineDiluentMaxMl, "mL")} 희석 완속 IV`,
      `2. 2차 유지 부하: 레베티라세탐(${levetiracetamConc}mg/mL) ${keppraLoad.volumeText} (30~60mg/kg 완속 IV) ± 페노바르비탈(${phenoConc}mg/mL) 1회 ${phenoSingle.volumeMl} mL (4mg/kg, ${phenoMinInfusionMinutes}분 이상 완속, 누적 상한 16~20mg/kg)`,
      `3. 3차 불응성 CRI: 미다졸람 CRI(0.2~0.5 mg/kg/hr) / 프로포폴 볼루스 ${propofolBolus.volumeText} 후 CRI / 케타민(NMDA 차단) 볼루스 ${ketamineSeBolus.volumeText} 후 CRI`,
      `4. 뇌부종·ICP 관리: 20% 만니톨 ${mannitolBolus.volumeText} 20분 완속 IV 또는 7.2% 고장성식염수 ${formatClinicalNumber(w * 4)} mL (두부 30도 거상, 경정맥 압박 금지)`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast("📋 발작 중첩증 단계별 오더를 클립보드에 복사했습니다.", "success");
    } catch {
      showToast("클립보드 복사에 실패했습니다.", "error");
    }
  }

  return (
    <div className="space-y-4">
      {/* 상단 응급 코드 전환 바 */}
      <GlassCard className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="rounded-full bg-rose-500/15 px-3 py-0.5 text-xs font-semibold text-danger">
              ⚡ Ettinger 9판 · BSAVA 3판 실전 응급 프로토콜
            </span>
            <h2 className="mt-1.5 text-lg font-semibold text-foreground">
              🚨 1초 응급 상황 · 경련 중첩증(SE) 단계별 액션 보드
            </h2>
            <p className="mt-0.5 break-keep text-xs text-muted">
              현재 <strong>{speciesKor} {w} kg</strong> 및 원내 설정 농도 기준으로
              계산 중입니다. 바이알 농도가 다르면 우측 버튼에서 즉시 변경하세요.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <GlassButton size="sm" onClick={onOpenStockSettings}>
              ⚙️ 원내 바이알 농도 수정
            </GlassButton>
            {activeCode === "seizure" ? (
              <GlassButton
                size="sm"
                material="tinted"
                onClick={handleCopySeizureProtocol}
                className="bg-accent text-white"
              >
                📋 발작 오더 복사
              </GlassButton>
            ) : null}
          </div>
        </div>

        <div className="mt-4 max-w-full overflow-x-auto pb-1">
          <GlassTabs
            size="md"
            aria-label="응급 코드 상황 선택"
            value={activeCode}
            onValueChange={setActiveCode}
            options={CODE_TAB_OPTIONS}
          />
        </div>
      </GlassCard>

      {/* ===================================================================== */}
      {/* 코드 1: 발작 중첩증 (Status Epilepticus) 4단계 타임라인 스텝퍼        */}
      {/* ===================================================================== */}
      {activeCode === "seizure" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* STEP 1: 0~5분 즉각 발작 제압 & 대사성 원인 교정 */}
          <GlassCard className="space-y-3 border-l-4 border-l-rose-500 p-5">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-rose-500 px-2.5 py-0.5 text-xs font-bold text-white">
                STEP 1 · 0~5분 (1차 즉각 제압)
              </span>
              <span className="text-xs font-medium text-muted">
                혈관 미확보 시 비강(IN)·직장(PR) 우선!
              </span>
            </div>

            <div className="space-y-2.5">
              <div className="rounded-2xl border border-border/70 bg-background/70 p-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-bold text-foreground">
                    1순위: 미다졸람 ({midazolamConc} mg/mL)
                  </p>
                  <p className="font-mono text-lg font-extrabold tabular-nums text-accent">
                    {midazolamIv.volumeText}
                  </p>
                </div>
                <p className="mt-1 text-xs text-muted">
                  • <strong>IV / IM / 비강 분무(IN) 모두 동일 부피</strong> ({midazolamIn.massText}, 0.25~0.5 mg/kg) — 경련으로 혈관을 못 잡을 때 주사기 바늘 제거 후 비강 점막 분무가 가장 빠릅니다.
                </p>
              </div>

              <div className="rounded-2xl border border-border/70 bg-background/70 p-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-bold text-foreground">
                    대안: 디아제팜 ({diazepamConc} mg/mL)
                  </p>
                  <p className="font-mono text-base font-bold tabular-nums text-foreground">
                    IV {diazepamIv.volumeText}
                  </p>
                </div>
                <p className="mt-1 text-xs text-muted">
                  • 혈관 미확보 <strong>직장 투여(PR, 1~2 mg/kg)</strong>:{" "}
                  <strong className="text-foreground">{diazepamPr.volumeText}</strong>{" "}
                  (IM 근육주사는 흡수 불량으로 비권장
                  {species === "cat" ? " · 고양이 반복 투여 시 급성 간괴사 주의!" : ""})
                </p>
              </div>

              <div className="rounded-2xl bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-950 dark:text-amber-200">
                <p className="font-bold">⚡ 대사성 발작 즉시 확인 (혈당 · 칼슘)</p>
                <p className="mt-1">
                  • <strong>저혈당(BG &lt; 60)</strong>: {dexPercent}% 포도당{" "}
                  <strong>{formatRange(dexStockMinMl, dexStockMaxMl, "mL")}</strong> +
                  생리식염수{" "}
                  <strong>
                    {formatRange(dexSalineDiluentMinMl, dexSalineDiluentMaxMl, "mL")}
                  </strong>{" "}
                  (1:3 희석) 5분 완속 IV
                </p>
                <p className="mt-0.5">
                  • <strong>저칼슘(산욕기 테타니)</strong>: 10% 글루콘산칼슘{" "}
                  <strong>{caRescue.volumeText}</strong> 10~20분 완속 IV (서맥 시 중단)
                </p>
              </div>
            </div>
          </GlassCard>

          {/* STEP 2: 비진정성 유지 항경련제 즉시 부하 */}
          <GlassCard className="space-y-3 border-l-4 border-l-amber-500 p-5">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">
                STEP 2 · 재발 차단 부하 (발작 멈춰도 투여)
              </span>
              <span className="text-xs font-medium text-muted">
                벤조디아제핀 약효는 15~20분뿐!
              </span>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/70 p-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-bold text-foreground">
                  케프라 / 레베티라세탐 ({levetiracetamConc} mg/mL)
                </p>
                <p className="font-mono text-lg font-extrabold tabular-nums text-accent">
                  {keppraLoad.volumeText}
                </p>
              </div>
              <p className="mt-1 text-xs text-muted">
                • 30 ~ 60 mg/kg ({keppraLoad.massText}) 생리식염수 동량 희석 5~10분 완속 IV (IM 가능).{" "}
                <strong>간질환·노령·고양이·심폐 불안정 환축의 최우선 안전 선택!</strong>
              </p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/70 p-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-bold text-foreground">
                  페노바르비탈 부하 ({phenoConc} mg/mL · 1회 4 mg/kg)
                </p>
                <p className="font-mono text-lg font-extrabold tabular-nums text-foreground">
                  1회 {phenoSingle.volumeMl} mL ({phenoSingle.totalMg} mg)
                </p>
              </div>
              <p className="mt-1 text-xs text-muted">
                • 호흡·혈압 억제 방지를 위해{" "}
                <strong className="text-danger">
                  최소 {phenoMinInfusionMinutes}분 이상 천천히(≤ 1 mg/kg/min)
                </strong>{" "}
                정맥 주입하세요. (발현까지 15~20분 소요)
              </p>

              {/* 페노바르비탈 누적 부하 트래커 */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface/80 px-3 py-2">
                <span className="text-xs font-semibold text-foreground">
                  누적 부하: {phenoBolusCount}회 ({phenoCumulativeMgKg} / 20 mg/kg)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={phenoBolusCount >= 5}
                    onClick={() => setPhenoBolusCount((c) => Math.min(5, c + 1))}
                    className="min-h-8 rounded-lg bg-accent px-2.5 text-xs font-semibold text-white disabled:opacity-40"
                  >
                    + 1회 투여 기록
                  </button>
                  {phenoBolusCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => setPhenoBolusCount(0)}
                      className="min-h-8 rounded-lg border border-border px-2 text-xs text-muted"
                    >
                      초기화
                    </button>
                  ) : null}
                </div>
              </div>
              {phenoCumulativeMgKg >= 16 ? (
                <p className="mt-1.5 text-xs font-bold text-danger">
                  🚨 누적 부하 상한(16~20 mg/kg) 도달! 추가 볼루스 대신 STEP 3 난치성 CRI로 전환하세요.
                </p>
              ) : null}
            </div>
          </GlassCard>

          {/* STEP 3: 15~30분+ 불응성 경련 -> 원클릭 시린지 CRI 연결 */}
          <GlassCard className="space-y-3 border-l-4 border-l-indigo-500 p-5">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-xs font-bold text-white">
                STEP 3 · 불응성 SE (시린지 CRI 전환)
              </span>
              <span className="text-xs font-medium text-muted">
                버튼 클릭 시 탭 4 조제법 즉시 계산
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex flex-col gap-2 rounded-2xl border border-border/70 bg-background/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-foreground">
                    ① 미다졸람 항경련 CRI (0.2 ~ 0.5 mg/kg/hr)
                  </p>
                  <p className="text-xs text-muted">
                    1차 벤조디아제핀에 반응했으나 재발하는 군발·중첩 발작 (차광 필수)
                  </p>
                </div>
                <GlassButton
                  size="sm"
                  onClick={() => onJumpToSyringeCri("MIDAZOLAM_SEIZURE")}
                >
                  💉 CRI 조제 열기 →
                </GlassButton>
              </div>

              <div className="flex flex-col gap-2 rounded-2xl border border-border/70 bg-background/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-foreground">
                    ② 케타민 NMDA 차단 CRI (Ettinger 9판 난치성 핵심!)
                  </p>
                  <p className="text-xs text-muted">
                    볼루스({ketamineConc}mg/mL) <strong>{ketamineSeBolus.volumeText}</strong> 후 0.1~0.5 mg/kg/hr — 30분 이상 지속 시 GABA 내재화·NMDA 과발현 차단
                  </p>
                </div>
                <GlassButton
                  size="sm"
                  onClick={() => onJumpToSyringeCri("KETAMINE_SEIZURE")}
                >
                  💉 CRI 조제 열기 →
                </GlassButton>
              </div>

              <div className="flex flex-col gap-2 rounded-2xl border border-border/70 bg-background/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-foreground">
                    ③ 프로포폴 마취 유도 & CRI (0.1 ~ 0.5 mg/kg/min)
                  </p>
                  <p className="text-xs text-muted">
                    완속 볼루스({propofolConc}mg/mL) <strong>{propofolBolus.volumeText}</strong> —{" "}
                    <strong className="text-danger">기관 삽관·산소·혈압 감시 필수!</strong>
                  </p>
                </div>
                <GlassButton
                  size="sm"
                  onClick={() => onJumpToSyringeCri("PROPOFOL_SEIZURE")}
                >
                  💉 CRI 조제 열기 →
                </GlassButton>
              </div>
            </div>
          </GlassCard>

          {/* STEP 4: 뇌부종 ICP 제어 & MGCS 예후 채점기 */}
          <GlassCard className="space-y-3 border-l-4 border-l-emerald-500 p-5">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                STEP 4 · 두개내압(ICP) 하강 & MGCS 혼수 척도
              </span>
              <span className="text-xs font-medium text-muted">
                두부 30° 거상 · 경정맥 채혈 금지!
              </span>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/70 p-3.5 text-xs leading-relaxed">
              <p className="text-sm font-bold text-foreground">
                뇌부종 · 쿠싱 반사(서맥 + 고혈압) 의심 시:
              </p>
              <p className="mt-1 text-muted">
                • <strong>20% 만니톨 (0.5~1 g/kg)</strong>:{" "}
                <strong className="font-mono text-sm text-accent">
                  {mannitolBolus.volumeText}
                </strong>{" "}
                (인라인 필터 장착 후 15~20분 완속 IV)
              </p>
              <p className="mt-0.5 text-muted">
                • <strong>7.2% 고장성 식염수 (4 mL/kg)</strong>:{" "}
                <strong className="font-mono text-sm text-foreground">
                  {formatClinicalNumber(w * 4)} mL
                </strong>{" "}
                (저혈량·저혈압 동반 시 만니톨보다 우선 권장)
              </p>
            </div>

            {/* Small Animal Coma Scale (MGCS) 3클릭 채점 */}
            <div className="rounded-2xl border border-border/70 bg-background/60 p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-foreground">
                  🧠 Modified Glasgow Coma Scale (MGCS)
                </p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    mgcsTotal >= 15
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : mgcsTotal >= 9
                        ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                        : "bg-rose-500/15 text-danger"
                  }`}
                >
                  총 {mgcsTotal} / 18점 (
                  {mgcsTotal >= 15
                    ? "예후 양호"
                    : mgcsTotal >= 9
                      ? "예후 주의"
                      : "불량 · 적극 ICP 개입"}
                  )
                </span>
              </div>

              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <select
                  aria-label="MGCS 운동 활동 점수"
                  value={mgcsMotor}
                  onChange={(e) => setMgcsMotor(Number(e.target.value))}
                  className="min-h-9 rounded-xl border border-border bg-surface px-2 text-xs text-foreground"
                >
                  <option value={6}>운동 6: 정상 보행·반사</option>
                  <option value={5}>운동 5: 편마비·사지부전</option>
                  <option value={4}>운동 4: 기립불능·간헐 신전강직</option>
                  <option value={3}>운동 3: 지속적 신전강직</option>
                  <option value={2}>운동 2: 후궁반장(Opisthotonus)</option>
                  <option value={1}>운동 1: 근긴장 소실·반사 소실</option>
                </select>
                <select
                  aria-label="MGCS 뇌간 반사 점수"
                  value={mgcsBrainstem}
                  onChange={(e) => setMgcsBrainstem(Number(e.target.value))}
                  className="min-h-9 rounded-xl border border-border bg-surface px-2 text-xs text-foreground"
                >
                  <option value={6}>뇌간 6: PLR·안구두부반사 정상</option>
                  <option value={5}>뇌간 5: PLR 저하</option>
                  <option value={4}>뇌간 4: 양측 무반응 축동</option>
                  <option value={3}>뇌간 3: 바늘구멍 축동(Pinpoint)</option>
                  <option value={2}>뇌간 2: 편측 무반응 산동</option>
                  <option value={1}>뇌간 1: 양측 무반응 산동</option>
                </select>
                <select
                  aria-label="MGCS 의식 수준 점수"
                  value={mgcsConsciousness}
                  onChange={(e) => setMgcsConsciousness(Number(e.target.value))}
                  className="min-h-9 rounded-xl border border-border bg-surface px-2 text-xs text-foreground"
                >
                  <option value={6}>의식 6: 명료·환경 반응</option>
                  <option value={5}>의식 5: 침울·섬망</option>
                  <option value={4}>의식 4: 반혼수(시각 반응)</option>
                  <option value={3}>의식 3: 반혼수(청각 반응)</option>
                  <option value={2}>의식 2: 반혼수(통증만 반응)</option>
                  <option value={1}>의식 1: 완전 혼수(무반응)</option>
                </select>
              </div>
            </div>
          </GlassCard>
        </div>
      ) : null}

      {/* ===================================================================== */}
      {/* 코드 2: 급성 고칼륨혈증 (고양이 요도폐색 UO · 애디슨 위기 · AKI)      */}
      {/* ===================================================================== */}
      {activeCode === "hyperkalemia" ? (
        <GlassCard className="space-y-4 p-5 sm:p-6">
          <div>
            <span className="rounded-full bg-rose-500/15 px-3 py-0.5 text-xs font-bold text-danger">
              서맥 · T파 상승 · P파 소실 응급 심근 보호
            </span>
            <h3 className="mt-1.5 text-base font-bold text-foreground">
              ⚡ 생명을 위협하는 급성 고칼륨혈증 (K+ &gt; 7.0~7.5 mEq/L 또는 서맥) 처치 순서
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/5 p-4">
              <p className="text-xs font-bold text-danger">
                1단계 (즉시): 심근 세포막 안정화
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                10% 글루콘산칼슘 ({caGluConc} mg/mL)
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-danger">
                {caRescue.volumeText}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                0.5 ~ 1.0 mL/kg을 <strong>10~15분에 걸쳐 ECG 감시 하에 완속 IV</strong>.
                (혈중 K+를 낮추지는 않으나 30~60초 내 심정지를 방어하며 30~60분 지속됩니다.)
              </p>
            </div>

            <div className="rounded-2xl border border-accent/40 bg-accent-soft/40 p-4">
              <p className="text-xs font-bold text-accent">
                2단계: 칼륨 세포 내 이동 (인슐린 + 포도당 쌍!)
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                속효성 인슐린 0.25 U/kg IV
              </p>
              <p className="mt-1 font-mono text-xl font-extrabold tabular-nums text-accent">
                {hyperKInsulinUnits} U + {dexPercent}% 포도당 {hyperKDextroseStockMl} mL
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                • 인슐린 <strong>1 U당 포도당 2 g({hyperKDextroseGrams} g)</strong>을 생리식염수{" "}
                <strong>{formatClinicalNumber(hyperKDextroseStockMl * 3)} mL</strong>에 1:3 희석해 함께 투여 후, 지연성 저혈당 방지를 위해{" "}
                <strong>2.5~5% 포도당 수액을 6시간 이상 유지</strong>하고 매시간 혈당을 체크하세요!
              </p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/70 p-4">
              <p className="text-xs font-bold text-foreground">
                3단계: 베타-2 작용제 / 원인 해소
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                터부탈린 (0.01 mg/kg IM/SC)
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-foreground">
                {formatClinicalNumber(w * 0.01)} mg
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                • 인슐린 투여가 부담스러운 경우 병용/대안 가능.
                <br />• 0.9% 생리식염수 수액 개시 및 요도 개통(UO) / 덱사메타손(애디슨 의심 시 ACTH 자극검사 방해 없음) 즉시 병행.
              </p>
            </div>
          </div>
        </GlassCard>
      ) : null}

      {/* ===================================================================== */}
      {/* 코드 3: 급성 심원성 폐수종 (Acute CHF Stage C — FONP)                 */}
      {/* ===================================================================== */}
      {activeCode === "acute_chf" ? (
        <GlassCard className="space-y-4 p-5 sm:p-6">
          <div className="rounded-2xl border border-rose-500/45 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-950 dark:text-rose-200">
            🚨 [Ettinger 9판 p.1280 절대 원칙] 급성 울혈성 심부전(폐수종) 환축에게
            일반 정맥 수액(IV Fluid)을 틀면 폐수종이 급격히 악화됩니다! 약물 희석 외
            유지 수액은 금기입니다.
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <div className="rounded-2xl border border-border/70 bg-background/70 p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-foreground">
                  1. Furosemide 응급 볼루스 ({furoConc} mg/mL)
                </p>
                <GlassButton
                  size="sm"
                  onClick={() => onJumpToSyringeCri("FUROSEMIDE_CRI")}
                >
                  💉 푸로세미드 CRI →
                </GlassButton>
              </div>
              <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-accent">
                {furoAcuteBolus.volumeText} IV / IM
              </p>
              <p className="mt-1 text-xs text-muted">
                • {species === "cat" ? "고양이 보수적 용량 1 ~ 2 mg/kg (과량 시 급성 신부전 주의!)" : "개 2 ~ 4 mg/kg"} ({furoAcuteBolus.massText}). 호흡수가 감소할 때까지 1~2시간 간격 재평가 또는 <strong>0.5~1 mg/kg/hr 소량 시린지 CRI</strong> 전환 (일일 총량 ≤ 12 mg/kg).
              </p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/70 p-4">
              <p className="text-sm font-bold text-foreground">
                2. 산소 케이지 + 호흡곤란 불안 진정 (Butorphanol 10 mg/mL)
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-foreground">
                {butorphanolSedation.volumeText} IM / IV
              </p>
              <p className="mt-1 text-xs text-muted">
                • 0.2 ~ 0.25 mg/kg. 극심한 호흡 패닉과 교감신경 항진을 낮춰 산소 소비량과 폐혈관 부하를 즉각 줄여줍니다. (흉수 의심 고양이는 흉수 천자가 최우선!)
              </p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/70 p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-foreground">
                  3A. 저혈압 · 저박출 동반 시 (심원성 쇼크)
                </p>
                <GlassButton
                  size="sm"
                  material="tinted"
                  onClick={() => onJumpToSyringeCri("DOBUTAMINE")}
                  className="bg-accent text-white"
                >
                  💉 도부타민 CRI →
                </GlassButton>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                수축기 혈압 &lt; 85~90 mmHg, 냉감, 창백 동반 시 이뇨제 단독으로는 관류가 무너집니다.{" "}
                <strong>도부타민 시린지 CRI ({species === "cat" ? "고양이 1~5" : "개 2~15"} µg/kg/min)</strong>로 심근 수축력을 즉시 보조하세요.
              </p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/70 p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-foreground">
                  3B. 혈압 유지 · 난치성 전격 폐수종 (혈액성 포말)
                </p>
                <GlassButton
                  size="sm"
                  onClick={() => onJumpToSyringeCri("NITROPRUSSIDE")}
                >
                  💉 니트로프루시드 CRI →
                </GlassButton>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                혈압 감시 하에 <strong>니트로프루시드 CRI (1~5 µg/kg/min, 은박 차광 필수)</strong>로 좌심방 압력을 빠르게 낮추고, 삼킴 가능 즉시{" "}
                <strong>피모벤단 ({formatRange(w * 0.25, w * 0.3, "mg")} PO)</strong>을 투여합니다.
              </p>
            </div>
          </div>
        </GlassCard>
      ) : null}

      {/* ===================================================================== */}
      {/* 코드 4: 아나필락시스 쇼크 & GDV/비장 심실성 빈맥(VT)                  */}
      {/* ===================================================================== */}
      {activeCode === "anaphylaxis_vt" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <GlassCard className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-foreground">
                🐝 급성 아나필락시스 쇼크 (백신·항생제·곤충·조영제)
              </h3>
              <GlassButton
                size="sm"
                onClick={() => onJumpToSyringeCri("EPINEPHRINE")}
              >
                💉 에피네프린 CRI →
              </GlassButton>
            </div>
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/5 p-3.5">
              <p className="text-xs font-bold text-danger">
                1순위 생명 구조약: 에피네프린 ({epiConc} mg/mL) 0.01 mg/kg IM
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-danger">
                {epiAnaphylaxisIm.volumeMl} mL IM ({epiAnaphylaxisIm.totalMg} mg)
              </p>
              <p className="mt-1 text-xs text-muted">
                • 허벅지 근육(IM) 즉시 주사 (5~15분 간격 반복 가능). 허탈·중증 저혈압 지속 시{" "}
                <strong>에피네프린 CRI (0.05 µg/kg/min~)</strong> 및 등장성 수액 쇼크 볼루스(
                <strong>1차 {shockFluidAliquotMl} mL / 15분</strong>)를 병행하세요.
              </p>
            </div>
            <p className="text-xs leading-relaxed text-muted">
              • 2차 보조(에피네프린 대체 불가): <strong>디펜히드라민 {formatClinicalNumber(w * 2)} mg IM</strong> (2 mg/kg) +{" "}
              <strong>덱사메타손 {formatRange(w * 0.1, w * 0.2, "mg")} IV</strong> (후기 이상성 반응 억제)
            </p>
          </GlassCard>

          <GlassCard className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-foreground">
                💓 심실성 빈맥 (VT · GDV / 비장종양 / 심근허혈)
              </h3>
              {species === "dog" ? (
                <GlassButton
                  size="sm"
                  onClick={() => onJumpToSyringeCri("LIDOCAINE_VT")}
                >
                  💉 리도카인 CRI →
                </GlassButton>
              ) : null}
            </div>

            {species === "cat" ? (
              <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs leading-relaxed text-rose-950 dark:text-rose-200">
                🚨 <strong>[고양이 리도카인 IV 주의/금기]</strong> 고양이는 리도카인 정맥 투여 시 심각한 서맥·심정지·경련 독성이 발생하므로, 고양이 심실성 빈맥에는 에스몰롤(50~100 µg/kg/min) 또는 소량 프로프라놀롤/소탈롤을 우선 검토하세요. (Ettinger Table 77.1)
              </div>
            ) : (
              <div className="rounded-2xl border border-border/70 bg-background/70 p-3.5">
                <p className="text-xs font-bold text-accent">
                  개 1차 선택: 2% 리도카인 (무에피네프린 · {lidoConc} mg/mL) 2 mg/kg 볼루스
                </p>
                <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-accent">
                  1회 {lidocaineVtBolus.volumeMl} mL ({lidocaineVtBolus.totalMg} mg) 완속 IV
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  • 심박수 &gt; 180 bpm, R-on-T 현상, 혈압 저하 동반 VT에서 2분 간격으로 최대 3~4회(총 상한 8 mg/kg ={" "}
                  <strong>{formatClinicalNumber((w * 8) / lidoConc)} mL</strong>)까지 투여 가능.
                  <br />• 동성 리듬 전환 시 즉시 <strong>리도카인 CRI (25~80 µg/kg/min)</strong>로 유지하세요. 불응 시 저칼륨·저마그네슘 교정 및 아미오다론을 검토합니다.
                </p>
              </div>
            )}
          </GlassCard>
        </div>
      ) : null}
    </div>
  );
}
