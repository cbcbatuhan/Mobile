"use client";

import type { ReactNode } from "react";
import { SimpleRolePanelLayout } from "@/components/panels/SimpleRolePanelLayout";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { PanelRoleSwitch } from "@/components/panels/PanelRoleSwitch";
import { CaregiverSubNav } from "@/components/caregiver-panel/CaregiverSubNav";
import { PanelAccessGuard } from "@/components/panels/PanelAccessGuard";

type Props = { children: ReactNode };

/** Bakıcı rolünde veteriner benzeri admin onay / bekleme ekranı uygulanmaz; doğrudan panel. */
export function CaregiverLayoutClient({ children }: Props) {
  return (
    <PanelAccessGuard requiredRole="bakici">
      <SimpleRolePanelLayout
        roleLabel="Bakıcı"
        headerActions={
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <PanelRoleSwitch />
            <SignOutButton />
          </div>
        }
        secondaryNav={<CaregiverSubNav />}
      >
        {children}
      </SimpleRolePanelLayout>
    </PanelAccessGuard>
  );
}
