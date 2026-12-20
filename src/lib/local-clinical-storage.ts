// =============================================================================
// 로컬 기기 내장 환자 차트 & 내원 세션 저장소 (외부 DB·로그인 불필요 / 100% 오프라인 작동)
// =============================================================================

import { useSyncExternalStore } from "react";
import type { PatientRiskFlag, SexNeuter, Species } from "./clinical-types";

export interface LocalClinicalPatient {
  id: string;
  chartNo: string | null;
  name: string;
  species: Species;
  breed: string | null;
  sexNeuter: SexNeuter;
  ageText: string | null;
  weightKg: number;
  bcs: number | null;
  riskFlags: PatientRiskFlag[];
  memo: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LocalClinicalEncounter {
  id: string;
  patientId: string;
  weightAtVisitKg: number;
  chiefComplaint: string | null;
  vitalsAndLabs: string | null;
  ddxSnapshot: unknown;
  selectedDiagnoses: string[];
  medicalPlan: unknown;
  createdAt: string;
}

const PATIENTS_STORAGE_KEY = "vet_clinical_patients_v1";
const ENCOUNTERS_STORAGE_KEY = "vet_clinical_encounters_v1";

const EMPTY_PATIENTS: LocalClinicalPatient[] = Object.freeze(
  [],
) as unknown as LocalClinicalPatient[];
const EMPTY_ENCOUNTERS: LocalClinicalEncounter[] = Object.freeze(
  [],
) as unknown as LocalClinicalEncounter[];

let cachedPatientsJson: string | null = null;
let cachedPatientsList: LocalClinicalPatient[] = EMPTY_PATIENTS;

let cachedEncountersJson: string | null = null;
let cachedEncountersList: LocalClinicalEncounter[] = EMPTY_ENCOUNTERS;

const listeners = new Set<() => void>();

function notifyListeners() {
  for (const fn of listeners) {
    fn();
  }
}

function generateLocalId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  if (typeof window !== "undefined") {
    const onStorage = (e: StorageEvent) => {
      if (
        e.key === PATIENTS_STORAGE_KEY ||
        e.key === ENCOUNTERS_STORAGE_KEY ||
        e.key === null
      ) {
        callback();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(callback);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => {
    listeners.delete(callback);
  };
}

function getPatientsClientSnapshot(): LocalClinicalPatient[] {
  if (typeof window === "undefined") return EMPTY_PATIENTS;
  try {
    const raw = window.localStorage.getItem(PATIENTS_STORAGE_KEY);
    if (raw === cachedPatientsJson) {
      return cachedPatientsList;
    }
    cachedPatientsJson = raw;
    if (!raw) {
      cachedPatientsList = EMPTY_PATIENTS;
      return cachedPatientsList;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedPatientsList = EMPTY_PATIENTS;
      return cachedPatientsList;
    }
    cachedPatientsList = parsed as LocalClinicalPatient[];
    return cachedPatientsList;
  } catch {
    return EMPTY_PATIENTS;
  }
}

function getEncountersClientSnapshot(): LocalClinicalEncounter[] {
  if (typeof window === "undefined") return EMPTY_ENCOUNTERS;
  try {
    const raw = window.localStorage.getItem(ENCOUNTERS_STORAGE_KEY);
    if (raw === cachedEncountersJson) {
      return cachedEncountersList;
    }
    cachedEncountersJson = raw;
    if (!raw) {
      cachedEncountersList = EMPTY_ENCOUNTERS;
      return cachedEncountersList;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedEncountersList = EMPTY_ENCOUNTERS;
      return cachedEncountersList;
    }
    cachedEncountersList = parsed as LocalClinicalEncounter[];
    return cachedEncountersList;
  } catch {
    return EMPTY_ENCOUNTERS;
  }
}

function writePatients(nextList: LocalClinicalPatient[]) {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(nextList);
  window.localStorage.setItem(PATIENTS_STORAGE_KEY, serialized);
  cachedPatientsJson = serialized;
  cachedPatientsList = nextList;
  notifyListeners();
}

function writeEncounters(nextList: LocalClinicalEncounter[]) {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(nextList);
  window.localStorage.setItem(ENCOUNTERS_STORAGE_KEY, serialized);
  cachedEncountersJson = serialized;
  cachedEncountersList = nextList;
  notifyListeners();
}

/**
 * 기기 내장 환자 차트 목록 실시간 구독 (SSR 하이드레이션 안전)
 */
export function useLocalPatients(): LocalClinicalPatient[] {
  return useSyncExternalStore(
    subscribe,
    getPatientsClientSnapshot,
    () => EMPTY_PATIENTS,
  );
}

/**
 * 기기 내장 내원 진료 세션 목록 실시간 구독 (SSR 하이드레이션 안전)
 */
export function useLocalEncounters(): LocalClinicalEncounter[] {
  return useSyncExternalStore(
    subscribe,
    getEncountersClientSnapshot,
    () => EMPTY_ENCOUNTERS,
  );
}

export function createLocalPatient(input: {
  name: string;
  chartNo?: string | null;
  species: Species;
  breed?: string | null;
  sexNeuter: SexNeuter;
  ageText?: string | null;
  weightKg: number;
  bcs?: number | null;
  riskFlags?: PatientRiskFlag[];
  memo?: string | null;
}): LocalClinicalPatient {
  const now = new Date().toISOString();
  const created: LocalClinicalPatient = {
    id: generateLocalId("pt"),
    name: input.name.trim(),
    chartNo: input.chartNo?.trim() || null,
    species: input.species === "cat" ? "cat" : "dog",
    breed: input.breed?.trim() || null,
    sexNeuter: input.sexNeuter,
    ageText: input.ageText?.trim() || null,
    weightKg: input.weightKg,
    bcs: input.bcs ?? 5,
    riskFlags: Array.isArray(input.riskFlags) ? input.riskFlags : [],
    memo: input.memo?.trim() || null,
    createdAt: now,
    updatedAt: now,
  };
  const current = getPatientsClientSnapshot();
  writePatients([created, ...current].slice(0, 200));
  return created;
}

export function updateLocalPatient(
  patientId: string,
  patch: Partial<
    Pick<
      LocalClinicalPatient,
      | "name"
      | "chartNo"
      | "species"
      | "breed"
      | "sexNeuter"
      | "ageText"
      | "weightKg"
      | "bcs"
      | "riskFlags"
      | "memo"
    >
  >,
): LocalClinicalPatient | null {
  const current = getPatientsClientSnapshot();
  let updatedItem: LocalClinicalPatient | null = null;
  const now = new Date().toISOString();

  const next = current.map((item) => {
    if (item.id !== patientId) return item;
    updatedItem = {
      ...item,
      ...patch,
      updatedAt: now,
    };
    return updatedItem;
  });

  if (!updatedItem) return null;
  writePatients(next);
  return updatedItem;
}

export function deleteLocalPatient(patientId: string): void {
  const currentPatients = getPatientsClientSnapshot();
  writePatients(currentPatients.filter((p) => p.id !== patientId));

  const currentEncounters = getEncountersClientSnapshot();
  writeEncounters(currentEncounters.filter((e) => e.patientId !== patientId));
}

export function createLocalEncounter(input: {
  patientId: string;
  weightAtVisitKg: number;
  chiefComplaint?: string | null;
  vitalsAndLabs?: string | null;
  ddxSnapshot?: unknown;
  selectedDiagnoses?: string[];
  medicalPlan?: unknown;
}): LocalClinicalEncounter {
  const created: LocalClinicalEncounter = {
    id: generateLocalId("enc"),
    patientId: input.patientId,
    weightAtVisitKg: input.weightAtVisitKg,
    chiefComplaint: input.chiefComplaint?.trim() || null,
    vitalsAndLabs: input.vitalsAndLabs?.trim() || null,
    ddxSnapshot: input.ddxSnapshot ?? null,
    selectedDiagnoses: Array.isArray(input.selectedDiagnoses)
      ? input.selectedDiagnoses
      : [],
    medicalPlan: input.medicalPlan ?? null,
    createdAt: new Date().toISOString(),
  };

  const current = getEncountersClientSnapshot();
  writeEncounters([created, ...current].slice(0, 500));
  return created;
}

export function deleteLocalEncounter(encounterId: string): void {
  const current = getEncountersClientSnapshot();
  writeEncounters(current.filter((e) => e.id !== encounterId));
}
