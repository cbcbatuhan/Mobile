import type { UserRole } from "@/types/onboarding";
import type { PlanType } from "@/types/plan";

/** Platform yöneticisi rolleri — kullanıcı rollerinden (veteriner vb.) ayrı tutulur. */
export type ConsoleAdminRole = "super_admin" | "moderator" | "support" | "readonly";

export type ConsoleFeature =
  | "dashboard"
  | "users"
  | "animals"
  | "vaccinations"
  | "vet_verification"
  | "caregiver_verification"
  | "reviews"
  | "messages_moderation"
  | "reports"
  | "settings"
  | "notifications"
  | "support_tickets"
  | "complaints"
  | "connection_requests"
  | "badges"
  | "content_faq"
  | "data_export";

export type ConsoleSessionUser = {
  sub: string;
  email: string;
  roles: ConsoleAdminRole[];
};

export type ConsoleNavItem = {
  href: string;
  label: string;
  feature: ConsoleFeature;
  icon:
    | "home"
    | "users"
    | "paw"
    | "stethoscope"
    | "shield"
    | "chat"
    | "flag"
    | "chart"
    | "cog"
    | "bell"
    | "lifebuoy"
    | "link"
    | "award"
    | "book"
    | "download";
};

// ---------------------------------------------------------------------------
// Domain types — Supabase RPC sonuçlarının uygulama tarafı şekli
// ---------------------------------------------------------------------------

export type ConsoleAccountState = "active" | "suspended" | "deleted_pending";

export type ConsoleUserRow = {
  id: string;
  animaBuddyId: string;
  fullName: string;
  email: string;
  roles: UserRole[];
  isPlatformAdmin: boolean;
  planType: PlanType;
  accountState: ConsoleAccountState;
  verificationSummary: string;
  registeredAt: string;
  isSuspended: boolean;
  deletedAt: string | null;
  accountFrozen: boolean;
  accountDeletionRequestedAt: string | null;
  flags: ("multi_role" | "suspicious_pattern" | "new")[];
};

export type ConsoleUserDetail = {
  row: ConsoleUserRow;
  petsCount: number;
  pets: {
    id: string;
    name: string;
    species: string;
    breed: string;
    photoUrl: string | null;
    createdAt: string;
  }[];
  vetDocsCount: number;
  caregiverDocsCount: number;
  vetAccessStatus: "pending" | "approved" | "rejected" | null;
  caregiverVerificationStatus: "none" | "pending_review" | "approved" | "rejected" | null;
  recentAudit: ConsoleAuditRow[];
};

export type ConsoleAuditRow = {
  id: string;
  at: string;
  adminUserId: string | null;
  adminEmail: string | null;
  action: string;
  target: string | null;
  meta: Record<string, unknown> | null;
};

export type ConsoleDashboardMetrics = {
  usersTotal: number;
  ownersTotal: number;
  vetsTotal: number;
  caregiversTotal: number;
  suspendedTotal: number;
  deletedTotal: number;
  premiumTotal: number;
  petsTotal: number;
  vaccinationsToday: number;
  vaccinationsOverdue: number;
  openTicketsTotal: number;
  pendingVetApps: number;
  pendingCaregiverApps: number;
  flaggedReviewsTotal: number;
  openComplaintsTotal: number;
};

export type ConsolePetRow = {
  id: string;
  name: string;
  species: string;
  breed: string;
  photoUrl: string | null;
  birthDate: string | null;
  gender: string;
  createdAt: string;
  ownerUserId: string;
  ownerAnimaBuddyId: string;
  ownerDisplayName: string | null;
  ownerEmail: string | null;
  lastVaccinationDate: string | null;
  vaccinationCount: number;
};

export type ConsoleVaccinationRow = {
  id: string;
  petId: string | null;
  vetManualPatientId: string | null;
  recordKind: "completed" | "scheduled";
  effectiveStatus: "completed" | "scheduled" | "overdue";
  vaccineName: string;
  vaccineType: string;
  applicationDate: string;
  nextDueDate: string | null;
  doseInfo: string;
  createdAt: string;
  petName: string | null;
  ownerUserId: string | null;
  ownerDisplayName: string | null;
  ownerEmail: string | null;
};

export type ConsolePetVaccinationDetail = {
  id: string;
  vaccineName: string;
  vaccineType: string;
  recordKind: "completed" | "scheduled";
  applicationDate: string;
  nextDueDate: string | null;
  doseInfo: string;
  createdAt: string;
};

