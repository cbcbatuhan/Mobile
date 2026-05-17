import type { SupabaseClient } from "@supabase/supabase-js";
import type { VeterinarianAnalyticsBundle } from "@/types/vet-analytics";
import type { VetReview } from "@/types/veterinarian-panel";

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
}

function num(v: unknown, fallback = 0): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : v != null ? String(v) : fallback;
}

function parseDiseaseRows(raw: unknown): { label: string; count: number }[] {
  if (!Array.isArray(raw)) return [];
  const out: { label: string; count: number }[] = [];
  for (const x of raw) {
    const o = asRecord(x);
    if (!o) continue;
    const label = str(o.label).trim();
    const count = num(o.count);
    if (label) out.push({ label, count });
  }
  return out;
}

function parseAppointmentStatus(raw: unknown): VeterinarianAnalyticsBundle["appointmentStatus"] {
  const o = asRecord(raw);
  if (!o) {
    return {
      total: 0,
      pending: 0,
      confirmed: 0,
      cancelled: 0,
      rejected: 0,
      missedStaleConfirmed: 0,
    };
  }
  return {
    total: num(o.total),
    pending: num(o.pending),
    confirmed: num(o.confirmed),
    cancelled: num(o.cancelled),
    rejected: num(o.rejected),
    missedStaleConfirmed: num(o.missedStaleConfirmed),
  };
}

function parseBusySlots(raw: unknown): VeterinarianAnalyticsBundle["busyDayHour"] {
  if (!Array.isArray(raw)) return [];
  const out: VeterinarianAnalyticsBundle["busyDayHour"] = [];
  for (const x of raw) {
    const o = asRecord(x);
    if (!o) continue;
    out.push({
      dow: num(o.dow),
      hourStart: num(o.hourStart),
      count: num(o.count),
    });
  }
  return out;
}

function parseRepeatPatient(raw: unknown): VeterinarianAnalyticsBundle["repeatPatient"] {
  const o = asRecord(raw);
  if (!o) return { totalPets: 0, repeatPets: 0, ratePercent: 0 };
  return {
    totalPets: num(o.totalPets),
    repeatPets: num(o.repeatPets),
    ratePercent: num(o.ratePercent),
  };
}

function parseVaccinationCompletion(raw: unknown): VeterinarianAnalyticsBundle["vaccinationCompletion"] {
  const o = asRecord(raw);
  if (!o) return { openScheduled: 0, completed: 0, ratePercent: 0 };
  return {
    openScheduled: num(o.openScheduled),
    completed: num(o.completed),
    ratePercent: num(o.ratePercent),
  };
}

function parseCriticalPatients(raw: unknown): VeterinarianAnalyticsBundle["criticalPatients"] {
  const o = asRecord(raw);
  if (!o) return { count: 0, items: [] };
  const itemsRaw = o.items;
  const items: VeterinarianAnalyticsBundle["criticalPatients"]["items"] = [];
  if (Array.isArray(itemsRaw)) {
    for (const x of itemsRaw) {
      const r = asRecord(x);
      if (!r) continue;
      const legacyDisplay = str(r.displayName);
      const petName = str(r.petName);
      items.push({
        clinicRecordId: str(r.clinicRecordId),
        petName: petName || legacyDisplay || "Hasta",
        ownerName: str(r.ownerName) || "—",
        species: str(r.species),
        lastActionAt: r.lastActionAt == null || String(r.lastActionAt).trim() === "" ? null : String(r.lastActionAt),
        lastActionKind: str(r.lastActionKind),
      });
    }
  }
  return { count: num(o.count), items };
}

function parseRatingTrend(raw: unknown): VeterinarianAnalyticsBundle["ratingTrend"] {
  if (!Array.isArray(raw)) return [];
  const out: VeterinarianAnalyticsBundle["ratingTrend"] = [];
  for (const x of raw) {
    const o = asRecord(x);
    if (!o) continue;
    out.push({
      periodStart: str(o.periodStart),
      avgRating: num(o.avgRating),
      count: num(o.count),
    });
  }
  return out;
}

