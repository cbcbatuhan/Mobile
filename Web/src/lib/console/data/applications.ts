import type {
  ConsoleApplicationDocument,
  ConsoleCaregiverApplication,
  ConsoleCaregiverFlow,
  ConsoleCaregiverFlowState,
  ConsoleCaregiverSubmission,
  ConsoleCaregiverSubmissionStatus,
  ConsoleDocumentScope,
  ConsolePagedResult,
  ConsoleVetApplication,
} from "@/types/console";
import { asArray, asRecord, num, str, strOrNull, throwIfError, type SC } from "./shared";

const VALID_SCOPES: ConsoleDocumentScope[] = [
  "vet_document",
  "caregiver_document",
  "caregiver_submission_doc",
  "caregiver_certificate",
];

function asScope(value: string, fallback: ConsoleDocumentScope): ConsoleDocumentScope {
  return (VALID_SCOPES as string[]).includes(value) ? (value as ConsoleDocumentScope) : fallback;
}

function deriveFileName(storagePath: string, explicit: string | null): string {
  if (explicit) return explicit;
  if (!storagePath) return "belge";
  const segments = storagePath.split("/");
  return segments[segments.length - 1] || "belge";
}

function asNumberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function mapDoc(raw: unknown, defaultScope: ConsoleDocumentScope): ConsoleApplicationDocument | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r, "id");
  if (!id) return null;
  const status = str(r, "status");
  const storagePath = str(r, "storagePath");
  const fileName = deriveFileName(storagePath, strOrNull(r, "fileName"));
  const submissionId = strOrNull(r, "submissionId");
  return {
    id,
    scope: asScope(str(r, "scope"), defaultScope),
    docType: str(r, "docType") || defaultScope,
    storagePath,
    fileName,
    contentType: str(r, "contentType") || "application/pdf",
    status:
      status === "not_submitted" || status === "pending_review" || status === "approved" || status === "rejected"
        ? status
        : "pending_review",
    createdAt: str(r, "createdAt"),
    ...(submissionId ? { submissionId } : {}),
    sizeBytes: asNumberOrNull(r.sizeBytes),
  };
}

function mapSubmissionStatus(value: string): ConsoleCaregiverSubmissionStatus {
  if (value === "approved" || value === "rejected" || value === "pending_review" || value === "not_submitted") {
    return value;
  }
  return "pending_review";
}

function mapRoleStatus(value: string): ConsoleCaregiverFlowState["roleStatus"] {
  if (value === "approved" || value === "rejected" || value === "pending_review" || value === "none") {
    return value;
  }
  return "none";
}

function mapCaregiverSubmission(raw: unknown, flow: ConsoleCaregiverFlow): ConsoleCaregiverSubmission | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = str(r, "id");
  if (!id) return null;
  return {
    id,
    flow,
    status: mapSubmissionStatus(str(r, "status")),
    rejectReason: strOrNull(r, "rejectReason"),
    isActive: r.isActive === true,
    submittedAt: str(r, "submittedAt"),
    reviewedAt: strOrNull(r, "reviewedAt"),
    archivedAt: strOrNull(r, "archivedAt"),
    updatedAt: str(r, "updatedAt"),
    documents: asArray(r.documents)
      .map((d) => mapDoc(d, "caregiver_submission_doc"))
      .filter((d): d is ConsoleApplicationDocument => d !== null),
  };
}

function buildFlowState(
  flow: ConsoleCaregiverFlow,
  active: unknown,
  history: unknown,
  roleStatusRaw: string,
  roleRejectReason: string | null,
): ConsoleCaregiverFlowState {
  return {
    roleStatus: mapRoleStatus(roleStatusRaw),
    roleRejectReason,
    active: mapCaregiverSubmission(active, flow),
    history: asArray(history)
      .map((s) => mapCaregiverSubmission(s, flow))
      .filter((s): s is ConsoleCaregiverSubmission => s !== null),
  };
}

function mapVetApp(raw: unknown): ConsoleVetApplication | null {
  const r = asRecord(raw);
  if (!r) return null;
  const userId = str(r, "user_id");
  if (!userId) return null;
  const status = str(r, "status");
  return {
    userId,
    applicantName: str(r, "display_name") || str(r, "email") || "—",
    email: str(r, "email"),
    animaBuddyId: str(r, "anima_buddy_id"),
    registeredAt: str(r, "registered_at"),
    updatedAt: str(r, "updated_at"),
    status: status === "approved" || status === "rejected" ? status : "pending",
    rejectReason: strOrNull(r, "reject_reason"),
    documents: asArray(r.documents)
      .map((d) => mapDoc(d, "vet_document"))
      .filter((d): d is ConsoleApplicationDocument => d !== null),
  };
}

