// =============================================================================
// 로컬 기기 내장 환자 차트 & 내원 세션 저장소 (계정/병원별 네임스페이스 격리 적용)
// - 공용 PC에서 다른 계정으로 로그인하더라도 타 계정/타 병원의 로컬 차트가 노출되지 않습니다.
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

const PATIENTS_KEY_PREFIX = "vet_clinical_patients_v2:";
const ENCOUNTERS_KEY_PREFIX = "vet_clinical_encounters_v2:";

const EMPTY_PATIENTS: LocalClinicalPatient[] = Object.freeze(
  [],
) as unknown as LocalClinicalPatient[];
const EMPTY_ENCOUNTERS: LocalClinicalEncounter[] = Object.freeze(
  [],
) as unknown as LocalClinicalEncounter[];

const patientsCache = new Map<
  string,
  { raw: string | null; list: LocalClinicalPatient[] }
>();
const encountersCache = new Map<
  string,
  { raw: string | null; list: LocalClinicalEncounter[] }
>();

const listeners = new Set<() => void>();

function normalizeScope(scope?: string | null): string {
  const s = (scope ?? "").trim().toLowerCase();
  return s || "local";
}

function patientsKeyFor(scope?: string | null): string {
  return `${PATIENTS_KEY_PREFIX}${normalizeScope(scope)}`;
}

function encountersKeyFor(scope?: string | null): string {
  return `${ENCOUNTERS_KEY_PREFIX}${normalizeScope(scope)}`;
}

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
        e.key === null ||
        e.key.startsWith(PATIENTS_KEY_PREFIX) ||
        e.key.startsWith(ENCOUNTERS_KEY_PREFIX)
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

function getPatientsClientSnapshot(scope?: string | null): LocalClinicalPatient[] {
  if (typeof window === "undefined") return EMPTY_PATIENTS;
  const key = patientsKeyFor(scope);
  try {
    const raw = window.localStorage.getItem(key);
    const hit = patientsCache.get(key);
    if (hit && hit.raw === raw) {
      return hit.list;
    }
    if (!raw) {
      patientsCache.set(key, { raw: null, list: EMPTY_PATIENTS });
      return EMPTY_PATIENTS;
    }
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? (parsed as LocalClinicalPatient[])
      : EMPTY_PATIENTS;
    patientsCache.set(key, { raw, list });
    return list;
  } catch {
    return EMPTY_PATIENTS;
  }
}

function getEncountersClientSnapshot(
  scope?: string | null,
): LocalClinicalEncounter[] {
  if (typeof window === "undefined") return EMPTY_ENCOUNTERS;
  const key = encountersKeyFor(scope);
  try {
    const raw = window.localStorage.getItem(key);
    const hit = encountersCache.get(key);
    if (hit && hit.raw === raw) {
      return hit.list;
    }
    if (!raw) {
      encountersCache.set(key, { raw: null, list: EMPTY_ENCOUNTERS });
      return EMPTY_ENCOUNTERS;
    }
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? (parsed as LocalClinicalEncounter[])
      : EMPTY_ENCOUNTERS;
    encountersCache.set(key, { raw, list });
    return list;
  } catch {
    return EMPTY_ENCOUNTERS;
  }
}

function writePatients(nextList: LocalClinicalPatient[], scope?: string | null) {
  if (typeof window === "undefined") return;
  const key = patientsKeyFor(scope);
  const serialized = JSON.stringify(nextList);
  window.localStorage.setItem(key, serialized);
  patientsCache.set(key, { raw: serialized, list: nextList });
  notifyListeners();
}

function writeEncounters(
  nextList: LocalClinicalEncounter[],
  scope?: string | null,
) {
  if (typeof window === "undefined") return;
  const key = encountersKeyFor(scope);
  const serialized = JSON.stringify(nextList);
  window.localStorage.setItem(key, serialized);
  encountersCache.set(key, { raw: serialized, list: nextList });
  notifyListeners();
}

export function useLocalPatients(scope?: string | null): LocalClinicalPatient[] {
  return useSyncExternalStore(
    subscribe,
    () => getPatientsClientSnapshot(scope),
    () => EMPTY_PATIENTS,
  );
}

export function useLocalEncounters(
  scope?: string | null,
): LocalClinicalEncounter[] {
  return useSyncExternalStore(
    subscribe,
    () => getEncountersClientSnapshot(scope),
    () => EMPTY_ENCOUNTERS,
  );
}

export function createLocalPatient(
  input: {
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
  },
  scope?: string | null,
): LocalClinicalPatient {
  const now = new Date().toISOString();
  const created: LocalClinicalPatient = {
    id: generateLocalId("pt"),
    name: input.name.trim().slice(0, 60),
    chartNo: input.chartNo?.trim().slice(0, 40) || null,
    species: input.species === "cat" ? "cat" : "dog",
    breed: input.breed?.trim().slice(0, 60) || null,
    sexNeuter: input.sexNeuter,
    ageText: input.ageText?.trim().slice(0, 40) || null,
    weightKg: input.weightKg,
    bcs: input.bcs ?? 5,
    riskFlags: Array.isArray(input.riskFlags) ? input.riskFlags : [],
    memo: input.memo?.trim().slice(0, 500) || null,
    createdAt: now,
    updatedAt: now,
  };
  const current = getPatientsClientSnapshot(scope);
  writePatients([created, ...current].slice(0, 200), scope);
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
  scope?: string | null,
): LocalClinicalPatient | null {
  const current = getPatientsClientSnapshot(scope);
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
  writePatients(next, scope);
  return updatedItem;
}

export function deleteLocalPatient(
  patientId: string,
  scope?: string | null,
): void {
  const currentPatients = getPatientsClientSnapshot(scope);
  writePatients(
    currentPatients.filter((p) => p.id !== patientId),
    scope,
  );

  const currentEncounters = getEncountersClientSnapshot(scope);
  writeEncounters(
    currentEncounters.filter((e) => e.patientId !== patientId),
    scope,
  );
}

export function createLocalEncounter(
  input: {
    patientId: string;
    weightAtVisitKg: number;
    chiefComplaint?: string | null;
    vitalsAndLabs?: string | null;
    ddxSnapshot?: unknown;
    selectedDiagnoses?: string[];
    medicalPlan?: unknown;
  },
  scope?: string | null,
): LocalClinicalEncounter {
  const created: LocalClinicalEncounter = {
    id: generateLocalId("enc"),
    patientId: input.patientId,
    weightAtVisitKg: input.weightAtVisitKg,
    chiefComplaint: input.chiefComplaint?.trim().slice(0, 3000) || null,
    vitalsAndLabs: input.vitalsAndLabs?.trim().slice(0, 2000) || null,
    ddxSnapshot: input.ddxSnapshot ?? null,
    selectedDiagnoses: Array.isArray(input.selectedDiagnoses)
      ? input.selectedDiagnoses.slice(0, 20)
      : [],
    medicalPlan: input.medicalPlan ?? null,
    createdAt: new Date().toISOString(),
  };

  const current = getEncountersClientSnapshot(scope);
  writeEncounters([created, ...current].slice(0, 500), scope);
  return created;
}

export function deleteLocalEncounter(
  encounterId: string,
  scope?: string | null,
): void {
  const current = getEncountersClientSnapshot(scope);
  writeEncounters(
    current.filter((e) => e.id !== encounterId),
    scope,
  );
}
