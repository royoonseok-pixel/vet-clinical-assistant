import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateBicarbonateDeficit,
  calculateBodySurfaceAreaM2,
  calculateCriMixture,
  calculateDigoxinBsaPlan,
  calculateDkaInsulinCri,
  calculateDrugVolumeRange,
  calculateFluidTherapyPlan,
  calculateHypertonicSalineRecipe,
  calculateInjectionVolume,
  calculateOmega3SupplementPlan,
  calculateOralTabletPlan,
  calculatePhosphateAndMagnesiumPlan,
  calculatePotassiumSupplementation,
  calculateSyringePumpCri,
  calculateTorsemideConversion,
  calculateTransfusionPlan,
  evaluateAnemiaMechanismAlgorithm,
  evaluateAzotemiaAndIrisAlgorithm,
  evaluateClinicalSafetyAlerts,
  evaluateEffusionBiochemistryAlgorithm,
  evaluateElectrolyteAndAddisonAlgorithm,
  evaluateHepaticPatternAlgorithm,
  formatDoseMass,
  MAX_WEIGHT_KG,
  MIN_WEIGHT_KG,
  normalizeAccessEmail,
  validateWeightKg,
} from "../src/lib/clinical-engine.mjs";

// =============================================================================
// 1. 체중 유효성 및 경계값 테스트 (.antigravityrules 4번 규칙)
// =============================================================================
test("validateWeightKg: 정상 입력·경계값(0.1~120kg)·오입력 방어", () => {
  assert.deepEqual(validateWeightKg(10), { ok: true, weightKg: 10 });
  assert.deepEqual(validateWeightKg(MIN_WEIGHT_KG), { ok: true, weightKg: 0.1 });
  assert.deepEqual(validateWeightKg(MAX_WEIGHT_KG), { ok: true, weightKg: 120 });

  for (const invalid of ["", null, undefined, 0, -3.5, "abc", 0.09, 120.1, 3500]) {
    assert.equal(validateWeightKg(invalid).ok, false);
  }
});

// =============================================================================
// 2. 마취·진통 범위 용량(µg/mg/g) 및 역전 부피 테스트
// =============================================================================
test("calculateDrugVolumeRange: 개·고양이 아티파메졸 역전 부피 및 만니톨 g 환산 검증", () => {
  const dogDex = calculateDrugVolumeRange({
    weightKg: 10,
    minMgKg: 0.001,
    maxMgKg: 0.01,
    concentrationMgMl: 0.5,
  });
  const dogAtip = calculateDrugVolumeRange({
    weightKg: 10,
    minMgKg: 0.01,
    maxMgKg: 0.1,
    concentrationMgMl: 5,
  });
  assert.equal(dogDex.volumeText, "0.02 ~ 0.2 mL");
  assert.equal(dogAtip.volumeText, "0.02 ~ 0.2 mL");

  assert.equal(formatDoseMass(0.005, 0.02), "5 ~ 20 µg");
  assert.equal(formatDoseMass(2000, 10000), "2 ~ 10 g");
});

