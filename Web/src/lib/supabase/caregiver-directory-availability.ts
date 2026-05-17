import type { SupabaseClient } from "@supabase/supabase-js";
import type { CaregiverWeeklyAvailabilityRow } from "@/lib/supabase/caregiver-availability";
import { mergeRoleCaregiverPremiumSections } from "@/lib/supabase/caregiver-profile";

export type CaregiverDirectoryAvailabilityStatus = "musait" | "sinirli" | "musait_degil";

export type CaregiverDirectoryAvailability = {
  status: CaregiverDirectoryAvailabilityStatus;
  summary: string;
  /** `premium_sections.availabilityAutoSync` — şablona göre otomatik güncelleme. */
  autoSync: boolean;
};

const STATUS_LABEL: Record<CaregiverDirectoryAvailabilityStatus, string> = {
  musait: "Müsait",
  sinirli: "Sınırlı",
  musait_degil: "Müsait değil",
};

function parseStatus(raw: unknown): CaregiverDirectoryAvailabilityStatus {
  if (raw === "sinirli" || raw === "musait_degil" || raw === "musait") return raw;
  return "musait";
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/** Haftalık şablondan Keşfet rehberi rozeti için önerilen durum. */
export function deriveDirectoryAvailabilityFromWeekly(
  rows: CaregiverWeeklyAvailabilityRow[],
): CaregiverDirectoryAvailabilityStatus {
  const openDays = rows.filter((r) => !r.is_day_off && (r.morning_enabled || r.afternoon_enabled)).length;
  const offDays = rows.filter((r) => r.is_day_off).length;
  if (openDays === 0) return "musait_degil";
  if (openDays <= 2 || offDays >= 5) return "sinirli";
  return "musait";
}

export function deriveAvailabilitySummaryFromWeekly(rows: CaregiverWeeklyAvailabilityRow[]): string {
  const openDays = rows.filter((r) => !r.is_day_off && (r.morning_enabled || r.afternoon_enabled)).length;
  if (openDays === 0) return "Haftalık şablonda açık gün yok.";
  if (openDays <= 2) return `Haftada ${openDays} gün talep alınabilir.`;
  return `Haftada ${openDays} gün talep alınabilir.`;
}

export function directoryAvailabilityStatusLabel(status: CaregiverDirectoryAvailabilityStatus): string {
  return STATUS_LABEL[status];
}

export async function fetchCaregiverDirectoryAvailability(
  supabase: SupabaseClient,
): Promise<CaregiverDirectoryAvailability> {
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

  const prem =
    data?.premium_sections && typeof data.premium_sections === "object" && !Array.isArray(data.premium_sections)
      ? (data.premium_sections as Record<string, unknown>)
      : {};

  return {
    status: parseStatus(prem.availabilityStatus),
    summary: str(prem.availabilitySummary),
    autoSync: prem.availabilityAutoSync === true,
  };
}

export async function persistCaregiverDirectoryAvailability(
  supabase: SupabaseClient,
  status: CaregiverDirectoryAvailabilityStatus,
  summary?: string,
  options?: { autoSync?: boolean },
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

  const patch: Record<string, unknown> = { availabilityStatus: status };
  if (summary !== undefined) {
    patch.availabilitySummary = summary.trim();
  }
  if (options?.autoSync !== undefined) {
    patch.availabilityAutoSync = options.autoSync;
  }

  const merged = mergeRoleCaregiverPremiumSections(row.premium_sections ?? {}, patch);

  const { error: upErr } = await supabase
    .from("role_profiles_caregiver")
    .update({
      premium_sections: merged,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id);
  if (upErr) throw upErr;
}
