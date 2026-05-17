import type { ConsolePagedResult, ConsoleReviewRow } from "@/types/console";
import { asArray, asRecord, num, str, strOrNull, throwIfError, type SC } from "./shared";

function mapRow(raw: unknown): ConsoleReviewRow | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r, "id");
  if (!id) return null;
  const mod = str(r, "moderation_status");
  const moderationStatus: ConsoleReviewRow["moderationStatus"] =
    mod === "hidden" || mod === "pending_review" ? mod : "published";
  return {
    id,
    rating: num(r, "rating"),
    comment: str(r, "comment"),
    moderationStatus,
    submittedAt: str(r, "submitted_at"),
    hiddenAt: strOrNull(r, "hidden_at"),
    hiddenReason: strOrNull(r, "hidden_reason"),
    openComplaints: num(r, "open_complaints"),
    reviewerUserId: str(r, "reviewer_user_id"),
    reviewerDisplayName: strOrNull(r, "reviewer_display_name"),
    reviewerEmail: strOrNull(r, "reviewer_email"),
    targetUserId: str(r, "target_user_id"),
    targetDisplayName: strOrNull(r, "target_display_name"),
    targetEmail: strOrNull(r, "target_email"),
  };
}

export async function fetchConsoleFlaggedReviews(
  supabase: SC,
  filters: { status?: string; limit?: number; offset?: number } = {},
): Promise<ConsolePagedResult<ConsoleReviewRow>> {
  const res = await supabase.rpc("console_list_flagged_reviews", {
    p_status: filters.status && filters.status !== "all" ? filters.status : "flagged",
    p_limit: filters.limit ?? 50,
    p_offset: filters.offset ?? 0,
  });
  const data = throwIfError(res);
  const r = asRecord(data) ?? {};
  return {
    total: num(r, "total"),
    rows: asArray(r.rows).map(mapRow).filter((x): x is ConsoleReviewRow => x !== null),
  };
}

export async function consoleSetReviewVisibility(
  supabase: SC,
  reviewId: string,
  status: ConsoleReviewRow["moderationStatus"],
  reason?: string,
): Promise<void> {
  const { error } = await supabase.rpc("console_set_review_visibility", {
    p_review_id: reviewId,
    p_status: status,
    p_reason: reason ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function consoleDeleteReview(supabase: SC, reviewId: string): Promise<void> {
  const { error } = await supabase.rpc("console_delete_review", { p_review_id: reviewId });
  if (error) throw new Error(error.message);
}
