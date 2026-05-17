"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { pathForRole } from "@/lib/onboarding-routes";
import { resolvePostLoginPath } from "@/lib/role-routing";
import { cn } from "@/lib/cn";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { enrollOnboardingRolesRpc } from "@/lib/supabase/enroll-roles";
import { hydrateSessionStoreFromSupabase } from "@/lib/supabase/sync-user-session";
import { useOnboardingFlowStore } from "@/stores/useOnboardingFlowStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { ROLE_LABELS, type UserRole } from "@/types/onboarding";

const ROLES: UserRole[] = ["veteriner", "bakici", "hayvan_sahibi"];

const ROLE_BADGE: Record<UserRole, string> = {
  veteriner: "V",
  bakici: "B",
  hayvan_sahibi: "H",
};

export function RoleSelectionClient() {
  const router = useRouter();
  const selectedRoles = useOnboardingFlowStore((s) => s.selectedRoles);
  const toggleRole = useOnboardingFlowStore((s) => s.toggleRole);
  const beginOnboardingQueue = useOnboardingFlowStore((s) => s.beginOnboardingQueue);
  const [pending, setPending] = useState(false);
  const [rpcError, setRpcError] = useState<string | null>(null);

  const count = selectedRoles.length;
  const canContinue = count >= 1 && count <= 3;

  const helper = useMemo(() => {
    if (count === 0) return "Devam etmek için en az bir rol seçin.";
    if (count === 3) return "Üç rolün tamamını seçtiniz; istediğiniz kombinasyonu onaylayın.";
    return "İsterseniz birden fazla rol seçerek akışları sırayla tamamlayabilirsiniz.";
  }, [count]);

  async function handleContinue() {
    if (!canContinue || pending) return;
    setRpcError(null);
    try {
      getSupabaseEnv();
    } catch {
      setRpcError("Supabase yapılandırması eksik (.env.local).");
      return;
    }
    setPending(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await enrollOnboardingRolesRpc(supabase, selectedRoles);
      if (error) {
        setRpcError(error.message);
        return;
      }
      await hydrateSessionStoreFromSupabase(supabase);
      useUserSessionStore.getState().setEnrolledRoles(selectedRoles);
      beginOnboardingQueue();
      const queue = useOnboardingFlowStore.getState().onboardingQueue;
      const first = queue[0];
      if (first) {
        router.push(pathForRole(first));
        return;
      }
      useUserSessionStore.getState().finishRegistrationSession();
      useOnboardingFlowStore.getState().resetFlow();
      const session = useUserSessionStore.getState();
      router.push(resolvePostLoginPath(session.enrolledRoles, session.roleSetupComplete));
    } catch (e) {
      setRpcError(e instanceof Error ? e.message : "Roller kaydedilemedi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="border-primary/26 bg-gradient-to-br from-white via-primary/[0.18] to-muted p-6 shadow-xl shadow-primary/25 sm:p-10 lg:p-12">
      <div className="text-center">
        <h2 className="font-meta text-xl font-bold text-slate-900 sm:text-2xl">Rol seçiminiz</h2>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8">
        {ROLES.map((role) => {
          const active = selectedRoles.includes(role);
          const meta = ROLE_LABELS[role];
          const disableSelect = !active && selectedRoles.length >= 3;
          return (
            <button
              key={role}
              type="button"
              aria-pressed={active}
              disabled={disableSelect}
              onClick={() => toggleRole(role)}
              className={cn(
                "group relative flex min-h-[240px] flex-col rounded-[1.35rem] border-2 p-6 text-left transition sm:min-h-[260px] sm:p-8 md:min-h-[280px]",
                "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                active
                  ? "border-primary bg-primary/[0.16] shadow-lg shadow-primary/25"
                  : "border-primary/10 bg-white hover:border-primary/25 hover:shadow-sm",
                disableSelect && "cursor-not-allowed opacity-50 hover:border-primary/10 hover:shadow-none",
              )}
            >
              <span
                className={cn(
                  "mb-5 inline-flex h-12 w-12 items-center justify-center rounded-full border font-meta text-base font-bold",
                  active
                    ? "border-primary bg-primary text-white"
                    : "border-primary/15 bg-muted text-primary",
                )}
                aria-hidden
              >
                {active ? "✓" : ROLE_BADGE[role]}
              </span>
              <span className="font-meta text-xl font-bold text-slate-900 sm:text-2xl">{meta.title}</span>
              <span className="mt-3 font-sans text-sm leading-relaxed text-slate-600 sm:text-base">
                {meta.description}
              </span>
              {active ? (
                <span className="mt-auto pt-6 inline-flex items-center gap-2 font-meta text-sm font-semibold text-primary">
                  <span className="h-2 w-2 rounded-full bg-primary" aria-hidden />
                  Seçildi
                </span>
              ) : (
                <span className="mt-auto pt-6 font-meta text-sm font-medium text-slate-400">
                  Seçmek için dokunun
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p className="mt-10 text-center font-sans text-sm text-slate-600 sm:text-base">{helper}</p>

      {rpcError ? (
        <p className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-center font-sans text-sm text-rose-900">
          {rpcError}
        </p>
      ) : null}

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Button
          type="button"
          variant="accent"
          size="lg"
          className="sm:min-w-[200px]"
          disabled={!canContinue || pending}
          onClick={() => void handleContinue()}
        >
          {pending ? "Kaydediliyor…" : "Devam et"}
        </Button>
      </div>
    </Card>
  );
}
