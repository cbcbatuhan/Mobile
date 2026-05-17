import type { SupabaseClient } from "@supabase/supabase-js";

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function parseRpcJson(data: unknown): unknown {
  let parsed: unknown = data;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      return null;
    }
  }
  return parsed;
}

export function translateMessagingBackendError(message: string): string {
  if (!message) return message;
  const u = message.toUpperCase();
  if (u.includes("MSG_VET_LINK") || u.includes("NO_VET_OWNER_LINK")) {
    return "Bu sohbet için aktif veteriner–hayvan sahibi bağlantısı yok veya bağlantı kaydı ile eşleşmiyor.";
  }
  if (u.includes("MSG_CG_LINK") || u.includes("NO_CAREGIVER_OWNER_LINK")) {
    return "Bu sohbet için aktif bakıcı–hayvan sahibi bağlantısı yok veya eşleşmiyor.";
  }
  if (u.includes("MSG_THREAD")) {
    return "Bu konuşmaya erişilemiyor veya konuşma bulunamadı.";
  }
  if (u.includes("MSG_AUTH")) {
    return "Oturum geçersiz; yeniden giriş yapın.";
  }
  return message;
}

export async function ensureMessageThread(
  supabase: SupabaseClient,
  kind: "caregiver_owner" | "vet_owner",
  partnerUserId: string,
  petId?: string | null,
): Promise<string> {
  const { data, error } = await supabase.rpc("ensure_message_thread", {
    p_kind: kind,
    p_partner_user_id: partnerUserId,
    p_pet_id: petId ?? null,
  });
  if (error) throw new Error(translateMessagingBackendError(error.message));
  const root = asRecord(parseRpcJson(data));
  if (root?.ok !== true || typeof root.threadId !== "string") {
    const err = typeof root?.error === "string" ? root.error : "Konuşma oluşturulamadı.";
    throw new Error(translateMessagingBackendError(err));
  }
  return root.threadId;
}
