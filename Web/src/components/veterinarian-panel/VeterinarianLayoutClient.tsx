"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import { SimpleRolePanelLayout } from "@/components/panels/SimpleRolePanelLayout";
import { PanelAccessGuard } from "@/components/panels/PanelAccessGuard";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { PanelRoleSwitch } from "@/components/panels/PanelRoleSwitch";
import { VeterinarianSubNav } from "@/components/veterinarian-panel/VeterinarianSubNav";
import { VeterinarianPendingScreen } from "@/components/veterinarian-panel/VeterinarianPendingScreen";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";

type Props = { children: ReactNode };

function VeterinarianProfileHydration() {
  const reload = useVeterinarianPanelStore((s) => s.reloadProfileFromSupabase);
  useEffect(() => {
    void reload();
  }, [reload]);
  return null;
}

function VeterinarianConnectionsHydration() {
  useEffect(() => {
    void useVeterinarianPanelStore.getState().loadVetConnectionsFromSupabase();
  }, []);
  return null;
}

function VeterinarianPatientsHydration() {
  useEffect(() => {
    void useVeterinarianPanelStore.getState().loadPatientsFromSupabase();
  }, []);
  return null;
}

function VeterinarianDashboardDataHydration() {
  useEffect(() => {
    void useVeterinarianPanelStore.getState().loadVetDashboardSummary();
  }, []);
  return null;
}

function VeterinarianAppointmentsDataHydration() {
  useEffect(() => {
    void useVeterinarianPanelStore.getState().loadVetAppointmentsFromSupabase();
  }, []);
  return null;
}

/**
 * Eski oturumlar: `veterinarianAccessStatus` null/undefined → tam erişim (geriye dönük uyum).
 * Yeni onboarding: `pending` (veya ileride `rejected`) → sınırlı ekran.
 */
export function VeterinarianLayoutClient({ children }: Props) {
  const status = useUserSessionStore((s) => s.veterinarianAccessStatus);

  if (status === "pending") {
    return (
      <PanelAccessGuard requiredRole="veteriner">
        <SimpleRolePanelLayout
          roleLabel="Veteriner"
          headerActions={
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <PanelRoleSwitch />
              <SignOutButton />
            </div>
          }
        >
          <VeterinarianProfileHydration />
          <VeterinarianPendingScreen kind="pending" />
        </SimpleRolePanelLayout>
      </PanelAccessGuard>
    );
  }
  if (status === "rejected") {
    return (
      <PanelAccessGuard requiredRole="veteriner">
        <SimpleRolePanelLayout
          roleLabel="Veteriner"
          headerActions={
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <PanelRoleSwitch />
              <SignOutButton />
            </div>
          }
        >
          <VeterinarianProfileHydration />
          <VeterinarianPendingScreen kind="rejected" />
        </SimpleRolePanelLayout>
      </PanelAccessGuard>
    );
  }

  return (
    <PanelAccessGuard requiredRole="veteriner">
      <SimpleRolePanelLayout
        roleLabel="Veteriner"
        headerActions={
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <PanelRoleSwitch />
            <SignOutButton />
          </div>
        }
        secondaryNav={<VeterinarianSubNav />}
      >
        <VeterinarianProfileHydration />
        <VeterinarianConnectionsHydration />
        <VeterinarianPatientsHydration />
        <VeterinarianDashboardDataHydration />
        <VeterinarianAppointmentsDataHydration />
        {children}
      </SimpleRolePanelLayout>
    </PanelAccessGuard>
  );
}