// =============================================================================
// 3. 500 mL / 100 mL 수액백 CRI 조제 (MLK · BLK · TLK) 테스트
// =============================================================================
test("calculateCriMixture: 500 mL 백 MLK 표준 조제 (빼낼 수액량 31.6 mL 일치) 및 100 mL 비례 검증", () => {
  const mlk500 = calculateCriMixture({
    weightKg: 10,
    bagVolumeMl: 500,
    fluidRateMlKgHr: 1,
    ingredients: [
      { id: "morphine", name: "Morphine", doseMgKgHr: 0.12, concentrationMgMl: 10 },
      { id: "lidocaine", name: "Lidocaine", doseMgKgHr: 1.0, concentrationMgMl: 20 },
      { id: "ketamine", name: "Ketamine", doseMgKgHr: 0.12, concentrationMgMl: 100 },
    ],
  });

  // 모르핀 6 mL + 리도카인 25 mL + 케타민 0.6 mL = 총 31.6 mL 제거 후 주입
  assert.equal(mlk500.items[0].volumeMlToAdd, 6);
  assert.equal(mlk500.items[1].volumeMlToAdd, 25);
  assert.equal(mlk500.items[2].volumeMlToAdd, 0.6);
  assert.equal(mlk500.fluidToWithdrawMl, 31.6);
  assert.equal(mlk500.pumpRateMlHr, 10);
  assert.equal(mlk500.durationHours, 50);

  // 100 mL 백은 정확히 1/5 부피 (6.3 mL)
  const mlk100 = calculateCriMixture({
    weightKg: 5,
    bagVolumeMl: 100,
    fluidRateMlKgHr: 1,
    ingredients: [
      { id: "morphine", name: "Morphine", doseMgKgHr: 0.12, concentrationMgMl: 10 },
      { id: "lidocaine", name: "Lidocaine", doseMgKgHr: 1.0, concentrationMgMl: 20 },
      { id: "ketamine", name: "Ketamine", doseMgKgHr: 0.12, concentrationMgMl: 100 },
    ],
  });
  assert.equal(mlk100.items[0].volumeMlToAdd, 1.2);
  assert.equal(mlk100.items[1].volumeMlToAdd, 5);
  assert.equal(mlk100.items[2].volumeMlToAdd, 0.12);
  assert.equal(mlk100.pumpRateMlHr, 5);
});

// =============================================================================
// 4. 고장성 식염수(Hypertonic Saline 7.2%) 질량 보존 교차식 조제 & 투여량 테스트
// =============================================================================
test("calculateHypertonicSalineRecipe: 10% NaCl + 0.9% 생리식염수로 7.2% 100 mL 조제 검증", () => {
  const hts = calculateHypertonicSalineRecipe({
    weightKg: 10,
    targetPercent: 7.2,
    totalMakeVolumeMl: 100,
    stockPercent: 10,
    basePercent: 0.9,
    doseMlKg: 4,
    infusionMinutes: 15,
  });

  // (7.2 - 0.9) / (10 - 0.9) * 100 = 69.23 mL (10% NaCl) + 30.77 mL (0.9% NS)
  assert.equal(hts.stockVolumeMl, 69.2);
  assert.equal(hts.baseVolumeMl, 30.8);
  assert.equal(hts.patientDoseMl, 40);
  assert.equal(hts.pumpRateMlHr, 160);
});

// =============================================================================
// 5. Ettinger 수혈의학 공식 (pRBC 수혈량 · 초기 관찰 유속 · 심장병 TACO 4시간 소분 · 전처치) 테스트
// =============================================================================
test("calculateTransfusionPlan: 개 10 kg pRBC PCV 12% -> 25% (공혈팩 65%) 정밀 공식 및 심장병 제한 검증", () => {
  // 10 kg * 90 mL/kg * ((25 - 12) / 65) = 900 * 0.2 = 180 mL
  const normalPlan = calculateTransfusionPlan({
    species: "dog",
    weightKg: 10,
    productType: "prbc",
    currentPcv: 12,
    targetPcv: 25,
    donorPcv: 65,
    hasCardiacOrOverloadRisk: false,
    hasPriorAllergicHistory: false,
  });

  assert.equal(normalPlan.totalVolumeMl, 180);
  assert.equal(normalPlan.initial30MinRateMlHr, 5); // 0.5 mL/kg/hr
  assert.equal(normalPlan.requiresSplitAliquot, false);
  assert.equal(normalPlan.premedication.recommended, false);

  // 심장병 + 과거 알레르기 병력 활성 시: 본 유속 20 mL/hr(2 mL/kg/hr)로 상한 제한 & 4시간 초과 냉장 소분 경고 + 디펜히드라민 0.4 mL 전처치 계산
  const cardiacPlan = calculateTransfusionPlan({
    species: "dog",
    weightKg: 10,
    productType: "prbc",
    currentPcv: 12,
    targetPcv: 25,
    donorPcv: 65,
    hasCardiacOrOverloadRisk: true,
    hasPriorAllergicHistory: true,
    diphenhydramineConcMgMl: 50,
  });

  assert.equal(cardiacPlan.maintenanceRateMlHr, 20);
  assert.equal(cardiacPlan.requiresSplitAliquot, true);
  assert.equal(cardiacPlan.premedication.recommended, true);
  assert.equal(cardiacPlan.premedication.volumeMl, 0.4); // 20 mg / 50 mg/mL = 0.4 mL
});

