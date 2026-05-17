import type { SupabaseClient } from "@supabase/supabase-js";

export type CarePipelineRow = {
  rowKind: "proposal" | "care_request";
  id: string;
  proposalId: string | null;
  careRequestId: string | null;
  ownerName: string;
  caregiverName: string | null;
  petName: string;
  district: string;
  serviceKind: string | null;
  durationHours: number | null;
  priceTrySnapshot: string | null;
  proposedStartAt: string | null;
  proposalStatus: string | null;
  careRequestStatus: string | null;
  pipelineStatus: string;
  threadId: string | null;
  title: string;
  detail: string;
  createdAt: string;
  updatedAt: string;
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

function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim()) {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function strNull(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "string") return v;
  return null;
}

export function parseCarePipelineRows(raw: unknown): CarePipelineRow[] {
  if (!Array.isArray(raw)) return [];
  const out: CarePipelineRow[] = [];
  for (const row of raw) {
    const o = asRecord(row);
    if (!o) continue;
    const id = str(o.id);
    if (!id) continue;
    const rk = o.rowKind === "care_request" ? "care_request" : "proposal";
    out.push({
      rowKind: rk,
      id,
      proposalId: strNull(o.proposalId),
      careRequestId: strNull(o.careRequestId),
      ownerName: str(o.ownerName) || "Hayvan sahibi",
      caregiverName: strNull(o.caregiverName),
      petName: str(o.petName) || "—",
      district: str(o.district),
      serviceKind: strNull(o.serviceKind),
      durationHours: num(o.durationHours),
      priceTrySnapshot: strNull(o.priceTrySnapshot),
      proposedStartAt: strNull(o.proposedStartAt),
      proposalStatus: strNull(o.proposalStatus),
      careRequestStatus: strNull(o.careRequestStatus),
      pipelineStatus: str(o.pipelineStatus) || "pending_proposal",
      threadId: strNull(o.threadId),
      title: str(o.title) || "Bakım talebi",
      detail: str(o.detail),
      createdAt: str(o.createdAt),
      updatedAt: str(o.updatedAt),
    });
  }
  return out;
}

/** Bakıcı paneli “Bakım talepleri” ve mesaj akışı için. */
export async function fetchCarePipelineForCaregiver(supabase: SupabaseClient): Promise<CarePipelineRow[]> {
  const { data, error } = await supabase.rpc("list_care_pipeline_for_caregiver");
  if (error) throw new Error(error.message);
  return parseCarePipelineRows(parseRpcJson(data));
}

/** Hayvan sahibi paneli “Bakım talepleri” için. */
export async function fetchCarePipelineForOwner(supabase: SupabaseClient): Promise<CarePipelineRow[]> {
  const { data, error } = await supabase.rpc("list_care_pipeline_for_owner");
  if (error) throw new Error(error.message);
  return parseCarePipelineRows(parseRpcJson(data));
}

/** Sahip: onaylı care_request için Tamamlandı (true) veya Tamamlanmadı (false). */
export async function ownerSetCareRequestOutcomeRpc(
  supabase: SupabaseClient,
  careRequestId: string,
  completed: boolean,
): Promise<void> {
  const { data, error } = await supabase.rpc("owner_set_care_request_outcome", {
    p_care_request_id: careRequestId,
    p_completed: completed,
  });
  if (error) throw new Error(error.message);
  const root = asRecord(parseRpcJson(data));
  if (root?.ok !== true) {
    const code = typeof root?.error === "string" ? root.error : "unknown";
    const msg =
      code === "owner_only"
        ? "Bu işlemi yalnızca talep sahibi yapabilir."
        : code === "invalid_status"
          ? "Bu talep için sonuç işaretlenemez (durum uygun değil)."
          : code === "not_found"
            ? "Talep bulunamadı."
            : code === "not_authenticated"
              ? "Oturum gerekli."
              : "İşlem yapılamadı.";
    throw new Error(msg);
  }
}

export function pipelineStatusLabelTr(pipelineStatus: string): string {
  switch (pipelineStatus) {
    case "pending_proposal":
      return "Beklemede";
    case "rejected_proposal":
      return "Reddedildi";
    case "withdrawn_proposal":
      return "Geri çekildi";
    case "pending":
      return "Beklemede";
    case "active":
      return "Devam ediyor";
    case "completed":
      return "Tamamlandı";
    case "not_completed":
      return "Tamamlanmadı";
    case "cancelled":
      return "İptal";
    default:
      return pipelineStatus || "—";
  }
}

/** Sahip panelinde sonuç bildirimi: bakıcı onayı sonrası care_request pending/active. */
export function canOwnerDeclareCareOutcome(row: CarePipelineRow): boolean {
  if (!row.careRequestId) return false;
  const st = row.careRequestStatus ?? "";
  return st === "pending" || st === "active";
}