function mapCaregiverApp(raw: unknown): ConsoleCaregiverApplication | null {
  const r = asRecord(raw);
  if (!r) return null;
  const userId = str(r, "user_id");
  if (!userId) return null;
  const safeStatus = str(r, "status");
  const professionalStatusRaw = str(r, "professional_status");
  const safeRejectReason = strOrNull(r, "reject_reason");
  const professionalRejectReason = strOrNull(r, "professional_reject_reason");
  return {
    userId,
    applicantName: str(r, "display_name") || str(r, "email") || "—",
    email: str(r, "email"),
    animaBuddyId: str(r, "anima_buddy_id"),
    registeredAt: str(r, "registered_at"),
    updatedAt: str(r, "updated_at"),
    status:
      safeStatus === "pending_review" || safeStatus === "approved" || safeStatus === "rejected"
        ? safeStatus
        : "none",
    rejectReason: safeRejectReason,
    professionalStatus:
      professionalStatusRaw === "pending_review" ||
      professionalStatusRaw === "approved" ||
      professionalStatusRaw === "rejected"
        ? professionalStatusRaw
        : "none",
    professionalRejectReason,
    safe: buildFlowState("safe", r.safe_active, r.safe_history, safeStatus, safeRejectReason),
    professional: buildFlowState(
      "professional",
      r.professional_active,
      r.professional_history,
      professionalStatusRaw,
      professionalRejectReason,
    ),
    documents: asArray(r.documents)
      .map((d) => mapDoc(d, "caregiver_submission_doc"))
      .filter((d): d is ConsoleApplicationDocument => d !== null),
  };
}

export async function fetchConsoleVetApplications(
  supabase: SC,
  filters: { status?: string; limit?: number; offset?: number } = {},
): Promise<ConsolePagedResult<ConsoleVetApplication>> {
  const res = await supabase.rpc("console_list_vet_applications", {
    p_status: filters.status && filters.status !== "all" ? filters.status : null,
    p_limit: filters.limit ?? 50,
    p_offset: filters.offset ?? 0,
  });
  const data = throwIfError(res);
  const r = asRecord(data) ?? {};
  return {
    total: num(r, "total"),
    rows: asArray(r.rows).map(mapVetApp).filter((x): x is ConsoleVetApplication => x !== null),
  };
}

export async function fetchConsoleCaregiverApplications(
  supabase: SC,
  filters: {
    status?: string;
    limit?: number;
    offset?: number;
    /** 'safe' (kimlik+sicil+selfie) veya 'professional' (sertifika). Varsayılan 'safe'. */
    flow?: ConsoleCaregiverFlow;
  } = {},
): Promise<ConsolePagedResult<ConsoleCaregiverApplication>> {
  const res = await supabase.rpc("console_list_caregiver_applications", {
    p_status: filters.status && filters.status !== "all" ? filters.status : null,
    p_limit: filters.limit ?? 50,
    p_offset: filters.offset ?? 0,
    p_flow: filters.flow ?? "safe",
  });
  const data = throwIfError(res);
  const r = asRecord(data) ?? {};
  return {
    total: num(r, "total"),
    rows: asArray(r.rows).map(mapCaregiverApp).filter((x): x is ConsoleCaregiverApplication => x !== null),
  };
}

export async function consoleApproveVet(supabase: SC, userId: string): Promise<void> {
  const { error } = await supabase.rpc("console_approve_vet", { p_user_id: userId });
  if (error) throw new Error(error.message);
}

export async function consoleRejectVet(supabase: SC, userId: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc("console_reject_vet", { p_user_id: userId, p_reason: reason });
  if (error) throw new Error(error.message);
}

export async function consoleApproveCaregiver(supabase: SC, userId: string): Promise<void> {
  const { error } = await supabase.rpc("console_approve_caregiver", { p_user_id: userId });
  if (error) throw new Error(error.message);
}

export async function consoleRejectCaregiver(supabase: SC, userId: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc("console_reject_caregiver", { p_user_id: userId, p_reason: reason });
  if (error) throw new Error(error.message);
}

/**
 * Bakıcı doğrulama submission'ını onaylar (akışa göre safe veya professional sonucunu günceller).
 */
export async function consoleApproveCaregiverSubmission(
  supabase: SC,
  submissionId: string,
): Promise<void> {
  const { error } = await supabase.rpc("console_approve_caregiver_submission", {
    p_submission_id: submissionId,
  });
  if (error) throw new Error(error.message);
}

/** Submission'ı reddeder; reason zorunlu olarak istenir. */
export async function consoleRejectCaregiverSubmission(
  supabase: SC,
  submissionId: string,
  reason: string,
): Promise<void> {
  const { error } = await supabase.rpc("console_reject_caregiver_submission", {
    p_submission_id: submissionId,
    p_reason: reason,
  });
  if (error) throw new Error(error.message);
}