// =============================================================================
// 6. 기존 수액·단일 주사·안전 배너·이메일 검증 회귀 테스트
// =============================================================================
test("calculateFluidTherapyPlan, calculateInjectionVolume, evaluateClinicalSafetyAlerts, normalizeAccessEmail 회귀 검증", () => {
  const fluid = calculateFluidTherapyPlan({
    species: "dog",
    weightKg: 10,
    dehydrationPercent: 5,
    correctionHours: 24,
  });
  assert.equal(fluid.deficitMl, 500);

  const inj = calculateInjectionVolume({
    weightKg: 10,
    doseMgKg: 2,
    concentrationMgMl: 10,
  });
  assert.equal(inj.volumeMl, 2);

  assert.equal(evaluateClinicalSafetyAlerts({ species: "dog", weightKg: 1.5 }).length, 1);
  assert.equal(normalizeAccessEmail(" TEST@VET.KR "), "test@vet.kr");
});

// =============================================================================
// 7. 시린지 펌프(µg/kg/min) 도부타민·바소프레신·푸로세미드(Ettinger Box 77.2) 및 원액 자동전환 검증
// =============================================================================
test("calculateSyringePumpCri: 도부타민 5 µg/kg/min 50mL 시린지 조제, 티트레이션 표 및 Ettinger 푸로세미드 3kg 시츄 예제 검증", () => {
  // 10 kg 개, 도부타민 5 µg/kg/min (= 3 mg/hr), 원액 50 mg/mL, 50 mL 주사기 @ 2 mL/hr (= 25시간분 = 75 mg = 1.5 mL)
  const dobu = calculateSyringePumpCri({
    weightKg: 10,
    doseValue: 5,
    doseUnit: "mcg_kg_min",
    stockConcentration: 50,
    syringeVolumeMl: 50,
    desiredPumpRateMlHr: 2,
    titrationSteps: [2.5, 5, 10],
  });
  assert.equal(dobu.isUndiluted, false);
  assert.equal(dobu.drugVolumeMl, 1.5);
  assert.equal(dobu.diluentVolumeMl, 48.5);
  assert.equal(dobu.pumpRateMlHr, 2);
  assert.deepEqual(dobu.titrationTable, [
    { dose: 2.5, pumpRateMlHr: 1 },
    { dose: 5, pumpRateMlHr: 2 },
    { dose: 10, pumpRateMlHr: 4 },
  ]);

  // Ettinger 9판 Ch.77 Box 77.2 예제 4번: 3 kg 시츄, 푸로세미드(50 mg/mL) 0.5 mg/kg/hr, 25 mL @ 1 mL/hr => 0.75 mL
  const princessFuro = calculateSyringePumpCri({
    weightKg: 3,
    doseValue: 0.5,
    doseUnit: "mg_kg_hr",
    stockConcentration: 50,
    syringeVolumeMl: 25,
    desiredPumpRateMlHr: 1,
  });
  assert.equal(princessFuro.drugVolumeMl, 0.75);
  assert.equal(princessFuro.diluentVolumeMl, 24.25);

  // 프로포폴 고용량 CRI처럼 필요 원액이 시린지 부피를 초과할 경우 음수 희석액 대신 원액 단독 구동 모드로 안전 전환
  const propofolHigh = calculateSyringePumpCri({
    weightKg: 20,
    doseValue: 300, // 0.3 mg/kg/min = 360 mg/hr -> 36 mL/hr (10 mg/mL)
    doseUnit: "mcg_kg_min",
    stockConcentration: 10,
    syringeVolumeMl: 50,
    desiredPumpRateMlHr: 2,
  });
  assert.equal(propofolHigh.isUndiluted, true);
  assert.equal(propofolHigh.autoSwitchedToUndiluted, true);
  assert.equal(propofolHigh.diluentVolumeMl, 0);
  assert.equal(propofolHigh.pumpRateMlHr, 36);
});

