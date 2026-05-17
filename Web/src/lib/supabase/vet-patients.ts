import type { SupabaseClient } from "@supabase/supabase-js";
import { migrateVaccinationCardsList } from "@/lib/vaccination-migration";
import { deriveNextVaccineSummary } from "@/lib/vaccination-summary";
import { petRowToPet } from "@/lib/supabase/owner-pets";
import {
  fetchVaccinationRecordsForManualPatients,
  fetchVaccinationRecordsForPets,
  replaceManualPatientVaccinationRecords,
  replacePetVaccinationRecords,
} from "@/lib/supabase/pet-vaccination-records";
import type { PetGender } from "@/types/owner-panel";
import type { VeterinarianPatient, VetPatientDraft, VetPatientPersistInput } from "@/types/veterinarian-panel";
import type { VaccinationCard } from "@/types/vaccination";

type PetRow = {
  id: string;
  owner_user_id: string;
  name: string;
  species: string;
  breed: string;
  photo_url: string | null;
  birth_date: string | null;
  weight_kg: number | string | null;
  gender: PetGender;
  health_notes: string;
  past_illnesses: string;
  current_illnesses: string;
  allergies: string;
  medications: string;
  vet_procedures_shared: string;
  vet_treatment_shared: string;
  is_critical: boolean | null;
  vaccination_reminders_enabled: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

type VmpRow = {
  id: string;
  vet_user_id: string;
  owner_display_name: string | null;
  owner_phone: string | null;
  owner_email: string | null;
  city: string | null;
  district: string | null;
  species: string;
  breed: string;
  birth_date: string | null;
  weight_kg: number | string | null;
  gender: PetGender;
  health_notes: string;
  allergies: string;
  medications: string;
  linked_owner_user_id: string | null;
  linked_pet_id: string | null;
  manual_pet_name: string | null;
  past_illnesses: string | null;
  current_illnesses: string | null;
  procedures_text: string | null;
  vet_treatment_shared: string | null;
  vet_private_notes: string | null;
  is_critical: boolean | null;
  created_at: string;
  updated_at: string;
  pets: PetRow | PetRow[] | null;
};

function ageYearsFromBirthDate(birthDate: string | null): number {
  if (!birthDate) return 0;
  const d = new Date(birthDate);
  if (Number.isNaN(d.getTime())) return 0;
  const diff = Date.now() - d.getTime();
  return Math.max(0, Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000)));
}

function parseWeight(v: number | string | null | undefined): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === "string") return Number.parseFloat(v) || 0;
  return Number(v) || 0;
}

function finalizePatient(p: VeterinarianPatient): VeterinarianPatient {
  const cards = migrateVaccinationCardsList(p.vaccinationCards.map((c) => ({ ...c })));
  const n = deriveNextVaccineSummary(cards);
  return { ...p, vaccinationCards: cards, nextVaccineDate: n.date, nextVaccineLabel: n.label };
}

function asPetRow(embed: PetRow | PetRow[] | null): PetRow | null {
  if (!embed) return null;
  return Array.isArray(embed) ? (embed[0] ?? null) : embed;
}

function mapLinkedRow(
  row: VmpRow,
  pet: PetRow,
  cards: VaccinationCard[],
): VeterinarianPatient {
  const base = petRowToPet(pet, cards);
  return finalizePatient({
    ...base,
    vetClinicRecordId: row.id,
    ownerName: (row.owner_display_name ?? "").trim() || "—",
    ownerPhone: (row.owner_phone ?? "").trim(),
    ownerEmail: (row.owner_email ?? "").trim(),
    animaBuddyOwnerUserId: row.linked_owner_user_id,
    vetPrivateNotes: row.vet_private_notes ?? "",
    isCritical: Boolean(pet.is_critical ?? row.is_critical),
  });
}