function parseNewConnections(raw: unknown): VeterinarianAnalyticsBundle["newConnections"] {
  const o = asRecord(raw);
  if (!o) return { thisWeek: 0, thisMonth: 0, weeklySeries: [] };
  const seriesRaw = o.weeklySeries;
  const weeklySeries: { weekStart: string; count: number }[] = [];
  if (Array.isArray(seriesRaw)) {
    for (const x of seriesRaw) {
      const r = asRecord(x);
      if (!r) continue;
      weeklySeries.push({ weekStart: str(r.weekStart), count: num(r.count) });
    }
  }
  return {
    thisWeek: num(o.thisWeek),
    thisMonth: num(o.thisMonth),
    weeklySeries,
  };
}

function parseCongestion(raw: unknown): VeterinarianAnalyticsBundle["congestionWarnings"] {
  if (!Array.isArray(raw)) return [];
  const out: VeterinarianAnalyticsBundle["congestionWarnings"] = [];
  for (const x of raw) {
    const o = asRecord(x);
    if (!o) continue;
    out.push({
      message: str(o.message),
      slotDate: str(o.slotDate),
      hourLabel: str(o.hourLabel),
      count: num(o.count),
    });
  }
  return out;
}

function parseDataWarnings(raw: unknown): VeterinarianAnalyticsBundle["dataWarnings"] {
  if (!Array.isArray(raw)) return [];
  const out: VeterinarianAnalyticsBundle["dataWarnings"] = [];
  for (const x of raw) {
    const o = asRecord(x);
    if (!o) continue;
    out.push({
      kind: str(o.kind),
      detail: str(o.detail),
      patientLabel: str(o.patientLabel),
    });
  }
  return out;
}

function parseReviewOne(o: Record<string, unknown>): VetReview | null {
  const id = str(o.id).trim();
  if (!id) return null;
  return {
    id,
    ownerName: str(o.ownerName),
    petName: str(o.petName),
    rating: num(o.rating),
    comment: str(o.comment),
    date: str(o.date),
    vetReply: o.vetReply == null || String(o.vetReply).trim() === "" ? null : String(o.vetReply),
  };
}

export function parseVetReviewsFromAnalytics(raw: unknown): VetReview[] {
  if (!Array.isArray(raw)) return [];
  const out: VetReview[] = [];
  for (const x of raw) {
    const o = asRecord(x);
    if (!o) continue;
    const r = parseReviewOne(o);
    if (r) out.push(r);
  }
  return out;
}

export function parseVeterinarianAnalyticsBundle(raw: unknown): VeterinarianAnalyticsBundle | null {
  const root = asRecord(raw);
  if (!root) return null;

  return {
    diseases7: parseDiseaseRows(root.diseases7),
    diseases30: parseDiseaseRows(root.diseases30),
    appointmentStatus: parseAppointmentStatus(root.appointmentStatus),
    busyDayHour: parseBusySlots(root.busyDayHour),
    repeatPatient: parseRepeatPatient(root.repeatPatient),
    vaccinationCompletion: parseVaccinationCompletion(root.vaccinationCompletion),
    criticalPatients: parseCriticalPatients(root.criticalPatients),
    ratingTrend: parseRatingTrend(root.ratingTrend),
    newConnections: parseNewConnections(root.newConnections),
    activePatients30d: num(root.activePatients30d),
    congestionWarnings: parseCongestion(root.congestionWarnings),
    dataWarnings: parseDataWarnings(root.dataWarnings),
  };
}

export async function fetchVeterinarianAnalyticsBundle(
  supabase: SupabaseClient,
): Promise<{ bundle: VeterinarianAnalyticsBundle | null; reviews: VetReview[] }> {
  const { data, error } = await supabase.rpc("get_veterinarian_analytics_bundle");
  if (error) throw new Error(error.message);
  const root = asRecord(data);
  const bundle = parseVeterinarianAnalyticsBundle(data);
  const reviews = parseVetReviewsFromAnalytics(root?.reviews);
  return { bundle, reviews };
}
