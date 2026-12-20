export const MIN_WEIGHT_KG: number;
export const MAX_WEIGHT_KG: number;
export const SMALL_PATIENT_THRESHOLD_KG: number;
export const LARGE_DOG_THRESHOLD_KG: number;
export const LARGE_CAT_THRESHOLD_KG: number;
export const MICRO_VOLUME_THRESHOLD_ML: number;
export const MG_TO_MCG_FACTOR: number;
export const MG_TO_GRAM_DIVISOR: number;

export type WeightValidationResult =
  | { ok: true; weightKg: number }
  | { ok: false; error: string };

export function validateWeightKg(rawValue: unknown): WeightValidationResult;
export function formatClinicalNumber(value: number): string;
export function formatRange(minVal: number, maxVal: number, unit: string): string;
export function formatDoseMass(minMg: number, maxMg: number): string;

export function calculateDrugVolumeRange(params: {
  weightKg: number;
  minMgKg: number;
  maxMgKg: number;
  concentrationMgMl: number;
}): {
  minMg: number;
  maxMg: number;
  minMl: number;
  maxMl: number;
  isMicroVolume: boolean;
  volumeText: string;
  massText: string;
};

export function calculateInjectionVolume(params: {
  weightKg: number;
  doseMgKg: number;
  concentrationMgMl: number;
}): {
  totalMg: number;
  volumeMl: number;
  requiresMicroSyringeOrDilution: boolean;
};

export function calculateFluidTherapyPlan(params: {
  species: "dog" | "cat";
  weightKg: number;
  dehydrationPercent?: number;
  correctionHours?: number;
}): {
  maintenanceMlPerDay: number;
  maintenanceMlPerHr: number;
  deficitMl: number;
  deficitMlPerHr: number;
  totalMlPerHr: number;
};

export interface CriIngredientInput {
  id: string;
  name: string;
  doseMgKgHr: number;
  concentrationMgMl: number;
  loadingDoseMgKg?: number | null;
}

export interface CriCalculatedItem {
  id: string;
  name: string;
  doseMgKgHr: number;
  concentrationMgMl: number;
  totalMgToAdd: number;
  totalMassText: string;
  volumeMlToAdd: number;
  volumeText: string;
  isMicroVolume: boolean;
  loadingText: string | null;
}

export function calculateCriMixture(params: {
  weightKg: number;
  bagVolumeMl: number;
  fluidRateMlKgHr: number;
  ingredients: CriIngredientInput[];
}): {
  bagVolumeMl: number;
  fluidRateMlKgHr: number;
  pumpRateMlHr: number;
  durationHours: number;
  fluidToWithdrawMl: number;
  baseFluidRemainingMl: number;
  isOverflow: boolean;
  items: CriCalculatedItem[];
};

export function calculateHypertonicSalineRecipe(params: {
  weightKg: number;
  targetPercent?: number;
  totalMakeVolumeMl?: number;
  stockPercent?: number;
  basePercent?: number;
  doseMlKg?: number;
  infusionMinutes?: number;
}): {
  targetPercent: number;
  totalMakeVolumeMl: number;
  stockPercent: number;
  basePercent: number;
  stockVolumeMl: number;
  baseVolumeMl: number;
  withdrawFromBaseBagMl: number;
  patientDoseMl: number;
  infusionMinutes: number;
  pumpRateMlHr: number;
  insufficientBatchWarning: boolean;
};

export type BloodProductType = "prbc" | "whole_blood" | "ffp";

export function calculateTransfusionPlan(params: {
  species: "dog" | "cat";
  weightKg: number;
  productType: BloodProductType;
  currentPcv?: number;
  targetPcv?: number;
  donorPcv?: number;
  bloodVolumeMlKg?: number;
  plasmaDoseMlKg?: number;
  hasCardiacOrOverloadRisk?: boolean;
  hasPriorAllergicHistory?: boolean;
  diphenhydramineConcMgMl?: number;
}): {
  productType: BloodProductType;
  bloodVolumeMlKg: number;
  donorPcv: number;
  totalVolumeMl: number;
  ruleOfThumbVolumeMl: number | null;
  initial30MinRateMlHr: number;
  initial30MinDeliveredMl: number;
  maintenanceRateMlHr: number;
  maintenanceRateMlKgHr: number;
  estimatedTotalHours: number;
  requiresSplitAliquot: boolean;
  premedication: {
    recommended: boolean;
    drugName: string;
    doseMgKg: number;
    totalMg: number;
    volumeMl: number;
    timingNote: string;
  };
  emergencyRescue: {
    epinephrine1MgMlVolume: number;
    calciumGluconate10VolumeRangeText: string;
  };
};

export function evaluateClinicalSafetyAlerts(profile: {
  species: "dog" | "cat";
  weightKg: number;
  bcs?: number | null;
  riskFlags?: string[];
}): string[];