/** Gömülü `pets` satırı gelmediğinde klinik satırından minimum `PetRow` (liste + yönlendirme için). */
function syntheticPetRowFromVmp(row: VmpRow, linkedPetId: string): PetRow {
  const bits = [row.species, row.breed].map((x) => (x ?? "").trim()).filter(Boolean);
  const fallbackName = bits.length ? bits.join(" · ") : "Bağlı platform hayvanı";
  return {
    id: linkedPetId,
    owner_user_id: row.linked_owner_user_id ?? "",
    name: fallbackName,
    species: row.species ?? "",
    breed: row.breed ?? "",
    photo_url: null,
    birth_date: row.birth_date,
    weight_kg: row.weight_kg,
    gender: row.gender,
    health_notes: row.health_notes ?? "",
    past_illnesses: row.past_illnesses ?? "",
    current_illnesses: row.current_illnesses ?? "",
    allergies: row.allergies ?? "",
    medications: row.medications ?? "",
    vet_procedures_shared: row.procedures_text ?? "",
    vet_treatment_shared: row.vet_treatment_shared ?? "",
    is_critical: row.is_critical,
    vaccination_reminders_enabled: true,
    sort_order: 0,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapManualOnlyRow(row: VmpRow, cards: VaccinationCard[]): VeterinarianPatient {
  const w = parseWeight(row.weight_kg);
  const displayName =
    (row.manual_pet_name ?? "").trim() ||
    [row.species, row.breed].filter((x) => (x ?? "").trim()).join(" ").trim() ||
    "Manuel hasta";
  return finalizePatient({
    id: row.id,
    vetClinicRecordId: row.id,
    name: displayName,
    species: row.species ?? "",
    breed: row.breed ?? "",
    photoUrl: null,
    ageYears: ageYearsFromBirthDate(row.birth_date),
    birthDate: row.birth_date ?? "",
    weightKg: w,
    gender: row.gender,
    healthNotes: row.health_notes ?? "",
    pastIllnesses: row.past_illnesses ?? "",
    currentIllnesses: row.current_illnesses ?? "",
    allergies: row.allergies ?? "",
    medications: row.medications ?? "",
    vetProceduresShared: row.procedures_text ?? "",
    vetTreatmentShared: row.vet_treatment_shared ?? "",
    vetPrivateNotes: row.vet_private_notes ?? "",
    vaccinationCards: cards,
    vaccinationRemindersEnabled: true,
    nextVaccineDate: null,
    nextVaccineLabel: null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ownerName: (row.owner_display_name ?? "").trim() || "—",
    ownerPhone: (row.owner_phone ?? "").trim(),
    ownerEmail: (row.owner_email ?? "").trim(),
    animaBuddyOwnerUserId: row.linked_owner_user_id,
    isCritical: Boolean(row.is_critical),
  });
}

export async function fetchVetPatients(supabase: SupabaseClient): Promise<VeterinarianPatient[]> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return [];

  const { data, error } = await supabase
    .from("vet_manual_patients")
    .select(
      `
      id,
      vet_user_id,
      owner_display_name,
      owner_phone,
      owner_email,
      city,
      district,
      species,
      breed,
      birth_date,
      weight_kg,
      gender,
      health_notes,
      allergies,
      medications,
      linked_owner_user_id,
      linked_pet_id,
      manual_pet_name,
      past_illnesses,
      current_illnesses,
      procedures_text,
      vet_treatment_shared,
      vet_private_notes,
      is_critical,
      created_at,
      updated_at,
      pets (
        id,
        owner_user_id,
        name,
        species,
        breed,
        photo_url,
        birth_date,
        weight_kg,
        gender,
        health_notes,
        past_illnesses,
        current_illnesses,
        allergies,
        medications,
        vet_procedures_shared,
        vet_treatment_shared,
        is_critical,
        vaccination_reminders_enabled,
        sort_order,
        created_at,
        updated_at
      )
    `,
    )
    .eq("vet_user_id", uid)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  const rows = (data as VmpRow[] | null) ?? [];

  const linkedPetIds = rows.map((r) => r.linked_pet_id).filter((x): x is string => Boolean(x));
  const manualOnlyIds = rows.filter((r) => !r.linked_pet_id).map((r) => r.id);

  const petById = new Map<string, PetRow>();
  for (const row of rows) {
    const embedded = asPetRow(row.pets);
    if (embedded) petById.set(embedded.id, embedded);
  }
  const missingPetIds = [...new Set(linkedPetIds)].filter((id) => !petById.has(id));
  if (missingPetIds.length > 0) {
    const { data: loosePets, error: petErr } = await supabase
      .from("pets")
      .select(
        "id, owner_user_id, name, species, breed, photo_url, birth_date, weight_kg, gender, health_notes, past_illnesses, current_illnesses, allergies, medications, vet_procedures_shared, vet_treatment_shared, is_critical, vaccination_reminders_enabled, sort_order, created_at, updated_at",
      )
      .in("id", missingPetIds);
    if (!petErr && loosePets) {
      for (const pr of loosePets as PetRow[]) {
        petById.set(pr.id, pr);
      }
    }
  }

  const [vaxPets, vaxManual] = await Promise.all([
    fetchVaccinationRecordsForPets(supabase, linkedPetIds),
    fetchVaccinationRecordsForManualPatients(supabase, manualOnlyIds),
  ]);

  const out: VeterinarianPatient[] = [];
  for (const row of rows) {
    if (row.linked_pet_id) {
      const pet = petById.get(row.linked_pet_id) ?? null;
      const cards = vaxPets.get(row.linked_pet_id) ?? [];
      if (pet) {
        out.push(mapLinkedRow(row, pet, cards));
      } else {
        out.push(mapLinkedRow(row, syntheticPetRowFromVmp(row, row.linked_pet_id), cards));
      }
    } else {
      out.push(mapManualOnlyRow(row, vaxManual.get(row.id) ?? []));
    }
  }
  return out;
}

export function translateVetRegisterPatientRpcError(message: string): string {
  const m = message.toLowerCase();
  if (
    message.includes("duplicate_vet_patient_for_pet") ||
    m.includes("vet_manual_patients_vet_linked_pet_unique")
  ) {
    return "Bu hayvan zaten hasta listenizde kayıtlı.";
  }
  if (message.includes("no_active_vet_owner_link")) {
    return "Bu hayvan sahibiyle aktif bir bağlantınız yok veya bağlantı sona ermiş.";
  }
  if (message.includes("vet_not_approved")) {
    return "Hesabınız henüz onaylı veteriner olarak işaretlenmemiş.";
  }
  if (message.includes("pet_not_found") || message.includes("owner_profile_not_found")) {
    return "Hayvan veya sahip profili bulunamadı.";
  }
  if (message.includes("not_authenticated")) {
    return "Oturum gerekli.";
  }
  return message || "Hasta eklenemedi.";
}

export async function registerLinkedOwnerPetAsPatient(
  supabase: SupabaseClient,
  ownerUserId: string,
  petId: string,
): Promise<{ error: string | null; clinicRecordId: string | null }> {
  const { data, error } = await supabase.rpc("vet_register_linked_owner_pet_as_patient", {
    p_owner_user_id: ownerUserId,
    p_pet_id: petId,
  });
  if (error) {
    return { error: translateVetRegisterPatientRpcError(error.message), clinicRecordId: null };
  }
  const id = typeof data === "string" ? data : null;
  return { error: null, clinicRecordId: id };
}

export async function insertManualVetPatient(
  supabase: SupabaseClient,
  draft: VetPatientDraft,
): Promise<{ error: string | null; clinicRecordId: string | null }> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return { error: "Oturum gerekli.", clinicRecordId: null };

  const weight = Number.parseFloat(draft.weightKg) || null;

  const row = {
    vet_user_id: uid,
    owner_display_name: draft.ownerName.trim(),
    owner_phone: draft.ownerPhone.trim(),
    owner_email: draft.ownerEmail.trim(),
    city: "",
    district: "",
    species: draft.species.trim(),
    breed: draft.breed.trim(),
    birth_date: draft.birthDate.trim() || null,
    weight_kg: weight,
    gender: draft.gender,
    health_notes: draft.healthNotes.trim(),
    past_illnesses: draft.pastIllnesses.trim(),
    current_illnesses: draft.currentIllnesses.trim(),
    procedures_text: draft.vetProceduresShared.trim(),
    vet_treatment_shared: draft.vetTreatmentShared.trim(),
    vet_private_notes: "",
    is_critical: false,
    allergies: draft.allergies.trim(),
    medications: draft.medications.trim(),
    manual_pet_name: draft.name.trim(),
    linked_owner_user_id: null,
    linked_pet_id: null,
  };

  const { data, error } = await supabase.from("vet_manual_patients").insert(row).select("id").single();
  if (error) return { error: error.message, clinicRecordId: null };
  const rec = data as { id: string };
  return { error: null, clinicRecordId: rec.id };
}

