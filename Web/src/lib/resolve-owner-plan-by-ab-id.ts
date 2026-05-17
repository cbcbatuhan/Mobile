import { getLoggedInUserEffectivePlanType } from "@/lib/plan-gating";
import { useOwnerPanelStore } from "@/stores/useOwnerPanelStore";
import type { PlanType } from "@/types/plan";

export type ResolveOwnerPlanByAbIdResult =
  | { kind: "ok"; plan: PlanType }
  | { kind: "not_found" };

/**
 * AnimaBuddy ID ile oturumdaki hayvan sahibi paketini çözer.
 * Konsol veri çözümlemesi Supabase tarafına taşındığı için bu yardımcı yalnızca
 * yerel oturum sahibini kontrol eder; farklı kullanıcılar için arka uçtan
 * `console_get_user_detail` çağrılmalıdır.
 */
export function resolveOwnerPlanByAnimaBuddyId(rawId: string): ResolveOwnerPlanByAbIdResult {
  const id = rawId.trim();
  if (!id) return { kind: "not_found" };

  const profile = useOwnerPanelStore.getState().profile;
  if (profile.animaBuddyId === id) {
    return {
      kind: "ok",
      plan: getLoggedInUserEffectivePlanType(),
    };
  }

  return { kind: "not_found" };
}
