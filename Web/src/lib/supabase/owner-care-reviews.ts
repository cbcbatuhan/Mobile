import type { SupabaseClient } from "@supabase/supabase-js";

export type OwnerPendingCareReview = {
  careRequestId: string;
  caregiverName: string;
  serviceKind: string;
  completedAt: string;
};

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

/** Tamamlanmış ve henüz değerlendirilmemiş bakım talepleri (sahip). */
export async function listOwnerCareReviewsPending(
  supabase: SupabaseClient,
): Promise<OwnerPendingCareReview[]> {
  const { data, error } = await supabase.rpc("list_owner_care_reviews_pending");
  if (error) throw new Error(error.message);
  const root = asRecord(parseRpcJson(data));
  if (!root || root.ok !== true) {
    const err = typeof root?.error === "string" ? root.error : "Liste alınamadı.";
    throw new Error(err);
  }
  const items = root.items;
  if (!Array.isArray(items)) return [];
  const out: OwnerPendingCareReview[] = [];
  for (const row of items) {
    const o = asRecord(row);
    if (!o) continue;
    const careRequestId = typeof o.careRequestId === "string" ? o.careRequestId : "";
    if (!careRequestId) continue;
    out.push({
      careRequestId,
      caregiverName: typeof o.caregiverName === "string" ? o.caregiverName : "Bakıcı",
      serviceKind: typeof o.serviceKind === "string" ? o.serviceKind : "",
      completedAt: typeof o.completedAt === "string" ? o.completedAt : "",
    });
  }
  return out;
}

export type OwnerSubmitCareReviewInput = {
  careRequestId: string;
  rating: number;
  comment: string;
  feedbackShort?: string;
};

/** Sahip: tamamlanmış talep için bakıcıya tek seferlik değerlendirme. */
export async function ownerSubmitCaregiverReviewForCareRequest(
  supabase: SupabaseClient,
  input: OwnerSubmitCareReviewInput,
): Promise<void> {
  const { data, error } = await supabase.rpc("owner_submit_caregiver_review_for_care_request", {
    p_care_request_id: input.careRequestId,
    p_rating: input.rating,
    p_comment: input.comment.trim(),
    p_feedback_short: (input.feedbackShort ?? "").trim(),
  });
  if (error) throw new Error(error.message);
  const root = asRecord(parseRpcJson(data));
  if (root?.ok !== true) {
    const code = typeof root?.error === "string" ? root.error : "unknown";
    const msg =
      code === "owner_only"
        ? "Bu işlemi yalnızca talep sahibi yapabilir."
        : code === "care_request_not_completed"
          ? "Değerlendirme yalnızca tamamlanmış hizmetler için yapılabilir."
          : code === "invalid_rating"
            ? "Lütfen 1–5 arası bir puan seçin."
            : code === "invalid_comment"
              ? "Yorum metni zorunludur."
              : code === "feedback_too_long"
                ? "Kısa geri bildirim en fazla 500 karakter olabilir."
                : code === "already_reviewed"
                  ? "Bu talep için zaten değerlendirme gönderdiniz."
                  : code === "not_found"
                    ? "Talep bulunamadı."
                    : code === "not_authenticated"
                      ? "Oturum gerekli."
                      : "Değerlendirme kaydedilemedi.";
    throw new Error(msg);
  }
}
