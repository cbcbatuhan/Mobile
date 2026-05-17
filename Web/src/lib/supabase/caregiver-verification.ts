import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CaregiverVerificationAdminStatus,
  CaregiverVerificationDocType,
  CaregiverVerificationDocument,
  CaregiverVerificationDocumentStatus,
  CaregiverVerificationFlow,
  CaregiverVerificationFlowState,
  CaregiverVerificationState,
  CaregiverVerificationSubmission,
} from "@/types/caregiver-panel";
import { EMPTY_CAREGIVER_VERIFICATION_STATE } from "@/types/caregiver-panel";
import {
  removeCaregiverVerificationFiles,
  uploadCaregiverVerificationFile,
  type CaregiverVerificationUploadDescriptor,
} from "./caregiver-verification-storage";

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function strOrNull(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "string") {
    const t = v.trim();
    return t.length > 0 ? t : null;
  }
  return null;
}

function numOrNull(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim()) {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function mapStatus(raw: unknown): CaregiverVerificationDocumentStatus {
  const s = str(raw);
  if (s === "approved" || s === "rejected" || s === "pending_review" || s === "not_submitted") return s;
  return "pending_review";
}

function mapRoleStatus(raw: unknown): CaregiverVerificationAdminStatus {
  const s = str(raw);
  if (s === "approved" || s === "rejected" || s === "pending_review" || s === "none") return s;
  return "none";
}

function mapDoc(raw: unknown): CaregiverVerificationDocument | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r.id);
  if (!id) return null;
  return {
    id,
    docType: str(r.docType) || "unknown",
    storagePath: str(r.storagePath),
    fileName: str(r.fileName) || str(r.storagePath).split("/").pop() || "belge",
    contentType: str(r.contentType) || "application/octet-stream",
    sizeBytes: numOrNull(r.sizeBytes),
    createdAt: str(r.createdAt),
  };
}

function mapSubmission(raw: unknown): CaregiverVerificationSubmission | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r.id);
  if (!id) return null;
  const flow = str(r.flow);
  if (flow !== "safe" && flow !== "professional") return null;
  return {
    id,
    flow,
    status: mapStatus(r.status),
    rejectReason: strOrNull(r.rejectReason ?? r.reject_reason),
    isActive: r.isActive === true || r.is_active === true,
    submittedAt: str(r.submittedAt ?? r.submitted_at),
    reviewedAt: strOrNull(r.reviewedAt ?? r.reviewed_at),
    archivedAt: strOrNull(r.archivedAt ?? r.archived_at),
    createdAt: str(r.createdAt ?? r.created_at),
    updatedAt: str(r.updatedAt ?? r.updated_at),
    documents: asArray(r.documents)
      .map(mapDoc)
      .filter((d): d is CaregiverVerificationDocument => d !== null),
  };
}

function mapFlow(raw: unknown): CaregiverVerificationFlowState {
  const r = asRecord(raw);
  if (!r) return { active: null, history: [] };
  return {
    active: mapSubmission(r.active),
    history: asArray(r.history)
      .map(mapSubmission)
      .filter((s): s is CaregiverVerificationSubmission => s !== null),
  };
}

/** RPC `get_caregiver_verification_state` çıktısını uygulama tipine çevirir. */
export function parseCaregiverVerificationState(raw: unknown): CaregiverVerificationState {
  const r = asRecord(raw);
  if (!r) return EMPTY_CAREGIVER_VERIFICATION_STATE;
  const role = asRecord(r.role) ?? {};
  return {
    role: {
      safeStatus: mapRoleStatus(role.safeStatus ?? role.safe_status),
      safeRejectReason: strOrNull(role.safeRejectReason ?? role.safe_reject_reason),
      professionalStatus: mapRoleStatus(role.professionalStatus ?? role.professional_status),
      professionalRejectReason: strOrNull(
        role.professionalRejectReason ?? role.professional_reject_reason,
      ),
    },
    safe: mapFlow(r.safe),
    professional: mapFlow(r.professional),
  };
}

export async function fetchCaregiverVerificationState(
  supabase: SupabaseClient,
): Promise<CaregiverVerificationState> {
  const { data, error } = await supabase.rpc("get_caregiver_verification_state");
  if (error) throw new Error(error.message);
  return parseCaregiverVerificationState(data);
}

export type CaregiverVerificationSubmitFiles = {
  safe?: {
    identity: File | null;
    background_check: File | null;
    selfie: File | null;
  };
  professional?: {
    certificate: File | null;
  };
};

export type CaregiverVerificationProgress = {
  docType: CaregiverVerificationDocType;
  status: "queued" | "uploading" | "uploaded" | "failed";
  percent: number;
  error?: string;
};

/**
 * Tek bir akışı (safe veya professional) gönderir:
 * 1. Tüm dosyaları storage'a yükler
 * 2. `submit_caregiver_verification` RPC'sini çağırır (atomik)
 * 3. Hata olursa yüklenen yarım dosyaları siler
 */
export async function submitCaregiverVerificationFlow(
  supabase: SupabaseClient,
  params: {
    userId: string;
    flow: CaregiverVerificationFlow;
    files: { docType: CaregiverVerificationDocType; file: File }[];
  },
  hooks?: {
    onProgress?: (progress: CaregiverVerificationProgress) => void;
  },
): Promise<{ submissionId: string }> {
  const uploaded: CaregiverVerificationUploadDescriptor[] = [];
  try {
    for (const { docType, file } of params.files) {
      hooks?.onProgress?.({ docType, status: "uploading", percent: 0 });
      try {
        const descriptor = await uploadCaregiverVerificationFile(
          supabase,
          { userId: params.userId, flow: params.flow, docType, file },
          { onProgress: (p) => hooks?.onProgress?.({ docType, status: "uploading", percent: p }) },
        );
        uploaded.push(descriptor);
        hooks?.onProgress?.({ docType, status: "uploaded", percent: 100 });
      } catch (e) {
        const message = e instanceof Error ? e.message : "Yükleme başarısız";
        hooks?.onProgress?.({ docType, status: "failed", percent: 0, error: message });
        throw new Error(`${docType}: ${message}`);
      }
    }

    const { data, error } = await supabase.rpc("submit_caregiver_verification", {
      p_flow: params.flow,
      p_documents: uploaded.map((d) => ({
        docType: d.docType,
        storagePath: d.storagePath,
        fileName: d.fileName,
        contentType: d.contentType,
        sizeBytes: d.sizeBytes,
      })),
    });

    if (error) throw new Error(error.message);
    const r = asRecord(data) ?? {};
    const submissionId = str(r.submissionId ?? r.submission_id);
    return { submissionId };
  } catch (e) {
    // RPC başarısız olduysa storage'daki yarım dosyaları temizle (en iyi çaba).
    if (uploaded.length > 0) {
      try {
        await removeCaregiverVerificationFiles(
          supabase,
          uploaded.map((u) => u.storagePath),
        );
      } catch {
        // sessiz geç
      }
    }
    throw e;
  }
}

/** Belirli bir submission belgesi için signed URL çek (bakıcı kendisi indirir/görüntüler). */
export async function createCaregiverVerificationDocumentSignedUrl(
  supabase: SupabaseClient,
  storagePath: string,
  mode: "view" | "download" = "view",
  fileName?: string,
): Promise<string> {
  const { data, error } = await supabase.storage
    .from("caregiver-profile-docs")
    .createSignedUrl(
      storagePath,
      300,
      mode === "download" && fileName ? { download: fileName } : undefined,
    );
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || "Belge bağlantısı oluşturulamadı");
  }
  return data.signedUrl;
}

