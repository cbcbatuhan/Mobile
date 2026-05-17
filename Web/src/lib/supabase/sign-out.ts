import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { useUserSessionStore } from "@/stores/useUserSessionStore";

/** Supabase oturumunu kapatır ve yerel oturum store sıfırlanır. */
export async function signOutApp(): Promise<void> {
  useUserSessionStore.getState().logout();
  try {
    getSupabaseEnv();
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
  } catch {
    // .env yoksa veya ağ hatası: yerel oturum zaten temizlendi
  }
}