export async function deleteVetManualPatient(supabase: SupabaseClient, clinicRecordId: string): Promise<void> {
  const { error } = await supabase.from("vet_manual_patients").delete().eq("id", clinicRecordId);
  if (error) throw new Error(error.message);
}

/** Platform pet’e bağlı hasta: `patient.id === pets.id` ve `vetClinicRecordId` dolu. */
export function isVetLinkedPlatformPatient(p: VeterinarianPatient): boolean {
  return Boolean(p.vetClinicRecordId && p.id !== p.vetClinicRecordId);
}

export function getRegisteredLinkedPetIdSet(patients: VeterinarianPatient[]): Set<string> {
  const s = new Set<string>();
  for (const p of patients) {
    if (isVetLinkedPlatformPatient(p)) s.add(p.id);
  }
  return s;
}

function mergePatientWithPatch(p: VeterinarianPatient, patch: VetPatientPersistInput): VeterinarianPatient {
  return {
    ...p,
    name: patch.name !== undefined ? patch.name.trim() : p.name,
    species: patch.species !== undefined ? patch.species.trim() : p.species,
    breed: patch.breed !== undefined ? patch.breed.trim() : p.breed,
    birthDate: patch.birthDate !== undefined ? patch.birthDate.trim() : p.birthDate,
    weightKg: patch.weightKg !== undefined ? patch.weightKg : p.weightKg,
    gender: patch.gender !== undefined ? patch.gender : p.gender,
    healthNotes: patch.healthNotes !== undefined ? patch.healthNotes.trim() : p.healthNotes,
    allergies: patch.allergies !== undefined ? patch.allergies.trim() : p.allergies,
    medications: patch.medications !== undefined ? patch.medications.trim() : p.medications,
    pastIllnesses: patch.pastIllnesses !== undefined ? patch.pastIllnesses.trim() : p.pastIllnesses,
    currentIllnesses: patch.currentIllnesses !== undefined ? patch.currentIllnesses.trim() : p.currentIllnesses,
    vetProceduresShared:
      patch.vetProceduresShared !== undefined ? patch.vetProceduresShared.trim() : p.vetProceduresShared,
    vetTreatmentShared:
      patch.vetTreatmentShared !== undefined ? patch.vetTreatmentShared.trim() : p.vetTreatmentShared,
    vetPrivateNotes: patch.vetPrivateNotes !== undefined ? patch.vetPrivateNotes.trim() : p.vetPrivateNotes,
    isCritical: patch.isCritical !== undefined ? patch.isCritical : p.isCritical,
  };
}

