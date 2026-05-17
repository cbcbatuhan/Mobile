import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { UserRole } from "@/types/onboarding";

export async function enrollOnboardingRolesRpc(
  supabase: SupabaseClient,
  roles: UserRole[]
): Promise<{ error: PostgrestError | null }> {
  const { error } = await supabase.rpc("enroll_onboarding_roles", {
    p_roles: roles,
  });
  return { error };
}
