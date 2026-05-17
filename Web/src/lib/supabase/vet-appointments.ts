import type { SupabaseClient } from "@supabase/supabase-js";
import type { VetAppointment, VetAppointmentRequestStatus } from "@/types/veterinarian-panel";

export type VetWeeklyAvailabilityRow = {
  weekday_iso: number;
  is_day_off: boolean;
  morning_enabled: boolean;
  morning_start: string;
  morning_end: string;
  afternoon_enabled: boolean;
  afternoon_start: string;
  afternoon_end: string;
};

/** 06:00 … 23:30, 30 dk (şablon + slot üretimi). */
export const VET_WEEKLY_SLOT_TIMES: readonly string[] = (() => {
  const out: string[] = [];
  for (let h = 6; h <= 23; h += 1) {
    for (const m of [0, 30] as const) {
      if (h === 23 && m > 30) break;
      out.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    }
  }
  return out;
})();

export function snapVetWeeklyHalfHour(raw: string): string {
  const t = (raw || "").trim().slice(0, 5);
  if (VET_WEEKLY_SLOT_TIMES.includes(t)) return t;
  const hit = VET_WEEKLY_SLOT_TIMES.find((x) => x >= t);
  return hit ?? "09:00";
}

export function vetWeeklySlotTimesAfter(start: string): string[] {
  const s = snapVetWeeklyHalfHour(start);
  return VET_WEEKLY_SLOT_TIMES.filter((t) => t > s);
}

/** Elle/legacy değerleri 30 dk ızgarasına oturtur; bitiş ≤ başlangıç ise düzeltir. */
export function normalizeVetWeeklyAvailabilityRow(r: VetWeeklyAvailabilityRow): VetWeeklyAvailabilityRow {
  if (r.is_day_off) return r;
  let morning_start = r.morning_start;
  let morning_end = r.morning_end;
  let afternoon_start = r.afternoon_start;
  let afternoon_end = r.afternoon_end;
  if (r.morning_enabled) {
    morning_start = snapVetWeeklyHalfHour(morning_start || "09:00");
    morning_end = snapVetWeeklyHalfHour(morning_end || "12:00");
    const mAfter = vetWeeklySlotTimesAfter(morning_start);
    if (!mAfter.includes(morning_end)) morning_end = mAfter[0] ?? morning_end;
  }
  if (r.afternoon_enabled) {
    afternoon_start = snapVetWeeklyHalfHour(afternoon_start || "13:00");
    afternoon_end = snapVetWeeklyHalfHour(afternoon_end || "18:00");
    const aAfter = vetWeeklySlotTimesAfter(afternoon_start);
    if (!aAfter.includes(afternoon_end)) afternoon_end = aAfter[0] ?? afternoon_end;
  }
  return {
    ...r,
    morning_start,
    morning_end,
    afternoon_start,
    afternoon_end,
  };
}

