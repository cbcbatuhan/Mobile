"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { resolveEntryPathForRole, resolvePostLoginPath } from "@/lib/role-routing";
import { PanelRoleSwitch } from "@/components/panels/PanelRoleSwitch";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { ROLE_LABELS, type UserRole } from "@/types/onboarding";

const ROLE_BADGE: Record<UserRole, string> = {
  veteriner: "V",
  bakici: "B",
  hayvan_sahibi: "H",
};

export function LoginRolePickerClient() {
  const router = useRouter();
  const isLoggedIn = useUserSessionStore((s) => s.isLoggedIn);
  const enrolledRoles = useUserSessionStore((s) => s.enrolledRoles);
  const roleSetupComplete = useUserSessionStore((s) => s.roleSetupComplete);
  const setActiveRole = useUserSessionStore((s) => s.setActiveRole);

  const sortedRoles = useMemo(() => {
    const order: UserRole[] = ["veteriner", "bakici", "hayvan_sahibi"];
    return order.filter((r) => enrolledRoles.includes(r));
  }, [enrolledRoles]);

  useEffect(() => {
    if (!isLoggedIn) {
      router.replace("/giris");
      return;
    }
    if (enrolledRoles.length === 0) {
      router.replace("/onboarding/roller");
      return;
    }
    if (enrolledRoles.length === 1) {
      router.replace(resolvePostLoginPath(enrolledRoles, roleSetupComplete));
    }
  }, [enrolledRoles, isLoggedIn, roleSetupComplete, router]);

  function handlePick(role: UserRole) {
    setActiveRole(role);
    router.push(resolveEntryPathForRole(role, roleSetupComplete));
  }

  if (!isLoggedIn || enrolledRoles.length <= 1) {
    return (
      <Card className="border-primary/26 bg-gradient-to-br from-white via-primary/[0.18] to-muted p-8 shadow-xl shadow-primary/25 sm:p-10">
        <p className="text-center font-sans text-sm text-slate-600">Yönlendiriliyorsunuz…</p>
      </Card>
    );
  }

  return (
    <Card className="border-primary/26 bg-gradient-to-br from-white via-primary/[0.18] to-muted p-6 shadow-xl shadow-primary/25 sm:p-10 lg:p-12">
      <div className="text-center">
        <p className="font-meta text-xs font-semibold uppercase tracking-[0.22em] text-primary">
          Oturum
        </p>
        <h2 className="mt-3 font-meta text-xl font-bold text-slate-900 sm:text-2xl">
          Hangi rol ile devam edelim?
        </h2>
        <p className="mt-3 font-sans text-sm leading-relaxed text-slate-600 sm:text-base">
          Kayıtlı rolleriniz arasından birini seçin; yalnızca eksik kalan kurulum adımları
          varsa o role özel olarak gösterilir.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
        {sortedRoles.map((role) => {
          const meta = ROLE_LABELS[role];
          const needsSetup = !roleSetupComplete[role];
          return (
            <button
              key={role}
              type="button"
              onClick={() => handlePick(role)}
              className={cn(
                "group flex min-h-[200px] flex-col rounded-[1.35rem] border-2 border-primary/10 bg-white p-6 text-left transition",
                "hover:border-primary/30 hover:shadow-md",
                "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              )}
            >
              <span
                className={cn(
                  "mb-4 inline-flex h-11 w-11 items-center justify-center rounded-full border font-meta text-sm font-bold",
                  "border-primary/15 bg-muted text-primary",
                )}
                aria-hidden
              >
                {ROLE_BADGE[role]}
              </span>
              <span className="font-meta text-lg font-bold text-slate-900">{meta.title}</span>
              <span className="mt-2 font-sans text-sm leading-relaxed text-slate-600">{meta.description}</span>
              {needsSetup ? (
                <span className="mt-auto pt-5 font-meta text-xs font-semibold uppercase tracking-wide text-primary">
                  Kurulum eksik
                </span>
              ) : (
                <span className="mt-auto pt-5 font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Panele git
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-10 w-full min-w-0 max-w-4xl text-left">
        <p className="font-meta text-sm font-bold text-slate-900">Rol ekle &amp; panellere hızlı geçiş</p>
        <p className="mt-1 font-sans text-sm text-slate-600">
          Eksik rolleri başlatabilir veya tamamlanmış profilleriniz arasında geçebilirsiniz. Yalnızca veteriner
          rolünde form ve admin onayı beklenir; hayvan sahibi ve bakıcı doğrudan panele gider.
        </p>
        <div className="mt-3 min-w-0 sm:flex sm:justify-end">
          <PanelRoleSwitch />
        </div>
      </div>
    </Card>
  );
}
