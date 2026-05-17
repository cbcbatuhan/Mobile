"use client";

import { useRouter, usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import { buildRoleCtas, resolvePathWhenSwitchingToRole, ROLE_ENROLL_CTA_LABELS } from "@/lib/role-access";
import { pathAfterEnrollingNewRole } from "@/lib/role-routing";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { ROLE_LABELS, type UserRole } from "@/types/onboarding";
import { cn } from "@/lib/cn";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { enrollOnboardingRolesRpc } from "@/lib/supabase/enroll-roles";
import { hydrateSessionStoreFromSupabase } from "@/lib/supabase/sync-user-session";

const PANEL_PREFIX: Record<UserRole, string> = {
  veteriner: "/panel/veteriner",
  bakici: "/panel/bakici",
  hayvan_sahibi: "/panel/hayvan-sahibi",
};

function sessionSnapshot(s: ReturnType<typeof useUserSessionStore.getState>) {
  return {
    isLoggedIn: s.isLoggedIn,
    enrolledRoles: s.enrolledRoles,
    roleSetupComplete: s.roleSetupComplete,
    veterinarianAccessStatus: s.veterinarianAccessStatus,
    caregiverAccessStatus: s.caregiverAccessStatus,
  };
}

type PanelRoleSwitchProps = {
  className?: string;
};

/**
 * Tüm panellerde ortak: mevcut roller, hızlı geçiş, yeni rol (sahip/bakıcı → panel; veteriner → onboarding).
 */
export function PanelRoleSwitch({ className }: PanelRoleSwitchProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const isLoggedIn = useUserSessionStore((s) => s.isLoggedIn);
  const enrolledRoles = useUserSessionStore((s) => s.enrolledRoles);
  const roleSetupComplete = useUserSessionStore((s) => s.roleSetupComplete);
  const veterinarianAccessStatus = useUserSessionStore((s) => s.veterinarianAccessStatus);
  const caregiverAccessStatus = useUserSessionStore((s) => s.caregiverAccessStatus);
  const enrollNewRole = useUserSessionStore((s) => s.enrollNewRole);
  const setActiveRole = useUserSessionStore((s) => s.setActiveRole);

  const session = useMemo(
    () => ({
      isLoggedIn: true,
      enrolledRoles,
      roleSetupComplete,
      veterinarianAccessStatus,
      caregiverAccessStatus,
    }),
    [enrolledRoles, roleSetupComplete, veterinarianAccessStatus, caregiverAccessStatus],
  );

  const ctas = useMemo(
    () => (isLoggedIn ? buildRoleCtas({ ...session, isLoggedIn: true }) : []),
    [isLoggedIn, session],
  );

  const currentRole: UserRole | null = useMemo(() => {
    for (const r of Object.keys(PANEL_PREFIX) as UserRole[]) {
      if (pathname === PANEL_PREFIX[r] || pathname.startsWith(`${PANEL_PREFIX[r]}/`)) return r;
    }
    return null;
  }, [pathname]);

  if (!isLoggedIn) return null;

  async function handleActivate(role: UserRole) {
    setEnrollError(null);
    const s = useUserSessionStore.getState();
    const snap = sessionSnapshot(s);
    if (!snap.enrolledRoles.includes(role)) {
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        const { error } = await enrollOnboardingRolesRpc(supabase, [role]);
        if (error) {
          setEnrollError(error.message);
          return;
        }
        await hydrateSessionStoreFromSupabase(supabase);
        enrollNewRole(role);
        router.push(pathAfterEnrollingNewRole(role));
        router.refresh();
      } catch (e) {
        setEnrollError(e instanceof Error ? e.message : "Rol eklenemedi.");
      }
      return;
    }
    setActiveRole(role);
    const { href } = resolvePathWhenSwitchingToRole(role, snap);
    router.push(href);
  }

  return (
    <div
      className={cn(
        "flex w-full min-w-0 max-w-full flex-col gap-2 rounded-2xl border border-primary/12 bg-white/80 p-2 shadow-sm backdrop-blur-sm sm:max-w-none sm:flex-row sm:flex-wrap sm:items-center sm:gap-1.5 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none",
        className,
      )}
    >
      <p className="shrink-0 font-meta text-[0.65rem] font-bold uppercase tracking-wide text-primary/90 sm:mr-1 sm:mb-0">
        Roller
      </p>
      {enrollError ? (
        <p className="w-full rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 font-sans text-xs text-rose-900">
          {enrollError}
        </p>
      ) : null}
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        {ctas.map((cta) => {
          const label = ROLE_LABELS[cta.role].title;
          const isCurrent = currentRole === cta.role;
          if (!cta.isEnrolled) {
            return (
              <button
                key={cta.role}
                type="button"
                onClick={() => void handleActivate(cta.role)}
                className="whitespace-nowrap rounded-full border border-dashed border-primary/35 bg-primary/[0.06] px-2.5 py-1.5 font-meta text-[0.7rem] font-semibold text-primary transition hover:bg-primary/10 sm:text-xs"
              >
                {ROLE_ENROLL_CTA_LABELS[cta.role].enroll}
              </button>
            );
          }

          if (cta.profile === "incomplete") {
            return (
              <button
                key={cta.role}
                type="button"
                onClick={() => void handleActivate(cta.role)}
                className={cn(
                  "whitespace-nowrap rounded-full border px-2.5 py-1.5 font-meta text-[0.7rem] font-semibold transition sm:text-xs",
                  isCurrent
                    ? "border-amber-500/40 bg-amber-50 text-amber-900"
                    : "border-amber-200/90 bg-amber-50/60 text-amber-900 hover:bg-amber-100/80",
                )}
              >
                {label}: kuruluma devam
              </button>
            );
          }

          if (cta.approval === "pending_review") {
            return (
              <button
                key={cta.role}
                type="button"
                onClick={() => void handleActivate(cta.role)}
                className={cn(
                  "whitespace-nowrap rounded-full border px-2.5 py-1.5 font-meta text-[0.7rem] font-semibold sm:text-xs",
                  isCurrent
                    ? "border-slate-900/15 bg-slate-900/5"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-muted/60",
                )}
              >
                {label}: onay bekleniyor
              </button>
            );
          }

          if (cta.approval === "rejected") {
            return (
              <button
                key={cta.role}
                type="button"
                onClick={() => void handleActivate(cta.role)}
                className={cn(
                  "whitespace-nowrap rounded-full border px-2.5 py-1.5 font-meta text-[0.7rem] font-semibold text-rose-800 sm:text-xs",
                  isCurrent
                    ? "border-rose-200 bg-rose-50"
                    : "border-rose-200/80 bg-rose-50/70 hover:bg-rose-100/80",
                )}
              >
                {label}: başvuru sonucu
              </button>
            );
          }

          return (
            <button
              key={cta.role}
              type="button"
              onClick={() => void handleActivate(cta.role)}
              className={cn(
                "whitespace-nowrap rounded-full border px-2.5 py-1.5 font-meta text-[0.7rem] font-semibold transition sm:text-xs",
                isCurrent
                  ? "border-primary bg-primary text-white shadow-sm shadow-primary/20"
                  : "border-primary/20 bg-white text-slate-800 hover:border-primary/40 hover:bg-primary/[0.04]",
                cta.canUseFullPanel ? "" : "opacity-80",
              )}
            >
              {isCurrent ? `${label} (açık)` : label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
