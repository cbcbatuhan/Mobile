import type { SupabaseClient } from "@supabase/supabase-js";
import type { UserRole } from "@/types/onboarding";

export async function markRoleSetupComplete(
  supabase: SupabaseClient,
  role: UserRole
): Promise<void> {
  const { error } = await supabase.rpc("mark_role_setup_complete", { p_role: role });
  if (error) {
    throw new Error(error.message);
  }
}
