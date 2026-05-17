import type { ConsolePagedResult, ConsolePetRow, ConsolePetVaccinationDetail } from "@/types/console";
import { asArray, asRecord, num, str, strOrNull, throwIfError, type SC } from "./shared";

function mapPet(raw: unknown): ConsolePetRow | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r, "id");
  if (!id) return null;
  return {
    id,
    name: str(r, "name"),
    species: str(r, "species"),
    breed: str(r, "breed"),
    photoUrl: strOrNull(r, "photo_url"),
    birthDate: strOrNull(r, "birth_date"),
    gender: str(r, "gender") || "unknown",
    createdAt: str(r, "created_at"),
    ownerUserId: str(r, "owner_user_id"),
    ownerAnimaBuddyId: str(r, "owner_anima_buddy_id"),
    ownerDisplayName: strOrNull(r, "owner_display_name"),
    ownerEmail: strOrNull(r, "owner_email"),
    lastVaccinationDate: strOrNull(r, "last_vaccination_date"),
    vaccinationCount: num(r, "vaccination_count"),
  };
}

export type ConsoleListPetsFilters = {
  search?: string;
  ownerId?: string | null;
  limit?: number;
  offset?: number;
};

export async function fetchConsolePets(
  supabase: SC,
  filters: ConsoleListPetsFilters = {},
): Promise<ConsolePagedResult<ConsolePetRow>> {
  const res = await supabase.rpc("console_list_pets", {
    p_search: filters.search?.trim() || null,
    p_owner_id: filters.ownerId ?? null,
    p_limit: filters.limit ?? 50,
    p_offset: filters.offset ?? 0,
  });
  const data = throwIfError(res);
  const r = asRecord(data) ?? {};
  return {
    total: num(r, "total"),
    rows: asArray(r.rows).map(mapPet).filter((x): x is ConsolePetRow => x !== null),
  };
}

function mapPetVaccination(raw: unknown): ConsolePetVaccinationDetail | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r, "id");
  if (!id) return null;
  const kind = str(r, "record_kind") === "completed" ? "completed" : "scheduled";
  return {
    id,
    vaccineName: str(r, "vaccine_name"),
    vaccineType: str(r, "vaccine_type"),
    recordKind: kind,
    applicationDate: str(r, "application_date"),
    nextDueDate: strOrNull(r, "next_due_date"),
    doseInfo: str(r, "dose_info"),
    createdAt: str(r, "created_at"),
  };
}

export async function fetchConsolePetVaccinations(supabase: SC, petId: string): Promise<ConsolePetVaccinationDetail[]> {
  const res = await supabase.rpc("console_list_pet_vaccinations", { p_pet_id: petId });
  if (res.error) throw new Error(res.error.message);
  return asArray(res.data)
    .map(mapPetVaccination)
    .filter((x): x is ConsolePetVaccinationDetail => x !== null);
}
