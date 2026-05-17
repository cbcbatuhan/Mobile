import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeStoredPhotoUrl } from "@/lib/photo-display-url";
import { normalizeImageMimeType, readLocalImageArrayBuffer } from "@/lib/supabase/local-image-bytes";

export const PET_PHOTOS_BUCKET = "pet-photos";

function extFromMime(mime: string): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

/** Expo image picker sonucundan fotoğraf yükler. */
export async function uploadOwnerPetPhotoFromPicker(
  supabase: SupabaseClient,
  ownerUserId: string,
  petId: string,
  localUri: string,
  mimeType = "image/jpeg",
): Promise<string> {
  const contentType = normalizeImageMimeType(mimeType);
  const ext = extFromMime(contentType);
  const path = `${ownerUserId}/${petId}.${ext}`;
  const arrayBuffer = await readLocalImageArrayBuffer(localUri);
  const body = new Uint8Array(arrayBuffer);

  const { error } = await supabase.storage.from(PET_PHOTOS_BUCKET).upload(path, body, {
    upsert: true,
    cacheControl: "3600",
    contentType,
  });
  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from(PET_PHOTOS_BUCKET).getPublicUrl(path);
  const stored = normalizeStoredPhotoUrl(data.publicUrl);
  if (!stored) throw new Error("Hayvan fotoğrafı URL üretilemedi.");
  return stored;
}
