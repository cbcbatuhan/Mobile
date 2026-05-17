import type { SupabaseClient } from "@supabase/supabase-js";
import { emptyVeterinarianBlock } from "@/lib/vaccination-defaults";
import { migrateVaccinationCardsList } from "@/lib/vaccination-migration";
import { getVaccinationRecordKind } from "@/lib/vaccination-status";
import type { VaccinationCard, VaccinationRecordKind, VaccinationReminderPrefs } from "@/types/vaccination";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): boolean {
  return Boolean(value && UUID_RE.test(value));
}

/**
 * Toplu insert'te satırların sütun kümesi farklı olmamalı: bazılarında `id` varken diğerlerinde
 * yoksa PostgREST eksik alanları `null` ile doldurup NOT NULL ihlali üretebiliyor.
 * Bu yüzden her satırda her zaman geçerli bir UUID gönderilir.
 */
function randomUuidV4(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function resolveVaccinationInsertId(card: VaccinationCard): string {
  if (isUuid(card.id)) return card.id;
  return randomUuidV4();
}

/** Toplu insert öncesi aynı `id` iki satırda kalırsa pkey hatasını önler. */
function ensureUniquePvrInsertIds(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  const seen = new Set<string>();
  return rows.map((row) => {
    let id = typeof row.id === "string" && row.id ? row.id : randomUuidV4();
    while (seen.has(id)) id = randomUuidV4();
    seen.add(id);
    return { ...row, id };
  });
}

function vaccinationReplaceFingerprint(c: VaccinationCard): string {
  const kind = getVaccinationRecordKind(c);
  const date = (c.applicationDate ?? "").trim().slice(0, 10);
  const name = (c.vaccineName ?? "").trim().toLowerCase();
  const series = (c.seriesId ?? "").trim();
  return `${kind}|${date}|${name}|${series}`;
}

/**
 * replace akışında aynı id veya aynı mantıksal satırın (UUID + geçici id) iki kez yazılmasını önler.
 */
function dedupeVaccinationCardsForReplace(cards: VaccinationCard[]): VaccinationCard[] {
  const byId = new Map<string, VaccinationCard>();
  for (const c of cards) {
    byId.set(c.id, c);
  }
  const byFp = new Map<string, VaccinationCard>();
  for (const c of byId.values()) {
    const fp = vaccinationReplaceFingerprint(c);
    const prev = byFp.get(fp);
    if (!prev) {
      byFp.set(fp, c);
      continue;
    }
    let winner = prev;
    if (isUuid(c.id) && !isUuid(prev.id)) winner = c;
    else if (!isUuid(c.id) && isUuid(prev.id)) winner = prev;
    else if (isUuid(c.id) && isUuid(prev.id) && c.id !== prev.id) winner = c.id < prev.id ? c : prev;
    byFp.set(fp, winner);
  }
  return [...byFp.values()];
}

type PvrRow = {
  id: string;
  pet_id: string | null;
  vet_manual_patient_id: string | null;
  record_kind: VaccinationRecordKind;
  series_id: string | null;
  vaccine_name: string;
  vaccine_type: string;
  application_date: string;
  application_completed_by_user: boolean | null;
  application_completed_at: string | null;
  next_due_date: string | null;
  next_due_completed_by_user: boolean | null;
  next_due_completed_at: string | null;
  next_due_manual: boolean;
  interval_months: number | null;
  dose_info: string;
  veterinarian: unknown;
  linked_vet_user_id: string | null;
  health_observations: string;
  reactions_and_warnings: string;
  reminder: unknown;
  last_updated_by_role: "owner" | "veterinarian";
  created_by_role?: "owner" | "veterinarian" | null;
  created_at: string;
  updated_at: string;
};

function asIsoDate(d: string): string {
  if (!d) return "";
  return d.slice(0, 10);
}

function parseVet(json: unknown): VaccinationCard["veterinarian"] {
  if (!json || typeof json !== "object") return emptyVeterinarianBlock();
  const o = json as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    name: str(o.name),
    clinicName: str(o.clinicName) || str(o.clinic_name),
    clinicPhone: str(o.clinicPhone) || str(o.clinic_phone),
    clinicEmail: str(o.clinicEmail) || str(o.clinic_email),
    vetNote: str(o.vetNote) || str(o.vet_note),
  };
}

function normalizeEditorRole(primary: unknown, fallback: unknown): "owner" | "veterinarian" {
  if (primary === "veterinarian" || primary === "owner") return primary;
  if (fallback === "veterinarian") return "veterinarian";
  return "owner";
}

function parseReminder(json: unknown): VaccinationReminderPrefs {
  if (!json || typeof json !== "object") {
    return { enabled: false, value: 1, unit: "days" };
  }
  const o = json as Record<string, unknown>;
  const unit = o.unit === "hours" ? "hours" : "days";
  const value = typeof o.value === "number" && o.value > 0 ? o.value : 1;
  return {
    enabled: Boolean(o.enabled),
    value,
    unit,
  };
}

