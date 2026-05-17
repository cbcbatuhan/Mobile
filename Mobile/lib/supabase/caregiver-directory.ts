import type { SupabaseClient } from "@supabase/supabase-js";
import { buildCaregiverServiceSummary } from "@/lib/supabase/caregiver-service-parse";
import type { Caregiver } from "@/types/owner-panel";

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function str(r: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const v = r[k];
    if (typeof v === "string") return v.trim();
  }
  return "";
}

function num(r: Record<string, unknown>, key: string): number {
  const v = r[key];
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim()) {
    const n = Number.parseFloat(v.replace(",", "."));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function availabilityFromJson(v: unknown): Caregiver["availability"] {
  if (v === "sinirli" || v === "musait_degil" || v === "musait") return v;
  return "musait";
}

function mapJsonToCaregiver(row: unknown): Caregiver | null {
  const o = asRecord(row);
  if (!o) return null;
  const rawId = o.id;
  const id =
    typeof rawId === "string"
      ? rawId
      : typeof rawId === "number" && Number.isFinite(rawId)
        ? String(rawId)
        : null;
  if (!id) return null;
  const premiumRaw = o.premiumSections ?? o.premium_sections;
  const premium = (premiumRaw && typeof premiumRaw === "object" && !Array.isArray(premiumRaw)
    ? (premiumRaw as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const { labels, priceFromLabel } = buildCaregiverServiceSummary(premium);
  return {
    id,
    name: str(o, "name", "displayName", "display_name") || "Bakıcı",
    avatarUrl: typeof o.avatarUrl === "string" && o.avatarUrl ? o.avatarUrl : null,
    rating: num(o, "rating"),
    reviewCount: num(o, "reviewCount"),
    city: str(o, "city") || "—",
    district: str(o, "district") || "—",
    availability: availabilityFromJson(o.availability),
    headline: str(o, "headline", "bioShort") || "Onaylı bakıcı",
    bio: str(o, "bio", "about") || "",
    experienceYears: Math.min(60, Math.max(0, Math.round(num(o, "experienceYears")))),
    serviceAreas: str(o, "serviceAreas") || "",
    serviceLabels: labels,
    priceFromLabel,
    availabilityNote: str(o, "availabilityNote") || "",
    premiumSections: premium,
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

export async function fetchDirectoryCaregivers(supabase: SupabaseClient): Promise<Caregiver[]> {
  const { data, error } = await supabase.rpc("list_directory_caregivers");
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
  return arr.map(mapJsonToCaregiver).filter((x): x is Caregiver => x !== null);
}
