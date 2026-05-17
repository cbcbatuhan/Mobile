import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createDefaultWeeklyAvailabilityTemplate,
  mergeWeeklyRowsWithDefaults,
  normalizeVetWeeklyAvailabilityRow,
  type VetWeeklyAvailabilityRow,
} from "@/lib/supabase/vet-appointments";

/** Bakıcı haftalık şablonu — veteriner şablonu ile aynı alanlar (30 dk ızgarası). */
export type CaregiverWeeklyAvailabilityRow = VetWeeklyAvailabilityRow;

export type CaregiverBookableSlot = {
  startAt: string;
  endAt: string;
  available: boolean;
};

export type CaregiverCalendarInterval = {
  startAt: string;
  endAt: string;
  proposalId?: string;
  careRequestId?: string;
  careRequestStatus?: string;
  petName: string;
};

export type CaregiverCalendarDayOverlay = {
  date: string;
  closed: boolean;
  pending: CaregiverCalendarInterval[];
  booked: CaregiverCalendarInterval[];
  history: CaregiverCalendarInterval[];
};

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function parseRpcJson(data: unknown): unknown {
  let parsed: unknown = data;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      return null;
    }
  }
  return parsed;
}

function mapWeeklyRow(r: Record<string, unknown>): CaregiverWeeklyAvailabilityRow {
  return {
    weekday_iso: Number(r.weekday_iso) || 1,
    is_day_off: Boolean(r.is_day_off),
    morning_enabled: Boolean(r.morning_enabled),
    morning_start: r.morning_start != null ? String(r.morning_start).slice(0, 5) : "",
    morning_end: r.morning_end != null ? String(r.morning_end).slice(0, 5) : "",
    afternoon_enabled: Boolean(r.afternoon_enabled),
    afternoon_start: r.afternoon_start != null ? String(r.afternoon_start).slice(0, 5) : "",
    afternoon_end: r.afternoon_end != null ? String(r.afternoon_end).slice(0, 5) : "",
  };
}

export async function fetchCaregiverWeeklyAvailability(
  supabase: SupabaseClient,
): Promise<CaregiverWeeklyAvailabilityRow[]> {
  const { data, error } = await supabase
    .from("caregiver_weekly_availability")
    .select("*")
    .order("weekday_iso", { ascending: true });
  if (error) throw new Error(error.message);
  const list = (data ?? []) as Record<string, unknown>[];
  const rows: CaregiverWeeklyAvailabilityRow[] = list.map((r) => mapWeeklyRow(r));
  return mergeWeeklyRowsWithDefaults(rows).map(normalizeVetWeeklyAvailabilityRow);
}

export async function replaceCaregiverWeeklyAvailability(
  supabase: SupabaseClient,
  rows: CaregiverWeeklyAvailabilityRow[],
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
  const { data, error } = await supabase.rpc("replace_caregiver_weekly_availability", { p_rows: payload });
  if (error) throw new Error(error.message);
  const root = asRecord(parseRpcJson(data)) ?? {};
  const ok = root.ok === true;
  const err = typeof root.error === "string" ? root.error : undefined;
  return ok ? { ok: true } : { ok: false, error: err ?? "Kayıt başarısız." };
}

export async function fetchCaregiverClosedDays(
  supabase: SupabaseClient,
  fromIso: string,
  toIso: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from("caregiver_availability_closed_days")
    .select("closed_on")
    .gte("closed_on", fromIso)
    .lte("closed_on", toIso)
    .order("closed_on", { ascending: true });
  if (error) throw new Error(error.message);
  const out: string[] = [];
  for (const row of data ?? []) {
    const o = row as { closed_on?: string };
    if (typeof o.closed_on === "string") out.push(o.closed_on.slice(0, 10));
  }
  return out;
}

export async function setCaregiverClosedDayRpc(
  supabase: SupabaseClient,
  closedOnIsoDate: string,
  closed: boolean,
): Promise<void> {
  const { data, error } = await supabase.rpc("set_caregiver_closed_day", {
    p_closed_on: closedOnIsoDate,
    p_closed: closed,
  });
  if (error) throw new Error(error.message);
  const root = asRecord(parseRpcJson(data)) ?? {};
  if (root.ok !== true) {
    throw new Error(typeof root.error === "string" ? root.error : "İşlem başarısız.");
  }
}

export async function listCaregiverBookableStartTimes(
  supabase: SupabaseClient,
  caregiverUserId: string,
  dateIso: string,
  durationHours: number,
): Promise<CaregiverBookableSlot[]> {
  const { data, error } = await supabase.rpc("list_caregiver_bookable_start_times_istanbul", {
    p_caregiver_user_id: caregiverUserId,
    p_date: dateIso,
    p_duration_hours: durationHours,
  });
  if (error) throw new Error(error.message);
  const arr = parseRpcJson(data);
  if (!Array.isArray(arr)) return [];
  const out: CaregiverBookableSlot[] = [];
  for (const row of arr) {
    const o = asRecord(row);
    if (!o) continue;
    out.push({
      startAt: typeof o.start_at === "string" ? o.start_at : "",
      endAt: typeof o.end_at === "string" ? o.end_at : "",
      available: o.available === true,
    });
  }
  return out;
}

function parseInterval(o: Record<string, unknown>): CaregiverCalendarInterval | null {
  const startAt = typeof o.startAt === "string" ? o.startAt : null;
  const endAt = typeof o.endAt === "string" ? o.endAt : null;
  if (!startAt || !endAt) return null;
  return {
    startAt,
    endAt,
    proposalId: typeof o.proposalId === "string" ? o.proposalId : undefined,
    careRequestId: typeof o.careRequestId === "string" ? o.careRequestId : undefined,
    careRequestStatus: typeof o.careRequestStatus === "string" ? o.careRequestStatus : undefined,
    petName: typeof o.petName === "string" ? o.petName : "",
  };
}

export async function getCaregiverCalendarOverlays(
  supabase: SupabaseClient,
  fromIsoDate: string,
  days: number,
): Promise<CaregiverCalendarDayOverlay[]> {
  const { data, error } = await supabase.rpc("get_caregiver_calendar_overlays", {
    p_from_date: fromIsoDate,
    p_days: days,
  });
  if (error) throw new Error(error.message);
  const arr = parseRpcJson(data);
  if (!Array.isArray(arr)) return [];
  const out: CaregiverCalendarDayOverlay[] = [];
  for (const row of arr) {
    const o = asRecord(row);
    if (!o) continue;
    const date = typeof o.date === "string" ? o.date : "";
    if (!date) continue;
    const parseList = (v: unknown): CaregiverCalendarInterval[] => {
      if (!Array.isArray(v)) return [];
      const xs: CaregiverCalendarInterval[] = [];
      for (const x of v) {
        const r = asRecord(x);
        if (!r) continue;
        const it = parseInterval(r);
        if (it) xs.push(it);
      }
      return xs;
    };
    out.push({
      date,
      closed: o.closed === true,
      pending: parseList(o.pending),
      booked: parseList(o.booked),
      history: parseList(o.history),
    });
  }
  return out;
}

export { createDefaultWeeklyAvailabilityTemplate as createDefaultCaregiverWeeklyAvailabilityTemplate };
