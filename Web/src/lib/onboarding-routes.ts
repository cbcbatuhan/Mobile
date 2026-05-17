import type { UserRole } from "@/types/onboarding";

export function pathForRole(role: UserRole): string {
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
