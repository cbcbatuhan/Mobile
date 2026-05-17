import type { SupabaseClient } from "@supabase/supabase-js";
import { formatDateTr, formatDateTimeTr } from "@/lib/format-tr";
import type {
  CaregiverCareRequestItem,
  CaregiverMessageThread,
  CaregiverReview,
  CaregiverVerificationAdminStatus,
} from "@/types/caregiver-panel";

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

export type CaregiverDashboardCounts = {
  carePending: number;
  careActive: number;
  careCompleted: number;
  careCancelled: number;
  careOpenPipeline: number;
  activeOwnerLinks: number;
  unreadMessages: number;
  reviewsPublished: number;
  reviewsLast30Days: number;
  unreadNotifications: number;
};

export const CAREGIVER_DASHBOARD_COUNTS_ZERO: CaregiverDashboardCounts = {
  carePending: 0,
  careActive: 0,
  careCompleted: 0,
  careCancelled: 0,
  careOpenPipeline: 0,
  activeOwnerLinks: 0,
  unreadMessages: 0,
  reviewsPublished: 0,
  reviewsLast30Days: 0,
  unreadNotifications: 0,
};

export type CaregiverSystemNotification = {
  id: string;
  kind: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

export type CaregiverDashboardBundle = {
  profileFirstName: string;
  profileLastName: string;
  animaBuddyId: string;
  verificationAdminStatus: CaregiverVerificationAdminStatus;
  counts: CaregiverDashboardCounts;
  ratingAvg: number;
  requests: CaregiverCareRequestItem[];
  messages: CaregiverMessageThread[];
  reviews: CaregiverReview[];
  notifications: CaregiverSystemNotification[];
};

function mapCareStatus(db: string): CaregiverCareRequestItem["status"] {
  switch (db) {
    case "pending":
      return "beklemede";
    case "active":
      return "aktif";
    case "completed":
      return "tamamlandi";
    case "not_completed":
      return "tamamlanmadi";
    case "cancelled":
      return "iptal";
    default:
      return "beklemede";
  }
}

function mapVerificationStatus(raw: string): CaregiverVerificationAdminStatus {
  switch (raw) {
    case "pending_review":
    case "approved":
    case "rejected":
    case "none":
      return raw;
    default:
      return "none";
  }
}

function scheduledLabelFromIso(createdAt: string): string {
  const datePart = createdAt.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return formatDateTr(datePart);
  return formatDateTimeTr(createdAt);
}

function parseCareRequests(raw: unknown): CaregiverCareRequestItem[] {
  if (!Array.isArray(raw)) return [];
  const out: CaregiverCareRequestItem[] = [];
  for (const row of raw) {
    const o = asRecord(row);
    if (!o) continue;
    const id = typeof o.id === "string" ? o.id : null;
    if (!id) continue;
    const st = typeof o.status === "string" ? o.status : "pending";
    const createdAt = typeof o.createdAt === "string" ? o.createdAt : "";
    const detail = typeof o.detail === "string" ? o.detail : "";
    const title = typeof o.title === "string" ? o.title : "";
    const districtRaw = typeof o.district === "string" ? o.district.trim() : "";
    out.push({
      id,
      ownerName: typeof o.ownerName === "string" ? o.ownerName : "Hayvan sahibi",
      petName: typeof o.petName === "string" ? o.petName : "",
      district: districtRaw || "—",
      status: mapCareStatus(st),
      scheduledLabel: createdAt ? scheduledLabelFromIso(createdAt) : "—",
      summary: detail.trim() || title || "Bakım talebi",
    });
  }
  return out;
}

function parseMessageThreads(raw: unknown): CaregiverMessageThread[] {
  if (!Array.isArray(raw)) return [];
  const out: CaregiverMessageThread[] = [];
  for (const row of raw) {
    const o = asRecord(row);
    if (!o) continue;
    const id = typeof o.id === "string" ? o.id : null;
    if (!id) continue;
    const unread = typeof o.unread === "number" ? o.unread : Number(o.unread) || 0;
    out.push({
      id,
      ownerName: typeof o.ownerName === "string" ? o.ownerName : "Hayvan sahibi",
      lastPreview: typeof o.lastPreview === "string" ? o.lastPreview : "",
      lastAt: typeof o.lastAt === "string" ? o.lastAt : "",
      unread,
    });
  }
  return out;
}

function parseReviews(raw: unknown): CaregiverReview[] {
  if (!Array.isArray(raw)) return [];
  const out: CaregiverReview[] = [];
  for (const row of raw) {
    const o = asRecord(row);
    if (!o) continue;
    const id = typeof o.id === "string" ? o.id : null;
    if (!id) continue;
    const replyRaw = o.caregiverReply;
    const reply =
      typeof replyRaw === "string" && replyRaw.trim().length > 0 ? replyRaw.trim() : null;
    const serviceKind = typeof o.serviceKind === "string" ? o.serviceKind : "";
    const careRequestId = typeof o.careRequestId === "string" ? o.careRequestId : "";
    const feedbackShort =
      typeof o.feedbackShort === "string" && o.feedbackShort.trim().length > 0
        ? o.feedbackShort.trim()
        : "";
    out.push({
      id,
      authorName: typeof o.authorName === "string" ? o.authorName : "Değerlendiren",
      rating: typeof o.rating === "number" ? o.rating : Number(o.rating) || 0,
      date: typeof o.date === "string" ? o.date : "",
      comment: typeof o.comment === "string" ? o.comment : "",
      caregiverReply: reply,
      serviceKind,
      careRequestId,
      feedbackShort,
    });
  }
  return out;
}

function parseNotifications(raw: unknown): CaregiverSystemNotification[] {
  if (!Array.isArray(raw)) return [];
  const out: CaregiverSystemNotification[] = [];
  for (const row of raw) {
    const o = asRecord(row);
    if (!o) continue;
    const id = typeof o.id === "string" ? o.id : null;
    if (!id) continue;
    const readRaw = o.readAt;
    const readAt = typeof readRaw === "string" ? readRaw : readRaw === null ? null : null;
    out.push({
      id,
      kind: typeof o.kind === "string" ? o.kind : "",
      title: typeof o.title === "string" ? o.title : "",
      body: typeof o.body === "string" ? o.body : "",
      readAt,
      createdAt: typeof o.createdAt === "string" ? o.createdAt : "",
    });
  }
  return out;
}

function parseCounts(raw: unknown): CaregiverDashboardCounts {
  const o = asRecord(raw);
  const n = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
  if (!o) {
    return {
      carePending: 0,
      careActive: 0,
      careCompleted: 0,
      careCancelled: 0,
      careOpenPipeline: 0,
      activeOwnerLinks: 0,
      unreadMessages: 0,
      reviewsPublished: 0,
      reviewsLast30Days: 0,
      unreadNotifications: 0,
    };
  }
  return {
    carePending: n(o.carePending),
    careActive: n(o.careActive),
    careCompleted: n(o.careCompleted),
    careCancelled: n(o.careCancelled),
    careOpenPipeline: n(o.careOpenPipeline),
    activeOwnerLinks: n(o.activeOwnerLinks),
    unreadMessages: n(o.unreadMessages),
    reviewsPublished: n(o.reviewsPublished),
    reviewsLast30Days: n(o.reviewsLast30Days),
    unreadNotifications: n(o.unreadNotifications),
  };
}

/**
 * Bakıcı özet verisi (`get_caregiver_dashboard_bundle` SECURITY DEFINER RPC).
 */
export async function fetchCaregiverDashboardBundle(supabase: SupabaseClient): Promise<CaregiverDashboardBundle> {
  const { data, error } = await supabase.rpc("get_caregiver_dashboard_bundle");
  if (error) throw new Error(error.message);
  let parsed: unknown = data;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      throw new Error("Özet verisi okunamadı.");
    }
  }
  const root = asRecord(parsed) ?? {};
  if (root.ok === false) {
    const err = typeof root.error === "string" ? root.error : "Özet yüklenemedi.";
    throw new Error(err);
  }
  const vStatus = typeof root.verificationAdminStatus === "string" ? root.verificationAdminStatus : "none";
  return {
    profileFirstName: typeof root.profileFirstName === "string" ? root.profileFirstName : "Bakıcı",
    profileLastName: typeof root.profileLastName === "string" ? root.profileLastName : "",
    animaBuddyId: typeof root.animaBuddyId === "string" ? root.animaBuddyId : "",
    verificationAdminStatus: mapVerificationStatus(vStatus),
    counts: parseCounts(root.counts),
    ratingAvg: typeof root.ratingAvg === "number" ? root.ratingAvg : Number(root.ratingAvg) || 0,
    requests: parseCareRequests(root.careRequests),
    messages: parseMessageThreads(root.messageThreads),
    reviews: parseReviews(root.reviews),
    notifications: parseNotifications(root.notifications),
  };
}