function withAgeYears(p: VeterinarianPatient): VeterinarianPatient {
  return { ...p, ageYears: ageYearsFromBirthDate(p.birthDate?.trim() || null) };
}

/**
 * Hasta kaydını günceller: bağlı platform hayvanında `pets` + `vet_manual_patients`,
 * manuel hastada yalnız `vet_manual_patients`. RLS: yalnız kayıt sahibi veteriner.
 */
export async function persistVetPatient(
  supabase: SupabaseClient,
  patient: VeterinarianPatient,
  patch: VetPatientPersistInput,
): Promise<string | null> {
  if (!patient.vetClinicRecordId) return "Bu hasta kaydı güncellenemiyor (eksik klinik kimlik).";
  const next = withAgeYears(mergePatientWithPatch(patient, patch));
  const cid = patient.vetClinicRecordId;
  const linked = isVetLinkedPlatformPatient(patient);

  if (linked) {
    const { error: petErr } = await supabase
      .from("pets")
      .update({
        name: next.name.trim(),
        species: next.species.trim(),
        breed: next.breed.trim(),
        birth_date: next.birthDate?.trim() || null,
        weight_kg: next.weightKg,
        gender: next.gender,
        health_notes: next.healthNotes.trim(),
        past_illnesses: next.pastIllnesses.trim(),
        current_illnesses: next.currentIllnesses.trim(),
        allergies: next.allergies.trim(),
        medications: next.medications.trim(),
        vet_procedures_shared: next.vetProceduresShared.trim(),
        vet_treatment_shared: next.vetTreatmentShared.trim(),
        is_critical: next.isCritical,
        updated_at: new Date().toISOString(),
      })
      .eq("id", patient.id);
    if (petErr) return petErr.message;
  }

  const vmpUpdate: Record<string, unknown> = {
    species: next.species.trim(),
    breed: next.breed.trim(),
    birth_date: next.birthDate?.trim() || null,
    weight_kg: next.weightKg,
    gender: next.gender,
    health_notes: next.healthNotes.trim(),
    allergies: next.allergies.trim(),
    medications: next.medications.trim(),
    past_illnesses: next.pastIllnesses.trim(),
    current_illnesses: next.currentIllnesses.trim(),
    procedures_text: next.vetProceduresShared.trim(),
    vet_treatment_shared: next.vetTreatmentShared.trim(),
    vet_private_notes: next.vetPrivateNotes.trim(),
    is_critical: next.isCritical,
    updated_at: new Date().toISOString(),
  };
  if (!linked) {
    vmpUpdate.manual_pet_name = next.name.trim();
  }

  const { error: vmpErr } = await supabase.from("vet_manual_patients").update(vmpUpdate).eq("id", cid);
  if (vmpErr) return vmpErr.message;
  return null;
}

/** Bağlı platform hayvanı için aşı listesini kalıcı yazar (RLS: aktif vet–sahip köprüsü). */
export async function persistLinkedPetVaccinationCards(
  supabase: SupabaseClient,
  petId: string,
  cards: VaccinationCard[],
): Promise<void> {
  await replacePetVaccinationRecords(supabase, petId, cards);
}

export async function persistManualPatientVaccinationCards(
  supabase: SupabaseClient,
  manualPatientId: string,
  cards: VaccinationCard[],
): Promise<void> {
  await replaceManualPatientVaccinationRecords(supabase, manualPatientId, cards);
}

export async function updateLinkedPetReminderPreference(
  supabase: SupabaseClient,
  petId: string,
  enabled: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("pets")
    .update({
      vaccination_reminders_enabled: enabled,
      updated_at: new Date().toISOString(),
    })
    .eq("id", petId);
  if (error) throw new Error(error.message);
}
