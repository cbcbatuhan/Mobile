import type { SupabaseClient } from "@supabase/supabase-js";

export const MESSAGE_ATTACHMENTS_BUCKET = "message-attachments";

function safeFileSegment(name: string): string {
  const base = name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80);
  return base || "file";
}

/** `{threadId}/{uuid}_{filename}` — private bucket; görüntüleme için signed URL. */
export async function uploadMessageAttachment(
  supabase: SupabaseClient,
  threadId: string,
  file: File,
): Promise<{ path: string; mime: string; originalName: string }> {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const path = `${threadId}/${id}_${safeFileSegment(file.name)}`;
  const { error } = await supabase.storage.from(MESSAGE_ATTACHMENTS_BUCKET).upload(path, file, {
    upsert: false,
    cacheControl: "3600",
    contentType: file.type || "application/octet-stream",
  });
  if (error) throw new Error(error.message);
  return { path, mime: file.type || "application/octet-stream", originalName: file.name };
}

export async function createMessageAttachmentSignedUrl(
  supabase: SupabaseClient,
  storagePath: string,
  expiresSec = 3600,
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(MESSAGE_ATTACHMENTS_BUCKET)
    .createSignedUrl(storagePath, expiresSec);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}
