import type { SupabaseClient } from "@supabase/supabase-js";

export const PET_PHOTOS_BUCKET = "pet-photos";

function extFromMime(mime: string): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

/**
 * Sahip klasörü altında hayvan fotoğrafını yükler; `pets.photo_url` için public URL döner.
 * RLS: yalnızca `{auth.uid()}/*` yolu.
 */
export async function uploadOwnerPetPhoto(
  supabase: SupabaseClient,
  ownerUserId: string,
  petId: string,
  file: File,
): Promise<string> {
  const ext = extFromMime(file.type || "image/jpeg");
  const path = `${ownerUserId}/${petId}.${ext}`;
  const { error } = await supabase.storage.from(PET_PHOTOS_BUCKET).upload(path, file, {
    upsert: true,
    cacheControl: "3600",
    contentType: file.type || "image/jpeg",
  });
  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from(PET_PHOTOS_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
