"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/Button";
import { resolvePostLoginPath } from "@/lib/role-routing";
import { useUserSessionStore } from "@/stores/useUserSessionStore";

export function OnboardingCompleteActions() {
  const enrolledRoles = useUserSessionStore((s) => s.enrolledRoles);
  const roleSetupComplete = useUserSessionStore((s) => s.roleSetupComplete);

  const continueHref = useMemo(
    () => resolvePostLoginPath(enrolledRoles, roleSetupComplete),
    [enrolledRoles, roleSetupComplete],
  );

  return (
    <div className="mt-8 flex flex-col gap-3 sm:flex-row">
      <Button href="/" variant="outline" size="lg" className="w-full sm:w-auto">
        Ana sayfaya dön
      </Button>
      <Button href={continueHref} variant="accent" size="lg" className="w-full sm:w-auto">
        Uygulamaya devam et
      </Button>
    </div>
  );
}