export type VetSlotOption = {
  startAt: string;
  endAt: string;
  available: boolean;
};

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function localDateLabel(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function localTimeHHmm(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function defaultEndFromStart(d: Date): string {
  const end = new Date(d.getTime() + 30 * 60 * 1000);
  return localTimeHHmm(end);
}

function mapAppointmentStatus(s: string): VetAppointmentRequestStatus {
  const n = (s ?? "").trim().toLowerCase();
  if (n === "pending" || n === "confirmed" || n === "rejected" || n === "cancelled") return n;
  return "pending";
}

function parseIsoInstant(v: unknown): Date | null {
  if (v == null) return null;
  if (typeof v === "string") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function rpcRowToVetAppointment(o: Record<string, unknown>): VetAppointment | null {
  const id = typeof o.id === "string" ? o.id : null;
  if (!id) return null;
  const start =
    parseIsoInstant(o.slot_start_at) ??
    parseIsoInstant(o.slotStartAt) ??
    parseIsoInstant(typeof o.scheduled_start_at === "string" ? o.scheduled_start_at : null) ??
    parseIsoInstant(typeof o.scheduledStartAt === "string" ? o.scheduledStartAt : null) ??
    parseIsoInstant(typeof o.created_at === "string" ? o.created_at : null) ??
    parseIsoInstant(typeof o.createdAt === "string" ? o.createdAt : null);
  if (!start) return null;
  const endRaw =
    parseIsoInstant(o.slot_end_at) ??
    parseIsoInstant(o.slotEndAt) ??
    parseIsoInstant(typeof o.scheduled_end_at === "string" ? o.scheduled_end_at : null) ??
    parseIsoInstant(typeof o.scheduledEndAt === "string" ? o.scheduledEndAt : null);
  const date = localDateLabel(start);
  const timeLabel = localTimeHHmm(start);
  const endTimeLabel = endRaw ? localTimeHHmm(endRaw) : defaultEndFromStart(start);
  const status = mapAppointmentStatus(typeof o.status === "string" ? o.status : "pending");
  return {
    id,
    date,
    timeLabel,
    endTimeLabel,
    slotLoad: 0,
    petName: typeof o.pet_name === "string" ? o.pet_name : typeof o.petName === "string" ? o.petName : "",
    ownerName:
      typeof o.owner_display_name === "string"
        ? o.owner_display_name
        : typeof o.ownerDisplayName === "string"
          ? o.ownerDisplayName
          : "",
    ownerPhone:
      typeof o.owner_phone === "string" ? o.owner_phone : typeof o.ownerPhone === "string" ? o.ownerPhone : "",
    reason: typeof o.reason === "string" ? o.reason : "",
    isEmergency: Boolean(o.is_emergency ?? o.isEmergency),
    requestStatus: status,
    notes: typeof o.description === "string" ? o.description : "",
  };
}

/** ISO 1=Pzt … 7=Paz — boş şablon için varsayılan (Pzt–Cum 09–12 / 13–18). */
export function createDefaultWeeklyAvailabilityTemplate(): VetWeeklyAvailabilityRow[] {
  return Array.from({ length: 7 }, (_, i) => {
    const weekday_iso = i + 1;
    const workday = weekday_iso <= 5;
    return {
      weekday_iso,
      is_day_off: !workday,
      morning_enabled: workday,
      morning_start: "09:00",
      morning_end: "12:00",
      afternoon_enabled: workday,
      afternoon_start: "13:00",
      afternoon_end: "18:00",
    };
  });
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
}

export function mergeWeeklyRowsWithDefaults(rows: VetWeeklyAvailabilityRow[]): VetWeeklyAvailabilityRow[] {
  const byDow = new Map(rows.map((r) => [r.weekday_iso, r]));
  const defaults = createDefaultWeeklyAvailabilityTemplate();
  return defaults.map((d) => byDow.get(d.weekday_iso) ?? d);
}

export async function fetchVetWeeklyAvailability(supabase: SupabaseClient): Promise<VetWeeklyAvailabilityRow[]> {
  const { data, error } = await supabase.from("vet_weekly_availability").select("*").order("weekday_iso", { ascending: true });
  if (error) throw new Error(error.message);
  const list = (data ?? []) as Record<string, unknown>[];
  const rows: VetWeeklyAvailabilityRow[] = list.map((r) => ({
    weekday_iso: Number(r.weekday_iso) || 1,
    is_day_off: Boolean(r.is_day_off),
    morning_enabled: Boolean(r.morning_enabled),
    morning_start: r.morning_start != null ? String(r.morning_start).slice(0, 5) : "",
    morning_end: r.morning_end != null ? String(r.morning_end).slice(0, 5) : "",
    afternoon_enabled: Boolean(r.afternoon_enabled),
    afternoon_start: r.afternoon_start != null ? String(r.afternoon_start).slice(0, 5) : "",
    afternoon_end: r.afternoon_end != null ? String(r.afternoon_end).slice(0, 5) : "",
  }));
  return mergeWeeklyRowsWithDefaults(rows).map(normalizeVetWeeklyAvailabilityRow);
}

export async function replaceVetWeeklyAvailability(
  supabase: SupabaseClient,
  rows: VetWeeklyAvailabilityRow[],
): Promise<{ ok: boolean; error?: string }> {
  const normalized = rows.map((r) => normalizeVetWeeklyAvailabilityRow(r));
  const payload = normalized.map((r) => ({
    weekday_iso: r.weekday_iso,
    is_day_off: r.is_day_off,
    morning_enabled: r.morning_enabled,
    morning_start: r.morning_start || null,
    morning_end: r.morning_end || null,
    afternoon_enabled: r.afternoon_enabled,
    afternoon_start: r.afternoon_start || null,
    afternoon_end: r.afternoon_end || null,
  }));
  const { data, error } = await supabase.rpc("replace_vet_weekly_availability", { p_rows: payload });
  if (error) throw new Error(error.message);
  const root = asRecord(data) ?? {};
  const ok = root.ok === true;
  const err = typeof root.error === "string" ? root.error : undefined;
  return ok ? { ok: true } : { ok: false, error: err ?? "Kayıt başarısız." };
}

export async function listVetFreeSlotsIstanbul(
  supabase: SupabaseClient,
  vetUserId: string,
  dateIso: string,
): Promise<VetSlotOption[]> {
  const { data, error } = await supabase.rpc("list_vet_free_slots_istanbul", {
    p_vet_user_id: vetUserId,
    p_date: dateIso,
  });
  if (error) throw new Error(error.message);
  let raw: unknown = data;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw) as unknown;
    } catch {
      raw = [];
    }
  }
  if (!Array.isArray(raw)) return [];
  const out: VetSlotOption[] = [];
  for (const x of raw) {
    const o = asRecord(x);
    if (!o) continue;
    const startAt = typeof o.start_at === "string" ? o.start_at : null;
    const endAt = typeof o.end_at === "string" ? o.end_at : null;
    if (!startAt || !endAt) continue;
    out.push({
      startAt,
      endAt,
      available: Boolean(o.available),
    });
  }
  return out;
}

