// =============================================================================
// 결정론적(Deterministic) 수의 임상 검증 · 용량 · 수액 · CRI · 고장성식염수 · 수혈 계산 엔진
// 주의: 환자 안전을 위해 모든 약물·수액·수혈 투여량은 AI가 아닌 이 모듈의 검증된 수식으로만 계산합니다.
// =============================================================================

export const MIN_WEIGHT_KG = 0.1;
export const MAX_WEIGHT_KG = 120;
export const SMALL_PATIENT_THRESHOLD_KG = 2.0;
export const LARGE_DOG_THRESHOLD_KG = 40.0;
export const LARGE_CAT_THRESHOLD_KG = 7.0;
export const MICRO_VOLUME_THRESHOLD_ML = 0.05;
export const MG_TO_MCG_FACTOR = 1000;
export const MG_TO_GRAM_DIVISOR = 1000;

const EMAIL_PATTERN = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;

/**
 * 환축 체중(kg) 입력값을 검증합니다. (허용 범위: 0.1 ~ 120 kg)
 * @param {unknown} rawValue
 * @returns {{ ok: true, weightKg: number } | { ok: false, error: string }}
 */
export function validateWeightKg(rawValue) {
  if (rawValue === null || rawValue === undefined || rawValue === "") {
    return {
      ok: false,
      error: "환축 체중(kg)을 입력해 주세요. (0.1 ~ 120 kg)",
    };
  }

  const parsed =
    typeof rawValue === "number" ? rawValue : Number(String(rawValue).trim());

  if (!Number.isFinite(parsed)) {
    return {
      ok: false,
      error: "체중은 숫자로 입력해 주세요. (예: 4.5)",
    };
  }

  if (parsed < MIN_WEIGHT_KG) {
    return {
      ok: false,
      error: `최소 체중은 ${MIN_WEIGHT_KG} kg(100g) 이상이어야 합니다. 단위(g ↔ kg)를 확인해 주세요.`,
    };
  }

  if (parsed > MAX_WEIGHT_KG) {
    return {
      ok: false,
      error: `최대 허용 체중(${MAX_WEIGHT_KG} kg)을 초과했습니다. 그램(g) 단위로 잘못 입력하지 않았는지 확인해 주세요.`,
    };
  }

  const normalized = Math.round(parsed * 100) / 100;
  return { ok: true, weightKg: normalized };
}

/**
 * 수치 크기에 맞춰 임상 현장에서 읽기 쉬운 소수점 자릿수로 포맷합니다.
 * @param {number} value
 * @returns {string}
 */
export function formatClinicalNumber(value) {
  if (!Number.isFinite(value) || value <= 0) return "0";
  let decimals = 2;
  if (value < 0.01) {
    decimals = 4;
  } else if (value < 0.1) {
    decimals = 3;
  } else if (value >= 10) {
    decimals = 1;
  }
  return parseFloat(value.toFixed(decimals)).toString();
}

/**
 * 최소값~최대값 범위를 단일 값 또는 '최소 ~ 최대 단위' 문자열로 변환합니다.
 * @param {number} minVal
 * @param {number} maxVal
 * @param {string} unit
 * @returns {string}
 */
export function formatRange(minVal, maxVal, unit) {
  const minStr = formatClinicalNumber(minVal);
  const maxStr = formatClinicalNumber(maxVal);
  return minStr === maxStr
    ? `${minStr} ${unit}`
    : `${minStr} ~ ${maxStr} ${unit}`;
}

/**
 * 총 약물 질량(mg) 크기에 맞춰 µg(0.1mg 미만), mg, g(1000mg 이상)으로 변환합니다.
 * @param {number} minMg
 * @param {number} maxMg
 * @returns {string}
 */
export function formatDoseMass(minMg, maxMg) {
  if (maxMg < 0.1) {
    return formatRange(
      minMg * MG_TO_MCG_FACTOR,
      maxMg * MG_TO_MCG_FACTOR,
      "µg",
    );
  }
  if (minMg >= MG_TO_GRAM_DIVISOR) {
    return formatRange(
      minMg / MG_TO_GRAM_DIVISOR,
      maxMg / MG_TO_GRAM_DIVISOR,
      "g",
    );
  }
  return formatRange(minMg, maxMg, "mg");
}

/**
 * 최소~최대 단위 용량(mg/kg) 범위 기반 주사 부피(mL) 및 총 약물 질량을 계산합니다.
 */
