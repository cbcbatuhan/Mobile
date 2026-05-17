import { normalizePlanEmail } from "@/lib/normalize-plan-email";
import { syncOwnerPanelForHayvanSahibi } from "@/lib/sync-owner-panel-plan";
import type { PlanType } from "@/types/plan";
import { useUserPlanRegistryStore } from "@/stores/useUserPlanRegistryStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";

/**
 * Konsol veya yönetimden hedef e-posta için paketi kaydeder.
 * Oturumdaki kullanıcı hedefle aynıysa `planType` ve hayvan sahibi paneli senkronu güncellenir.
 */
export function commitPlanForUserEmail(targetEmail: string, plan: PlanType) {
  const k = normalizePlanEmail(targetEmail);
  useUserPlanRegistryStore.getState().setOverride(k, plan);
  const sess = useUserSessionStore.getState();
  if (sess.email && normalizePlanEmail(sess.email) === k) {
    useUserSessionStore.setState({ planType: plan });
    syncOwnerPanelForHayvanSahibi(sess.enrolledRoles, plan);
  }
}