export function normalizeAccessEmail(rawEmail: unknown): string | null;

export type SyringeCriDoseUnit = "mcg_kg_min" | "mg_kg_hr" | "mu_kg_min";

export interface SyringeCriTitrationStep {
  dose: number;
  pumpRateMlHr: number;
}

export function calculateSyringePumpCri(params: {
  weightKg: number;
  doseValue: number;
  doseUnit: SyringeCriDoseUnit;
  stockConcentration: number;
  syringeVolumeMl?: number;
  desiredPumpRateMlHr?: number;
  forceUndiluted?: boolean;
  titrationSteps?: number[];
}): {
  isUndiluted: boolean;
  autoSwitchedToUndiluted: boolean;
  syringeVolumeMl: number;
  drugVolumeMl: number;
  drugVolumeText: string;
  diluentVolumeMl: number;
  diluentVolumeText: string;
  isMicroDrugVolume: boolean;
  totalAmountText: string;
  finalConcPerMl: number;
  hourlyAmount: number;
  pumpRateMlHr: number;
  durationHours: number;
  titrationTable: SyringeCriTitrationStep[];
};

export function calculateDkaInsulinCri(params: {
  species: "dog" | "cat";
  weightKg: number;
  dailyUnitsPerKg?: number;
  insulinStockUnitsMl?: number;
  totalVolumeMl?: 48 | 250;
  maintenanceBagMl?: number;
  dextroseStockPercent?: number;
}): {
  species: "dog" | "cat";
  dailyUnitsPerKg: number;
  totalVolumeMl: number;
  totalUnitsToAdd: number;
  insulinVolumeMl: number;
  insulinVolumeText: string;
  salineVolumeMl: number;
  baseRateMlHr: number;
  plasticFlushWarning: string;
  dextroseAdditionGuide: {
    maintenanceBagMl: number;
    dextroseStockPercent: number;
    make2_5PercentWithdrawAndAddMl: number;
    make5_0PercentWithdrawAndAddMl: number;
  };
  slidingScale: {
    bgRange: string;
    insulinPumpRateMlHr: number;
    fluidDextrose: string;
  }[];
};

export function calculatePotassiumSupplementation(params: {
  weightKg: number;
  serumPotassiumMeqL: number;
  bagVolumeMl?: number;
  currentFluidRateMlHr: number;
  kclStockMeqMl?: number;
}): {
  tierLabel: string;
  targetMeqPerLiter: number;
  bagVolumeMl: number;
  meqToAddToBag: number;
  kclMlToAddToBag: number;
  deliveredMeqKgHr: number;
  kmaxLimitMeqKgHr: number;
  exceedsKmax: boolean;
  maxSafeFluidRateMlHr: number | null;
  refractoryMgNote: string | null;
};

export function calculateBicarbonateDeficit(params: {
  weightKg: number;
  currentHco3MeqL: number;
  targetHco3MeqL?: number;
  nahco3StockMeqMl?: number;
}): {
  indicated: boolean;
  totalDeficitMeq: number;
  first6HrHalfDoseMeq: number;
  first6HrVolumeMl: number;
  hourlyRateMlHr: number;
  guidance: string;
};

export function calculateTorsemideConversion(params: {
  weightKg: number;
  furosemideMgPerDose: number;
  furosemideTimesPerDay?: number;
  conversionDivisor?: 10 | 12;
  torsemideTabletMg?: number;
}): {
  totalDailyFurosemideMg: number;
  dailyFurosemideMgKg: number;
  conversionDivisor: number;
  targetDailyTorsemideMg: number;
  dailyTorsemideMgKg: number;
  q24hOnceDailyMg: number;
  q12hSplitDoseMg: number;
  q24hTabletText: string;
  q12hTabletText: string;
  exceedsMaxRecommended: boolean;
  safetyNotice: string;
};

export function calculateOralTabletPlan(params: {
  weightKg: number;
  targetMgKg: number;
  minMgKg?: number;
  maxMgKg?: number;
  tabletStrength: number;
  allowSplit?: boolean;
  unitName?: string;
}): {
  exactAmount: number;
  minAmount: number;
  maxAmount: number;
  roundedTabs: number;
  deliveredAmount: number;
  deliveredPerKg: number;
  withinSafeRange: boolean;
  practicalDispenseText: string;
};

export type Omega3Indication =
  | "cardiac_renal"
  | "osteoarthritis"
  | "general_hepatic";

export function calculateOmega3SupplementPlan(params: {
  species: "dog" | "cat";
  weightKg: number;
  indication?: Omega3Indication;
  capsuleEpaDhaMg?: number;
}): {
  targetEpaDhaMgKg: number;
  targetDailyEpaDhaMg: number;
  nrcSafeCeilingMg: number;
  capsuleEpaDhaMg: number;
  exactCapsulesPerDay: number;
  practicalCapsulesText: string;
  rationale: string;
};

