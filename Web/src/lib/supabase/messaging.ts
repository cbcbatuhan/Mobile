import type { SupabaseClient } from "@supabase/supabase-js";
import type { CareProposalRow, ChatMessageRow, MessageThreadKind, PanelMessageThreadSummary } from "@/types/messaging";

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

/** Postgres / RPC hata metinlerini kullanıcıya anlaşılır Türkçe mesaja çevirir. */
export function translateMessagingBackendError(message: string): string {
  if (!message) return message;
  const u = message.toUpperCase();
  if (u.includes("MSG_VET_LINK") || u.includes("NO_VET_OWNER_LINK")) {
    return "Bu sohbet için aktif veteriner–hayvan sahibi bağlantısı yok veya bağlantı kaydı ile eşleşmiyor. Bağlantılar sayfasında durumu doğrulayın.";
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
  if (u.includes("MSG_EMPTY")) {
    return "Mesaj metni veya ek dosyası gerekli.";
  }
  if (u.includes("SLOT_UNAVAILABLE") || u.includes("SLOT_UNAVAIL")) {
    return "Seçilen zaman bakıcının müsaitliği veya dolu takvimle uyumlu değil. Başka bir saat veya gün seçin.";
  }
  return message;
}

export async function fetchMyMessageThreads(supabase: SupabaseClient): Promise<PanelMessageThreadSummary[]> {
  const { data, error } = await supabase.rpc("list_my_message_threads");
  if (error) throw new Error(translateMessagingBackendError(error.message));
  const root = parseRpcJson(data);
  if (!Array.isArray(root)) return [];
  const out: PanelMessageThreadSummary[] = [];
  for (const row of root) {
    const o = asRecord(row);
    if (!o) continue;
    const id = typeof o.id === "string" ? o.id : null;
    const kind = o.kind === "caregiver_owner" || o.kind === "vet_owner" ? o.kind : null;
    const partnerUserId = typeof o.partnerUserId === "string" ? o.partnerUserId : null;
    if (!id || !kind || !partnerUserId) continue;
    const rawTid = o.threadId;
    const threadId =
      typeof rawTid === "string" && rawTid.length > 0
        ? rawTid
        : !id.startsWith("pending:")
          ? id
          : null;
    out.push({
      id,
      threadId,
      kind,
      partnerUserId,
      partnerName: typeof o.partnerName === "string" ? o.partnerName : "Profesyonel",
      petId: typeof o.petId === "string" && o.petId ? o.petId : null,
      petName: typeof o.petName === "string" ? o.petName : "",
      lastMessagePreview: typeof o.lastMessagePreview === "string" ? o.lastMessagePreview : "",
      lastMessageAt: typeof o.lastMessageAt === "string" ? o.lastMessageAt : "",
      unreadCount: typeof o.unreadCount === "number" ? o.unreadCount : Number(o.unreadCount) || 0,
      hasAttachment: o.hasAttachment === true,
    });
  }
  return out;
}

export async function fetchThreadMessages(supabase: SupabaseClient, threadId: string): Promise<ChatMessageRow[]> {
  const { data, error } = await supabase.rpc("list_thread_messages", {
    p_thread_id: threadId,
    p_limit: 120,
  });
  if (error) throw new Error(translateMessagingBackendError(error.message));
  const arr = parseRpcJson(data);
  if (!Array.isArray(arr)) return [];
  const out: ChatMessageRow[] = [];
  for (const row of arr) {
    const o = asRecord(row);
    if (!o) continue;
    const id = typeof o.id === "string" ? o.id : null;
    if (!id) continue;
    out.push({
      id,
      threadId: typeof o.threadId === "string" ? o.threadId : threadId,
      senderUserId: typeof o.senderUserId === "string" ? o.senderUserId : "",
      body: typeof o.body === "string" ? o.body : "",
      sentAt: typeof o.sentAt === "string" ? o.sentAt : "",
      attachmentStoragePath:
        typeof o.attachmentStoragePath === "string" && o.attachmentStoragePath ? o.attachmentStoragePath : null,
      attachmentMimeType:
        typeof o.attachmentMimeType === "string" && o.attachmentMimeType ? o.attachmentMimeType : null,
      attachmentOriginalName:
        typeof o.attachmentOriginalName === "string" && o.attachmentOriginalName
          ? o.attachmentOriginalName
          : null,
    });
  }
  return out;
}

export async function sendThreadMessage(
  supabase: SupabaseClient,
  input: {
    threadId: string;
    body: string;
    attachmentPath?: string | null;
    attachmentMime?: string | null;
    attachmentName?: string | null;
  },
): Promise<void> {
  const { data, error } = await supabase.rpc("post_message", {
    p_thread_id: input.threadId,
    p_body: input.body.trim(),
    p_attachment_storage_path: input.attachmentPath ?? null,
    p_attachment_mime: input.attachmentMime ?? null,
    p_attachment_name: input.attachmentName ?? null,
  });
  if (error) throw new Error(translateMessagingBackendError(error.message));
  const root = asRecord(parseRpcJson(data));
  if (root?.ok === false) {
    const raw = typeof root.error === "string" ? root.error : "Mesaj gönderilemedi.";
    throw new Error(translateMessagingBackendError(raw));
  }
}

export async function markThreadReadRpc(supabase: SupabaseClient, threadId: string, lastMessageId?: string | null) {
  const { data, error } = await supabase.rpc("mark_thread_read", {
    p_thread_id: threadId,
    p_last_message_id: lastMessageId ?? null,
  });
  if (error) throw new Error(translateMessagingBackendError(error.message));
  const root = asRecord(parseRpcJson(data));
  if (root?.ok === false) throw new Error("Okundu işaretlenemedi.");
}

export async function ensureMessageThread(
  supabase: SupabaseClient,
  kind: MessageThreadKind,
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

export async function fetchCareProposalsForThread(
  supabase: SupabaseClient,
  threadId: string,
): Promise<CareProposalRow[]> {
  const { data, error } = await supabase.rpc("list_care_proposals_for_thread", { p_thread_id: threadId });
  if (error) throw new Error(error.message);
  const arr = parseRpcJson(data);
  if (!Array.isArray(arr)) return [];
  const out: CareProposalRow[] = [];
  for (const row of arr) {
    const o = asRecord(row);
    if (!o) continue;
    const id = typeof o.id === "string" ? o.id : null;
    if (!id) continue;
    out.push({
      id,
      status: typeof o.status === "string" ? o.status : "",
      ownerUserId: typeof o.ownerUserId === "string" ? o.ownerUserId : "",
      caregiverUserId: typeof o.caregiverUserId === "string" ? o.caregiverUserId : "",
      petId: typeof o.petId === "string" ? o.petId : "",
      petName: typeof o.petName === "string" ? o.petName : "",
      ownerName: typeof o.ownerName === "string" ? o.ownerName : "",
      ownerCity: typeof o.ownerCity === "string" ? o.ownerCity : "",
      ownerDistrict: typeof o.ownerDistrict === "string" ? o.ownerDistrict : "",
      serviceKind: typeof o.serviceKind === "string" ? o.serviceKind : "",
      durationHours: typeof o.durationHours === "number" ? o.durationHours : Number(o.durationHours) || 0,
      priceTrySnapshot: typeof o.priceTrySnapshot === "string" ? o.priceTrySnapshot : "",
      proposedStartAt: typeof o.proposedStartAt === "string" ? o.proposedStartAt : "",
      detail: typeof o.detail === "string" ? o.detail : "",
      createdAt: typeof o.createdAt === "string" ? o.createdAt : "",
    });
  }
  return out;
}

export async function createCareServiceProposalRpc(
  supabase: SupabaseClient,
  input: {
    threadId: string;
    petId: string;
    serviceKind: string;
    durationHours: number;
    priceTrySnapshot: string;
    proposedStartAtIso: string;
    availabilityPreferences: Record<string, unknown>;
    detail: string;
  },
): Promise<string> {
  const { data, error } = await supabase.rpc("create_care_service_proposal", {
    p_thread_id: input.threadId,
    p_pet_id: input.petId,
    p_service_kind: input.serviceKind,
    p_duration_hours: input.durationHours,
    p_price_try_snapshot: input.priceTrySnapshot,
    p_proposed_start_at: input.proposedStartAtIso,
    p_availability_preferences: input.availabilityPreferences,
    p_detail: input.detail,
  });
  if (error) throw new Error(error.message);
  const root = asRecord(parseRpcJson(data));
  if (root?.ok !== true || typeof root.proposalId !== "string") {
    const raw = typeof root?.error === "string" ? root.error : "Talep oluşturulamadı.";
    throw new Error(translateMessagingBackendError(raw));
  }
  return root.proposalId;
}

export async function respondCareServiceProposalRpc(
  supabase: SupabaseClient,
  proposalId: string,
  accept: boolean,
): Promise<{ status: string; careRequestId?: string }> {
  const { data, error } = await supabase.rpc("respond_care_service_proposal", {
    p_proposal_id: proposalId,
    p_accept: accept,
  });
  if (error) throw new Error(error.message);
  const root = asRecord(parseRpcJson(data));
  if (root?.ok !== true) {
    const raw = typeof root?.error === "string" ? root.error : "İşlem başarısız.";
    throw new Error(translateMessagingBackendError(raw));
  }
  return {
    status: typeof root.status === "string" ? root.status : "",
    careRequestId: typeof root.careRequestId === "string" ? root.careRequestId : undefined,
  };
}

export async function fetchCaregiverOfferingsForOwnerRpc(
  supabase: SupabaseClient,
  caregiverUserId: string,
): Promise<Record<string, unknown>> {
  const { data, error } = await supabase.rpc("get_caregiver_service_offerings_for_owner", {
    p_caregiver_user_id: caregiverUserId,
  });
  if (error) throw new Error(error.message);
  const root = asRecord(parseRpcJson(data));
  if (root?.ok !== true) {
    throw new Error(typeof root?.error === "string" ? root.error : "Hizmetler yüklenemedi.");
  }
  const off = root.offerings;
  if (off && typeof off === "object" && !Array.isArray(off)) return off as Record<string, unknown>;
  return {};
}