export async function fetchVetAppointmentsForPanel(supabase: SupabaseClient): Promise<VetAppointment[]> {
  const { data, error } = await supabase.rpc("get_vet_appointments_for_panel");
  if (error) throw new Error(error.message);
  let raw: unknown = data;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw) as unknown;
    } catch {
      raw = [];
    }
  }
  if (!Array.isArray(raw)) return [];
  const out: VetAppointment[] = [];
  for (const x of raw) {
    const o = asRecord(x);
    if (!o) continue;
    const row = rpcRowToVetAppointment(o);
    if (row) out.push(row);
  }
  return out;
}

export async function vetSetAppointmentStatus(
  supabase: SupabaseClient,
  appointmentId: string,
  status: "confirmed" | "rejected",
): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await supabase.rpc("vet_set_appointment_status", {
    p_appointment_id: appointmentId,
    p_status: status,
  });
  if (error) throw new Error(error.message);
  const root = asRecord(data) ?? {};
  if (root.ok === true) return { ok: true };
  return { ok: false, error: typeof root.error === "string" ? root.error : "İşlem başarısız." };
}

export async function vetCancelAppointment(
  supabase: SupabaseClient,
  appointmentId: string,
): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await supabase.rpc("vet_cancel_appointment", { p_appointment_id: appointmentId });
  if (error) throw new Error(error.message);
  const root = asRecord(data) ?? {};
  if (root.ok === true) return { ok: true };
  return { ok: false, error: typeof root.error === "string" ? root.error : "İptal başarısız." };
}

export async function ownerCancelAppointment(
  supabase: SupabaseClient,
  appointmentId: string,
): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await supabase.rpc("owner_cancel_appointment", { p_appointment_id: appointmentId });
  if (error) throw new Error(error.message);
  const root = asRecord(data) ?? {};
  if (root.ok === true) return { ok: true };
  return { ok: false, error: typeof root.error === "string" ? root.error : "İptal başarısız." };
}

export async function createOwnerAppointmentRequest(
  supabase: SupabaseClient,
  input: {
    vetUserId: string;
    petId: string;
    slotStartIso: string;
    reason: string;
    description: string;
  },
): Promise<{ ok: true; appointmentId: string } | { ok: false; error: string }> {
  const { data, error } = await supabase.rpc("create_owner_appointment_request", {
    p_vet_user_id: input.vetUserId,
    p_pet_id: input.petId,
    p_slot_start: input.slotStartIso,
    p_reason: input.reason,
    p_description: input.description,
  });
  if (error) throw new Error(error.message);
  const root = asRecord(data) ?? {};
  if (root.ok === true && root.appointment_id != null) {
    return { ok: true, appointmentId: String(root.appointment_id) };
  }
  const err =
    root.error === "not_linked"
      ? "Bu veterinerle aktif bağlantınız yok."
      : root.error === "premium_required"
        ? "Veteriner randevusu oluşturmak için Premium pakete geçmeniz gerekir."
        : root.error === "slot_unavailable" || root.error === "slot_conflict"
          ? "Seçilen saat artık müsait değil; başka bir saat seçin."
          : root.error === "pet_not_owned"
            ? "Bu hayvan kaydı size ait değil."
            : root.error === "reason_required"
              ? "Randevu nedeni zorunludur."
              : typeof root.error === "string"
                ? root.error
                : "Talep oluşturulamadı.";
  return { ok: false, error: err };
}