export function vaccinationRowToCard(row: PvrRow): VaccinationCard {
  return {
    id: row.id,
    recordKind: row.record_kind,
    seriesId: row.series_id,
    vaccineName: row.vaccine_name ?? "",
    vaccineType: row.vaccine_type ?? "",
    applicationDate: asIsoDate(row.application_date),
    applicationCompletedByUser: row.application_completed_by_user,
    applicationCompletedAt: row.application_completed_at,
    nextDueDate: row.next_due_date ? asIsoDate(row.next_due_date) : null,
    nextDueCompletedByUser: row.next_due_completed_by_user,
    nextDueCompletedAt: row.next_due_completed_at,
    nextDueManual: row.next_due_manual,
    intervalMonths: row.interval_months,
    doseInfo: row.dose_info ?? "",
    veterinarian: parseVet(row.veterinarian),
    linkedVetUserId: row.linked_vet_user_id,
    healthObservations: row.health_observations ?? "",
    reactionsAndWarnings: row.reactions_and_warnings ?? "",
    reminder: parseReminder(row.reminder),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastUpdatedByRole: row.last_updated_by_role,
    createdByRole: normalizeEditorRole(row.created_by_role, row.last_updated_by_role),
  };
}

function cardToInsertRow(petId: string, card: VaccinationCard): Record<string, unknown> {
  const kind = getVaccinationRecordKind(card);
  const appDate =
    card.applicationDate.trim().slice(0, 10) || new Date().toISOString().slice(0, 10);
  return {
    id: resolveVaccinationInsertId(card),
    pet_id: petId,
    vet_manual_patient_id: null,
    record_kind: kind,
    series_id: isUuid(card.seriesId ?? undefined) ? card.seriesId : null,
    vaccine_name: card.vaccineName.trim() || "Kayıt",
    vaccine_type: card.vaccineType?.trim() ?? "",
    application_date: appDate,
    application_completed_by_user: card.applicationCompletedByUser,
    application_completed_at: card.applicationCompletedAt,
    next_due_date: card.nextDueDate?.trim() ? card.nextDueDate.trim().slice(0, 10) : null,
    next_due_completed_by_user: card.nextDueCompletedByUser,
    next_due_completed_at: card.nextDueCompletedAt,
    next_due_manual: card.nextDueManual,
    interval_months: card.intervalMonths,
    dose_info: card.doseInfo?.trim() ?? "",
    veterinarian: card.veterinarian,
    linked_vet_user_id: isUuid(card.linkedVetUserId ?? undefined) ? card.linkedVetUserId : null,
    health_observations: card.healthObservations?.trim() ?? "",
    reactions_and_warnings: card.reactionsAndWarnings?.trim() ?? "",
    reminder: card.reminder,
    last_updated_by_role: card.lastUpdatedByRole,
    created_by_role: card.createdByRole ?? card.lastUpdatedByRole,
    created_at: card.createdAt,
    updated_at: card.updatedAt,
  };
}

/** Sahip hayvanları için `pet_id` ile eşleşen tüm aşı satırları (pet başına tarih azalan sıra). */
export async function fetchVaccinationRecordsForPets(
  supabase: SupabaseClient,
  petIds: string[],
): Promise<Map<string, VaccinationCard[]>> {
  const map = new Map<string, VaccinationCard[]>();
  for (const id of petIds) map.set(id, []);
  if (petIds.length === 0) return map;

  const { data, error } = await supabase
    .from("pet_vaccination_records")
    .select(
      "id, pet_id, vet_manual_patient_id, record_kind, series_id, vaccine_name, vaccine_type, application_date, application_completed_by_user, application_completed_at, next_due_date, next_due_completed_by_user, next_due_completed_at, next_due_manual, interval_months, dose_info, veterinarian, linked_vet_user_id, health_observations, reactions_and_warnings, reminder, last_updated_by_role, created_by_role, created_at, updated_at",
    )
    .in("pet_id", petIds)
    .order("application_date", { ascending: false });

  if (error) throw new Error(error.message);
  for (const raw of data ?? []) {
    const row = raw as PvrRow;
    if (!row.pet_id) continue;
    const card = vaccinationRowToCard(row);
    const list = map.get(row.pet_id) ?? [];
    list.push(card);
    map.set(row.pet_id, list);
  }
  for (const list of map.values()) {
    list.sort((a, b) => {
      const cmp = b.applicationDate.localeCompare(a.applicationDate);
      return cmp !== 0 ? cmp : b.id.localeCompare(a.id);
    });
  }
  return map;
}

