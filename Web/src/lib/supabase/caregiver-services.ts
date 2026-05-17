import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CAREGIVER_SERVICE_KINDS,
  CAREGIVER_SERVICE_LABELS,
  type CaregiverServiceOffering,
} from "@/types/caregiver-panel";
import { mergeRoleCaregiverPremiumSections } from "@/lib/supabase/caregiver-profile";

const STORAGE_KEY = "caregiverServiceOfferings";

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function bool(v: unknown): boolean {
  return v === true;
}

function parseDurationHours(o: Record<string, unknown>): number | null {
  const dh = o.durationHours ?? o.duration_hours;
  if (typeof dh === "number" && Number.isFinite(dh)) {
    const r = Math.round(dh);
    if (r >= 1 && r <= 72) return r;
    return null;
  }
  if (typeof dh === "string" && /^\d+$/.test(dh)) {
    const r = parseInt(dh, 10);
    if (r >= 1 && r <= 72) return r;
  }
  const legacy = str(o.durationText);
  if (legacy) {
    const m = legacy.match(/\d+/);
    if (m) {
      const r = parseInt(m[0], 10);
      if (r >= 1 && r <= 72) return r;
    }
  }
  return null;
}

export function defaultCaregiverServiceOfferings(): CaregiverServiceOffering[] {
  return CAREGIVER_SERVICE_KINDS.map((kind) => ({
    kind,
    enabled: false,
    displayName: "",
    description: "",
    priceTry: "",
    durationHours: null,
    conditionsText: "",
  }));
}

export function parseCaregiverServiceOfferings(premiumRaw: unknown): CaregiverServiceOffering[] {
  const root = asRecord(premiumRaw);
  const map = asRecord(root?.[STORAGE_KEY]);
  return CAREGIVER_SERVICE_KINDS.map((kind) => {
    const o = asRecord(map?.[kind]) ?? {};
    return {
      kind,
      enabled: bool(o.enabled),
      displayName: str(o.displayName),
      description: str(o.description),
      priceTry: str(o.priceTry),
      durationHours: parseDurationHours(o),
      conditionsText: str(o.conditionsText),
    };
  });
}

function offeringToJson(s: CaregiverServiceOffering): Record<string, unknown> {
  return {
    enabled: s.enabled,
    displayName: s.displayName.trim(),
    description: s.description.trim(),
    priceTry: s.priceTry.trim(),
    durationHours: s.durationHours === null ? null : Math.round(s.durationHours),
    conditionsText: s.conditionsText.trim(),
  };
}

export function buildCaregiverServiceOfferingsPatch(services: CaregiverServiceOffering[]): Record<string, unknown> {
  const inner: Record<string, unknown> = {};
  for (const s of services) {
    inner[s.kind] = offeringToJson(s);
  }
  return { [STORAGE_KEY]: inner };
}

export async function fetchCaregiverServiceOfferings(supabase: SupabaseClient): Promise<CaregiverServiceOffering[]> {
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error("Oturum bulunamadı.");

  const { data: c, error } = await supabase
    .from("role_profiles_caregiver")
    .select("premium_sections")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;
  return parseCaregiverServiceOfferings(c?.premium_sections);
}

export async function persistCaregiverServiceOfferings(
  supabase: SupabaseClient,
  services: CaregiverServiceOffering[],
): Promise<void> {
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error("Oturum bulunamadı.");

  const { data: existingCg, error: readErr } = await supabase
    .from("role_profiles_caregiver")
    .select("premium_sections")
    .eq("user_id", user.id)
    .maybeSingle();
  if (readErr) throw readErr;
  if (!existingCg) {
    throw new Error("Bakıcı rol profili bulunamadı. Rol kaydı / onboarding tamamlanmalıdır.");
  }

  const patch = buildCaregiverServiceOfferingsPatch(services);
  const merged = mergeRoleCaregiverPremiumSections(existingCg.premium_sections, patch);

  const { error: upErr } = await supabase
    .from("role_profiles_caregiver")
    .update({
      premium_sections: merged,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id);
  if (upErr) throw upErr;
}

/** Ücret: en az bir rakam; isteğe bağlı ondalık (virgül veya nokta). */
export function isValidCaregiverPriceTry(s: string): boolean {
  const t = s.trim().replace(",", ".");
  if (!t) return false;
  return /^\d+(\.\d{1,2})?$/.test(t);
}

export function validateCaregiverServiceOfferings(services: CaregiverServiceOffering[]): Record<string, string> {
  const e: Record<string, string> = {};
  for (const s of services) {
    if (!s.enabled) continue;
    const key = (field: string) => `${s.kind}:${field}`;
    if (!isValidCaregiverPriceTry(s.priceTry)) {
      e[key("price")] = "Ücret için sayı girin (örn. 900 veya 350,50).";
    }
    if (s.durationHours === null || s.durationHours < 1 || s.durationHours > 72) {
      e[key("duration")] = "Süre için 1–72 arası tam sayı saat girin.";
    }
  }
  return e;
}

export function serviceCardTitle(s: CaregiverServiceOffering): string {
  const d = s.displayName.trim();
  return d || CAREGIVER_SERVICE_LABELS[s.kind];
}
