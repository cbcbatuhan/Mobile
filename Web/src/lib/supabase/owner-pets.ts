import type { SupabaseClient } from "@supabase/supabase-js";
import { deriveNextVaccineSummary } from "@/lib/vaccination-summary";
import { migrateVaccinationCardsList } from "@/lib/vaccination-migration";
import type { Pet, PetDraft, PetGender } from "@/types/owner-panel";
import type { VaccinationCard } from "@/types/vaccination";
import {
  fetchVaccinationRecordsForPets,
  replacePetVaccinationRecords,
} from "@/lib/supabase/pet-vaccination-records";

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

function normalizeCards(cards: VaccinationCard[]): VaccinationCard[] {
  return migrateVaccinationCardsList(
    cards.map((c) => ({
      ...c,
      applicationCompletedAt: c.applicationCompletedAt ?? null,
      nextDueCompletedByUser: c.nextDueCompletedByUser ?? null,
      nextDueCompletedAt: c.nextDueCompletedAt ?? null,
    })),
  );
}

function ageYearsFromBirthDate(birthDate: string | null): number {
  if (!birthDate) return 0;
  const d = new Date(birthDate);
  if (Number.isNaN(d.getTime())) return 0;
  const diff = Date.now() - d.getTime();
  return Math.max(0, Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000)));
}

function safePhotoForDb(url: string | null | undefined): string | null {
  if (!url || url.startsWith("blob:")) return null;
  return url;
}

