"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { pathForRole } from "@/lib/onboarding-routes";
import { dashboardPathForRole } from "@/lib/role-routing";
import { markRoleSetupCompleteRpc } from "@/lib/supabase/complete-role-setup";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { hydrateSessionStoreFromSupabase } from "@/lib/supabase/sync-user-session";
import { useOnboardingFlowStore } from "@/stores/useOnboardingFlowStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import type { UserRole } from "@/types/onboarding";

type SimpleRoleOnboardingClientProps = {
  expectedRole: Extract<UserRole, "bakici" | "hayvan_sahibi">;
  title: string;
  description: string;
};

export function SimpleRoleOnboardingClient({
  expectedRole,
  title,
  description,
}: SimpleRoleOnboardingClientProps) {
  const router = useRouter();
  const advanceAfterRoleOnboarding = useOnboardingFlowStore((s) => s.advanceAfterRoleOnboarding);
  const [rpcError, setRpcError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const { onboardingQueue, activeQueueIndex } = useOnboardingFlowStore.getState();
    const session = useUserSessionStore.getState();

    const inRegisterQueue =
      onboardingQueue.length > 0 && onboardingQueue[activeQueueIndex] === expectedRole;

    const resumeIncomplete =
      session.enrolledRoles.includes(expectedRole) &&
      !session.roleSetupComplete[expectedRole] &&
      onboardingQueue.length === 0;

    if (inRegisterQueue || resumeIncomplete) {
      return;
    }

    if (onboardingQueue.length > 0) {
      const current = onboardingQueue[activeQueueIndex];
      if (current !== expectedRole) {
        router.replace(pathForRole(current));
      }
      return;
    }

    if (session.roleSetupComplete[expectedRole] && session.enrolledRoles.includes(expectedRole)) {
      router.replace(dashboardPathForRole(expectedRole));
      return;
    }

    router.replace(session.isLoggedIn ? "/giris/roller" : "/giris");
  }, [expectedRole, router]);

  function goToRoleExit() {
    const { onboardingQueue } = useOnboardingFlowStore.getState();
    const { isLoggedIn, enrolledRoles } = useUserSessionStore.getState();
    if (onboardingQueue.length > 0) {
      router.push("/onboarding/roller");
      return;
    }
    if (isLoggedIn && enrolledRoles.length > 1) {
      router.push("/giris/roller");
      return;
    }
    if (isLoggedIn) {
      router.push("/giris");
      return;
    }
    router.push("/onboarding/roller");
  }

  async function handleContinue() {
    setRpcError(null);
    setPending(true);
    try {
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        const { error } = await markRoleSetupCompleteRpc(supabase, expectedRole);
        if (error) {
          setRpcError(error.message);
          return;
        }
        await hydrateSessionStoreFromSupabase(supabase);
      } catch {
        useUserSessionStore.getState().markRoleSetupComplete(expectedRole);
      }
      const next = advanceAfterRoleOnboarding();
      if (next) router.push(next.nextPath);
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="border-primary/26 bg-gradient-to-br from-muted via-white to-accent/[0.22] shadow-xl shadow-primary/25">
      <h1 className="font-meta text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mt-3 font-sans text-sm leading-relaxed text-slate-600 sm:text-base">
        {description}
      </p>
      <p className="mt-6 rounded-xl border border-primary/15 bg-muted/40 px-4 py-3 font-sans text-sm text-slate-600">
        Bu rol için ayrıntılı onboarding bir sonraki iterasyonda eklenecek. Şimdilik
        akışın doğru sırayla ilerlemesi için bu adımı tamamlamanız yeterlidir.
      </p>
      {rpcError ? (
        <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 font-sans text-sm text-rose-900">
          {rpcError}
        </p>
      ) : null}
      {expectedRole === "hayvan_sahibi" ? (
        <p className="mt-4 text-center font-sans text-sm text-slate-600">
          Erken deneme için{" "}
          <Link
            href="/panel/hayvan-sahibi"
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            hayvan sahibi paneline
          </Link>{" "}
          gidebilirsiniz.
        </p>
      ) : null}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" size="lg" onClick={goToRoleExit}>
          Rol seçimine dön
        </Button>
        <Button
          type="button"
          variant="accent"
          size="lg"
          disabled={pending}
          onClick={() => void handleContinue()}
        >
          {pending ? "Kaydediliyor…" : "Tamamla ve devam et"}
        </Button>
      </div>
    </Card>
  );
}
