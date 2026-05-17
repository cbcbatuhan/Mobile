import { dashboardPathForRole, onboardingPathForRole, isRoleSetupComplete } from "@/lib/role-routing";
import {
  normalizeVetApproval,
  type ProfileCompletionStatus,
  type RoleApprovalState,
  type RoleCTA,
} from "@/types/user-role-access";
import type { UserRole } from "@/types/onboarding";
import type { VeterinarianAccessState } from "@/types/veterinarian-panel";
import { ROLE_ORDER } from "@/types/onboarding";

export type SessionRoleFields = {
  isLoggedIn: boolean;
  enrolledRoles: UserRole[];
  roleSetupComplete: Partial<Record<UserRole, boolean>>;
  veterinarianAccessStatus: VeterinarianAccessState | null;
  caregiverAccessStatus: "pending" | "approved" | "rejected" | null;
};

export function getProfileCompletionStatus(
  role: UserRole,
  s: Pick<SessionRoleFields, "enrolledRoles" | "roleSetupComplete">,
): ProfileCompletionStatus {
  if (!s.enrolledRoles.includes(role)) return "none";
  if (role === "hayvan_sahibi" || role === "bakici") return "complete";
  if (!isRoleSetupComplete(role, s.roleSetupComplete)) return "incomplete";
  return "complete";
}

export function getRoleApprovalState(role: UserRole, s: SessionRoleFields): RoleApprovalState {
  if (role === "hayvan_sahibi" || role === "bakici") return "not_required";
  if (role === "veteriner") {
    if (!s.enrolledRoles.includes("veteriner") || getProfileCompletionStatus("veteriner", s) !== "complete")
      return "not_submitted";
    const a = normalizeVetApproval(s.veterinarianAccessStatus);
    if (a === "pending_review") return "pending_review";
    if (a === "rejected") return "rejected";
    return "approved";
  }
  return "not_submitted";
}

/**
 * Giriş / guard: sadece rol kayıta alınmış ve profil (onboarding) bölümü tamam mı?
 */
export function hasCompletedProfileForRole(
  role: UserRole,
  s: Pick<SessionRoleFields, "enrolledRoles" | "roleSetupComplete">,
): boolean {
  return getProfileCompletionStatus(role, s) === "complete";
}

/**
 * Tam etkileşimli panel: sahip/bakıcı her zaman; veterinerde yalnızca onboarding + admin onayı tamamsa.
 * Veteriner pending / ret: dashboard URL açılır, layout bekleme ekranı gösterir.
 */
export function canUseFullPanelForRole(role: UserRole, s: SessionRoleFields): boolean {
  if (!s.isLoggedIn) return false;
  if (!s.enrolledRoles.includes(role)) return false;
  if (!hasCompletedProfileForRole(role, s)) return false;
  const a = getRoleApprovalState(role, s);
  return a === "not_required" || a === "approved";
}

/**
 * Rota: panele (dashboard) doğrudan giriş, pending ise dashboard URL ama layout kısıtlar.
 */
export function resolvePathWhenSwitchingToRole(
  role: UserRole,
  s: SessionRoleFields,
): { href: string; needsOnboarding: boolean; awaitingApproval: boolean } {
  if (!s.enrolledRoles.includes(role)) {
    return { href: "/giris/roller", needsOnboarding: false, awaitingApproval: false };
  }
  if (role === "hayvan_sahibi" || role === "bakici") {
    return {
      href: dashboardPathForRole(role),
      needsOnboarding: false,
      awaitingApproval: false,
    };
  }
  if (!hasCompletedProfileForRole(role, s)) {
    return { href: onboardingPathForRole(role), needsOnboarding: true, awaitingApproval: false };
  }
  const a = getRoleApprovalState(role, s);
  const awaiting = a === "pending_review" || a === "rejected";
  return {
    href: dashboardPathForRole(role),
    needsOnboarding: false,
    awaitingApproval: awaiting,
  };
}

const CTA_LABEL: Record<
  UserRole,
  { enroll: string; again: string }
> = {
  veteriner: {
    enroll: "Veteriner olmak ister misin?",
    again: "Veteriner profiline dön",
  },
  bakici: {
    enroll: "Bakıcı olmak ister misin?",
    again: "Bakıcı paneli",
  },
  hayvan_sahibi: {
    enroll: "Hayvan sahibi profili oluştur",
    again: "Hayvan sahibi paneli",
  },
};

export function buildRoleCtas(s: SessionRoleFields): RoleCTA[] {
  return ROLE_ORDER.map((role) => {
    const profile = getProfileCompletionStatus(role, s);
    const isEnrolled = s.enrolledRoles.includes(role);
    const approval = getRoleApprovalState(role, s);
    const full = canUseFullPanelForRole(role, s);

    let target: RoleCTA["target"] = "enroll";
    if (!isEnrolled) {
      target = "enroll";
    } else if (profile === "incomplete") {
      target = "onboarding";
    } else if (full) {
      target = "panel";
    } else if (approval === "pending_review" || approval === "rejected") {
      target = "awaiting";
    } else {
      target = "panel";
    }

    return {
      role,
      isEnrolled,
      profile,
      approval,
      canUseFullPanel: full,
      target,
    };
  });
}

export { CTA_LABEL as ROLE_ENROLL_CTA_LABELS };
