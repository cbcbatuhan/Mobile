import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CareRequest,
  MessageThread,
  NotificationPrefs,
  OwnerSystemNotification,
  VetVisitSummaryItem,
} from "@/types/owner-panel";

export type OwnerDashboardBundle = {
  unreadMessageCount: number;
  messageThreads: MessageThread[];
  lastVetVisits: VetVisitSummaryItem[];
  careRequests: CareRequest[];
  notifications: OwnerSystemNotification[];
  notificationPrefs: NotificationPrefs;
  /** Sunucunun Premium algısı (subscriptions); istemci ile çelişirse UI yine oturum planına göre kilitler. */
  isPremium: boolean;
};

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function mapCareStatus(db: string): CareRequest["status"] {
  switch (db) {
    case "pending":
      return "beklemede";
    case "active":
      return "devam";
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

function parseThreads(raw: unknown): MessageThread[] {
  if (!Array.isArray(raw)) return [];
  const out: MessageThread[] = [];
  for (const row of raw) {
    const o = asRecord(row);
    if (!o) continue;
    const id = typeof o.id === "string" ? o.id : null;
    if (!id) continue;
    const role = o.participantRole === "bakici" ? "bakici" : "veteriner";
    const unread = typeof o.unreadCount === "number" ? o.unreadCount : Number(o.unreadCount) || 0;
    out.push({
      id,
      participantName: typeof o.participantName === "string" ? o.participantName : "Profesyonel",
      participantRole: role,
      lastMessagePreview: typeof o.lastMessagePreview === "string" ? o.lastMessagePreview : "",
      lastMessageAt: typeof o.lastMessageAt === "string" ? o.lastMessageAt : "",
      unreadCount: unread,
    });
  }
  return out;
}

function parseVisits(raw: unknown): VetVisitSummaryItem[] {
  if (!Array.isArray(raw)) return [];
  const out: VetVisitSummaryItem[] = [];
  for (const row of raw) {
    const o = asRecord(row);
    if (!o) continue;
    const id = typeof o.id === "string" ? o.id : null;
    if (!id) continue;
    out.push({
      id,
      petName: typeof o.petName === "string" ? o.petName : "",
      clinicName: typeof o.clinicName === "string" ? o.clinicName : "",
      date: typeof o.date === "string" ? o.date : "",
    });
  }
  return out;
}

function parseCare(raw: unknown): CareRequest[] {
  if (!Array.isArray(raw)) return [];
  const out: CareRequest[] = [];
  for (const row of raw) {
    const o = asRecord(row);
    if (!o) continue;
    const id = typeof o.id === "string" ? o.id : null;
    if (!id) continue;
    const st = typeof o.status === "string" ? o.status : "pending";
    out.push({
      id,
      title: typeof o.title === "string" ? o.title : "Bakım talebi",
      petName: typeof o.petName === "string" ? o.petName : "",
      status: mapCareStatus(st),
      detail: typeof o.detail === "string" ? o.detail : "",
      createdAt: typeof o.createdAt === "string" ? o.createdAt : "",
    });
  }
  return out;
}

function parseNotifications(raw: unknown): OwnerSystemNotification[] {
  if (!Array.isArray(raw)) return [];
  const out: OwnerSystemNotification[] = [];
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

function parsePrefs(raw: unknown): NotificationPrefs {
  const o = asRecord(raw);
  if (!o) return { email: true, inApp: true, marketing: false };
  return {
    email: Boolean(o.email),
    inApp: Boolean(o.inApp ?? o.in_app),
    marketing: Boolean(o.marketing),
  };
}

/**
 * Hayvan sahibi özet verisi (SECURITY DEFINER RPC; mesaj içeriği yalnız Premium abonelikte dolu gelir).
 */
export async function fetchOwnerDashboardBundle(supabase: SupabaseClient): Promise<OwnerDashboardBundle> {
  const { data, error } = await supabase.rpc("get_owner_dashboard_bundle");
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
  return {
    unreadMessageCount: typeof root.unreadMessageCount === "number" ? root.unreadMessageCount : 0,
    messageThreads: parseThreads(root.messageThreads),
    lastVetVisits: parseVisits(root.lastVetVisits),
    careRequests: parseCare(root.careRequests),
    notifications: parseNotifications(root.notifications),
    notificationPrefs: parsePrefs(root.notificationPrefs),
    isPremium: root.isPremium === true,
  };
}
