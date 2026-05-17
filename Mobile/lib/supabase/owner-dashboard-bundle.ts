import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CareRequest,
  MessageThread,
  OwnerDashboardBundle,
  OwnerPetBrief,
  OwnerSystemNotification,
  VetVisitSummaryItem,
} from "@/types/owner-panel";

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

export async function fetchOwnerDashboardBundle(
  supabase: SupabaseClient
): Promise<OwnerDashboardBundle> {
  const { data, error } = await supabase.rpc("get_owner_dashboard_bundle");
  if (error) throw new Error(error.message);

  let parsed: unknown = data;
  if (typeof parsed === "string") {
    parsed = JSON.parse(parsed) as unknown;
  }
  const root = asRecord(parsed) ?? {};
  if (root.ok === false) {
    throw new Error(typeof root.error === "string" ? root.error : "Özet yüklenemedi.");
  }

  const threads: MessageThread[] = [];
  if (Array.isArray(root.messageThreads)) {
    for (const row of root.messageThreads) {
      const o = asRecord(row);
      if (!o || typeof o.id !== "string") continue;
      threads.push({
        id: o.id,
        participantName: typeof o.participantName === "string" ? o.participantName : "Profesyonel",
        participantRole: o.participantRole === "bakici" ? "bakici" : "veteriner",
        lastMessagePreview: typeof o.lastMessagePreview === "string" ? o.lastMessagePreview : "",
        lastMessageAt: typeof o.lastMessageAt === "string" ? o.lastMessageAt : "",
        unreadCount: Number(o.unreadCount) || 0,
      });
    }
  }

  const visits: VetVisitSummaryItem[] = [];
  if (Array.isArray(root.lastVetVisits)) {
    for (const row of root.lastVetVisits) {
      const o = asRecord(row);
      if (!o || typeof o.id !== "string") continue;
      visits.push({
        id: o.id,
        petName: typeof o.petName === "string" ? o.petName : "",
        clinicName: typeof o.clinicName === "string" ? o.clinicName : "",
        date: typeof o.date === "string" ? o.date : "",
      });
    }
  }

  const care: CareRequest[] = [];
  if (Array.isArray(root.careRequests)) {
    for (const row of root.careRequests) {
      const o = asRecord(row);
      if (!o || typeof o.id !== "string") continue;
      care.push({
        id: o.id,
        title: typeof o.title === "string" ? o.title : "Bakım talebi",
        petName: typeof o.petName === "string" ? o.petName : "",
        status: mapCareStatus(typeof o.status === "string" ? o.status : "pending"),
        detail: typeof o.detail === "string" ? o.detail : "",
        createdAt: typeof o.createdAt === "string" ? o.createdAt : "",
      });
    }
  }

  const notifications: OwnerSystemNotification[] = [];
  if (Array.isArray(root.notifications)) {
    for (const row of root.notifications) {
      const o = asRecord(row);
      if (!o || typeof o.id !== "string") continue;
      notifications.push({
        id: o.id,
        kind: typeof o.kind === "string" ? o.kind : "",
        title: typeof o.title === "string" ? o.title : "",
        body: typeof o.body === "string" ? o.body : "",
        readAt: typeof o.readAt === "string" ? o.readAt : null,
        createdAt: typeof o.createdAt === "string" ? o.createdAt : "",
      });
    }
  }

  return {
    unreadMessageCount: typeof root.unreadMessageCount === "number" ? root.unreadMessageCount : 0,
    messageThreads: threads,
    lastVetVisits: visits,
    careRequests: care,
    notifications,
    isPremium: root.isPremium === true,
  };
}

export async function fetchOwnerPetsBrief(supabase: SupabaseClient): Promise<OwnerPetBrief[]> {
  const { data, error } = await supabase
    .from("pets")
    .select("id, name, species, breed, photo_url")
    .order("sort_order", { ascending: true });

  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    species: (row.species as string) ?? "",
    breed: (row.breed as string) ?? "",
    photoUrl: (row.photo_url as string | null) ?? null,
  }));
}
