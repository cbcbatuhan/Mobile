"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { hasCompletedProfileForRole } from "@/lib/role-access";
import { LOGIN_ROLE_PICK_PATH, resolveEntryPathForRole } from "@/lib/role-routing";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { hydrateSessionStoreFromSupabase } from "@/lib/supabase/sync-user-session";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import type { UserRole } from "@/types/onboarding";
import { Card } from "@/components/ui/Card";

type PanelAccessGuardProps = {
  requiredRole: UserRole;
  children: React.ReactNode;
};

/**
 * Giriş + kabul edilen rol + ilgili rol için profil (onboarding) tamamlanmış mı.
 * Onay (vet/bakıcı) bekleme veya ret — ayrıca layout; burada engellenmez.
 *
 * Zustand `persist` rehydrate olmadan `isLoggedIn` false kalabileceği için önce
 * hydration beklenir; ardından isteğe bağlı Supabase oturumu ile store doldurulur.
 */
export function PanelAccessGuard({ requiredRole, children }: PanelAccessGuardProps) {
  const router = useRouter();
  /** Sunucuda `persist` API’si yok; yalnızca istemcide rehydration tamamlanır. */
  const [storeHydrated, setStoreHydrated] = useState(false);
  const [authRecoveryDone, setAuthRecoveryDone] = useState(false);

  const isLoggedIn = useUserSessionStore((s) => s.isLoggedIn);
  const enrolled = useUserSessionStore((s) => s.enrolledRoles);
  const complete = useUserSessionStore((s) => s.roleSetupComplete);
  const allowed =
    storeHydrated &&
    authRecoveryDone &&
    isLoggedIn &&
    enrolled.includes(requiredRole) &&
    hasCompletedProfileForRole(requiredRole, { enrolledRoles: enrolled, roleSetupComplete: complete });

  useEffect(() => {
    const p = useUserSessionStore.persist;
    if (!p) {
      setStoreHydrated(true);
      return;
    }
    if (p.hasHydrated()) {
      setStoreHydrated(true);
      return;
    }
    return p.onFinishHydration(() => {
      setStoreHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!storeHydrated || authRecoveryDone) return;
    let cancelled = false;
    void (async () => {
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (cancelled) return;
        if (user) {
          await hydrateSessionStoreFromSupabase(supabase);
        } else {
          // localStorage'da isLoggedIn kalmış olabilir; Supabase çerezi yoksa temizle
          useUserSessionStore.getState().logout();
        }
      } catch {
        useUserSessionStore.getState().logout();
      } finally {
        if (!cancelled) setAuthRecoveryDone(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [storeHydrated, authRecoveryDone]);

  useEffect(() => {
    if (!storeHydrated || !authRecoveryDone) return;
    if (!isLoggedIn) {
      window.location.replace("/");
    }
  }, [storeHydrated, authRecoveryDone, isLoggedIn]);

  useEffect(() => {
    if (!storeHydrated || !authRecoveryDone || !isLoggedIn) return;
    if (!enrolled.includes(requiredRole)) {
      router.replace(LOGIN_ROLE_PICK_PATH);
      return;
    }
    if (!hasCompletedProfileForRole(requiredRole, { enrolledRoles: enrolled, roleSetupComplete: complete })) {
      router.replace(resolveEntryPathForRole(requiredRole, complete));
    }
  }, [storeHydrated, authRecoveryDone, isLoggedIn, enrolled, complete, requiredRole, router]);

  if (!storeHydrated || !authRecoveryDone) {
    return (
      <div className="min-h-screen bg-muted/40 py-20">
        <Card className="mx-auto max-w-md border-primary/20 p-8 text-center">
          <p className="font-sans text-sm text-slate-600">Oturum yükleniyor…</p>
        </Card>
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="min-h-screen bg-muted/40 py-20">
        <Card className="mx-auto max-w-md border-primary/20 p-8 text-center">
          <p className="font-sans text-sm text-slate-600">Erişim denetleniyor…</p>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
