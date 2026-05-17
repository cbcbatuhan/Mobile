import { getSupabase } from "@/lib/supabase/client";
import { fetchSessionSnapshot } from "@/lib/supabase/session-hydrate";
import { useSessionStore } from "@/stores/useSessionStore";

/** Supabase abonelik / roller — oturum özetini yeniden yükler (plan değişimi vb.). */
export async function refreshSessionSnapshot(): Promise<void> {
  const supabase = getSupabase();
  const snapshot = await fetchSessionSnapshot(supabase);
  if (snapshot) {
    useSessionStore.getState().applySnapshot(snapshot);
  } else {
    useSessionStore.getState().reset();
  }
}