// =============================================================================
// 8. Ettinger DKA 속효성 인슐린 CRI (48 mL 시린지 @ 2 mL/hr) 및 포도당 첨가표 검증
// =============================================================================
test("calculateDkaInsulinCri: 개(2.2 U/kg)·고양이(1.1 U/kg) 48 mL 조제 및 500 mL 수액 2.5%/5% 포도당 치환량 검증", () => {
  const dogDka = calculateDkaInsulinCri({
    species: "dog",
    weightKg: 10,
    insulinStockUnitsMl: 100,
    totalVolumeMl: 48,
    maintenanceBagMl: 500,
    dextroseStockPercent: 50,
  });
  assert.equal(dogDka.totalUnitsToAdd, 22);
  assert.equal(dogDka.insulinVolumeMl, 0.22);
  assert.equal(dogDka.salineVolumeMl, 47.78);
  assert.equal(dogDka.baseRateMlHr, 2);
  assert.equal(dogDka.dextroseAdditionGuide.make2_5PercentWithdrawAndAddMl, 25);
  assert.equal(dogDka.dextroseAdditionGuide.make5_0PercentWithdrawAndAddMl, 50);

  const catDka = calculateDkaInsulinCri({ species: "cat", weightKg: 4 });
  assert.equal(catDka.totalUnitsToAdd, 4.4);
});

// =============================================================================
// 9. 수액 염화칼륨(KCl) 보충 & Kmax(0.5 mEq/kg/hr) 초과 심정지 방어 + 중탄산나트륨 반량 교정 검증
// =============================================================================
test("calculatePotassiumSupplementation & calculateBicarbonateDeficit: Kmax 경보 역산 및 산증 반량 교정 검증", () => {
  // 4 kg 고양이, 혈청 K+ 2.3 mEq/L -> 60 mEq/L 권장 (500 mL 백에 30 mEq = 15 mL KCl)
  // 만약 수액 속도를 40 mL/hr로 틀면: 0.06 * 40 = 2.4 mEq/hr -> 0.6 mEq/kg/hr (> 0.5 Kmax 초과!)
  const unsafeK = calculatePotassiumSupplementation({
    weightKg: 4,
    serumPotassiumMeqL: 2.3,
    bagVolumeMl: 500,
    currentFluidRateMlHr: 40,
    kclStockMeqMl: 2,
  });
  assert.equal(unsafeK.targetMeqPerLiter, 60);
  assert.equal(unsafeK.kclMlToAddToBag, 15);
  assert.equal(unsafeK.exceedsKmax, true);
  assert.equal(unsafeK.maxSafeFluidRateMlHr, 33.3); // (0.5 * 4) / 0.06 = 33.33 mL/hr

  // 대사성 산증: 10 kg, HCO3- 7 mEq/L -> 총 결손 0.4 * 10 * (12 - 7) = 20 mEq -> 초기 6시간 반량 10 mEq (10 mL)
  const bicarb = calculateBicarbonateDeficit({
    weightKg: 10,
    currentHco3MeqL: 7,
  });
  assert.equal(bicarb.indicated, true);
  assert.equal(bicarb.totalDeficitMeq, 20);
  assert.equal(bicarb.first6HrHalfDoseMeq, 10);
  assert.equal(bicarb.first6HrVolumeMl, 10);
});

