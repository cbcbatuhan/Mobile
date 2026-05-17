import { getEffectivePlanType } from "@/lib/plan-gating";
import { useOwnerPanelStore } from "@/stores/useOwnerPanelStore";
import type { UserRole } from "@/types/onboarding";
import type { PlanType } from "@/types/plan";

/** Oturum planına göre hayvan sahibi panel store’unu hizalar (Free: bağlantı/mesaj temizliği). */
export function syncOwnerPanelForHayvanSahibi(
  enrolledRoles: UserRole[],
  planType: PlanType | null | undefined,
) {
  if (!enrolledRoles.includes("hayvan_sahibi")) return;
  const effective = getEffectivePlanType({ planType });
  useOwnerPanelStore.getState().syncWithSubscriptionPlan(effective);
}
