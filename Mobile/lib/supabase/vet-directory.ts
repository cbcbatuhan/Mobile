import type { SupabaseClient } from "@supabase/supabase-js";
import type { Veterinarian, VeterinarianReviewSnippet } from "@/types/owner-panel";

type ServiceOffer = {
  vaccination: boolean;
  surgery: boolean;
  general: boolean;
  emergency: boolean;
  homeVisit: boolean;
};

const SERVICE_LABELS: { key: keyof ServiceOffer; label: string }[] = [
  { key: "vaccination", label: "Aşı / koruyucu hekimlik" },
  { key: "surgery", label: "Cerrahi" },
  { key: "general", label: "Genel muayene" },
  { key: "emergency", label: "Acil hizmet" },
  { key: "homeVisit", label: "Ev ziyareti" },
];

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
}

function strFromRecord(o: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function numFromJson(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim()) {
    const n = Number.parseFloat(v.replace(",", "."));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function intFromJson(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return Math.max(0, Math.floor(v));
  if (typeof v === "string" && v.trim()) {
    const n = Number.parseInt(v, 10);
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  }
  return 0;
}

function parseServiceOffer(raw: unknown): ServiceOffer {
  const base: ServiceOffer = {
    vaccination: false,
    surgery: false,
    general: false,
    emergency: false,
    homeVisit: false,
  };
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  (Object.keys(base) as (keyof ServiceOffer)[]).forEach((k) => {
    if (typeof o[k] === "boolean") base[k] = o[k];
  });
  return base;
}

function servicesFromOffer(offer: ServiceOffer): string[] {
  return SERVICE_LABELS.filter((s) => offer[s.key]).map((s) => s.label);
}

function formatWorkingHoursLabel(raw: unknown): string | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as Record<string, unknown>;
  const wd = asRecord(o.weekday);
  const we = asRecord(o.weekend);
  if (!wd) return undefined;
  const start = typeof wd.start === "string" ? wd.start : "09:00";
  const end = typeof wd.end === "string" ? wd.end : "18:00";
  if (we?.closed) return `Hafta içi ${start}–${end}, hafta sonu kapalı`;
  if (we) {
    const ws = typeof we.start === "string" ? we.start : "10:00";
    const weEnd = typeof we.end === "string" ? we.end : "14:00";
    return `Hafta içi ${start}–${end}, hafta sonu ${ws}–${weEnd}`;
  }
  return `Hafta içi ${start}–${end}`;
}

function parseRecentReviews(raw: unknown): VeterinarianReviewSnippet[] {
  if (!Array.isArray(raw)) return [];
  const out: VeterinarianReviewSnippet[] = [];
  for (const item of raw) {
    const o = asRecord(item);
    if (!o) continue;
    const stars = Math.min(5, Math.max(1, intFromJson(o.stars) || 1));
    out.push({
      author: typeof o.author === "string" && o.author.trim() ? o.author.trim() : "Hayvan sahibi",
      text: typeof o.text === "string" ? o.text.trim() : "",
      date: typeof o.date === "string" ? o.date : "",
      stars,
    });
  }
  return out;
}

export function mapDirectoryJsonToVeterinarian(row: unknown): Veterinarian | null {
  const o = asRecord(row);
  if (!o || typeof o.id !== "string") return null;
  const offer = parseServiceOffer(o.serviceOfferJson ?? o.service_offer_json);
  const logoStr = strFromRecord(o, "clinicLogoUrl", "clinic_logo_url");
  return {
    id: o.id,
    animaBuddyId: strFromRecord(o, "animaBuddyId", "anima_buddy_id") || undefined,
    name: strFromRecord(o, "name", "displayName", "display_name", "vetName", "fullName", "full_name"),
    clinicName: strFromRecord(o, "clinicName", "clinic_name"),
    specialty: strFromRecord(o, "specialty"),
    city: strFromRecord(o, "city"),
    district: strFromRecord(o, "district"),
    summary: typeof o.summary === "string" && o.summary.trim() ? o.summary.trim() : undefined,
    clinicPhone: strFromRecord(o, "clinicPhone", "clinic_phone", "phone"),
    clinicEmail: strFromRecord(o, "clinicEmail", "clinic_email", "email"),
    doctorFirstName: strFromRecord(o, "doctorFirstName", "doctor_first_name"),
    doctorLastName: strFromRecord(o, "doctorLastName", "doctor_last_name"),
    clinicAddress: strFromRecord(o, "clinicAddress", "clinic_address"),
    clinicLogoUrl: logoStr || null,
    experienceYears: strFromRecord(o, "experienceYears", "experience_years"),
    ratingAvg: numFromJson(o.ratingAvg ?? o.rating_avg),
    reviewCount: intFromJson(o.reviewCount ?? o.review_count),
    workingHoursLabel: formatWorkingHoursLabel(o.workingHoursJson ?? o.working_hours_json),
    serviceLabels: servicesFromOffer(offer),
    hasEmergency: Boolean(o.hasEmergency ?? o.has_emergency ?? o.hasEmergencyService),
    recentReviews: parseRecentReviews(o.recentReviews ?? o.recent_reviews),
  };
}

function normalizeRpcJsonbArray(parsed: unknown): unknown[] {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const vals = Object.values(parsed as Record<string, unknown>);
    if (vals.length && vals.every((v) => v !== null && typeof v === "object")) {
      return vals;
    }
  }
  return [];
}

export async function fetchDirectoryVeterinarians(supabase: SupabaseClient): Promise<Veterinarian[]> {
  const { data, error } = await supabase.rpc("list_directory_veterinarians");
  if (error) throw error;
  let parsed: unknown = data;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      return [];
    }
  }
  const arr = normalizeRpcJsonbArray(parsed);
  return arr.map(mapDirectoryJsonToVeterinarian).filter((x): x is Veterinarian => x !== null);
}