export type ConsoleDocumentScope =
  | "vet_document"
  | "caregiver_document"
  | "caregiver_submission_doc"
  | "caregiver_certificate";

export type ConsoleApplicationDocument = {
  id: string;
  scope: ConsoleDocumentScope;
  docType: string;
  storagePath: string;
  fileName: string;
  contentType: string;
  status: "not_submitted" | "pending_review" | "approved" | "rejected";
  createdAt: string;
  /** Submission tabanlı belgeler için (caregiver_submission_doc). */
  submissionId?: string;
  /** İsteğe bağlı boyut bilgisi (jsonb sizeBytes). */
  sizeBytes?: number | null;
};

export type ConsoleCaregiverFlow = "safe" | "professional";

export type ConsoleCaregiverSubmissionStatus =
  | "pending_review"
  | "approved"
  | "rejected"
  | "not_submitted";

export type ConsoleCaregiverSubmission = {
  id: string;
  flow: ConsoleCaregiverFlow;
  status: ConsoleCaregiverSubmissionStatus;
  rejectReason: string | null;
  isActive: boolean;
  submittedAt: string;
  reviewedAt: string | null;
  archivedAt: string | null;
  updatedAt: string;
  documents: ConsoleApplicationDocument[];
};

export type ConsoleCaregiverFlowState = {
  /** role_profiles_caregiver üzerindeki canlı durum (akış sonucu). */
  roleStatus: "none" | "pending_review" | "approved" | "rejected";
  roleRejectReason: string | null;
  active: ConsoleCaregiverSubmission | null;
  history: ConsoleCaregiverSubmission[];
};

export type ConsoleVetApplication = {
  userId: string;
  applicantName: string;
  email: string;
  animaBuddyId: string;
  registeredAt: string;
  updatedAt: string;
  status: "pending" | "approved" | "rejected";
  rejectReason: string | null;
  documents: ConsoleApplicationDocument[];
};

export type ConsoleCaregiverApplication = {
  userId: string;
  applicantName: string;
  email: string;
  animaBuddyId: string;
  registeredAt: string;
  updatedAt: string;
  /** "Güvenli Bakıcı" akışı kök statüsü (geriye uyum). */
  status: "none" | "pending_review" | "approved" | "rejected";
  /** Güvenli Bakıcı akışı için red nedeni (geriye uyum). */
  rejectReason: string | null;
  /** "Profesyonel Bakıcı" akışı kök statüsü. */
  professionalStatus: "none" | "pending_review" | "approved" | "rejected";
  professionalRejectReason: string | null;
  safe: ConsoleCaregiverFlowState;
  professional: ConsoleCaregiverFlowState;
  /** Aktif submission belgelerinin düz listesi (geriye uyum için). */
  documents: ConsoleApplicationDocument[];
};

export type ConsoleReviewRow = {
  id: string;
  rating: number;
  comment: string;
  moderationStatus: "published" | "pending_review" | "hidden";
  submittedAt: string;
  hiddenAt: string | null;
  hiddenReason: string | null;
  openComplaints: number;
  reviewerUserId: string;
  reviewerDisplayName: string | null;
  reviewerEmail: string | null;
  targetUserId: string;
  targetDisplayName: string | null;
  targetEmail: string | null;
};

export type ConsoleSupportTicketRow = {
  id: string;
  subject: string;
  body: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  priority: "low" | "normal" | "high";
  assignedAdminId: string | null;
  assignedDisplayName: string | null;
  assignedEmail: string | null;
  createdAt: string;
  updatedAt: string;
  requesterUserId: string;
  requesterDisplayName: string | null;
  requesterEmail: string | null;
};

export type ConsoleComplaintRow = {
  id: string;
  subject: string;
  body: string;
  context: "user" | "message" | "caregiver" | "veterinarian" | "other";
  status: "pending" | "reviewing" | "resolved" | "dismissed";
  resolutionNote: string | null;
  relatedThreadId: string | null;
  relatedMessageId: string | null;
  createdAt: string;
  updatedAt: string;
  complainantUserId: string;
  complainantDisplayName: string | null;
  complainantEmail: string | null;
  accusedUserId: string | null;
  accusedDisplayName: string | null;
  accusedEmail: string | null;
};

export type ConsolePagedResult<T> = {
  total: number;
  rows: T[];
};
