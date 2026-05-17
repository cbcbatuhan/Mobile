import type { ConsolePagedResult, ConsoleVaccinationRow } from "@/types/console";
import { asArray, asRecord, num, str, strOrNull, throwIfError, type SC } from "./shared";

function mapRow(raw: unknown): ConsoleVaccinationRow | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r, "id");
  if (!id) return null;
  const kind = str(r, "record_kind") === "completed" ? "completed" : "scheduled";
  const eff = str(r, "effective_status");
  const effective: ConsoleVaccinationRow["effectiveStatus"] =
    eff === "completed" || eff === "scheduled" || eff === "overdue" ? eff : kind;
  return {
    id,
    petId: strOrNull(r, "pet_id"),
    vetManualPatientId: strOrNull(r, "vet_manual_patient_id"),
    recordKind: kind,
    effectiveStatus: effective,
    vaccineName: str(r, "vaccine_name"),
    vaccineType: str(r, "vaccine_type"),
    applicationDate: str(r, "application_date"),
    nextDueDate: strOrNull(r, "next_due_date"),
    doseInfo: str(r, "dose_info"),
    createdAt: str(r, "created_at"),
    petName: strOrNull(r, "pet_name"),
    ownerUserId: strOrNull(r, "owner_user_id"),
    ownerDisplayName: strOrNull(r, "owner_display_name"),
    ownerEmail: strOrNull(r, "owner_email"),
  };
}

export type ConsoleListVaccinationsFilters = {
  kind?: "all" | "completed" | "scheduled" | "overdue";
  search?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
};

export async function fetchConsoleVaccinations(
  supabase: SC,
  filters: ConsoleListVaccinationsFilters = {},
): Promise<ConsolePagedResult<ConsoleVaccinationRow>> {
  const res = await supabase.rpc("console_list_vaccinations", {
    p_kind: filters.kind && filters.kind !== "all" ? filters.kind : null,
    p_search: filters.search?.trim() || null,
    p_from: filters.from || null,
    p_to: filters.to || null,
    p_limit: filters.limit ?? 50,
    p_offset: filters.offset ?? 0,
  });
  const data = throwIfError(res);
  const r = asRecord(data) ?? {};
  return {
    total: num(r, "total"),
    rows: asArray(r.rows).map(mapRow).filter((x): x is ConsoleVaccinationRow => x !== null),
  };
}

export async function consoleSetVaccinationStatus(
  supabase: SC,
  recordId: string,
  kind: "completed" | "scheduled",
  note?: string,
): Promise<void> {
  const { error } = await supabase.rpc("console_set_vaccination_status", {
    p_record_id: recordId,
    p_kind: kind,
    p_note: note ?? null,
  });
  if (error) throw new Error(error.message);
}