// =============================================================================
// 10. Ettinger Box 229.1 토르세미드 전환, SAMe 장용정 분할 금지, 오메가-3 EPA+DHA 캡슐 역산 검증
// =============================================================================
test("calculateTorsemideConversion, calculateOralTabletPlan, calculateOmega3SupplementPlan 검증", () => {
  // Ettinger Ch.229 Box 229.1 예제: 11 kg 개, 푸로세미드 40 mg tid (120 mg/day) -> 토르세미드 1/10 = 12 mg/day (6 mg q12h)
  const tor = calculateTorsemideConversion({
    weightKg: 11,
    furosemideMgPerDose: 40,
    furosemideTimesPerDay: 3,
    conversionDivisor: 10,
    torsemideTabletMg: 2,
  });
  assert.equal(tor.totalDailyFurosemideMg, 120);
  assert.equal(tor.targetDailyTorsemideMg, 12);
  assert.equal(tor.q12hSplitDoseMg, 6);
  assert.equal(tor.exceedsMaxRecommended, true); // 12/11 = 1.09 mg/kg/day > 0.6 상한 경고 작동 확인

  // SAMe 장용정(분할 금지 allowSplit: false): 4.5 kg 고양이 * 20 mg/kg = 90 mg -> 90mg 정제 정확히 1정, 만약 425mg 정제만 있으면 분할 금지 경고
  const same90 = calculateOralTabletPlan({
    weightKg: 4.5,
    targetMgKg: 20,
    minMgKg: 17,
    maxMgKg: 25,
    tabletStrength: 90,
    allowSplit: false,
  });
  assert.equal(same90.withinSafeRange, true);
  assert.equal(same90.roundedTabs, 1);

  const same425OnCat = calculateOralTabletPlan({
    weightKg: 4.5,
    targetMgKg: 20,
    minMgKg: 17,
    maxMgKg: 25,
    tabletStrength: 425,
    allowSplit: false,
  });
  assert.equal(same425OnCat.withinSafeRange, false);

  // Ettinger Ch.157 p.794: 4.5 kg(10 lb) 개, 심장/신장 EPA+DHA 65 mg/kg (= 293 mg) / 300 mg 캡슐 = 약 1캡슐/일
  const omega = calculateOmega3SupplementPlan({
    species: "dog",
    weightKg: 4.5,
    indication: "cardiac_renal",
    capsuleEpaDhaMg: 300,
  });
  assert.equal(omega.exactCapsulesPerDay, 1);
});

// =============================================================================
// 11. 개 심방세동 디곡신 BSA·복수 차감·0.25 mg 상한 & 저인산(KPO4)/저마그네슘(MgSO4) 검증
// =============================================================================
test("calculateBodySurfaceAreaM2, calculateDigoxinBsaPlan, calculatePhosphateAndMagnesiumPlan 검증", () => {
  // 10 kg 개 BSA = 0.101 * 10^(2/3) ≈ 0.469 m²
  assert.equal(calculateBodySurfaceAreaM2({ species: "dog", weightKg: 10 }), 0.469);

  // 45 kg 초대형견(복수 10% 차감 -> 40.5 kg -> BSA 1.193 m² * 0.22 = 0.262 mg) -> 1회 0.25 mg 상한 캡 작동!
  const giantDigoxin = calculateDigoxinBsaPlan({
    weightKg: 45,
    ascitesOrObesityDiscountPct: 10,
    tabletStrengthMg: 0.25,
  });
  assert.equal(giantDigoxin.leanWeightKg, 40.5);
  assert.equal(giantDigoxin.cappedByCeiling, true);
  assert.equal(giantDigoxin.recommendedDoseMg, 0.25);

  // 중증 저인산혈증(PO4 1.2 mg/dL) + 저마그네슘혈증(Mg 1.3 mg/dL), 5 kg 고양이
  const po4Mg = calculatePhosphateAndMagnesiumPlan({
    weightKg: 5,
    serumPhosphateMgDl: 1.2,
    serumMagnesiumMgDl: 1.3,
  });
  assert.equal(po4Mg.phosphate.indicated, true);
  assert.equal(po4Mg.phosphate.doseMmolKgHr, 0.08);
  assert.ok(po4Mg.phosphate.potassiumContributedMeqKgHr > 0.1);
  assert.equal(po4Mg.magnesium.indicated, true);
  assert.equal(po4Mg.magnesium.dailyTotalMeq, 3.75);
});

