import type { SupabaseClient } from "@supabase/supabase-js";

export type CaregiverDirectoryAvailabilityStatus = "musait" | "sinirli" | "musait_degil";

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function parseStatus(raw: unknown): CaregiverDirectoryAvailabilityStatus {
  if (raw === "sinirli" || raw === "musait_degil" || raw === "musait") return raw;
  return "musait";
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export async function fetchCaregiverDirectoryAvailability(
  supabase: SupabaseClient,
): Promise<{ status: CaregiverDirectoryAvailabilityStatus; summary: string }> {
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error("Oturum bulunamadı.");

  const { data, error } = await supabase
    .from("role_profiles_caregiver")
    .select("premium_sections")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;

  const prem = asRecord(data?.premium_sections) ?? {};
  return {
    status: parseStatus(prem.availabilityStatus),
    summary: str(prem.availabilitySummary),
  };
}

export async function persistCaregiverDirectoryAvailability(
  supabase: SupabaseClient,
  status: CaregiverDirectoryAvailabilityStatus,
  summary?: string,
): Promise<void> {
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr) throw userErr;
  if (!user) throw new Error("Oturum bulunamadı.");

  const { data: row, error: readErr } = await supabase
    .from("role_profiles_caregiver")
    .select("premium_sections")
    .eq("user_id", user.id)
    .maybeSingle();
  if (readErr) throw readErr;
  if (!row) throw new Error("Bakıcı rol profili bulunamadı.");

  const existing = asRecord(row.premium_sections) ?? {};
  const merged: Record<string, unknown> = {
    ...existing,
    availabilityStatus: status,
  };
  if (summary !== undefined) {
    merged.availabilitySummary = summary.trim();
  }

  const { error: upErr } = await supabase
    .from("role_profiles_caregiver")
    .update({
      premium_sections: merged,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id);
  if (upErr) throw upErr;
}
