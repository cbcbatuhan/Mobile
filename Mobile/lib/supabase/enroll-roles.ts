import type { SupabaseClient } from "@supabase/supabase-js";
import type { UserRole } from "@/types/onboarding";

export async function enrollOnboardingRoles(
  supabase: SupabaseClient,
  roles: UserRole[]
): Promise<void> {
  const { error } = await supabase.rpc("enroll_onboarding_roles", {
    p_roles: roles,
  });
  if (error) {
    throw new Error(error.message);
  }
}
