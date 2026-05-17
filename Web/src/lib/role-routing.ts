import type { UserRole } from "@/types/onboarding";

export const LOGIN_ROLE_PICK_PATH = "/giris/roller";

export function dashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "veteriner":
      return "/panel/veteriner";
    case "bakici":
      return "/panel/bakici";
    case "hayvan_sahibi":
      return "/panel/hayvan-sahibi";
    default: {
      const _exhaustive: never = role;
      return _exhaustive;
    }
  }
}

export function onboardingPathForRole(role: UserRole): string {
  switch (role) {
    case "veteriner":
      return "/onboarding/veteriner";
    case "bakici":
      return "/onboarding/bakici";
    case "hayvan_sahibi":
      return "/onboarding/hayvan-sahibi";
    default: {
      const _exhaustive: never = role;
      return _exhaustive;
    }
  }
}

export function isRoleSetupComplete(
  role: UserRole,
  complete: Partial<Record<UserRole, boolean>>,
): boolean {
  return Boolean(complete[role]);
}

/** İlk oturum veya eksik profil için gereken onboarding yolu; yoksa panele gidilir. */
export function resolveEntryPathForRole(
  role: UserRole,
  complete: Partial<Record<UserRole, boolean>>,
): string {
  if (role === "hayvan_sahibi" || role === "bakici") {
    return dashboardPathForRole(role);
  }
  if (!isRoleSetupComplete(role, complete)) {
    return onboardingPathForRole(role);
  }
  return dashboardPathForRole(role);
}

/**
 * Oturum açıkken panelden yeni eklenen rol için ilk rota.
 * Hayvan sahibi ve bakıcı: zorunlu onboarding / admin onayı yok → doğrudan panel.
 * Veteriner: form ve belge hattı → onboarding.
 */
export function pathAfterEnrollingNewRole(role: UserRole): string {
  if (role === "hayvan_sahibi" || role === "bakici") {
    return dashboardPathForRole(role);
  }
  return onboardingPathForRole(role);
}

export function resolvePostLoginPath(
  enrolledRoles: UserRole[],
  complete: Partial<Record<UserRole, boolean>>,
): string {
  if (enrolledRoles.length === 0) {
    return "/giris";
  }
  if (enrolledRoles.length === 1) {
    return resolveEntryPathForRole(enrolledRoles[0], complete);
  }
  return LOGIN_ROLE_PICK_PATH;
}
