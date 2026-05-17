import type { SupabaseClient } from "@supabase/supabase-js";

export const PROFILE_PHOTOS_BUCKET = "profile-photos";

function extFromMime(mime: string): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

/** `{userId}/avatar.{ext}` — upsert; `profiles.avatar_url` için public URL. */
export async function uploadOwnerProfileAvatar(
  supabase: SupabaseClient,
  ownerUserId: string,
  file: File,
): Promise<string> {
  const ext = extFromMime(file.type || "image/jpeg");
  const path = `${ownerUserId}/avatar.${ext}`;
  const { error } = await supabase.storage.from(PROFILE_PHOTOS_BUCKET).upload(path, file, {
    upsert: true,
    cacheControl: "3600",
    contentType: file.type || "image/jpeg",
  });
  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from(PROFILE_PHOTOS_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/** `{userId}/clinic-logo.{ext}` — `clinic_profile.clinicLogoUrl` için public URL. */
export async function uploadVeterinarianClinicLogo(
  supabase: SupabaseClient,
  vetUserId: string,
  file: File,
): Promise<string> {
  const ext = extFromMime(file.type || "image/jpeg");
  const path = `${vetUserId}/clinic-logo.${ext}`;
  const { error } = await supabase.storage.from(PROFILE_PHOTOS_BUCKET).upload(path, file, {
    upsert: true,
    cacheControl: "3600",
    contentType: file.type || "image/jpeg",
  });
  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from(PROFILE_PHOTOS_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
