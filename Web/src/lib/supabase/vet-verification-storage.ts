import type { SupabaseClient } from "@supabase/supabase-js";

export const VET_VERIFICATION_DOCS_BUCKET = "vet-verification-docs";

export type VetVerificationDocType = "diploma" | "clinic_license" | "identity_verification";

/** Private bucket; `storage_path` vet_verification_documents ile saklanır. */
export async function uploadVetVerificationPdf(
  supabase: SupabaseClient,
  vetUserId: string,
  docType: VetVerificationDocType,
  file: File,
): Promise<string> {
  const id =
    typeof globalThis.crypto !== "undefined" && "randomUUID" in globalThis.crypto
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const path = `${vetUserId}/${docType}-${id}.pdf`;
  const { error } = await supabase.storage.from(VET_VERIFICATION_DOCS_BUCKET).upload(path, file, {
    upsert: false,
    cacheControl: "3600",
    contentType: file.type || "application/pdf",
  });
  if (error) throw new Error(error.message);
  return path;
}