export function calculateBodySurfaceAreaM2(params: {
  species: "dog" | "cat";
  weightKg: number;
}): number;

export function calculateDigoxinBsaPlan(params: {
  weightKg: number;
  ascitesOrObesityDiscountPct?: number;
  tabletStrengthMg?: number;
}): {
  leanWeightKg: number;
  bsaM2: number;
  rawBsaDoseMg: number;
  recommendedDoseMg: number;
  cappedByCeiling: boolean;
  practicalDispenseText: string;
  monitoringNote: string;
};

export function calculatePhosphateAndMagnesiumPlan(params: {
  weightKg: number;
  serumPhosphateMgDl?: number;
  serumMagnesiumMgDl?: number;
  kpo4PhosphateMmolMl?: number;
  kpo4PotassiumMeqMl?: number;
  mgso4StockMeqMl?: number;
}): {
  phosphate: {
    indicated: boolean;
    statusLabel: string;
    doseMmolKgHr: number;
    hourlyPo4Mmol: number;
    hourlyKpo4Ml: number;
    total24hKpo4Ml: number;
    potassiumContributedMeqKgHr: number;
    calciumFreeFluidWarning: string;
  };
  magnesium: {
    indicated: boolean;
    statusLabel: string;
    doseMeqKgDay: number;
    dailyTotalMeq: number;
    dailyMgso4Ml: number;
    compatibilityNote: string;
  };
};

export function evaluateAzotemiaAndIrisAlgorithm(params: {
  species: "dog" | "cat";
  creatinineMgDl?: number;
  bunMgDl?: number;
  sdmaUgDl?: number;
  usg?: number;
  isOliguricOrObstructed?: boolean;
}): {
  isAzotemic: boolean;
  localization: string;
  urgency: "immediate_life_threatening" | "urgent_stabilization" | "routine_workup";
  headlineKo: string;
  bunToCrRatio: number | null;
  irisStageNote: string | null;
  sourceRef: string;
  interpretationPoints: string[];
  nextWorkupSteps: string[];
};

export function evaluateElectrolyteAndAddisonAlgorithm(params: {
  sodiumMeqL: number;
  potassiumMeqL: number;
}): {
  naKRatio: number;
  urgency: "immediate_life_threatening" | "urgent_stabilization" | "routine_workup";
  headlineKo: string;
  sourceRef: string;
  redFlags: string[];
  differentials: string[];
  nextWorkupSteps: string[];
};

export function evaluateAnemiaMechanismAlgorithm(params: {
  species: "dog" | "cat";
  hctPct: number;
  reticulocyteCountPerUl?: number;
  totalProteinGDl?: number;
  totalBilirubinMgDl?: number;
  hasSpherocytesOrAgglutination?: boolean;
  hasHeinzOrEccentrocytes?: boolean;
}): {
  isAnemic: boolean;
  mechanism: string;
  isRegenerative: boolean | null;
  urgency: "immediate_life_threatening" | "urgent_stabilization" | "routine_workup";
  headlineKo: string;
  sourceRef: string;
  interpretationPoints: string[];
  nextWorkupSteps: string[];
};

export function evaluateEffusionBiochemistryAlgorithm(params: {
  species: "dog" | "cat";
  cavity?: "abdominal" | "pleural";
  fluidTpGDl?: number;
  fluidTnccPerUl?: number;
  bloodGlucoseMgDl?: number;
  fluidGlucoseMgDl?: number;
  fluidLactateMmolL?: number;
  serumCreatinineMgDl?: number;
  fluidCreatinineMgDl?: number;
  serumPotassiumMeqL?: number;
  fluidPotassiumMeqL?: number;
  serumBilirubinMgDl?: number;
  fluidBilirubinMgDl?: number;
  fluidTriglycerideMgDl?: number;
  fluidPcvPct?: number;
}): {
  cavityKo: string;
  effusionClass: string;
  urgency: "immediate_life_threatening" | "urgent_stabilization" | "routine_workup";
  sourceRef: string;
  computedRatios: string[];
  surgicalAlerts: string[];
  nextWorkupSteps: string[];
};

export function evaluateHepaticPatternAlgorithm(params: {
  species: "dog" | "cat";
  altUL?: number;
  alpUL?: number;
  ggtUL?: number;
  totalBilirubinMgDl?: number;
  hasSteroidOrPhenobarbHistory?: boolean;
}): {
  pattern: string;
  urgency: "immediate_life_threatening" | "urgent_stabilization" | "routine_workup";
  headlineKo: string;
  folds: { altFold: number; alpFold: number; ggtFold: number };
  sourceRef: string;
  interpretationPoints: string[];
  nextWorkupSteps: string[];
};
