import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  VetDashboardIncomingMessage,
  VetDashboardRecentPatient,
  VetDashboardSystemNotice,
} from "@/types/vet-dashboard";
import type { VetStatsSummary } from "@/types/veterinarian-panel";

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
}

function parseRecentPatient(o: Record<string, unknown>): VetDashboardRecentPatient | null {
  const routePatientId = typeof o.routePatientId === "string" ? o.routePatientId : null;
  const clinicRecordId = typeof o.clinicRecordId === "string" ? o.clinicRecordId : null;
  if (!routePatientId || !clinicRecordId) return null;
  return {
    routePatientId,
    clinicRecordId,
    linkedPetId: o.linkedPetId == null || String(o.linkedPetId).trim() === "" ? null : String(o.linkedPetId),
    displayName: typeof o.displayName === "string" ? o.displayName : "",
    species: typeof o.species === "string" ? o.species : "",
    ownerDisplayName: typeof o.ownerDisplayName === "string" ? o.ownerDisplayName : "",
    createdAt: typeof o.createdAt === "string" ? o.createdAt : new Date().toISOString(),
    isCritical: Boolean(o.isCritical),
  };
}

function parseSystemNotice(o: Record<string, unknown>): VetDashboardSystemNotice | null {
  const id = typeof o.id === "string" ? o.id : null;
  if (!id) return null;
  const pr = typeof o.priority === "string" ? o.priority : "info";
  const priority = pr === "warning" || pr === "urgent" ? pr : "info";
  return {
    id,
    title: typeof o.title === "string" ? o.title : "",
    body: typeof o.body === "string" ? o.body : "",
    priority,
    publishedAt: typeof o.publishedAt === "string" ? o.publishedAt : "",
  };
}

function parseMessage(o: Record<string, unknown>): VetDashboardIncomingMessage | null {
  const threadId = typeof o.threadId === "string" ? o.threadId : null;
  if (!threadId) return null;
  const sentAt = typeof o.sentAt === "string" ? o.sentAt : "";
  return {
    threadId,
    senderName: typeof o.senderName === "string" ? o.senderName : "",
    preview: typeof o.preview === "string" ? o.preview : "",
    sentAt,
    petName: typeof o.petName === "string" ? o.petName : "",
  };
}

function parseSpeciesAgg(arr: unknown): { label: string; count: number }[] {
  if (!Array.isArray(arr)) return [];
  const out: { label: string; count: number }[] = [];
  for (const x of arr) {
    const o = asRecord(x);
    if (!o) continue;
    const label = typeof o.label === "string" ? o.label : "";
    const count = typeof o.count === "number" ? o.count : Number(o.count) || 0;
    if (label) out.push({ label, count });
  }
  return out;
}

export type VeterinarianDashboardBundle = {
  stats: VetStatsSummary;
  recentPatients: VetDashboardRecentPatient[];
  systemNotices: VetDashboardSystemNotice[];
  recentIncomingMessages: VetDashboardIncomingMessage[];
};

export async function fetchVeterinarianDashboardSummary(
  supabase: SupabaseClient,
): Promise<VeterinarianDashboardBundle> {
  const { data, error } = await supabase.rpc("get_veterinarian_dashboard_summary");
  if (error) throw new Error(error.message);

  let raw: unknown = data;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw) as unknown;
    } catch {
      raw = {};
    }
  }
  const root = asRecord(raw) ?? {};

  const num = (k: string) => {
    const v = root[k];
    return typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0;
  };

  const stats: VetStatsSummary = {
    todayPatientCount: num("todayAppointmentCount"),
    /** RPC `weekVaccinationDueCount`: İstanbul haftası (Pzt–Paz), `next_due_date` veya bu haftaki `application_date`. */
    weekVaccinationCount: num("weekVaccinationDueCount"),
    topConditions: parseSpeciesAgg(root.topSpecies),
    totalPatients: num("totalPatients"),
    linkedPatientCount: num("linkedPatientCount"),
    criticalPatientCount: num("criticalPatientCount"),
  };

  const rpRaw = root.recentPatients;
  const recentPatients: VetDashboardRecentPatient[] = [];
  if (Array.isArray(rpRaw)) {
    for (const x of rpRaw) {
      const o = asRecord(x);
      if (!o) continue;
      const p = parseRecentPatient(o);
      if (p) recentPatients.push(p);
    }
  }

  const snRaw = root.systemNotices;
  const systemNotices: VetDashboardSystemNotice[] = [];
  if (Array.isArray(snRaw)) {
    for (const x of snRaw) {
      const o = asRecord(x);
      if (!o) continue;
      const n = parseSystemNotice(o);
      if (n) systemNotices.push(n);
    }
  }

  const msgRaw = root.recentIncomingMessages;
  const recentIncomingMessages: VetDashboardIncomingMessage[] = [];
  if (Array.isArray(msgRaw)) {
    for (const x of msgRaw) {
      const o = asRecord(x);
      if (!o) continue;
      const m = parseMessage(o);
      if (m) recentIncomingMessages.push(m);
    }
  }

  return { stats, recentPatients, systemNotices, recentIncomingMessages };
}
