import { useEffect, type ReactNode } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { getSupabase } from "@/lib/supabase/client";
import { refreshSessionSnapshot } from "@/lib/supabase/refresh-session";
import { fetchSessionSnapshot } from "@/lib/supabase/session-hydrate";
import { useSessionStore } from "@/stores/useSessionStore";

export function SessionProvider({ children }: { children: ReactNode }) {
  const applySnapshot = useSessionStore((s) => s.applySnapshot);
  const reset = useSessionStore((s) => s.reset);
  const setHydrated = useSessionStore((s) => s.setHydrated);

  useEffect(() => {
    const supabase = getSupabase();

    async function hydrate() {
      try {
        const snapshot = await fetchSessionSnapshot(supabase);
        if (snapshot) {
          applySnapshot(snapshot);
        } else {
          reset();
        }
      } catch {
        reset();
      } finally {
        setHydrated(true);
      }
    }

    void hydrate();

    const {
      data: { subscription: authSub },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        reset();
        return;
      }
      void refreshSessionSnapshot().catch(() => reset());
    });

    const appStateSub = AppState.addEventListener("change", (next: AppStateStatus) => {
      if (next === "active" && useSessionStore.getState().isLoggedIn) {
        void refreshSessionSnapshot().catch(() => undefined);
      }
    });

    return () => {
      authSub.unsubscribe();
      appStateSub.remove();
    };
  }, [applySnapshot, reset, setHydrated]);

  return children;
}
