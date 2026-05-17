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

/** Bekleyen bakıcı (care_request) değerlendirmesi — `list_owner_evaluations_dashboard`. */
export type OwnerPendingCareEvaluation = {
  careRequestId: string;
  caregiverName: string;
  serviceKind: string;
  petName: string;
  completedAt: string;
};

/** Bekleyen veteriner randevusu değerlendirmesi. */
export type OwnerPendingVetEvaluation = {
  appointmentId: string;
  vetName: string;
  serviceContext: string;
  petName: string;
  completedAt: string;
};

/** Sahibin gönderdiği yayınlanmış hizmet yorumları (`reviews`). */
export type OwnerSubmittedServiceReviewRow = {
  reviewId: string;
  targetKind: "caregiver" | "veterinarian";
  targetLabel: string;
  serviceContext: string;
  petName: string;
  rating: number;
  comment: string;
  feedbackShort: string;
  submittedAt: string;
};

export type OwnerEvaluationsDashboard = {
  pendingCare: OwnerPendingCareEvaluation[];
  pendingVet: OwnerPendingVetEvaluation[];
  submitted: OwnerSubmittedServiceReviewRow[];
};

function parsePendingCare(raw: unknown): OwnerPendingCareEvaluation[] {
  if (!Array.isArray(raw)) return [];
  const out: OwnerPendingCareEvaluation[] = [];
  for (const row of raw) {
    const o = asRecord(row);
    if (!o) continue;
    const careRequestId = typeof o.careRequestId === "string" ? o.careRequestId : "";
    if (!careRequestId) continue;
    out.push({
      careRequestId,
      caregiverName: typeof o.caregiverName === "string" ? o.caregiverName : "Bakıcı",
      serviceKind: typeof o.serviceKind === "string" ? o.serviceKind : "",
      petName: typeof o.petName === "string" ? o.petName : "",
      completedAt: typeof o.completedAt === "string" ? o.completedAt : "",
    });
  }
  return out;
}

function parsePendingVet(raw: unknown): OwnerPendingVetEvaluation[] {
  if (!Array.isArray(raw)) return [];
  const out: OwnerPendingVetEvaluation[] = [];
  for (const row of raw) {
    const o = asRecord(row);
    if (!o) continue;
    const appointmentId = typeof o.appointmentId === "string" ? o.appointmentId : "";
    if (!appointmentId) continue;
    out.push({
      appointmentId,
      vetName: typeof o.vetName === "string" ? o.vetName : "Veteriner",
      serviceContext: typeof o.serviceContext === "string" ? o.serviceContext : "",
      petName: typeof o.petName === "string" ? o.petName : "",
      completedAt: typeof o.completedAt === "string" ? o.completedAt : "",
    });
  }
  return out;
}

function parseSubmitted(raw: unknown): OwnerSubmittedServiceReviewRow[] {
  if (!Array.isArray(raw)) return [];
  const out: OwnerSubmittedServiceReviewRow[] = [];
  for (const row of raw) {
    const o = asRecord(row);
    if (!o) continue;
    const reviewId = typeof o.reviewId === "string" ? o.reviewId : "";
    if (!reviewId) continue;
    const tk = o.targetKind === "veterinarian" ? "veterinarian" : "caregiver";
    out.push({
      reviewId,
      targetKind: tk,
      targetLabel: typeof o.targetLabel === "string" ? o.targetLabel : "",
      serviceContext: typeof o.serviceContext === "string" ? o.serviceContext : "",
      petName: typeof o.petName === "string" ? o.petName : "",
      rating: typeof o.rating === "number" ? o.rating : Number(o.rating) || 0,
      comment: typeof o.comment === "string" ? o.comment : "",
      feedbackShort: typeof o.feedbackShort === "string" ? o.feedbackShort : "",
      submittedAt: typeof o.submittedAt === "string" ? o.submittedAt : "",
    });
  }
  return out;
}

export async function fetchOwnerEvaluationsDashboard(
  supabase: SupabaseClient,
): Promise<OwnerEvaluationsDashboard> {
  const { data, error } = await supabase.rpc("list_owner_evaluations_dashboard");
  if (error) throw new Error(error.message);
  const root = asRecord(parseRpcJson(data));
  if (!root || root.ok !== true) {
    const err = typeof root?.error === "string" ? root.error : "Değerlendirmeler yüklenemedi.";
    throw new Error(err);
  }
  return {
    pendingCare: parsePendingCare(root.pendingCare),
    pendingVet: parsePendingVet(root.pendingVet),
    submitted: parseSubmitted(root.submitted),
  };
}

export async function ownerSubmitVeterinarianReviewForAppointment(
  supabase: SupabaseClient,
  input: {
    appointmentId: string;
    rating: number;
    comment: string;
    feedbackShort?: string;
  },
): Promise<void> {
  const { data, error } = await supabase.rpc("owner_submit_veterinarian_review_for_appointment", {
    p_appointment_id: input.appointmentId,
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
        ? "Bu işlemi yalnızca randevu sahibi yapabilir."
        : code === "appointment_not_reviewable"
          ? "Yalnızca onaylanmış randevular değerlendirilebilir."
          : code === "appointment_not_finished"
            ? "Randevu süresi henüz bitmediği için değerlendirme yapılamaz."
            : code === "invalid_rating"
              ? "Lütfen 1–5 arası bir puan seçin."
              : code === "invalid_comment"
                ? "Yorum metni zorunludur."
                : code === "feedback_too_long"
                  ? "Kısa geri bildirim en fazla 500 karakter olabilir."
                  : code === "already_reviewed"
                    ? "Bu randevu için zaten değerlendirme gönderdiniz."
                    : code === "not_found"
                      ? "Randevu bulunamadı."
                      : code === "not_authenticated"
                        ? "Oturum gerekli."
                        : "Değerlendirme kaydedilemedi.";
    throw new Error(msg);
  }
}
