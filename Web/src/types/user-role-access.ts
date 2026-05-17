import type { UserRole } from "@/types/onboarding";
import type { VeterinarianAccessState } from "@/types/veterinarian-panel";

/** Kullanıcı ilgili rolü oluşturdu mu ve adımlar tam mı? */
export type ProfileCompletionStatus = "none" | "incomplete" | "complete";

/**
 * Onay veya inceleme: hayvan sahibi için yok; veteriner & bakıcıda admin/operasyonel süreç.
 * `not_required` = o rol onay hattı kullanmaz (şu an yalnızca hayvan sahibi).
 */
export type RoleApprovalState =
  | "not_required"
  | "not_submitted"
  | "pending_review"
  | "approved"
  | "rejected";

/** Eski alanlardan (`veterinarianAccessStatus: pending | …`) türetilmiş birleşik model */
export function normalizeVetApproval(
  status: VeterinarianAccessState | null,
): "pending_review" | "approved" | "rejected" {
  if (status === "rejected") return "rejected";
  if (status === "pending") return "pending_review";
  if (status === "approved") return "approved";
  return "approved";
}

export type RoleCTA = {
  role: UserRole;
  /** Bu rolde kayıt / profil yok */
  isEnrolled: boolean;
  profile: ProfileCompletionStatus;
  approval: RoleApprovalState;
  /** Tam panel (içerik) erişimine izin */
  canUseFullPanel: boolean;
  /** Tıklandığında hedef: panele, onboarding’e veya aynı sayfada (bekleme) */
  target: "onboarding" | "panel" | "awaiting" | "enroll";
};