/** Manuel vet_manual_patients kaydı için `vet_manual_patient_id` ile eşleşen aşı satırları. */
export async function fetchVaccinationRecordsForManualPatients(
  supabase: SupabaseClient,
  manualPatientIds: string[],
): Promise<Map<string, VaccinationCard[]>> {
  const map = new Map<string, VaccinationCard[]>();
  for (const id of manualPatientIds) map.set(id, []);
  if (manualPatientIds.length === 0) return map;

  const { data, error } = await supabase
    .from("pet_vaccination_records")
    .select(
      "id, pet_id, vet_manual_patient_id, record_kind, series_id, vaccine_name, vaccine_type, application_date, application_completed_by_user, application_completed_at, next_due_date, next_due_completed_by_user, next_due_completed_at, next_due_manual, interval_months, dose_info, veterinarian, linked_vet_user_id, health_observations, reactions_and_warnings, reminder, last_updated_by_role, created_by_role, created_at, updated_at",
    )
    .in("vet_manual_patient_id", manualPatientIds)
    .is("pet_id", null)
    .order("application_date", { ascending: false });

  if (error) throw new Error(error.message);
  for (const raw of data ?? []) {
    const row = raw as PvrRow;
    if (!row.vet_manual_patient_id) continue;
    const card = vaccinationRowToCard(row);
    const list = map.get(row.vet_manual_patient_id) ?? [];
    list.push(card);
    map.set(row.vet_manual_patient_id, list);
  }
  for (const list of map.values()) {
    list.sort((a, b) => {
      const cmp = b.applicationDate.localeCompare(a.applicationDate);
      return cmp !== 0 ? cmp : b.id.localeCompare(a.id);
    });
  }
  return map;
}

function cardToInsertRowManual(manualPatientId: string, card: VaccinationCard): Record<string, unknown> {
  const kind = getVaccinationRecordKind(card);
  const appDate =
    card.applicationDate.trim().slice(0, 10) || new Date().toISOString().slice(0, 10);
  return {
    id: resolveVaccinationInsertId(card),
    pet_id: null,
    vet_manual_patient_id: manualPatientId,
    record_kind: kind,
    series_id: isUuid(card.seriesId ?? undefined) ? card.seriesId : null,
    vaccine_name: card.vaccineName.trim() || "Kayıt",
    vaccine_type: card.vaccineType?.trim() ?? "",
    application_date: appDate,
    application_completed_by_user: card.applicationCompletedByUser,
    application_completed_at: card.applicationCompletedAt,
    next_due_date: card.nextDueDate?.trim() ? card.nextDueDate.trim().slice(0, 10) : null,
    next_due_completed_by_user: card.nextDueCompletedByUser,
    next_due_completed_at: card.nextDueCompletedAt,
    next_due_manual: card.nextDueManual,
    interval_months: card.intervalMonths,
    dose_info: card.doseInfo?.trim() ?? "",
    veterinarian: card.veterinarian,
    linked_vet_user_id: isUuid(card.linkedVetUserId ?? undefined) ? card.linkedVetUserId : null,
    health_observations: card.healthObservations?.trim() ?? "",
    reactions_and_warnings: card.reactionsAndWarnings?.trim() ?? "",
    reminder: card.reminder,
    last_updated_by_role: card.lastUpdatedByRole,
    created_by_role: card.createdByRole ?? card.lastUpdatedByRole,
    created_at: card.createdAt,
    updated_at: card.updatedAt,
  };
}

/** Sahip hayvanı için mevcut satırları siler ve listeyi yeniden yazar (tek istek silme + toplu ekleme). */
export async function replacePetVaccinationRecords(
  supabase: SupabaseClient,
  petId: string,
  cards: VaccinationCard[],
): Promise<void> {
  const { error: delErr } = await supabase.from("pet_vaccination_records").delete().eq("pet_id", petId);
  if (delErr) throw new Error(delErr.message);

  const normalized = dedupeVaccinationCardsForReplace(
    migrateVaccinationCardsList(cards.map((c) => ({ ...c }))),
  );
  if (normalized.length === 0) return;

  const rows = ensureUniquePvrInsertIds(normalized.map((c) => cardToInsertRow(petId, c)));
  const { error: insErr } = await supabase.from("pet_vaccination_records").insert(rows);
  if (insErr) throw new Error(insErr.message);
}

/** Manuel klinik hasta için `vet_manual_patient_id` hedefli aşı satırlarını yeniden yazar. */
export async function replaceManualPatientVaccinationRecords(
  supabase: SupabaseClient,
  manualPatientId: string,
  cards: VaccinationCard[],
): Promise<void> {
  const { error: delErr } = await supabase
    .from("pet_vaccination_records")
    .delete()
    .eq("vet_manual_patient_id", manualPatientId);
  if (delErr) throw new Error(delErr.message);

  const normalized = dedupeVaccinationCardsForReplace(
    migrateVaccinationCardsList(cards.map((c) => ({ ...c }))),
  );
  if (normalized.length === 0) return;

  const rows = ensureUniquePvrInsertIds(normalized.map((c) => cardToInsertRowManual(manualPatientId, c)));
  const { error: insErr } = await supabase.from("pet_vaccination_records").insert(rows);
  if (insErr) throw new Error(insErr.message);
}
