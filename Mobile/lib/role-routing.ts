import type { Href } from "expo-router";
import { onboardingHrefForRole } from "@/lib/onboarding-routes";
import type { UserRole } from "@/types/onboarding";

export const LOGIN_ROLE_PICK_HREF = "/roller" as Href;

export function dashboardHrefForRole(role: UserRole): Href {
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

export function isRoleSetupComplete(
  role: UserRole,
  complete: Partial<Record<UserRole, boolean>>
): boolean {
  return Boolean(complete[role]);
}

/** İlk giriş veya eksik veteriner profili için hedef rota. */
export function resolveEntryHrefForRole(
  role: UserRole,
  complete: Partial<Record<UserRole, boolean>>
): Href {
  if (role === "hayvan_sahibi" || role === "bakici") {
    return dashboardHrefForRole(role);
  }
  if (!isRoleSetupComplete(role, complete)) {
    return onboardingHrefForRole(role);
  }
  return dashboardHrefForRole(role);
}

export function resolvePostLoginHref(
  enrolledRoles: UserRole[],
  complete: Partial<Record<UserRole, boolean>>,
  activeRole: UserRole | null
): Href {
  if (enrolledRoles.length === 0) {
    return "/onboarding/roller";
  }
  if (activeRole) {
    return resolveEntryHrefForRole(activeRole, complete);
  }
  if (enrolledRoles.length === 1) {
    return resolveEntryHrefForRole(enrolledRoles[0], complete);
  }
  return LOGIN_ROLE_PICK_HREF;
}
