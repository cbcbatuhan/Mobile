import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ConsoleAdminRole, ConsoleSessionUser } from "@/types/console";

const ALLOWED_ROLES: ConsoleAdminRole[] = ["super_admin", "moderator", "support", "readonly"];

function pickRoles(rows: { role: string | null }[] | null | undefined): ConsoleAdminRole[] {
  if (!rows?.length) return [];
  const seen = new Set<ConsoleAdminRole>();
  for (const r of rows) {
    const v = (r?.role ?? "").toString().trim().toLowerCase();
    if (ALLOWED_ROLES.includes(v as ConsoleAdminRole)) seen.add(v as ConsoleAdminRole);
  }
  return Array.from(seen);
}

/**
 * Konsol oturumu = Supabase Auth oturumu + `platform_admin_roles` satırı.
 * RLS yardımcı fonksiyonu `is_platform_admin(auth.uid())` ile aynı kaynaktan beslenir.
 */
export async function getConsoleSession(): Promise<ConsoleSessionUser | null> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: rows } = await supabase
    .from("platform_admin_roles")
    .select("role")
    .eq("user_id", user.id);

  const roles = pickRoles(rows);
  if (roles.length === 0) return null;

  return {
    sub: user.id,
    email: user.email ?? "",
    roles,
  };
}
