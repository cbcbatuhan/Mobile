import type { Href } from "expo-router";
import type { UserRole } from "@/types/onboarding";

export const ONBOARDING_COMPLETE_HREF = "/onboarding/tamamlandi" as Href;

/** Mobil MVP: yalnızca veteriner için ayrı onboarding ekranı var. */
export function onboardingHrefForRole(role: UserRole): Href {
  if (role !== "veteriner") {
    return "/onboarding/tamamlandi";
  }
  return "/onboarding/veteriner";
}
