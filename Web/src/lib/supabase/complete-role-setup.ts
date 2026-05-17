import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { UserRole } from "@/types/onboarding";

export async function markRoleSetupCompleteRpc(
  supabase: SupabaseClient,
  role: UserRole
): Promise<{ error: PostgrestError | null }> {
  const { error } = await supabase.rpc("mark_role_setup_complete", { p_role: role });
  return { error };
}
