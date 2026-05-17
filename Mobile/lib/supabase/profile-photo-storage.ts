import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeStoredPhotoUrl } from "@/lib/photo-display-url";
import { normalizeImageMimeType, readLocalImageArrayBuffer } from "@/lib/supabase/local-image-bytes";

export const PROFILE_PHOTOS_BUCKET = "profile-photos";

function extFromMime(mime: string): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

export async function uploadOwnerProfileAvatarFromPicker(
  supabase: SupabaseClient,
  ownerUserId: string,
  localUri: string,
  mimeType = "image/jpeg",
): Promise<string> {
  const contentType = normalizeImageMimeType(mimeType);
  const ext = extFromMime(contentType);
  const path = `${ownerUserId}/avatar.${ext}`;
  const arrayBuffer = await readLocalImageArrayBuffer(localUri);
  const body = new Uint8Array(arrayBuffer);

  const { error } = await supabase.storage.from(PROFILE_PHOTOS_BUCKET).upload(path, body, {
    upsert: true,
    cacheControl: "3600",
    contentType,
  });
  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from(PROFILE_PHOTOS_BUCKET).getPublicUrl(path);
  const stored = normalizeStoredPhotoUrl(data.publicUrl);
  if (!stored) throw new Error("Profil fotoğrafı URL üretilemedi.");
  return stored;
}

/** `profiles.avatar_url` — kayıt sonrası sunucudan doğrulanmış değer döner. */
export async function persistOwnerProfileAvatarUrl(
  supabase: SupabaseClient,
  userId: string,
  avatarUrl: string | null,
): Promise<string | null> {
  const stored = avatarUrl ? normalizeStoredPhotoUrl(avatarUrl) : null;
  const { data, error } = await supabase
    .from("profiles")
    .update({
      avatar_url: stored,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .select("avatar_url")
    .single();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Profil fotoğrafı kaydedilemedi (profil satırı bulunamadı).");
  return data.avatar_url ?? null;
}
