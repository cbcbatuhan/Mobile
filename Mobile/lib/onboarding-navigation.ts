import type { Href } from "expo-router";
import { onboardingHrefForRole } from "@/lib/onboarding-routes";
import { resolvePostLoginHref } from "@/lib/role-routing";
import type { UserRole } from "@/types/onboarding";

/** Rol RPC sonrası: veteriner profili eksikse onboarding, değilse panele / rol seçiciye. */
export function hrefAfterRoleEnrollment(
  enrolledRoles: UserRole[],
  roleSetupComplete: Partial<Record<UserRole, boolean>>,
  activeRole: UserRole | null,
  vetOnboardingQueue: UserRole[]
): Href {
  const needsVetOnboarding =
    vetOnboardingQueue.includes("veteriner") && !roleSetupComplete.veteriner;
  if (needsVetOnboarding) {
    return onboardingHrefForRole("veteriner");
  }
  return resolvePostLoginHref(enrolledRoles, roleSetupComplete, activeRole);
}