// =============================================================================
// 12. Ettinger 9판 Section III & Tobias 정량 혈검·요·흉복수 감별진단 알고리즘 5종 검증
// =============================================================================
test("evaluateAzotemiaAndIrisAlgorithm, evaluateElectrolyteAndAddisonAlgorithm, evaluateAnemiaMechanismAlgorithm, evaluateEffusionBiochemistryAlgorithm, evaluateHepaticPatternAlgorithm 검증", () => {
  // 1) 고양이 신전성 vs 신성 고질소혈증 분기 (고양이 USG 기준 1.035)
  const preRenalCat = evaluateAzotemiaAndIrisAlgorithm({
    species: "cat",
    creatinineMgDl: 2.3,
    bunMgDl: 48,
    usg: 1.042,
  });
  assert.equal(preRenalCat.localization, "pre_renal");

  const renalDog = evaluateAzotemiaAndIrisAlgorithm({
    species: "dog",
    creatinineMgDl: 3.4,
    bunMgDl: 72,
    sdmaUgDl: 39,
    usg: 1.010,
  });
  assert.equal(renalDog.localization, "renal");
  assert.ok(renalDog.irisStageNote?.includes("IRIS Stage 3"));

  // 2) Na:K < 24 전형적 애디슨병 + 중증 고칼륨 심독성 경고
  const addison = evaluateElectrolyteAndAddisonAlgorithm({
    sodiumMeqL: 128,
    potassiumMeqL: 6.6,
  });
  assert.equal(addison.naKRatio, 19.4);
  assert.equal(addison.urgency, "immediate_life_threatening");
  assert.ok(addison.redFlags.length >= 1);

  // 3) 빈혈 기전: IMHA vs 재생성 실혈(TP 감소)
  const imha = evaluateAnemiaMechanismAlgorithm({
    species: "dog",
    hctPct: 14,
    reticulocyteCountPerUl: 180000,
    totalProteinGDl: 7.0,
    totalBilirubinMgDl: 4.2,
    hasSpherocytesOrAgglutination: true,
  });
  assert.equal(imha.mechanism, "hemolysis_imha");
  assert.equal(imha.urgency, "immediate_life_threatening");

  const bleed = evaluateAnemiaMechanismAlgorithm({
    species: "dog",
    hctPct: 21,
    reticulocyteCountPerUl: 110000,
    totalProteinGDl: 4.4,
    totalBilirubinMgDl: 0.3,
  });
  assert.equal(bleed.mechanism, "hemorrhage");

  // 4) 복수 천자액 생화학: 혈당-복수당 차이 > 20 mg/dL 패혈성 복막염 + 복수:혈청 Cr >= 2.0 요복증
  const septicAndUro = evaluateEffusionBiochemistryAlgorithm({
    species: "dog",
    cavity: "abdominal",
    fluidTpGDl: 4.1,
    fluidTnccPerUl: 24000,
    bloodGlucoseMgDl: 115,
    fluidGlucoseMgDl: 55,
    serumCreatinineMgDl: 2.5,
    fluidCreatinineMgDl: 6.0,
  });
  assert.equal(septicAndUro.urgency, "immediate_life_threatening");
  assert.ok(septicAndUro.surgicalAlerts.some((s) => s.includes("패혈성")));
  assert.ok(septicAndUro.surgicalAlerts.some((s) => s.includes("요복증")));

  // 5) 고양이 지방간 특이 효소 해리 (ALP 현저 상승 + GGT 정상)
  const felineLipidosis = evaluateHepaticPatternAlgorithm({
    species: "cat",
    altUL: 240,
    alpUL: 560, // ULN 70 대비 8배
    ggtUL: 9,   // ULN 10 대비 0.9배 (정상)
    totalBilirubinMgDl: 5.2,
  });
  assert.equal(felineLipidosis.pattern, "feline_hepatic_lipidosis_pattern");
});