export function calculateDrugVolumeRange({
  weightKg,
  minMgKg,
  maxMgKg,
  concentrationMgMl,
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (
    !Number.isFinite(minMgKg) ||
    !Number.isFinite(maxMgKg) ||
    minMgKg <= 0 ||
    maxMgKg < minMgKg
  ) {
    throw new Error("권장 용량 범위(minMgKg ~ maxMgKg)가 올바르지 않습니다.");
  }
  if (!Number.isFinite(concentrationMgMl) || concentrationMgMl <= 0) {
    throw new Error("약물 농도(mg/mL)는 0보다 큰 숫자여야 합니다.");
  }

  const w = weightCheck.weightKg;
  const minMg = w * minMgKg;
  const maxMg = w * maxMgKg;
  const minMl = minMg / concentrationMgMl;
  const maxMl = maxMg / concentrationMgMl;
  const isMicroVolume = minMl > 0 && minMl < MICRO_VOLUME_THRESHOLD_ML;

  return {
    minMg,
    maxMg,
    minMl,
    maxMl,
    isMicroVolume,
    volumeText: formatRange(minMl, maxMl, "mL"),
    massText: formatDoseMass(minMg, maxMg),
  };
}

/**
 * 단일 용량(mg/kg) 주사제 투여량(mg 및 mL)을 오차 없이 계산합니다.
 */
export function calculateInjectionVolume({
  weightKg,
  doseMgKg,
  concentrationMgMl,
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (!Number.isFinite(doseMgKg) || doseMgKg <= 0) {
    throw new Error("단위 용량(mg/kg)은 0보다 큰 숫자여야 합니다.");
  }
  if (!Number.isFinite(concentrationMgMl) || concentrationMgMl <= 0) {
    throw new Error("약물 농도(mg/mL)는 0보다 큰 숫자여야 합니다.");
  }

  const totalMg = weightCheck.weightKg * doseMgKg;
  const rawVolumeMl = totalMg / concentrationMgMl;

  const roundedMl =
    rawVolumeMl < 0.1
      ? Math.round(rawVolumeMl * 1000) / 1000
      : Math.round(rawVolumeMl * 100) / 100;

  const roundedMg = Math.round(totalMg * 1000) / 1000;

  return {
    totalMg: roundedMg,
    volumeMl: roundedMl,
    requiresMicroSyringeOrDilution:
      rawVolumeMl > 0 && rawVolumeMl < MICRO_VOLUME_THRESHOLD_ML,
  };
}

/**
 * 내과 입원·수술 환축의 시간당 유지 수액 속도(mL/hr) 및 교정 속도를 계산합니다.
 */
export function calculateFluidTherapyPlan({
  species,
  weightKg,
  dehydrationPercent = 0,
  correctionHours = 24,
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (species !== "dog" && species !== "cat") {
    throw new Error("동물 종은 'dog' 또는 'cat'이어야 합니다.");
  }
  if (
    !Number.isFinite(dehydrationPercent) ||
    dehydrationPercent < 0 ||
    dehydrationPercent > 15
  ) {
    throw new Error("탈수율(%)은 0 ~ 15 사이의 값이어야 합니다.");
  }
  if (
    !Number.isFinite(correctionHours) ||
    correctionHours < 1 ||
    correctionHours > 72
  ) {
    throw new Error("탈수 교정 시간은 1 ~ 72시간 사이여야 합니다.");
  }

  const factor = species === "dog" ? 132 : 80;
  const maintenanceMlPerDay = factor * Math.pow(weightCheck.weightKg, 0.75);
  const maintenanceMlPerHr = maintenanceMlPerDay / 24;

  const deficitMl = weightCheck.weightKg * dehydrationPercent * 10;
  const deficitMlPerHr = deficitMl > 0 ? deficitMl / correctionHours : 0;
  const totalMlPerHr = maintenanceMlPerHr + deficitMlPerHr;

  return {
    maintenanceMlPerDay: Math.round(maintenanceMlPerDay),
    maintenanceMlPerHr: Math.round(maintenanceMlPerHr * 10) / 10,
    deficitMl: Math.round(deficitMl),
    deficitMlPerHr: Math.round(deficitMlPerHr * 10) / 10,
    totalMlPerHr: Math.round(totalMlPerHr * 10) / 10,
  };
}

// =============================================================================
// [신규 1] 500 mL / 100 mL / 50 mL 수액백·시린지 기준 다중 약물 CRI 조제 계산기
// (BLK · TLK · MLK · FLK · 고양이 리도카인 제외 프로토콜 · 단독 CRI 공통 공식)
// 공식: 수액백 첨가 약물량(mg) = (목표 용량[mg/kg/hr] ÷ 수액 속도[mL/kg/hr]) × 백 총부피(mL)
//       첨가 전 수액백에서 먼저 빼낼 수액량(mL) = 모든 첨가 약물 부피(mL)의 합
// =============================================================================
export function calculateCriMixture({
  weightKg,
  bagVolumeMl,
  fluidRateMlKgHr,
  ingredients,
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (!Number.isFinite(bagVolumeMl) || bagVolumeMl <= 0) {
    throw new Error("수액백/시린지 기준 용량(mL)은 0보다 커야 합니다.");
  }
  if (!Number.isFinite(fluidRateMlKgHr) || fluidRateMlKgHr <= 0) {
    throw new Error("시간당 수액 주입 속도(mL/kg/hr)는 0보다 커야 합니다.");
  }
  if (!Array.isArray(ingredients) || ingredients.length === 0) {
    throw new Error("최소 1개 이상의 CRI 약물 성분이 필요합니다.");
  }

  const w = weightCheck.weightKg;
  const rawPumpRateMlHr = w * fluidRateMlKgHr;
  const pumpRateMlHr =
    rawPumpRateMlHr < 1
      ? Math.round(rawPumpRateMlHr * 100) / 100
      : Math.round(rawPumpRateMlHr * 10) / 10;

  const durationHours =
    Math.round((bagVolumeMl / rawPumpRateMlHr) * 10) / 10;

  let rawTotalDrugMl = 0;

  const items = ingredients.map((ing) => {
    if (!Number.isFinite(ing.doseMgKgHr) || ing.doseMgKgHr <= 0) {
      throw new Error(`${ing.name}: CRI 목표 용량(mg/kg/hr)이 올바르지 않습니다.`);
    }
    if (!Number.isFinite(ing.concentrationMgMl) || ing.concentrationMgMl <= 0) {
      throw new Error(`${ing.name}: 바이알 농도(mg/mL)가 올바르지 않습니다.`);
    }

    const totalMgToAdd = (ing.doseMgKgHr / fluidRateMlKgHr) * bagVolumeMl;
    const rawMlToAdd = totalMgToAdd / ing.concentrationMgMl;
    rawTotalDrugMl += rawMlToAdd;

    const loadingDoseMgKg =
      typeof ing.loadingDoseMgKg === "number" && ing.loadingDoseMgKg > 0
        ? ing.loadingDoseMgKg
        : null;
    const loadingMg = loadingDoseMgKg !== null ? w * loadingDoseMgKg : null;
    const loadingMl =
      loadingMg !== null ? loadingMg / ing.concentrationMgMl : null;

    return {
      id: ing.id,
      name: ing.name,
      doseMgKgHr: ing.doseMgKgHr,
      concentrationMgMl: ing.concentrationMgMl,
      totalMgToAdd: Math.round(totalMgToAdd * 1000) / 1000,
      totalMassText: formatDoseMass(totalMgToAdd, totalMgToAdd),
      volumeMlToAdd:
        rawMlToAdd < 0.1
          ? Math.round(rawMlToAdd * 1000) / 1000
          : Math.round(rawMlToAdd * 100) / 100,
      volumeText: formatClinicalNumber(rawMlToAdd) + " mL",
      isMicroVolume: rawMlToAdd > 0 && rawMlToAdd < MICRO_VOLUME_THRESHOLD_ML,
      loadingText:
        loadingMl !== null && loadingMg !== null
          ? `${formatClinicalNumber(loadingMl)} mL (${formatDoseMass(loadingMg, loadingMg)})`
          : null,
    };
  });

  const fluidToWithdrawMl =
    rawTotalDrugMl < 1
      ? Math.round(rawTotalDrugMl * 100) / 100
      : Math.round(rawTotalDrugMl * 10) / 10;

  const baseFluidRemainingMl =
    Math.round(Math.max(0, bagVolumeMl - rawTotalDrugMl) * 10) / 10;

  return {
    bagVolumeMl,
    fluidRateMlKgHr,
    pumpRateMlHr,
    durationHours,
    fluidToWithdrawMl,
    baseFluidRemainingMl,
    isOverflow: rawTotalDrugMl >= bagVolumeMl * 0.85,
    items,
  };
}

// =============================================================================
// [신규 2] 고장성 식염수(Hypertonic Saline 3% · 7.2% · 7.5%) 정밀 희석 조제 & 환자 투여량
// 질량 보존 교차식(Alligation): C_stock * V_stock + C_base * V_base = C_target * V_total
// => V_stock = V_total * (C_target - C_base) / (C_stock - C_base)
// =============================================================================
export function calculateHypertonicSalineRecipe({
  weightKg,
  targetPercent = 7.2,
  totalMakeVolumeMl = 100,
  stockPercent = 10,
  basePercent = 0.9,
  doseMlKg = 4,
  infusionMinutes = 15,
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (
    !Number.isFinite(targetPercent) ||
    !Number.isFinite(stockPercent) ||
    !Number.isFinite(basePercent) ||
    basePercent < 0 ||
    targetPercent <= basePercent ||
    stockPercent <= targetPercent
  ) {
    throw new Error(
      "고농도 NaCl 원액 농도(%)는 목표 농도(%)보다 높아야 하며, 목표 농도는 베이스 수액 농도(%)보다 높아야 합니다.",
    );
  }
  if (!Number.isFinite(totalMakeVolumeMl) || totalMakeVolumeMl <= 0) {
    throw new Error("조제할 목표 총 부피(mL)는 0보다 커야 합니다.");
  }
  if (!Number.isFinite(doseMlKg) || doseMlKg <= 0 || doseMlKg > 10) {
    throw new Error("환축 투여 용량(mL/kg)은 0.1 ~ 10 mL/kg 범위여야 합니다.");
  }
  if (!Number.isFinite(infusionMinutes) || infusionMinutes < 5 || infusionMinutes > 60) {
    throw new Error("권장 주입 시간(분)은 5 ~ 60분 사이여야 합니다.");
  }

  const ratio = (targetPercent - basePercent) / (stockPercent - basePercent);
  const rawStockMl = totalMakeVolumeMl * ratio;
  const rawBaseMl = totalMakeVolumeMl - rawStockMl;

  const stockVolumeMl = Math.round(rawStockMl * 10) / 10;
  const baseVolumeMl = Math.round(rawBaseMl * 10) / 10;

  const rawPatientDoseMl = weightCheck.weightKg * doseMlKg;
  const patientDoseMl =
    rawPatientDoseMl < 10
      ? Math.round(rawPatientDoseMl * 100) / 100
      : Math.round(rawPatientDoseMl * 10) / 10;

  const pumpRateMlHr =
    Math.round(((rawPatientDoseMl / infusionMinutes) * 60) * 10) / 10;

  return {
    targetPercent,
    totalMakeVolumeMl,
    stockPercent,
    basePercent,
    stockVolumeMl,
    baseVolumeMl,
    withdrawFromBaseBagMl: stockVolumeMl,
    patientDoseMl,
    infusionMinutes,
    pumpRateMlHr,
    insufficientBatchWarning: rawPatientDoseMl > totalMakeVolumeMl,
  };
}

// =============================================================================
// [신규 3] Ettinger 수혈의학(Transfusion Medicine) 공식 기반 수혈량 · 속도 · 전처치 계산
// - 적혈구 제제(pRBC / Whole Blood):
//   수혈량(mL) = 체중(kg) × 종별 혈액량(개 90, 고양이 60 mL/kg) × ((목표 PCV - 현재 PCV) / 공혈백 PCV)
// - 신선동결혈장(FFP): 10 ~ 20 mL/kg
// - 초기 30분 관찰 속도: 0.5 mL/kg/hr -> 이상 없을 시 총 4시간 이내 완료 속도(심장병은 1~2 mL/kg/hr 상한)
// =============================================================================
export function calculateTransfusionPlan({
  species,
  weightKg,
  productType,
  currentPcv = 12,
  targetPcv = 25,
  donorPcv,
  bloodVolumeMlKg,
  plasmaDoseMlKg = 15,
  hasCardiacOrOverloadRisk = false,
  hasPriorAllergicHistory = false,
  diphenhydramineConcMgMl = 50,
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (species !== "dog" && species !== "cat") {
    throw new Error("동물 종은 'dog' 또는 'cat'이어야 합니다.");
  }

  const w = weightCheck.weightKg;
  const bv =
    typeof bloodVolumeMlKg === "number" && bloodVolumeMlKg > 0
      ? bloodVolumeMlKg
      : species === "dog"
        ? 90
        : 60;

  let requiredVolumeMl = 0;
  let ruleOfThumbVolumeMl = null;
  const resolvedDonorPcv =
    typeof donorPcv === "number" && donorPcv > 0
      ? donorPcv
      : productType === "prbc"
        ? 65
        : species === "dog"
          ? 45
          : 38;

  if (productType === "prbc" || productType === "whole_blood") {
    if (
      !Number.isFinite(currentPcv) ||
      !Number.isFinite(targetPcv) ||
      currentPcv <= 0 ||
      targetPcv <= currentPcv ||
      targetPcv > 65
    ) {
      throw new Error(
        "목표 PCV(%)는 현재 환축 PCV(%)보다 높아야 하며 65% 이하여야 합니다.",
      );
    }
    if (resolvedDonorPcv <= targetPcv) {
      throw new Error(
        "공혈 혈액백의 PCV(%)는 환축의 목표 PCV(%)보다 높아야 합니다.",
      );
    }

    const pcvRise = targetPcv - currentPcv;
    requiredVolumeMl = w * bv * (pcvRise / resolvedDonorPcv);

    // Ettinger 임상 간편식: 전혈 2 mL/kg per 1% PCV 상승 / 농축적혈구 1.5 mL/kg per 1% PCV 상승
    const simpleFactor = productType === "prbc" ? 1.5 : 2.0;
    ruleOfThumbVolumeMl = Math.round(w * simpleFactor * pcvRise * 10) / 10;
  } else if (productType === "ffp") {
    if (
      !Number.isFinite(plasmaDoseMlKg) ||
      plasmaDoseMlKg <= 0 ||
      plasmaDoseMlKg > 45
    ) {
      throw new Error("신선동결혈장(FFP) 용량은 1 ~ 45 mL/kg 범위여야 합니다.");
    }
    requiredVolumeMl = w * plasmaDoseMlKg;
  } else {
    throw new Error("지원하지 않는 혈액 제제 유형입니다.");
  }

  const roundedTotalMl = Math.round(requiredVolumeMl * 10) / 10;

  // 1) 초기 15~30분 급성 반응 관찰 속도: 0.5 mL/kg/hr (최소 0.5 mL/hr)
  const initial30MinRateMlHr = Math.max(
    0.5,
    Math.round(w * 0.5 * 10) / 10,
  );
  const initial30MinDeliveredMl =
    Math.round(initial30MinRateMlHr * 0.5 * 10) / 10;

  // 2) 30분 경과 후 이상 반응 없을 때 본 주입 속도 (총 3.5시간 내 완료 목표 vs 심장병 2 mL/kg/hr 제한)
  const remainingMl = Math.max(0, roundedTotalMl - initial30MinDeliveredMl);
  let maintenanceRateMlHr = Math.round((remainingMl / 3.0) * 10) / 10;

  if (hasCardiacOrOverloadRisk) {
    const cardiacCapMlHr = Math.round(w * 2.0 * 10) / 10;
    maintenanceRateMlHr = Math.max(
      0.5,
      Math.min(maintenanceRateMlHr || cardiacCapMlHr, cardiacCapMlHr),
    );
  } else {
    maintenanceRateMlHr = Math.max(1, maintenanceRateMlHr);
  }

  const estimatedTotalHours =
    remainingMl > 0
      ? Math.round((0.5 + remainingMl / maintenanceRateMlHr) * 10) / 10
      : 0.5;

  // 세균 증식 방지를 위한 4시간 한계 초과 여부 (초과 시 냉장 소분 수혈 권고)
  const requiresSplitAliquot = estimatedTotalHours > 4.0;

  // 3) 전처치(과거 알레르기 반응 병력 시에만 Diphenhydramine 2 mg/kg IM, 수혈 20~30분 전)
  const diphenMg = Math.round(w * 2.0 * 100) / 100;
  const diphenMl =
    Math.round((diphenMg / diphenhydramineConcMgMl) * 1000) / 1000;

  // 4) 수혈 부작용 응급 대응 용량 (아나필락시스 Epinephrine 0.01 mg/kg, 시트르산 저칼슘혈증 10% Ca Gluconate 0.5~1 mL/kg)
  const epiRescueMg = Math.round(w * 0.01 * 1000) / 1000;
  const epiRescueMlAt1MgMl = epiRescueMg; // 1 mg/mL 기준
  const caGluconateMinMl = Math.round(w * 0.5 * 100) / 100;
  const caGluconateMaxMl = Math.round(w * 1.0 * 100) / 100;

  return {
    productType,
    bloodVolumeMlKg: bv,
    donorPcv: resolvedDonorPcv,
    totalVolumeMl: roundedTotalMl,
    ruleOfThumbVolumeMl,
    initial30MinRateMlHr,
    initial30MinDeliveredMl,
    maintenanceRateMlHr,
    maintenanceRateMlKgHr: Math.round((maintenanceRateMlHr / w) * 10) / 10,
    estimatedTotalHours,
    requiresSplitAliquot,
    premedication: {
      recommended: Boolean(hasPriorAllergicHistory),
      drugName: "Diphenhydramine (디펜히드라민)",
      doseMgKg: 2.0,
      totalMg: diphenMg,
      volumeMl: diphenMl,
      timingNote: hasPriorAllergicHistory
        ? "과거 알레르기성 수혈 반응 병력이 있으므로 수혈 시작 20~30분 전 근육주사(IM) 권장 (Ettinger 기준)"
        : "첫 수혈·무증상 환축의 루틴 예방적 항히스타민·스테로이드 전처치는 비권장됩니다. (용혈 반응을 막지 못하며 초기 발열 징후를 은폐할 수 있음 — 혈액형·교차시험이 핵심!)",
    },
    emergencyRescue: {
      epinephrine1MgMlVolume: epiRescueMlAt1MgMl,
      calciumGluconate10VolumeRangeText: formatRange(
        caGluconateMinMl,
        caGluconateMaxMl,
        "mL",
      ),
    },
  };
}

/**
 * 환축의 체중·종·BCS·위험 플래그를 바탕으로 상단 임상 안전 배너 경고를 생성합니다.
 */
export function evaluateClinicalSafetyAlerts({
  species,
  weightKg,
  bcs = null,
  riskFlags = [],
}) {
  const alerts = [];
  const check = validateWeightKg(weightKg);
  if (!check.ok) return [check.error];

  const w = check.weightKg;

  if (w <= SMALL_PATIENT_THRESHOLD_KG) {
    alerts.push(
      `초소형 환축(${w} kg): 미량 투여 오차 방지를 위해 인슐린 주사기(0.3~0.5 mL) 사용 또는 생리식염수 희석 투여와 체온 유지에 각별히 유의하세요.`,
    );
  }

  if (species === "dog" && w >= LARGE_DOG_THRESHOLD_KG) {
    alerts.push(
      `대형견(${w} kg): 체표면적 대비 대사율이 낮으므로 진정제·유도마취제는 제지방 체중(Lean Body Weight) 기준으로 감량 투여를 권장합니다.`,
    );
  }

  if (
    species === "cat" &&
    (w >= LARGE_CAT_THRESHOLD_KG || (bcs && bcs >= 7))
  ) {
    alerts.push(
      `과체중·대형묘(${w} kg): 비만묘는 실제 체중 기준 투여 시 과량 위험이 높으므로 이상 체중(Lean Body Weight) 기준으로 용량을 산정하세요.`,
    );
  } else if (species === "dog" && bcs && bcs >= 8) {
    alerts.push(
      `비만 환축(BCS ${bcs}/9): 지방 분포가 적은 친수성 약물 및 마취 유도제는 제지방 체중(약 15~25% 감량) 기준으로 계산하세요.`,
    );
  }

  if (
    riskFlags.includes("shock_dehydration") &&
    riskFlags.includes("renal_disease")
  ) {
    alerts.push(
      "고위험 복합 상태(쇼크/탈수 + 신부전): NSAIDs 투여 절대 금기 및 마취 진입 전 순환 혈류량·전해질 교정이 최우선입니다.",
    );
  }

  return alerts;
}

/**
 * 접근 관리용 이메일 주소를 정규화하고 검증합니다.
 */
export function normalizeAccessEmail(rawEmail) {
  if (typeof rawEmail !== "string") return null;
  const cleaned = rawEmail.trim().toLowerCase();
  if (!cleaned || cleaned.length > 254 || !EMAIL_PATTERN.test(cleaned)) {
    return null;
  }
  return cleaned;
}

// =============================================================================
// [신규 4] 시린지 펌프 단독 조제 CRI 엔진 (µg/kg/min · mg/kg/hr · mU/kg/min)
// (도부타민 · 노르에피네프린 · 에피네프린 · 도파민 · 바소프레신 · 니트로프루시드 · 푸로세미드 · 항경련 CRI)
// - 기준 펌프 속도(예: 2 mL/hr)에 맞춘 시린지(25/50 mL) 역산 희석 조제 지원
// - 원액 필요량이 주사기 부피를 초과할 경우 자동으로 '원액 단독 구동 모드'로 안전 전환
// - 혈압/반응에 따라 1초 만에 속도를 조절할 수 있는 단계별 티트레이션 표(mL/hr) 자동 산출
// =============================================================================
export function calculateSyringePumpCri({
  weightKg,
  doseValue,
  doseUnit,
  stockConcentration,
  syringeVolumeMl = 50,
  desiredPumpRateMlHr = 2,
  forceUndiluted = false,
  titrationSteps = [],
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (!Number.isFinite(doseValue) || doseValue <= 0) {
    throw new Error("목표 CRI 용량은 0보다 큰 숫자여야 합니다.");
  }
  if (
    doseUnit !== "mcg_kg_min" &&
    doseUnit !== "mg_kg_hr" &&
    doseUnit !== "mu_kg_min"
  ) {
    throw new Error("지원하지 않는 CRI 용량 단위입니다.");
  }
  if (!Number.isFinite(stockConcentration) || stockConcentration <= 0) {
    throw new Error("원액 바이알 농도는 0보다 큰 숫자여야 합니다.");
  }
  if (!Number.isFinite(syringeVolumeMl) || syringeVolumeMl <= 0) {
    throw new Error("시린지/백 조제 총 부피(mL)는 0보다 커야 합니다.");
  }
  if (!Number.isFinite(desiredPumpRateMlHr) || desiredPumpRateMlHr <= 0) {
    throw new Error("기준 펌프 주입 속도(mL/hr)는 0보다 커야 합니다.");
  }

  const w = weightCheck.weightKg;

  // 원액 농도 단위(mg/mL 또는 U/mL)와 동일한 시간당 투여량(mg/hr 또는 U/hr)으로 변환
  function toHourlyStockUnitAmount(stepDose) {
    if (doseUnit === "mcg_kg_min") {
      return (w * stepDose * 60) / MG_TO_MCG_FACTOR; // mg/hr
    }
    if (doseUnit === "mu_kg_min") {
      return (w * stepDose * 60) / 1000; // U/hr (1 U = 1000 mU)
    }
    return w * stepDose; // mg_kg_hr -> mg/hr
  }

  const hourlyAmount = toHourlyStockUnitAmount(doseValue);
  const targetDurationHours = syringeVolumeMl / desiredPumpRateMlHr;
  const rawTotalAmountNeeded = hourlyAmount * targetDurationHours;
  const rawDrugMlForDilution = rawTotalAmountNeeded / stockConcentration;

  // 원액 부피가 시린지 총부피를 넘거나 원액 단독 모드를 선택한 경우 희석 없이 원액 구동
  const isUndiluted =
    Boolean(forceUndiluted) || rawDrugMlForDilution >= syringeVolumeMl;

  let drugVolumeMl = 0;
  let diluentVolumeMl = 0;
  let finalConcPerMl = stockConcentration;
  let pumpRateMlHr = 0;
  let durationHours = 0;

  if (isUndiluted) {
    drugVolumeMl = syringeVolumeMl;
    diluentVolumeMl = 0;
    finalConcPerMl = stockConcentration;
    const rawUndilutedRate = hourlyAmount / stockConcentration;
    pumpRateMlHr =
      rawUndilutedRate < 1
        ? Math.round(rawUndilutedRate * 100) / 100
        : Math.round(rawUndilutedRate * 10) / 10;
    durationHours =
      rawUndilutedRate > 0
        ? Math.round((syringeVolumeMl / rawUndilutedRate) * 10) / 10
        : 0;
  } else {
    drugVolumeMl =
      rawDrugMlForDilution < 1
        ? Math.round(rawDrugMlForDilution * 100) / 100
        : Math.round(rawDrugMlForDilution * 10) / 10;
    diluentVolumeMl =
      Math.round(Math.max(0, syringeVolumeMl - rawDrugMlForDilution) * 100) /
      100;
    finalConcPerMl = rawTotalAmountNeeded / syringeVolumeMl;
    pumpRateMlHr = Math.round(desiredPumpRateMlHr * 100) / 100;
    durationHours = Math.round(targetDurationHours * 10) / 10;
  }

  const massUnit = doseUnit === "mu_kg_min" ? "U" : "mg";
  const totalAmountInSyringe = finalConcPerMl * syringeVolumeMl;

  const titrationTable = Array.isArray(titrationSteps)
    ? titrationSteps
        .filter((s) => Number.isFinite(s) && s > 0)
        .map((stepDose) => {
          const stepHourly = toHourlyStockUnitAmount(stepDose);
          const rawRate = stepHourly / finalConcPerMl;
          const rateMlHr =
            rawRate < 1
              ? Math.round(rawRate * 100) / 100
              : Math.round(rawRate * 10) / 10;
          return {
            dose: stepDose,
            pumpRateMlHr: rateMlHr,
          };
        })
    : [];

  return {
    isUndiluted,
    autoSwitchedToUndiluted: !forceUndiluted && rawDrugMlForDilution >= syringeVolumeMl,
    syringeVolumeMl,
    drugVolumeMl,
    drugVolumeText: `${formatClinicalNumber(isUndiluted ? syringeVolumeMl : rawDrugMlForDilution)} mL`,
    diluentVolumeMl,
    diluentVolumeText: `${formatClinicalNumber(isUndiluted ? 0 : syringeVolumeMl - rawDrugMlForDilution)} mL`,
    isMicroDrugVolume: !isUndiluted && rawDrugMlForDilution < 0.1,
    totalAmountText:
      massUnit === "U"
        ? `${formatClinicalNumber(totalAmountInSyringe)} U`
        : formatDoseMass(totalAmountInSyringe, totalAmountInSyringe),
    finalConcPerMl: Math.round(finalConcPerMl * 10000) / 10000,
    hourlyAmount: Math.round(hourlyAmount * 10000) / 10000,
    pumpRateMlHr,
    durationHours,
    titrationTable,
  };
}

// =============================================================================
// [신규 5] Ettinger 9판(Ch. 290, p.1972) DKA 속효성 인슐린(Regular Insulin) CRI 계산기
// - 개 표준 2.2 U/kg/24h, 고양이 표준 1.1 U/kg/24h
// - 48 mL 시린지(기본 2 mL/hr = 24h) 또는 250 mL 수액백(기본 10 mL/hr) 조제 지원
// - 혈당(BG) 구간별 인슐린 속도 및 유지수액 내 포도당(2.5% / 5%) 첨가 슬라이딩 표 산출
// =============================================================================
export function calculateDkaInsulinCri({
  species,
  weightKg,
  dailyUnitsPerKg,
  insulinStockUnitsMl = 100,
  totalVolumeMl = 48,
  maintenanceBagMl = 500,
  dextroseStockPercent = 50,
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (species !== "dog" && species !== "cat") {
    throw new Error("동물 종은 'dog' 또는 'cat'이어야 합니다.");
  }
  if (!Number.isFinite(insulinStockUnitsMl) || insulinStockUnitsMl <= 0) {
    throw new Error("인슐린 원액 농도(U/mL)가 올바르지 않습니다.");
  }
  if (totalVolumeMl !== 48 && totalVolumeMl !== 250) {
    throw new Error("DKA 인슐린 CRI 조제 용량은 48 mL(시린지) 또는 250 mL(수액백)를 지원합니다.");
  }
  if (!Number.isFinite(dextroseStockPercent) || dextroseStockPercent <= 5) {
    throw new Error("고농도 포도당 원액 농도(%)는 5%보다 높아야 합니다.");
  }

  const w = weightCheck.weightKg;
  const resolvedDailyUPerKg =
    typeof dailyUnitsPerKg === "number" && dailyUnitsPerKg > 0
      ? dailyUnitsPerKg
      : species === "dog"
        ? 2.2
        : 1.1;

  // 48 mL 시린지는 2 mL/hr(=24h), 250 mL 백은 10 mL/hr(=25h -> 24h 기준 동일 U/hr가 되도록 보정)
  const baseRateMlHr = totalVolumeMl === 48 ? 2.0 : 10.0;
  const hoursInContainer = totalVolumeMl / baseRateMlHr;
  const hourlyUnits = (w * resolvedDailyUPerKg) / 24;
  const totalUnitsToAdd = Math.round(hourlyUnits * hoursInContainer * 100) / 100;
  const rawInsulinMl = totalUnitsToAdd / insulinStockUnitsMl;
  const salineMl = Math.round((totalVolumeMl - rawInsulinMl) * 100) / 100;

  // 유지 수액백에 2.5% 및 5% 포도당을 만들기 위한 C1*V1 = C2*V2 계산 (Ettinger Box 77.2)
  const dex25Ml =
    Math.round(((2.5 * maintenanceBagMl) / dextroseStockPercent) * 10) / 10;
  const dex50Ml =
    Math.round(((5.0 * maintenanceBagMl) / dextroseStockPercent) * 10) / 10;

  const scaleFactor = totalVolumeMl === 48 ? 1 : 5;

  return {
    species,
    dailyUnitsPerKg: resolvedDailyUPerKg,
    totalVolumeMl,
    totalUnitsToAdd,
    insulinVolumeMl: Math.round(rawInsulinMl * 1000) / 1000,
    insulinVolumeText: `${formatClinicalNumber(rawInsulinMl)} mL (${formatClinicalNumber(totalUnitsToAdd)} U)`,
    salineVolumeMl: salineMl,
    baseRateMlHr,
    plasticFlushWarning:
      "인슐린은 플라스틱 수액줄에 흡착되므로 조제 후 주사기·라인에 채워 30분 방치(또는 초기 30~50 mL 흘려 폐기)한 뒤 환축에게 연결하세요. (Ettinger 9판 p.1972)",
    dextroseAdditionGuide: {
      maintenanceBagMl,
      dextroseStockPercent,
      make2_5PercentWithdrawAndAddMl: dex25Ml,
      make5_0PercentWithdrawAndAddMl: dex50Ml,
    },
    slidingScale: [
      {
        bgRange: "> 250 mg/dL",
        insulinPumpRateMlHr: 1.0 * baseRateMlHr,
        fluidDextrose: "0.9% NaCl (포도당 미첨가)",
      },
      {
        bgRange: "200 ~ 250 mg/dL",
        insulinPumpRateMlHr: Math.round(0.75 * baseRateMlHr * 10) / 10,
        fluidDextrose: `2.5% 포도당 수액 전환 (${maintenanceBagMl}mL 백에서 ${dex25Ml}mL 빼고 ${dextroseStockPercent}% 포도당 ${dex25Ml}mL 주입)`,
      },
      {
        bgRange: "150 ~ 199 mg/dL",
        insulinPumpRateMlHr: Math.round(0.5 * baseRateMlHr * 10) / 10,
        fluidDextrose: `2.5% ~ 5% 포도당 수액 유지 (케톤 소실 전까지 인슐린 완전 중단 지양)`,
      },
      {
        bgRange: "100 ~ 149 mg/dL",
        insulinPumpRateMlHr: Math.round(0.25 * scaleFactor * 2 * 10) / 10,
        fluidDextrose: `5% 포도당 수액 전환 (${maintenanceBagMl}mL 백에서 ${dex50Ml}mL 빼고 ${dextroseStockPercent}% 포도당 ${dex50Ml}mL 주입)`,
      },
      {
        bgRange: "< 100 mg/dL",
        insulinPumpRateMlHr: 0,
        fluidDextrose:
          "인슐린 CRI 일시 중단 + 5% 포도당 유지 (저혈당 증상 시 50% 포도당 0.5 mL/kg 1:3 희석 IV)",
      },
    ],
  };
}

// =============================================================================
// [신규 6] 입원 수액 염화칼륨(KCl) 슬라이딩 스케일 & Kmax(0.5 mEq/kg/hr) 심정지 방어 계산기
// (Ettinger 9판 Ch. 68 & Table 290.1 p.1971 기준)
// =============================================================================
export function calculatePotassiumSupplementation({
  weightKg,
  serumPotassiumMeqL,
  bagVolumeMl = 500,
  currentFluidRateMlHr,
  kclStockMeqMl = 2,
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (
    !Number.isFinite(serumPotassiumMeqL) ||
    serumPotassiumMeqL <= 0.5 ||
    serumPotassiumMeqL > 12
  ) {
    throw new Error("혈청 칼륨(K+) 수치는 0.5 ~ 12.0 mEq/L 범위로 입력해 주세요.");
  }
  if (!Number.isFinite(bagVolumeMl) || bagVolumeMl <= 0) {
    throw new Error("수액백 용량(mL)은 0보다 커야 합니다.");
  }
  if (!Number.isFinite(currentFluidRateMlHr) || currentFluidRateMlHr < 0) {
    throw new Error("현재 수액 주입 속도(mL/hr)는 0 이상이어야 합니다.");
  }
  if (!Number.isFinite(kclStockMeqMl) || kclStockMeqMl <= 0) {
    throw new Error("KCl 원액 농도(mEq/mL)는 0보다 커야 합니다.");
  }

  const w = weightCheck.weightKg;
  let targetMeqPerLiter = 0;
  let tierLabel = "";

  if (serumPotassiumMeqL > 5.0) {
    targetMeqPerLiter = 0;
    tierLabel = "고칼륨/정상 상한 (> 5.0 mEq/L) — KCl 첨가 금지";
  } else if (serumPotassiumMeqL > 3.5) {
    targetMeqPerLiter = 20;
    tierLabel = "정상 유지 구간 (3.6 ~ 5.0 mEq/L) — 20 mEq/L 유지 보충";
  } else if (serumPotassiumMeqL > 3.0) {
    targetMeqPerLiter = 30;
    tierLabel = "경도 저칼륨혈증 (3.1 ~ 3.5 mEq/L) — 30 mEq/L 보충";
  } else if (serumPotassiumMeqL > 2.5) {
    targetMeqPerLiter = 40;
    tierLabel = "중등도 저칼륨혈증 (2.6 ~ 3.0 mEq/L) — 40 mEq/L 보충";
  } else if (serumPotassiumMeqL > 2.0) {
    targetMeqPerLiter = 60;
    tierLabel = "중증 저칼륨혈증 (2.1 ~ 2.5 mEq/L) — 60 mEq/L 보충";
  } else {
    targetMeqPerLiter = 80;
    tierLabel = "초중증 저칼륨혈증 (≤ 2.0 mEq/L) — 80 mEq/L 집중 교정";
  }

  const meqToAddToBag =
    Math.round(targetMeqPerLiter * (bagVolumeMl / 1000) * 100) / 100;
  const kclMlToAddToBag =
    Math.round((meqToAddToBag / kclStockMeqMl) * 100) / 100;

  const meqPerMlInBag = targetMeqPerLiter / 1000;
  const deliveredMeqPerHr = meqPerMlInBag * currentFluidRateMlHr;
  const deliveredMeqKgHr =
    Math.round((deliveredMeqPerHr / w) * 1000) / 1000;

  const KMAX_LIMIT = 0.5;
  const exceedsKmax = deliveredMeqKgHr > KMAX_LIMIT;
  const maxSafeFluidRateMlHr =
    meqPerMlInBag > 0
      ? Math.floor(((KMAX_LIMIT * w) / meqPerMlInBag) * 10) / 10
      : null;

  return {
    tierLabel,
    targetMeqPerLiter,
    bagVolumeMl,
    meqToAddToBag,
    kclMlToAddToBag,
    deliveredMeqKgHr,
    kmaxLimitMeqKgHr: KMAX_LIMIT,
    exceedsKmax,
    maxSafeFluidRateMlHr,
    refractoryMgNote:
      serumPotassiumMeqL <= 3.0
        ? "KCl 보충에도 저칼륨혈증이 교정되지 않으면 저마그네슘혈증(MgSO4 0.3~0.5 mEq/kg/day 보충) 동반 여부를 반드시 확인하세요. (Ettinger Ch. 68)"
        : null,
  };
}

// =============================================================================
// [신규 7] 중증 대사성 산증 중탄산나트륨(NaHCO3) 반량(1/2) 완속 교정 공식
// 공식(Ettinger Ch. 290, p.1970): 총 결손량(mEq) = 0.4 × 체중(kg) × (12 - 환자 HCO3)
// 안전 원칙: 역설적 뇌척수액 산증·저칼륨 악화 방지를 위해 결손량의 50%(1/2)만 6시간 동안 투여 후 재검
// =============================================================================
export function calculateBicarbonateDeficit({
  weightKg,
  currentHco3MeqL,
  targetHco3MeqL = 12,
  nahco3StockMeqMl = 1,
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (!Number.isFinite(currentHco3MeqL) || currentHco3MeqL <= 0 || currentHco3MeqL > 30) {
    throw new Error("환축 혈장 HCO3- 수치는 1 ~ 30 mEq/L 범위여야 합니다.");
  }
  if (!Number.isFinite(nahco3StockMeqMl) || nahco3StockMeqMl <= 0) {
    throw new Error("중탄산나트륨 원액 농도(mEq/mL)는 0보다 커야 합니다.");
  }

  if (currentHco3MeqL >= targetHco3MeqL) {
    return {
      indicated: false,
      totalDeficitMeq: 0,
      first6HrHalfDoseMeq: 0,
      first6HrVolumeMl: 0,
      hourlyRateMlHr: 0,
      guidance:
        "현재 HCO3-가 12 mEq/L 이상이므로 중탄산나트륨 투여는 비권장됩니다. 수액 및 원인 질환(DKA·쇼크) 교정을 우선하세요. (Ettinger 9판 p.1970)",
    };
  }

  const totalDeficit = 0.4 * weightCheck.weightKg * (targetHco3MeqL - currentHco3MeqL);
  const halfDose = totalDeficit * 0.5;
  const volumeMl = halfDose / nahco3StockMeqMl;

  return {
    indicated: true,
    totalDeficitMeq: Math.round(totalDeficit * 10) / 10,
    first6HrHalfDoseMeq: Math.round(halfDose * 10) / 10,
    first6HrVolumeMl: Math.round(volumeMl * 10) / 10,
    hourlyRateMlHr: Math.round((volumeMl / 6) * 100) / 100,
    guidance:
      "급격한 알칼리화 부작용(저칼륨 악화·중추신경 산증) 방지를 위해 계산된 반량(1/2)만 6시간에 걸쳐 투여한 뒤 혈액가스를 재측정하세요. 칼슘 함유 수액(LRS)과 혼합 금지!",
  };
}

// =============================================================================
// [신규 8] 난치성 심부전(ACVIM Stage D) 푸로세미드 -> 토르세미드 자동 전환 계산기
// (Ettinger 9판 Ch. 229 Box 229.1 p.1279: 일일 총 푸로세미드 용량의 1/10 ~ 1/12로 대체)
// =============================================================================
export function calculateTorsemideConversion({
  weightKg,
  furosemideMgPerDose,
  furosemideTimesPerDay = 2,
  conversionDivisor = 10,
  torsemideTabletMg = 2.5,
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (!Number.isFinite(furosemideMgPerDose) || furosemideMgPerDose <= 0) {
    throw new Error("현재 1회 푸로세미드 투여량(mg)을 0보다 크게 입력해 주세요.");
  }
  if (
    !Number.isFinite(furosemideTimesPerDay) ||
    furosemideTimesPerDay < 1 ||
    furosemideTimesPerDay > 4
  ) {
    throw new Error("일일 푸로세미드 투여 횟수는 1 ~ 4회 범위여야 합니다.");
  }
  if (conversionDivisor !== 10 && conversionDivisor !== 12) {
    throw new Error("전환 비율은 1/10(10) 또는 1/12(12)를 선택해 주세요.");
  }

  const w = weightCheck.weightKg;
  const totalDailyFurosemideMg =
    Math.round(furosemideMgPerDose * furosemideTimesPerDay * 100) / 100;
  const dailyFurosemideMgKg =
    Math.round((totalDailyFurosemideMg / w) * 100) / 100;

  const targetDailyTorsemideMg =
    Math.round((totalDailyFurosemideMg / conversionDivisor) * 100) / 100;
  const dailyTorsemideMgKg =
    Math.round((targetDailyTorsemideMg / w) * 1000) / 1000;

  const q24hPlan = calculateOralTabletPlan({
    weightKg: w,
    targetMgKg: targetDailyTorsemideMg / w,
    minMgKg: 0.1,
    maxMgKg: 0.6,
    tabletStrength: torsemideTabletMg,
  });

  const q12hPlan = calculateOralTabletPlan({
    weightKg: w,
    targetMgKg: targetDailyTorsemideMg / 2 / w,
    minMgKg: 0.05,
    maxMgKg: 0.3,
    tabletStrength: torsemideTabletMg,
  });

  return {
    totalDailyFurosemideMg,
    dailyFurosemideMgKg,
    conversionDivisor,
    targetDailyTorsemideMg,
    dailyTorsemideMgKg,
    q24hOnceDailyMg: Math.round(targetDailyTorsemideMg * 100) / 100,
    q12hSplitDoseMg: Math.round((targetDailyTorsemideMg / 2) * 100) / 100,
    q24hTabletText: q24hPlan.practicalDispenseText,
    q12hTabletText: q12hPlan.practicalDispenseText,
    exceedsMaxRecommended: dailyTorsemideMgKg > 0.6,
    safetyNotice:
      "다음번 푸로세미드 복용 시점부터 푸로세미드를 완전히 중단하고 토르세미드로 대체하세요(두 루프 이뇨제 중복 금지). 전환 3~5일 후 BUN·Cre·K+·혈압 재검이 필수입니다.",
  };
}

// =============================================================================
// [신규 9] 경구 정제 분할(1/4 · 1/2 · 3/4 · 1정) 자동 근사 & 장용정(분할 금지) 검증기
// - SAMe 등 분할 금지 제형(allowSplit: false)은 정수(1, 2, 3정) 단위로만 안전 근사
// - 소형 환축이라 최소 1/4정보다 용량이 작거나 허용 범위를 벗어나면 '가루약 소분 조제' 안내
// =============================================================================
export function calculateOralTabletPlan({
  weightKg,
  targetMgKg,
  minMgKg,
  maxMgKg,
  tabletStrength,
  allowSplit = true,
  unitName = "정",
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (!Number.isFinite(targetMgKg) || targetMgKg <= 0) {
    throw new Error("목표 경구 용량이 올바르지 않습니다.");
  }
  if (!Number.isFinite(tabletStrength) || tabletStrength <= 0) {
    throw new Error("정제/캡슐 규격 함량은 0보다 커야 합니다.");
  }

  const w = weightCheck.weightKg;
  const exactAmount = w * targetMgKg;
  const lowBound =
    typeof minMgKg === "number" && minMgKg > 0 ? w * minMgKg : exactAmount * 0.8;
  const highBound =
    typeof maxMgKg === "number" && maxMgKg >= (minMgKg ?? 0)
      ? w * maxMgKg
      : exactAmount * 1.25;

  const step = allowSplit ? 0.25 : 1.0;
  const rawTabs = exactAmount / tabletStrength;
  const roundedTabs = Math.max(step, Math.round(rawTabs / step) * step);
  const deliveredAmount = roundedTabs * tabletStrength;
  const deliveredPerKg = deliveredAmount / w;

  const withinSafeRange =
    deliveredAmount >= lowBound * 0.92 && deliveredAmount <= highBound * 1.08;

  function formatTabFraction(tabs) {
    const whole = Math.floor(tabs + 1e-6);
    const rem = Math.round((tabs - whole) * 4);
    const fracMap = { 0: "", 1: "1/4", 2: "1/2", 3: "3/4" };
    const frac = fracMap[rem] ?? "";
    if (whole === 0 && frac) return `${frac}${unitName}`;
    if (whole > 0 && frac) return `${whole}과 ${frac}${unitName}`;
    return `${whole}${unitName}`;
  }

  const practicalDispenseText = withinSafeRange
    ? `${formatTabFraction(roundedTabs)} (실투여 ${formatClinicalNumber(deliveredAmount)}, ${formatClinicalNumber(deliveredPerKg)}/kg)`
    : allowSplit
      ? `정밀 소분 조제 권장: 1회 ${formatClinicalNumber(exactAmount)} (시판 ${tabletStrength} 규격 분할 시 허용 범위 이탈)`
      : `장용정 분할 금지: 더 작은 규격 정제를 선택하세요 (목표 ${formatClinicalNumber(exactAmount)})`;

  return {
    exactAmount: Math.round(exactAmount * 100) / 100,
    minAmount: Math.round(lowBound * 100) / 100,
    maxAmount: Math.round(highBound * 100) / 100,
    roundedTabs,
    deliveredAmount: Math.round(deliveredAmount * 100) / 100,
    deliveredPerKg: Math.round(deliveredPerKg * 100) / 100,
    withinSafeRange,
    practicalDispenseText,
  };
}

// =============================================================================
// [신규 10] 오메가-3 (EPA + DHA 유효 함량 합산) 질환별 목표 용량 & 원내 캡슐 수 역산기
// (Ettinger 9판 Ch. 157 p.794: 어유 총량이 아닌 'EPA + DHA 합산 mg' 기준 산출)
// =============================================================================
export function calculateOmega3SupplementPlan({
  species,
  weightKg,
  indication = "cardiac_renal",
  capsuleEpaDhaMg = 300,
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (species !== "dog" && species !== "cat") {
    throw new Error("동물 종은 'dog' 또는 'cat'이어야 합니다.");
  }
  if (!Number.isFinite(capsuleEpaDhaMg) || capsuleEpaDhaMg <= 0) {
    throw new Error("캡슐당 EPA+DHA 합산량(mg)은 0보다 커야 합니다.");
  }

  const w = weightCheck.weightKg;
  let targetEpaDhaMgKg = 65; // 기본: 심장 악액질·신장 보호 (EPA 40 + DHA 25 = 65 mg/kg)
  let rationale = "";

  if (indication === "cardiac_renal") {
    targetEpaDhaMgKg = species === "dog" ? 65 : 40;
    rationale =
      species === "dog"
        ? "심장 악액질·신장(CKD) 항염증 표준: EPA 40 mg/kg + DHA 25 mg/kg (합산 65 mg/kg/day, Ettinger Ch. 157)"
        : "고양이 심장·신장(CKD) 보조 표준: EPA+DHA 합산 약 40 mg/kg/day (기호성 거부 시 음식 혐오 주의)";
  } else if (indication === "osteoarthritis") {
    targetEpaDhaMgKg = species === "dog" ? 100 : 40;
    rationale =
      species === "dog"
        ? "퇴행성 관절염(OA) 고용량 항염증: EPA+DHA 합산 약 100 mg/kg/day (연변·체중 증가 모니터링)"
        : "고양이 관절염(OA) 보조: EPA+DHA 합산 약 40 mg/kg/day";
  } else {
    targetEpaDhaMgKg = species === "dog" ? 50 : 30;
    rationale = "피부·간담도 일반 항산화 보조: EPA+DHA 합산 30~50 mg/kg/day";
  }

  // 대형견 과량 방지를 위한 대사체중 상한 안내 (NRC 안전 상한 참고: 약 370 * kg^0.75)
  const nrcSafeCeilingMg = Math.round(370 * Math.pow(w, 0.75));
  const targetDailyEpaDhaMg = Math.min(
    nrcSafeCeilingMg,
    Math.round(w * targetEpaDhaMgKg),
  );
  const exactCapsulesPerDay =
    Math.round((targetDailyEpaDhaMg / capsuleEpaDhaMg) * 10) / 10;
  const practicalCapsulesText =
    exactCapsulesPerDay < 0.75
      ? `격일 1캡슐 또는 액상 펌프 소분 (${formatClinicalNumber(exactCapsulesPerDay)}캡슐/일 상당)`
      : `하루 ${Math.max(1, Math.round(exactCapsulesPerDay))}캡슐 (정밀 ${exactCapsulesPerDay}캡슐/일)`;

  return {
    targetEpaDhaMgKg,
    targetDailyEpaDhaMg,
    nrcSafeCeilingMg,
    capsuleEpaDhaMg,
    exactCapsulesPerDay,
    practicalCapsulesText,
    rationale,
  };
}

// =============================================================================
// [신규 11] 체표면적(BSA, m²) 및 개 심방세동(AF) 디곡신(Digoxin) 제지방·상한 안전 계산기
// (Ettinger 9판 Ch. 230 & Plumb's 7판: 복수 차감 제지방 체중 기준 0.22 mg/m² q12h, 1회 최대 0.25 mg 절대 상한)
// =============================================================================
export function calculateBodySurfaceAreaM2({ species, weightKg }) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (species !== "dog" && species !== "cat") {
    throw new Error("동물 종은 'dog' 또는 'cat'이어야 합니다.");
  }
  const k = species === "dog" ? 0.101 : 0.1;
  const bsa = k * Math.pow(weightCheck.weightKg, 2 / 3);
  return Math.round(bsa * 1000) / 1000;
}

export function calculateDigoxinBsaPlan({
  weightKg,
  ascitesOrObesityDiscountPct = 0,
  tabletStrengthMg = 0.25,
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (
    !Number.isFinite(ascitesOrObesityDiscountPct) ||
    ascitesOrObesityDiscountPct < 0 ||
    ascitesOrObesityDiscountPct > 40
  ) {
    throw new Error("복수·비만 체중 차감율(%)은 0 ~ 40% 사이여야 합니다.");
  }
  if (!Number.isFinite(tabletStrengthMg) || tabletStrengthMg <= 0) {
    throw new Error("디곡신 정제 규격(mg)은 0보다 커야 합니다.");
  }

  const rawWeight = weightCheck.weightKg;
  const leanWeightKg =
    Math.round(rawWeight * (1 - ascitesOrObesityDiscountPct / 100) * 100) / 100;
  const bsaM2 = calculateBodySurfaceAreaM2({
    species: "dog",
    weightKg: Math.max(MIN_WEIGHT_KG, leanWeightKg),
  });

  const rawBsaDoseMg = bsaM2 * 0.22;
  const MAX_SINGLE_DOSE_MG = 0.25; // 대형견 중독 방지를 위한 1회 0.25 mg(q12h) 상한
  const cappedByCeiling = rawBsaDoseMg > MAX_SINGLE_DOSE_MG;
  const recommendedDoseMg =
    Math.round(Math.min(MAX_SINGLE_DOSE_MG, rawBsaDoseMg) * 1000) / 1000;

  const tabPlan = calculateOralTabletPlan({
    weightKg: leanWeightKg,
    targetMgKg: recommendedDoseMg / leanWeightKg,
    minMgKg: (recommendedDoseMg * 0.8) / leanWeightKg,
    maxMgKg: Math.min(MAX_SINGLE_DOSE_MG, recommendedDoseMg * 1.1) / leanWeightKg,
    tabletStrength: tabletStrengthMg,
  });

  return {
    leanWeightKg,
    bsaM2,
    rawBsaDoseMg: Math.round(rawBsaDoseMg * 1000) / 1000,
    recommendedDoseMg,
    cappedByCeiling,
    practicalDispenseText: tabPlan.practicalDispenseText,
    monitoringNote:
      "투여 5~7일 후 복약 8시간 뒤 혈중 디곡신 농도(목표 0.8~1.2 ng/mL, 독성 >2.0)를 측정하세요. 저칼륨혈증·질소혈증 동반 시 중독 위험이 급증합니다!",
  };
}

// =============================================================================
// [신규 12] DKA · 재급식 증후군 저인산혈증(KPO4) & 불응성 저칼륨 동반 저마그네슘혈증(MgSO4) 계산기
// (Ettinger 9판 Ch. 290 Table 290.1 p.1971 기준 — KPO4에 포함된 K+ 양 자동 산출 및 LRS 침전 경고)
// =============================================================================
export function calculatePhosphateAndMagnesiumPlan({
  weightKg,
  serumPhosphateMgDl = 2.2,
  serumMagnesiumMgDl = 1.4,
  kpo4PhosphateMmolMl = 3.0,
  kpo4PotassiumMeqMl = 4.4,
  mgso4StockMeqMl = 4.0,
}) {
  const weightCheck = validateWeightKg(weightKg);
  if (!weightCheck.ok) {
    throw new Error(weightCheck.error);
  }
  if (!Number.isFinite(serumPhosphateMgDl) || serumPhosphateMgDl <= 0) {
    throw new Error("혈청 인(PO4) 수치는 0보다 큰 값(mg/dL)이어야 합니다.");
  }
  if (!Number.isFinite(serumMagnesiumMgDl) || serumMagnesiumMgDl <= 0) {
    throw new Error("혈청 마그네슘(Mg2+) 수치는 0보다 큰 값(mg/dL)이어야 합니다.");
  }

  const w = weightCheck.weightKg;

  // 1) 인산염(KPO4) 계산: < 1.5 중증(용혈 위험) -> 0.08 mmol/kg/hr, 1.5 ~ 2.5 경등도 -> 0.03 mmol/kg/hr
  let po4DoseMmolKgHr = 0;
  let po4StatusLabel = "정상 범위 (> 2.5 mg/dL) — 인산염 IV 보충 불필요";
  if (serumPhosphateMgDl < 1.5) {
    po4DoseMmolKgHr = 0.08;
    po4StatusLabel =
      "🚨 중증 저인산혈증 (< 1.5 mg/dL · 용혈성 빈혈 고위험!) — 0.06~0.12 mmol/kg/hr 집중 CRI";
  } else if (serumPhosphateMgDl <= 2.5) {
    po4DoseMmolKgHr = 0.03;
    po4StatusLabel =
      "경~중등도 저인산혈증 (1.5~2.5 mg/dL) — 0.01~0.06 mmol/kg/hr 예방적 CRI";
  }

  const hourlyPo4Mmol = w * po4DoseMmolKgHr;
  const hourlyKpo4Ml =
    po4DoseMmolKgHr > 0 ? hourlyPo4Mmol / kpo4PhosphateMmolMl : 0;
  const kFromKpo4MeqKgHr =
    po4DoseMmolKgHr > 0 ? (hourlyKpo4Ml * kpo4PotassiumMeqMl) / w : 0;

  // 2) 마그네슘(MgSO4) 계산: < 1.5 중증 -> 0.75 mEq/kg/day, 1.5 ~ 1.8 경등도 -> 0.4 mEq/kg/day
  let mgDoseMeqKgDay = 0;
  let mgStatusLabel = "정상 범위 (> 1.8 mg/dL) — MgSO4 보충 불필요";
  if (serumMagnesiumMgDl < 1.5) {
    mgDoseMeqKgDay = 0.75;
    mgStatusLabel =
      "중증 저마그네슘혈증 (< 1.5 mg/dL · 부정맥/불응성 저칼륨 원인) — 0.5~1.0 mEq/kg/day";
  } else if (serumMagnesiumMgDl <= 1.8) {
    mgDoseMeqKgDay = 0.4;
    mgStatusLabel =
      "경도 저마그네슘혈증 (1.5~1.8 mg/dL) — 0.3~0.5 mEq/kg/day 완속 보충";
  }

  const dailyMgMeq = w * mgDoseMeqKgDay;
  const dailyMgso4Ml = mgDoseMeqKgDay > 0 ? dailyMgMeq / mgso4StockMeqMl : 0;

  return {
    phosphate: {
      indicated: po4DoseMmolKgHr > 0,
      statusLabel: po4StatusLabel,
      doseMmolKgHr: po4DoseMmolKgHr,
      hourlyPo4Mmol: Math.round(hourlyPo4Mmol * 1000) / 1000,
      hourlyKpo4Ml: Math.round(hourlyKpo4Ml * 1000) / 1000,
      total24hKpo4Ml: Math.round(hourlyKpo4Ml * 24 * 100) / 100,
      potassiumContributedMeqKgHr: Math.round(kFromKpo4MeqKgHr * 1000) / 1000,
      calciumFreeFluidWarning:
        "칼슘 함유 수액(하트만/LRS)에 KPO4를 섞으면 인산칼슘 결정이 침전됩니다! 반드시 0.9% 생리식염수 단독 라인으로 투여하고, KPO4에 포함된 칼륨만큼 KCl 보충량을 감산해 합산 Kmax ≤ 0.5 mEq/kg/hr를 지키세요.",
    },
    magnesium: {
      indicated: mgDoseMeqKgDay > 0,
      statusLabel: mgStatusLabel,
      doseMeqKgDay: mgDoseMeqKgDay,
      dailyTotalMeq: Math.round(dailyMgMeq * 100) / 100,
      dailyMgso4Ml: Math.round(dailyMgso4Ml * 100) / 100,
      compatibilityNote:
        "5% 포도당(D5W) 또는 0.9% 생리식염수에 희석해 24시간 일정 속도로 주입하세요 (핍뇨·디곡신 투여 환축 주의).",
    },
  };
}


// =============================================================================
// [신규 11] 고질소혈증(Azotemia) · 요비중(USG) 분기 & IRIS 신장 병기 결정 알고리즘
// (근거: Ettinger 9th Ed. Ch. 62 Fig. 62.1 p.298 & IRIS CKD Staging Guidelines)
// =============================================================================
export function evaluateAzotemiaAndIrisAlgorithm({
  species,
  creatinineMgDl,
  bunMgDl,
  sdmaUgDl,
  usg,
  isOliguricOrObstructed = false,
}) {
  const isCat = species === "cat";
  const crThreshold = isCat ? 1.6 : 1.4;
  const bunThreshold = isCat ? 36 : 30;
  const appropriateUsgThreshold = isCat ? 1.035 : 1.03;

  const hasCr = Number.isFinite(creatinineMgDl) && creatinineMgDl > 0;
  const hasBun = Number.isFinite(bunMgDl) && bunMgDl > 0;
  const hasSdma = Number.isFinite(sdmaUgDl) && sdmaUgDl > 0;
  const hasUsg = Number.isFinite(usg) && usg >= 1.0 && usg <= 1.08;

  if (!hasCr && !hasBun && !hasSdma) {
    throw new Error("혈청 Creatinine, BUN, SDMA 중 하나 이상의 수치를 입력해 주세요.");
  }

  const crElevated = hasCr && creatinineMgDl >= crThreshold;
  const bunElevated = hasBun && bunMgDl > bunThreshold;
  const sdmaElevated = hasSdma && sdmaUgDl > 14;
  const isAzotemic = crElevated || bunElevated || sdmaElevated;

  const bunToCrRatio =
    hasBun && hasCr ? Math.round((bunMgDl / creatinineMgDl) * 10) / 10 : null;

  // IRIS CKD Stage 추정 (안정된 수화 상태 전제)
  let irisStage = null;
  if (hasCr || hasSdma) {
    const cr = hasCr ? creatinineMgDl : 0;
    const sdma = hasSdma ? sdmaUgDl : 0;
    if (cr > 5.0 || (isCat ? sdma > 38 : sdma > 54)) {
      irisStage = "IRIS Stage 4 (중증 질소혈증 · 요독증 위험)";
    } else if (cr >= 2.9 || (isCat ? sdma >= 26 : sdma >= 36)) {
      irisStage = "IRIS Stage 3 (중등도 신성 질소혈증)";
    } else if (
      (isCat ? cr >= 1.6 : cr >= 1.4) ||
      sdma >= 18
    ) {
      irisStage = "IRIS Stage 2 (경도 신성 질소혈증)";
    } else if (sdma > 14) {
      irisStage = "IRIS Stage 1 (비질소혈증성 초기 GFR 감소 · SDMA > 14)";
    } else {
      irisStage = "정상 범위 (비질소혈증)";
    }
  }

  let localization = "normal";
  let headlineKo = "신장 바이오마커 정상 범위";
  let urgency = "routine_workup";
  const interpretationPoints = [];
  const nextWorkupSteps = [];

  if (isOliguricOrObstructed) {
    localization = "post_renal";
    urgency = "immediate_life_threatening";
    headlineKo = "🚨 신후성 고질소혈증 (Post-renal Azotemia — 요도·요관 폐색 또는 요복증)";
    interpretationPoints.push(
      "배뇨 곤란·무뇨·방광 팽만 또는 요로 누출이 동반된 신후성 응급 상태입니다.",
      "즉시 혈청 칼륨(K+)과 심전도를 확인하여 고칼륨 서맥 심정지부터 방어한 뒤 감압·개통을 시행하세요.",
    );
    nextWorkupSteps.push(
      "혈청 전해질(K+) · 정맥혈 가스(pH, HCO3-) 및 심전도(ECG) 즉시 측정",
      "복부 초음파(AFAST: 수신증·요관 확장·자유 복수 유무) 및 복부 방사선(방사선 비투과 결석)",
      "복수 존재 시 천자액 Creatinine 측정 (혈청 대비 ≥ 2배 시 요복증 확정)",
    );
  } else if (!isAzotemic) {
    if (bunToCrRatio !== null && bunToCrRatio >= 27 && hasBun && bunMgDl >= 25) {
      localization = "non_renal_gi_bleed";
      headlineKo = "BUN/Cr 비율 상승 — 상부 위장관 출혈 또는 초기 탈수 의심";
      interpretationPoints.push(
        `BUN/Creatinine 비율이 ${bunToCrRatio}로 상승되어 있습니다. 상부 위장관 출혈(혈액 단백 소화 흡수), 고단백 식이, 발열·이화작용을 점검하세요.`,
      );
      nextWorkupSteps.push("흑변(Melena) 확인, PCV/TP 추이 및 위장관 궤양 원인 약물(NSAID/스테로이드) 문진");
    } else {
      interpretationPoints.push(
        `Creatinine/BUN/SDMA가 ${isCat ? "고양이" : "개"} 기준치 이내입니다. 근육량 감소(Sarcopenia) 환축은 sCr이 낮게 측정되므로 SDMA 병행 확인이 권장됩니다.`,
      );
      nextWorkupSteps.push("기저선(Baseline) 수치 기록 및 요검사(USG · UPC 단백뇨) 정기 추적");
    }
  } else if (hasUsg) {
    if (usg >= appropriateUsgThreshold) {
      localization = "pre_renal";
      urgency = "urgent_stabilization";
      headlineKo = `신전성 고질소혈증 (Pre-renal Azotemia · 요비중 ${usg.toFixed(3)} 농축 유지)`;
      interpretationPoints.push(
        `질소혈증이 있으나 신장의 요농축능(${isCat ? "고양이 ≥ 1.035" : "개 ≥ 1.030"})이 보존되어 있습니다.`,
        "탈수, 저혈량 쇼크, 심박출량 저하(심부전), 위장관 체액 손실이 1순위 원인입니다.",
      );
      if (bunToCrRatio !== null && bunToCrRatio >= 25) {
        interpretationPoints.push(
          `BUN/Cr 비율(${bunToCrRatio}) 상승이 동반되어 탈수 또는 상부 위장관 출혈 가능성을 뒷받침합니다.`,
        );
      }
      nextWorkupSteps.push(
        "등장성 정질액 수화 교정(탭 2 수액 플랜) 후 12~24시간 뒤 BUN/Cr 재측정하여 정상화 여부 확인",
        "Na/K 비율 확인 (애디슨병은 신전성 질소혈증 + 세뇨관 세척으로 등장뇨처럼 보일 수 있음 주의!)",
      );
    } else {
      localization = "renal";
      const isIsosthenuric = usg >= 1.008 && usg <= 1.012;
      urgency =
        hasCr && creatinineMgDl >= 4.0
          ? "urgent_stabilization"
          : "routine_workup";
      headlineKo = isIsosthenuric
        ? `신성 고질소혈증 (Renal Azotemia · 등장뇨 USG ${usg.toFixed(3)})`
        : `신성 고질소혈증 (Renal Azotemia · 부적절한 요비중 USG ${usg.toFixed(3)})`;
      interpretationPoints.push(
        `질소혈증 상태에서 요비중이 ${isCat ? "1.035" : "1.030"} 미만으로 요농축능 소실이 확인됩니다 (네프론 66~75% 이상 기능 저하 시사).`,
        "급성 신손상(AKI / 만성 위 급성 악화 ACKD: 렙토스피라, 포도·백합·NSAID 독성, 신우신염)과 만성 신장병(CKD)을 감별해야 합니다.",
      );
      nextWorkupSteps.push(
        "요침사 현미경 검사(백혈구·세균·원주), 요배양(신우신염 배제) 및 요단백/크레아티닌 비(UPC)",
        "수축기 혈압(SBP), 혈청 인(Phosphorus)·칼륨(K+)·중탄산염(HCO3-) 측정",
        "신장 초음파(피수질 경계, 신우 확장/요관결석, 신장 크기 대칭성 평가) 및 개 렙토스피라 검사",
      );
    }
  } else {
    localization = "undetermined_need_usg";
    urgency = "urgent_stabilization";
    headlineKo = "고질소혈증 확인 — 수액 투여 전 요비중(USG) 측정 필수!";
    interpretationPoints.push(
      "현재 질소혈증이 확인되었으나 요비중(USG)이 입력되지 않았습니다.",
      "⚠️ 수액이나 이뇨제(푸로세미드)를 투여한 뒤에는 요비중이 인위적으로 희석되어 신전성 vs 신성 감별이 불가능해지므로 반드시 수액 연결 전 채뇨하세요!",
    );
    nextWorkupSteps.push(
      "수액 투여 전 방광천자/자연배뇨 요비중(USG) 및 요스틱·요침사 즉시 측정",
      "혈청 전해질(Na+, K+, Cl-, P) 및 복부 초음파(신우·요관·방광 폐색 배제)",
    );
  }

  return {
    isAzotemic,
    localization,
    urgency,
    headlineKo,
    bunToCrRatio,
    irisStageNote:
      localization === "renal" || localization === "undetermined_need_usg"
        ? `${irisStage ?? ""} (*IRIS CKD 병기는 탈수 교정 후 안정된 상태에서 2회 이상 확인 후 최종 확정)`
        : irisStage,
    sourceRef: "Ettinger 9th Ed. Ch. 62 (Fig. 62.1, p.298) & IRIS Guidelines",
    interpretationPoints,
    nextWorkupSteps,
  };
}

// =============================================================================
// [신규 12] 전해질 Na:K 비율 · 애디슨병(Addison's) & 고칼륨/저칼륨 응급 알고리즘
// (근거: Ettinger 9th Ed. Ch. 67, Ch. 68 & Ch. 295 Hypoadrenocorticism)
// =============================================================================
export function evaluateElectrolyteAndAddisonAlgorithm({
  sodiumMeqL,
  potassiumMeqL,
}) {
  if (
    !Number.isFinite(sodiumMeqL) ||
    sodiumMeqL < 90 ||
    sodiumMeqL > 210 ||
    !Number.isFinite(potassiumMeqL) ||
    potassiumMeqL < 1.0 ||
    potassiumMeqL > 14.0
  ) {
    throw new Error("유효한 혈청 Na+(90~210) 및 K+(1.0~14.0 mEq/L) 수치를 입력해 주세요.");
  }

  const naKRatio = Math.round((sodiumMeqL / potassiumMeqL) * 10) / 10;
  let urgency = "routine_workup";
  let headlineKo = `Na:K 비율 ${naKRatio} — 전형적 염류코르티코이드 결핍 가능성 낮음`;
  const redFlags = [];
  const differentials = [];
  const nextWorkupSteps = [];

  if (potassiumMeqL >= 6.5) {
    urgency = "immediate_life_threatening";
    redFlags.push(
      `🚨 중증 고칼륨혈증(K+ ${potassiumMeqL} mEq/L): 서맥·P파 소실·심정지 위험! 즉시 심전도 연결 및 탭 6 [10% 글루콘산칼슘 0.5~1.5 mL/kg 완속 IV] 심근 보호를 준비하세요.`,
    );
  } else if (potassiumMeqL <= 2.5) {
    urgency = "urgent_stabilization";
    redFlags.push(
      `⚡ 중증 저칼륨혈증(K+ ${potassiumMeqL} mEq/L): 경부 굴곡(고양이)·호흡근 약화 위험! 탭 2 [KCl 수액 보충기]로 Kmax ≤ 0.5 mEq/kg/hr 준수 하에 교정하세요.`,
    );
  }

  if (sodiumMeqL < 125) {
    if (urgency === "routine_workup") urgency = "urgent_stabilization";
    redFlags.push(
      `⚠️ 중증 저나트륨혈증(Na+ ${sodiumMeqL} mEq/L): 만성 저나트륨을 급속 교정하면 뇌교 수초용해증(Myelinolysis)이 발생합니다! Na+ 상승 속도를 시간당 ≤ 0.5 mEq/L (24시간 최대 10~12 mEq/L) 이내로 제한하세요.`,
    );
  } else if (sodiumMeqL > 165) {
    if (urgency === "routine_workup") urgency = "urgent_stabilization";
    redFlags.push(
      `⚠️ 중증 고나트륨혈증(Na+ ${sodiumMeqL} mEq/L): 급속 자유수 투여 시 뇌부종이 발생합니다! 시간당 ≤ 0.5 mEq/L 속도로 완속 교정하세요.`,
    );
  }

  if (naKRatio < 24) {
    urgency =
      potassiumMeqL >= 6.0 || naKRatio < 20
        ? "immediate_life_threatening"
        : "urgent_stabilization";
    headlineKo = `🚨 Na:K 비율 현저 저하 (${naKRatio} < 24) — 전형적 부신피질기능저하증(애디슨병) 강력 시사`;
    differentials.push(
      "1순위: 원발성 부신피질기능저하증 / 애디슨 위기 (Typical Hypoadrenocorticism) [Ettinger Ch. 295]",
      "필수 감별(가성 애디슨 Pseudo-Addison's): 요도폐색·요복증, 중증 위장염·편충증(Trichuris), 급성 췌장염, 반복적 흉·복수 배액, 임신 말기",
    );
    nextWorkupSteps.push(
      "스테로이드 투여 전 채혈: 기저 Cortisol (≤ 2 µg/dL 시 즉시 ACTH 자극검사 확정! Prednisolone은 코르티솔 분석에 교차반응하므로 응급 시 Dexamethasone만 사용)",
      "초기 소생 수액: 칼륨이 없는 0.9% NaCl 선택 (만성 Na < 125 시 교정 속도 ≤ 0.5 mEq/L/hr 엄수)",
    );
  } else if (naKRatio < 27) {
    if (urgency === "routine_workup") urgency = "urgent_stabilization";
    headlineKo = `⚡ 경계선 Na:K 비율 저하 (${naKRatio} < 27) — 애디슨병 및 가성 애디슨 감별 필요`;
    differentials.push(
      "초기/부분 부신피질기능저하증 (Hypoadrenocorticism)",
      "위장관 질환(구토·설사·편충), 신성/신후성 질환, 제3공간 체액 저류(흉수·복수)",
    );
    nextWorkupSteps.push(
      "기저 Cortisol 스크리닝 (> 2.0 µg/dL 시 애디슨 배제 가능, ≤ 2.0 µg/dL 시 ACTH 자극검사 실시)",
      "분변 검사(편충), 복부 초음파(부신 두께 감소 여부 및 비뇨기·췌장 평가)",
    );
  } else {
    differentials.push(
      "전해질 정상 참고: 애디슨병 환축의 약 25~30%는 전해질이 정상인 비전형 애디슨(Atypical Hypoadrenocorticism)이므로, 원인 불명 간헐적 구토·저알부민·저콜레스테롤·림프구 감소 부재 시 기저 Cortisol로 배제하세요.",
    );
    nextWorkupSteps.push("만성 소화기 증상 지속 시 기저 Cortisol 스크리닝 고려");
  }

  return {
    naKRatio,
    urgency,
    headlineKo,
    sourceRef: "Ettinger 9th Ed. Ch. 67–68 (p.316–328) & Ch. 295",
    redFlags,
    differentials,
    nextWorkupSteps,
  };
}

// =============================================================================
// [신규 13] 빈혈(Anemia) 기전 분기 알고리즘 (출혈 vs 용혈[IMHA/산화/감염] vs 비재생성)
// (근거: Ettinger 9th Ed. Ch. 28 Fig. 28.1 p.140 & Ch. 57 Box 57.1 p.267)
// =============================================================================
export function evaluateAnemiaMechanismAlgorithm({
  species,
  hctPct,
  reticulocyteCountPerUl,
  totalProteinGDl,
  totalBilirubinMgDl,
  hasSpherocytesOrAgglutination = false,
  hasHeinzOrEccentrocytes = false,
}) {
  if (!Number.isFinite(hctPct) || hctPct <= 2 || hctPct > 85) {
    throw new Error("유효한 HCT/PCV (3 ~ 85%) 수치를 입력해 주세요.");
  }

  const isCat = species === "cat";
  const anemiaCutoff = isCat ? 30 : 37;
  const criticalTransfusionCutoff = isCat ? 15 : 18;
  const regenCutoff = isCat ? 50000 : 60000;

  if (hctPct >= anemiaCutoff) {
    return {
      isAnemic: false,
      mechanism: "normal_or_erythrocytosis",
      urgency: hctPct > (isCat ? 48 : 56) ? "urgent_stabilization" : "routine_workup",
      headlineKo:
        hctPct > (isCat ? 48 : 56)
          ? `적혈구증가증(Erythrocytosis · HCT ${hctPct}%) — 상대적 농축(탈수/HGE) vs 절대적 증가 감별`
          : `빈혈 없음 (HCT ${hctPct}% — ${isCat ? "고양이 ≥ 30%" : "개 ≥ 37%"} 정상)`,
      sourceRef: "Ettinger 9th Ed. Ch. 57 (p.265–274)",
      interpretationPoints: [
        hctPct > (isCat ? 48 : 56)
          ? "총단백(TP) 동반 상승 시 심한 탈수·출혈성 위장염(AHDS)에 의한 혈액농축이 1순위입니다."
          : "현재 적혈구 용적률이 종별 정상 참고치 이내입니다.",
      ],
      nextWorkupSteps: ["탈수 상태와 총단백(TP)을 함께 대조하여 평가하세요."],
    };
  }

  const hasRetic =
    Number.isFinite(reticulocyteCountPerUl) && reticulocyteCountPerUl >= 0;
  const isRegenerative = hasRetic ? reticulocyteCountPerUl > regenCutoff : null;
  const lowTp = Number.isFinite(totalProteinGDl) && totalProteinGDl < 5.5;
  const highBili =
    Number.isFinite(totalBilirubinMgDl) && totalBilirubinMgDl >= 1.5;

  let urgency =
    hctPct <= criticalTransfusionCutoff
      ? "immediate_life_threatening"
      : "urgent_stabilization";
  let mechanism = "undetermined";
  let headlineKo = "";
  const interpretationPoints = [];
  const nextWorkupSteps = [];

  if (hctPct <= criticalTransfusionCutoff) {
    interpretationPoints.push(
      `🚨 중증 빈혈(HCT ${hctPct}%): 빈맥·빈호흡·고젖산혈증 등 조직 저산소 징후 동반 시 즉시 탭 5 [Ettinger 수혈 계산기]로 pRBC/전혈 수혈량 및 혈액형·교차시험을 준비하세요!`,
    );
  }

  if (hasSpherocytesOrAgglutination) {
    mechanism = "hemolysis_imha";
    urgency = "immediate_life_threatening";
    headlineKo = `🚨 면역매개성 용혈성 빈혈(IMHA) 강력 시사 (HCT ${hctPct}% + 구상적혈구/자가응집)`;
    interpretationPoints.push(
      "구상적혈구(Spherocytes) 또는 식염수 희석 자가응집 양성은 IMHA(ACVIM 합의 가이드라인)의 핵심 진단 지표입니다.",
      "개 바베시아(Babesia gibsoni 등)·진드기 매개 감염·종양·약물에 의한 이차성(Associative) IMHA를 반드시 동시 배제해야 합니다.",
    );
    nextWorkupSteps.push(
      "식염수 1:4 희석 슬라이드 자가응집 시험(In-saline agglutination) & 직접 Coombs 검사",
      "수혈 및 면역억제제 투여 전 채혈: 혈액기생충 PCR 패널(Babesia, Mycoplasma, Ehrlichia, Anaplasma)",
      "흉·복부 영상(기저 종양 스크리닝) 및 혈전색전증 예방 플랜(Clopidogrel 등) 수립",
    );
  } else if (hasHeinzOrEccentrocytes) {
    mechanism = "hemolysis_oxidative";
    urgency = "immediate_life_threatening";
    headlineKo = `🚨 산화 손상성 용혈성 빈혈 (HCT ${hctPct}% + 하인즈소체/편심적혈구)`;
    interpretationPoints.push(
      "양파·마늘·부추 섭취, 아세트아미노펜(타이레놀), 아연(동전·연고), 비타민 K3 등 산화 독소에 의한 적혈구 파괴입니다.",
    );
    nextWorkupSteps.push(
      "복부 방사선 촬영으로 위장관 내 금속성 이물(아연 함유 동전·부품) 즉시 확인 (Ettinger Fig. 28.1)",
      "독소 추가 노출 차단, 아세트아미노펜 중독 시 즉시 NAC(탭 2 간 해독 계산기) 투여 및 산소·수혈 공급",
    );
  } else if (isRegenerative === true) {
    if (lowTp && !highBili) {
      mechanism = "hemorrhage";
      headlineKo = `재생성 실혈/출혈성 빈혈 (HCT ${hctPct}%, Retic ${reticulocyteCountPerUl}/µL, TP 저하)`;
      interpretationPoints.push(
        "적혈구 재생 반응이 활발하면서 혈장 총단백(TP)이 함께 감소해 급·아급성 혈액 소실(출혈)을 강력히 시사합니다.",
      );
      nextWorkupSteps.push(
        "AFAST/TFAST 초음파로 혈복강(비장 혈관육종 파열·외상)·혈흉 즉시 확인",
        "위장관 출혈(흑변·궤양) 확인 및 응고계 검사(PT/aPTT, 혈소판 — 항응고 살서제 중독 배제)",
      );
    } else if (highBili) {
      mechanism = "hemolysis";
      headlineKo = `재생성 용혈성 빈혈 (HCT ${hctPct}%, 고빌리루빈혈증 동반 · 간전성 황달)`;
      interpretationPoints.push(
        "재생성 빈혈과 고빌리루빈혈증이 동반되고 총단백이 보존되어 적혈구 파괴(용혈)가 1순위 기전입니다.",
      );
      nextWorkupSteps.push(
        "혈액도말 정밀 판독(구상적혈구, 하인즈소체, 분열적혈구 Schistocytes, 적혈구 내 기생충)",
        "식염수 자가응집 시험, Coombs 검사, 바베시아 / 고양이 헤모플라즈마(Mycoplasma haemofelis) PCR",
      );
    } else {
      mechanism = "regenerative_general";
      headlineKo = `재생성 빈혈 (HCT ${hctPct}%, Retic ${reticulocyteCountPerUl}/µL) — 출혈 vs 용혈 감별`;
      interpretationPoints.push(
        "골수 재생 반응이 확인되므로 골수 생산 저하가 아닌 말초 소실(출혈) 또는 파괴(용혈)입니다.",
      );
      nextWorkupSteps.push(
        "총단백(TP) · 혈청 빌리루빈 · 혈장/요 색상(혈색소뇨) · 혈액도말 소견을 대조하여 출혈 vs 용혈 분기",
      );
    }
  } else if (isRegenerative === false) {
    mechanism = "non_regenerative";
    if (urgency !== "immediate_life_threatening") urgency = "routine_workup";
    headlineKo = `비재생성 빈혈 (HCT ${hctPct}%, Retic ${reticulocyteCountPerUl}/µL ≤ ${regenCutoff.toLocaleString()})`;
    interpretationPoints.push(
      "⚠️ 주의: 초급성 출혈이나 급성 용혈 직후 첫 3~5일 동안은 골수가 망상적혈구를 내보내기 전인 '전재생성기(Pre-regenerative)'일 수 있으므로 3~4일 뒤 Retic 재검이 필수입니다!",
      "지속적 비재생성일 경우: ① 염증성 질환 빈혈(AID) ② 만성 신장병(EPO 부족) ③ 만성 철결핍성 위장관 잠혈(소구성 저색소성 MCV↓) ④ 골수 질환/순수적혈구무형성증(PRCA) ⑤ 고양이 FeLV/FIV를 감별합니다.",
    );
    nextWorkupSteps.push(
      "MCV / MCHC 적혈구 지수 확인 (소구성 저색소성 시 만성 위장관 출혈·철결핍 강력 의심)",
      "신장 패널(BUN/Cr/SDMA), 염증 표지자, 고양이 FeLV/FIV 키트/PCR, 3~5일 후 망상적혈구 추적 및 필요 시 골수 검사",
    );
  } else {
    headlineKo = `빈혈 확인 (HCT ${hctPct}%) — 망상적혈구(Reticulocyte) 절대수 입력 시 기전 즉시 분기`;
    interpretationPoints.push(
      "빈혈 감별의 첫 단추는 절대 망상적혈구 수(Reticulocyte/µL)로 재생성(출혈·용혈) vs 비재생성(골수·만성질환)을 나누는 것입니다.",
    );
    nextWorkupSteps.push(
      "절대 망상적혈구 수, 혈액도말, 총단백(TP), 총빌리루빈(tBili) 즉시 측정",
    );
  }

  return {
    isAnemic: true,
    mechanism,
    isRegenerative,
    urgency,
    headlineKo,
    sourceRef: "Ettinger 9th Ed. Ch. 28 (Fig. 28.1) & Ch. 57 (Box 57.1, p.267)",
    interpretationPoints,
    nextWorkupSteps,
  };
}

// =============================================================================
// [신규 14] 흉수 · 복수 천자액 정량 생화학 감별 알고리즘 (패혈성/요복증/담즙성/유미/FIP)
// (근거: Ettinger 9th Ed. Ch. 71 Table 71.1 p.344–348 & Tobias Peritonitis)
// =============================================================================
export function evaluateEffusionBiochemistryAlgorithm({
  species,
  cavity = "abdominal",
  fluidTpGDl,
  fluidTnccPerUl,
  bloodGlucoseMgDl,
  fluidGlucoseMgDl,
  fluidLactateMmolL,
  serumCreatinineMgDl,
  fluidCreatinineMgDl,
  serumPotassiumMeqL,
  fluidPotassiumMeqL,
  serumBilirubinMgDl,
  fluidBilirubinMgDl,
  fluidTriglycerideMgDl,
  fluidPcvPct,
}) {
  const isCat = species === "cat";
  const cavityKo = cavity === "pleural" ? "흉수" : "복수";

  let effusionClass = "미분류 (TP 및 TNCC 입력 시 성상 분류)";
  if (Number.isFinite(fluidTpGDl) && Number.isFinite(fluidTnccPerUl)) {
    if (fluidTpGDl < 2.5 && fluidTnccPerUl < 3000) {
      effusionClass =
        "저단백 누출액 (Low-protein Transudate: TP < 2.5 g/dL, TNCC < 3,000/µL — 간경변 문맥고혈압 · 중증 저알부민혈증 < 1.5 g/dL)";
    } else if (fluidTpGDl >= 2.5 && fluidTnccPerUl < 5000) {
      effusionClass =
        isCat && fluidTpGDl >= 5.0
          ? "고단백 저~중등도 세포수 삼출/누출액 (TP ≥ 5.0 g/dL — 고양이 습성 FIP 최우선 감별, 심부전/종양)"
          : "고단백 누출액 (High-protein / Modified Transudate: TP ≥ 2.5 g/dL, TNCC < 5,000/µL — 우심부전 · 간 정맥울혈 · 종양)";
    } else {
      effusionClass =
        "삼출액 (Exudate: TP > 2.5 g/dL, TNCC ≥ 5,000/µL — 세균성 패혈증 · 췌장염 · 이물/장천공 · 종양 · FIP)";
    }
  }

  let urgency = "routine_workup";
  const surgicalAlerts = [];
  const computedRatios = [];
  const nextWorkupSteps = [
    `${cavityKo} 직접 도말 및 원심 침전 도말(Line smear) 세포학 검사 (변성 호중구 내 탐식 세균 · 종양세포 확인)`,
  ];

  // 1) 패혈성 삼출액 (혈당 - 천자액 포도당 차이 > 20 mg/dL)
  if (
    Number.isFinite(bloodGlucoseMgDl) &&
    Number.isFinite(fluidGlucoseMgDl)
  ) {
    const glucoseDiff =
      Math.round((bloodGlucoseMgDl - fluidGlucoseMgDl) * 10) / 10;
    computedRatios.push(`혈액-천자액 포도당 차이: ${glucoseDiff} mg/dL`);
    if (glucoseDiff > 20) {
      urgency = "immediate_life_threatening";
      surgicalAlerts.push(
        `🚨 패혈성 ${cavity === "pleural" ? "농흉(Pyothorax)" : "복막염(Septic Peritonitis)"} 강력 확정 지표! 혈액-천자액 포도당 차이(${glucoseDiff} mg/dL) > 20 mg/dL → 세균 탐식 확인 및 안정화 직후 응급 외과 개복술/흉관 배액이 필수입니다!`,
      );
    }
  }

  if (Number.isFinite(fluidLactateMmolL) && fluidLactateMmolL > 2.5 && !isCat) {
    computedRatios.push(`천자액 Lactate: ${fluidLactateMmolL} mmol/L`);
    if (urgency !== "immediate_life_threatening") {
      urgency = "immediate_life_threatening";
    }
    surgicalAlerts.push(
      `🚨 개 천자액 젖산(${fluidLactateMmolL} mmol/L > 2.5) 상승 — 패혈성 삼출액 또는 장 허혈/괴사 시사`,
    );
  }

  // 2) 요복증 (천자액 Cr / 혈청 Cr ≥ 2.0, K 비율 > 1.4 개 / > 1.9 고양이)
  if (
    cavity === "abdominal" &&
    Number.isFinite(serumCreatinineMgDl) &&
    serumCreatinineMgDl > 0 &&
    Number.isFinite(fluidCreatinineMgDl)
  ) {
    const crRatio =
      Math.round((fluidCreatinineMgDl / serumCreatinineMgDl) * 100) / 100;
    computedRatios.push(`복수:혈청 Creatinine 비율 = ${crRatio}:1`);
    if (crRatio >= 2.0) {
      urgency = "immediate_life_threatening";
      surgicalAlerts.push(
        `🚨 요복증(Uroabdomen) 확정! 복수:혈청 Creatinine 비율(${crRatio}:1) ≥ 2.0 → 즉시 마취·수술에 들어가지 말고, 먼저 요도 카테터·복강 배액 및 고칼륨혈증/산증을 교정한 뒤 양성 요로조영술 후 수술하세요! (Tobias / Ettinger Ch. 71)`,
      );
    }
  }

  if (
    cavity === "abdominal" &&
    Number.isFinite(serumPotassiumMeqL) &&
    serumPotassiumMeqL > 0 &&
    Number.isFinite(fluidPotassiumMeqL)
  ) {
    const kRatio =
      Math.round((fluidPotassiumMeqL / serumPotassiumMeqL) * 100) / 100;
    const kCutoff = isCat ? 1.9 : 1.4;
    computedRatios.push(`복수:혈청 K+ 비율 = ${kRatio}:1`);
    if (kRatio > kCutoff) {
      urgency = "immediate_life_threatening";
      surgicalAlerts.push(
        `🚨 요복증 강력 지지! 복수:혈청 K+ 비율(${kRatio}:1) > ${kCutoff}:1`,
      );
    }
  }

  // 3) 담즙성 복막염 (천자액 Bilirubin / 혈청 Bilirubin ≥ 2.0)
  if (
    cavity === "abdominal" &&
    Number.isFinite(serumBilirubinMgDl) &&
    serumBilirubinMgDl > 0 &&
    Number.isFinite(fluidBilirubinMgDl)
  ) {
    const biliRatio =
      Math.round((fluidBilirubinMgDl / serumBilirubinMgDl) * 100) / 100;
    computedRatios.push(`복수:혈청 Bilirubin 비율 = ${biliRatio}:1`);
    if (biliRatio >= 2.0) {
      urgency = "immediate_life_threatening";
      surgicalAlerts.push(
        `🚨 담즙성 복막염(Bile Peritonitis) 확정! 복수:혈청 총빌리루빈 비율(${biliRatio}:1) ≥ 2.0 → 담낭점액종 파열·괴사성 담낭염·담도 파열에 의한 응급 개복술 적응증입니다! (*단 백색 점액 담즙 White bile 파열 시에는 비율이 낮을 수 있으므로 세포학 점액 확인 병행)`,
      );
    }
  }

  // 4) 유미흉 / 유미복수 (Triglyceride > 100 mg/dL)
  if (
    Number.isFinite(fluidTriglycerideMgDl) &&
    fluidTriglycerideMgDl > 100
  ) {
    if (urgency === "routine_workup") urgency = "urgent_stabilization";
    computedRatios.push(`천자액 Triglyceride: ${fluidTriglycerideMgDl} mg/dL`);
    surgicalAlerts.push(
      `🥛 유미성 삼출액(Chylous Effusion) 확인 (중성지방 ${fluidTriglycerideMgDl} > 100 mg/dL) — 심초음파(심근병증·심낭질환), 전종격동 종괴(림프종·흉선종), 심장사상충 및 특발성 유미흉을 감별하세요.`,
    );
  }

  // 5) 혈복강 / 혈흉 (천자액 PCV ≥ 10%)
  if (Number.isFinite(fluidPcvPct) && fluidPcvPct >= 10) {
    urgency = "immediate_life_threatening";
    computedRatios.push(`천자액 PCV: ${fluidPcvPct}%`);
    surgicalAlerts.push(
      `🩸 활동성 출혈성 ${cavityKo}(Hemo${cavity === "pleural" ? "thorax" : "abdomen"}, PCV ${fluidPcvPct}%)! 비응고 혈성 여부 확인 후 ① 항응고 살서제 중독(PT/aPTT 연장 시 수술 금기·비타민 K1+FFP 치료!) vs ② 비장·간 종괴 파열(혈관육종) / 외상을 즉시 감별하세요.`,
    );
  }

  return {
    cavityKo,
    effusionClass,
    urgency,
    sourceRef: "Ettinger 9th Ed. Ch. 71 (Table 71.1, p.344–348) & Tobias Peritonitis",
    computedRatios,
    surgicalAlerts,
    nextWorkupSteps,
  };
}

// =============================================================================
// [신규 15] 간효소(ALT·ALP·GGT) 및 황달 패턴 분기 알고리즘
// (근거: Ettinger 9th Ed. Ch. 28 Fig. 28.1 p.140 & Ch. 65 Fig. 65.2 p.311)
// =============================================================================
export function evaluateHepaticPatternAlgorithm({
  species,
  altUL,
  alpUL,
  ggtUL,
  totalBilirubinMgDl,
  hasSteroidOrPhenobarbHistory = false,
}) {
  const isCat = species === "cat";
  const altUln = 100;
  const alpUln = isCat ? 70 : 150;
  const ggtUln = 10;

  const altFold =
    Number.isFinite(altUL) && altUL > 0
      ? Math.round((altUL / altUln) * 10) / 10
      : 0;
  const alpFold =
    Number.isFinite(alpUL) && alpUL > 0
      ? Math.round((alpUL / alpUln) * 10) / 10
      : 0;
  const ggtFold =
    Number.isFinite(ggtUL) && ggtUL > 0
      ? Math.round((ggtUL / ggtUln) * 10) / 10
      : 0;
  const isIcteric =
    Number.isFinite(totalBilirubinMgDl) && totalBilirubinMgDl >= 2.0;

  if (altFold === 0 && alpFold === 0 && ggtFold === 0 && !isIcteric) {
    throw new Error("ALT, ALP, GGT 또는 총빌리루빈 수치 중 하나 이상을 입력해 주세요.");
  }

  let pattern = "normal_or_mild";
  let urgency = isIcteric ? "urgent_stabilization" : "routine_workup";
  let headlineKo = "간효소 경미 변화 또는 정상 범위";
  const interpretationPoints = [];
  const nextWorkupSteps = [];

  if (isCat && alpFold >= 2.5 && ggtFold <= 1.5) {
    pattern = "feline_hepatic_lipidosis_pattern";
    urgency = "urgent_stabilization";
    headlineKo = `🐈 고양이 지방간(Hepatic Lipidosis) 전형적 효소 해리 패턴 (ALP ${alpFold}배 ↑ vs GGT 정상/경미)`;
    interpretationPoints.push(
      "고양이는 스테로이드 유도 ALP(G-ALP)가 없고 간 ALP 반감기가 6시간에 불과해 ALP 상승 자체가 매우 특이적입니다.",
      "ALP가 현저히 높으면서 GGT가 정상~경미한 불일치(Discordance)는 고양이 간지방증(지방간)의 교과서적 특징입니다! (Ettinger Ch. 28 p.141)",
    );
    nextWorkupSteps.push(
      "비위관/식도루 튜브 조기 영양 공급(탭 2 RER 계산기 연동) 및 재급식 증후군 전해질(K+, PO4, Mg2+) 집중 모니터링",
      "지방간을 유발한 선행 원인(췌장염 fPLI, 담관간염, IBD) 복부 초음파 동시 확인 및 비타민 K1/코발라민(B12)/SAMe 보충",
    );
  } else if (isCat && (ggtFold > alpFold || ggtFold >= 2.0)) {
    pattern = "feline_cholangitis_biliary";
    urgency = "urgent_stabilization";
    headlineKo = `🐈 고양이 담관간염(Cholangitis) · 담도계/췌장 질환 패턴 (GGT ${ggtFold}배 ↑ 우세)`;
    interpretationPoints.push(
      "고양이에서 GGT 상승 배수가 ALP보다 두드러지면 담관상피 침범(화농성/림프구성 담관간염), 간외담도폐색(EHBDO), 세동이염(Triaditis: 담관염+췌장염+IBD)을 최우선 의심합니다.",
    );
    nextWorkupSteps.push(
      "복부 초음파(총담관 확장 > 4 mm, 담낭벽 비후/슬러지, 췌장·소장 근육층 두께) 및 fPLI · 혈청 코발라민(B12) 측정",
      "완전 담도폐색 배제 후 UDCA · SAMe(탭 2 보조제 계산기) 및 세균성 의심 시 담즙 배양/항생제 치료",
    );
  } else if (!isCat && hasSteroidOrPhenobarbHistory && alpFold > altFold && !isIcteric) {
    pattern = "canine_enzyme_induction";
    headlineKo = `개 효소 유도(G-ALP) 패턴 우세 (ALP ${alpFold}배 ↑ · 약물/호르몬 유도 시사)`;
    interpretationPoints.push(
      "외인성 글루코코르티코이드 또는 페노바르비탈 투여력에 의한 G-ALP 동위효소 유도가 1순위입니다.",
    );
    nextWorkupSteps.push(
      "간기능 지표(Albumin, Bilirubin, BUN, Glucose, Cholesterol, 식전·식후 담즙산) 정상 여부 확인 후 투여 약물 감량·모니터링",
    );
  } else if (alpFold >= 3.0 && alpFold >= altFold * 1.3) {
    pattern = "cholestatic_or_endocrine";
    if (isIcteric && ggtFold >= 2.5) {
      urgency = "immediate_life_threatening";
      headlineKo = `🚨 담즙정체 · 간외담도폐색(EHBDO) / 담낭점액종 경계 패턴 (ALP ${alpFold}배 · GGT ${ggtFold}배 ↑ + 황달)`;
      interpretationPoints.push(
        "담즙정체 효소(ALP, GGT) 고도 상승과 고빌리루빈혈증이 동반되어 담낭점액종(Gallbladder Mucocele), 담석, 급성 췌장염 이차 총담관 폐색을 즉시 배제해야 합니다.",
        "⚠️ 완전 담도폐색이 확인되기 전에는 이담제(UDCA) 투여가 금기입니다!",
      );
      nextWorkupSteps.push(
        "즉시 복부 초음파 실시: 담낭 키위 단면(Stellate/Kiwi pattern), 담낭벽 괴사/주위 자유복수, 총담관 확장 평가",
        "cPLI(췌장염), 응고계(PT/aPTT — 비타민 K 흡수 장애 확인) 측정 및 파열/완전폐색 시 외과 수술 전환",
      );
    } else {
      headlineKo = `담즙정체 또는 내분비성(쿠싱 등) ALP 우세 상승 패턴 (ALP ${alpFold}배 ↑ > ALT ${altFold}배)`;
      interpretationPoints.push(
        "ALP 우세 상승 시 ① 부신피질기능항진증(쿠싱증후군: PU/PD, 복부팽만 동반 시) ② 담낭 슬러지/초기 점액종 ③ 췌장염·위장관 질환 이차 반응성 간병증을 감별합니다. (Ettinger Fig. 65.2)",
      );
      nextWorkupSteps.push(
        "복부 초음파(담낭·부신·간 실질), 쿠싱 임상증상 존재 시 LDDST / ACTH 자극검사, 간기능(담즙산) 평가",
      );
    }
  } else if (altFold >= 2.0) {
    pattern = "hepatocellular_leakage";
    urgency = altFold >= 10 || isIcteric ? "urgent_stabilization" : "routine_workup";
    headlineKo =
      altFold >= 10
        ? `⚡ 고도 간세포 손상·괴사 패턴 (ALT ${altFold}배 급증 — 급성 간독성·감염·허혈 경계)`
        : `간세포 누출(Hepatocellular Leakage) 우세 패턴 (ALT ${altFold}배 ↑)`;
    interpretationPoints.push(
      "간세포막 손상으로 세포질 내 ALT가 혈중으로 유출된 패턴입니다.",
      altFold >= 10
        ? "10배 이상 급증 시 급성 간독소(자일리톨, 소철, 아플라톡신, NSAID/아세트아미노펜, 로무스틴), 렙토스피라, 급성 저혈압/쇼크 허혈을 최우선 문진하세요!"
        : "만성 간염(구리 축적 간병증: 베들링턴·래브라도·코커 등), 반응성 간병증(췌장염·IBD), 약물 유발 간손상을 감별합니다.",
    );
    nextWorkupSteps.push(
      "간 합성·배설 기능 6대 지표 확인: Albumin, BUN, Glucose(저혈당 시 급성 간부전 경고!), Cholesterol, Bilirubin, 식전·식후 총담즙산(황달 없는 경우)",
      "응고계(PT/aPTT), 복부 초음파 및 SAMe · 실리마린(탭 2 간 보조제 계산기) 투여 계획 수립",
    );
  } else if (isIcteric) {
    pattern = "prehepatic_suspected_icterus";
    urgency = "urgent_stabilization";
    headlineKo = `고빌리루빈혈증(${totalBilirubinMgDl} mg/dL) 대비 간효소 상승 경미 — 간전성(용혈성 빈혈) 최우선 배제`;
    interpretationPoints.push(
      "간효소 상승 없이 빌리루빈이 상승한 경우 먼저 HCT/PCV와 망상적혈구를 확인해 용혈성 빈혈(IMHA·바베시아·하인즈소체)을 배제해야 합니다. (Ettinger Fig. 28.1)",
    );
    nextWorkupSteps.push(
      "CBC(HCT, 망상적혈구) + 혈액도말 + 식염수 자가응집 시험 즉시 확인",
    );
  }

  return {
    pattern,
    urgency,
    headlineKo,
    folds: { altFold, alpFold, ggtFold },
    sourceRef: "Ettinger 9th Ed. Ch. 28 (Fig. 28.1) & Ch. 65 (Fig. 65.2, p.311)",
    interpretationPoints,
    nextWorkupSteps,
  };
}
