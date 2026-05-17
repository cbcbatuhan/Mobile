import type { SupabaseClient } from "@supabase/supabase-js";

export const CAREGIVER_PROFILE_DOCS_BUCKET = "caregiver-profile-docs";

/** `{userId}/caregiver-certificate.pdf` — private; yol `premium_sections` içinde saklanır. */
export async function uploadCaregiverProfileCertificatePdf(
  supabase: SupabaseClient,
  caregiverUserId: string,
  file: File,
): Promise<{ storagePath: string }> {
  const path = `${caregiverUserId}/caregiver-certificate.pdf`;
  const { error } = await supabase.storage.from(CAREGIVER_PROFILE_DOCS_BUCKET).upload(path, file, {
    upsert: true,
    cacheControl: "3600",
    contentType: file.type || "application/pdf",
  });
  if (error) throw new Error(error.message);
  return { storagePath: path };
}