/** DB satırı + isteğe bağlı yerel aşı kartları (DB’de ayrı tablo; şimdilik istemci). */
export function petRowToPet(row: PetRow, vaccinationCards: VaccinationCard[] = []): Pet {
  const cards = normalizeCards(vaccinationCards);
  const summary = deriveNextVaccineSummary(cards);
  const w =
    row.weight_kg === null || row.weight_kg === undefined
      ? 0
      : typeof row.weight_kg === "string"
        ? Number.parseFloat(row.weight_kg) || 0
        : Number(row.weight_kg);
  return {
    id: row.id,
    name: row.name,
    species: row.species ?? "",
    breed: row.breed ?? "",
    photoUrl: row.photo_url,
    ageYears: ageYearsFromBirthDate(row.birth_date),
    birthDate: row.birth_date ?? "",
    weightKg: w,
    gender: row.gender,
    healthNotes: row.health_notes ?? "",
    pastIllnesses: row.past_illnesses ?? "",
    currentIllnesses: row.current_illnesses ?? "",
    allergies: row.allergies ?? "",
    medications: row.medications ?? "",
    vetProceduresShared: row.vet_procedures_shared ?? "",
    vetTreatmentShared: row.vet_treatment_shared ?? "",
    isCritical: Boolean(row.is_critical),
    vaccinationCards: cards,
    vaccinationRemindersEnabled: row.vaccination_reminders_enabled,
    nextVaccineDate: summary.date,
    nextVaccineLabel: summary.label,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Hayvan sahibi paneli: yalnızca oturum kullanıcısının **sahibi olduğu** hayvanlar.
 * `pets` RLS aynı kullanıcıya veteriner veya bakıcı bağlamında başka sahiplerin hayvanlarını da
 * gösterebildiği için burada açıkça `owner_user_id = auth.uid()` şartı zorunludur.
 */
export async function fetchOwnerPets(supabase: SupabaseClient): Promise<Pet[]> {
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr) throw new Error(authErr.message);
  const uid = user?.id;
  if (!uid) return [];

  const { data, error } = await supabase
    .from("pets")
    .select(
      "id, owner_user_id, name, species, breed, photo_url, birth_date, weight_kg, gender, health_notes, past_illnesses, current_illnesses, allergies, medications, vet_procedures_shared, vet_treatment_shared, is_critical, vaccination_reminders_enabled, sort_order, created_at, updated_at",
    )
    .eq("owner_user_id", uid)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  const rows = (data as PetRow[] | null) ?? [];
  const petIds = rows.map((r) => r.id);
  const vaxMap = await fetchVaccinationRecordsForPets(supabase, petIds);
  return rows.map((r) => petRowToPet(r, vaxMap.get(r.id) ?? []));
}

export async function insertOwnerPet(
  supabase: SupabaseClient,
  ownerUserId: string,
  input: PetDraft,
  sortOrder: number,
): Promise<Pet> {
  const insertRow = {
    owner_user_id: ownerUserId,
    name: input.name.trim(),
    species: input.species?.trim() ?? "",
    breed: input.breed?.trim() ?? "",
    photo_url: safePhotoForDb(input.photoUrl),
    birth_date: input.birthDate?.trim() || null,
    weight_kg: input.weightKg,
    gender: input.gender,
    health_notes: input.healthNotes?.trim() ?? "",
    past_illnesses: input.pastIllnesses?.trim() ?? "",
    current_illnesses: input.currentIllnesses?.trim() ?? "",
    allergies: input.allergies?.trim() ?? "",
    medications: input.medications?.trim() ?? "",
    vet_procedures_shared: input.vetProceduresShared?.trim() ?? "",
    vet_treatment_shared: input.vetTreatmentShared?.trim() ?? "",
    is_critical: input.isCritical ?? false,
    vaccination_reminders_enabled: input.vaccinationRemindersEnabled ?? true,
    sort_order: sortOrder,
  };

  const { data, error } = await supabase.from("pets").insert(insertRow).select().single();

  if (error) throw new Error(error.message);
  const row = data as PetRow;
  const cardsIn = normalizeCards(input.vaccinationCards ?? []);
  if (cardsIn.length > 0) {
    await replacePetVaccinationRecords(supabase, row.id, cardsIn);
  }
  const vaxMap = await fetchVaccinationRecordsForPets(supabase, [row.id]);
  return petRowToPet(row, vaxMap.get(row.id) ?? []);
}

export async function updateOwnerPet(
  supabase: SupabaseClient,
  petId: string,
  patch: Partial<PetDraft>,
): Promise<PetRow> {
  const update: Record<string, unknown> = {};
  if (patch.name !== undefined) update.name = patch.name.trim();
  if (patch.species !== undefined) update.species = patch.species?.trim() ?? "";
  if (patch.breed !== undefined) update.breed = patch.breed?.trim() ?? "";
  if (patch.photoUrl !== undefined) update.photo_url = safePhotoForDb(patch.photoUrl);
  if (patch.birthDate !== undefined) update.birth_date = patch.birthDate?.trim() || null;
  if (patch.weightKg !== undefined) update.weight_kg = patch.weightKg;
  if (patch.gender !== undefined) update.gender = patch.gender;
  if (patch.healthNotes !== undefined) update.health_notes = patch.healthNotes?.trim() ?? "";
  if (patch.pastIllnesses !== undefined) update.past_illnesses = patch.pastIllnesses?.trim() ?? "";
  if (patch.currentIllnesses !== undefined) update.current_illnesses = patch.currentIllnesses?.trim() ?? "";
  if (patch.allergies !== undefined) update.allergies = patch.allergies?.trim() ?? "";
  if (patch.medications !== undefined) update.medications = patch.medications?.trim() ?? "";
  if (patch.vetProceduresShared !== undefined) {
    update.vet_procedures_shared = patch.vetProceduresShared?.trim() ?? "";
  }
  if (patch.vetTreatmentShared !== undefined) {
    update.vet_treatment_shared = patch.vetTreatmentShared?.trim() ?? "";
  }
  if (patch.isCritical !== undefined) {
    update.is_critical = Boolean(patch.isCritical);
  }
  if (patch.vaccinationRemindersEnabled !== undefined) {
    update.vaccination_reminders_enabled = patch.vaccinationRemindersEnabled;
  }
  update.updated_at = new Date().toISOString();

  const { data, error } = await supabase.from("pets").update(update).eq("id", petId).select().single();

  if (error) throw new Error(error.message);
  return data as PetRow;
}

export async function deleteOwnerPet(supabase: SupabaseClient, petId: string): Promise<void> {
  const { error } = await supabase.from("pets").delete().eq("id", petId);
  if (error) throw new Error(error.message);
}
