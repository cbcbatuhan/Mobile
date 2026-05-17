import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizePlanEmail } from "@/lib/normalize-plan-email";
import { hydrateSessionStoreFromSupabase } from "@/lib/supabase/sync-user-session";
import { useUserPlanRegistryStore } from "@/stores/useUserPlanRegistryStore";
import type { PlanType } from "@/types/plan";

/**
 * `subscriptions.plan_type` güncellenir (RLS dışı SECURITY DEFINER RPC).
 * Oturum ve hayvan sahibi paneli `hydrateSessionStoreFromSupabase` ile senkronlanır.
 */
export async function persistOwnerSubscriptionPlan(
  supabase: SupabaseClient,
  plan: PlanType,
): Promise<string | null> {
  const { error } = await supabase.rpc("set_own_subscription_plan", { p_plan: plan });
  if (error) return error.message;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user?.email) {
    useUserPlanRegistryStore.getState().setOverride(normalizePlanEmail(user.email.trim()), plan);
  }

  await hydrateSessionStoreFromSupabase(supabase);
  return null;
}
