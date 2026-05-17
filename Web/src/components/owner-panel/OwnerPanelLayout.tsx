"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BrandName } from "@/components/ui/BrandName";
import { Button } from "@/components/ui/Button";
import { LogoIcon } from "@/components/ui/LogoIcon";
import { PanelAccessGuard } from "@/components/panels/PanelAccessGuard";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { PanelRoleSwitch } from "@/components/panels/PanelRoleSwitch";
import { FreeInternalAdBanner } from "@/components/plan/FreeInternalAdBanner";
import { PremiumUpsellModal } from "@/components/plan/PremiumUpsellModal";
import { OwnerProfileCard } from "@/components/owner-panel/OwnerProfileCard";
import { OwnerSubNav } from "@/components/owner-panel/OwnerSubNav";
import { useOwnerPanelStore } from "@/stores/useOwnerPanelStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType } from "@/lib/plan-gating";

type OwnerPanelLayoutProps = {
  children: ReactNode;
};

export function OwnerPanelLayout({ children }: OwnerPanelLayoutProps) {
  const planType = useUserSessionStore((s) => s.planType);
  const isLoggedIn = useUserSessionStore((s) => s.isLoggedIn);
  const effectivePlan = getEffectivePlanType({ planType });
  const isPremium = useMemo(() => effectivePlan === "premium", [effectivePlan]);
  const showFreeAd = effectivePlan === "free";
  const syncWithSubscriptionPlan = useOwnerPanelStore((s) => s.syncWithSubscriptionPlan);
  const [petsLoadError, setPetsLoadError] = useState<string | null>(null);
  const [profileLoadError, setProfileLoadError] = useState<string | null>(null);
  const [vetDirectoryError, setVetDirectoryError] = useState<string | null>(null);
  const [dashboardBundleError, setDashboardBundleError] = useState<string | null>(null);
  const [premiumModalOpen, setPremiumModalOpen] = useState(false);

  useEffect(() => {
    syncWithSubscriptionPlan(effectivePlan);
  }, [effectivePlan, syncWithSubscriptionPlan]);

  useEffect(() => {
    if (!isLoggedIn) return;
    let cancelled = false;
    void (async () => {
      const {
        reloadPetsFromSupabase,
        reloadProfileFromSupabase,
        loadDirectoryVeterinarians,
        loadDirectoryCaregivers,
        loadOwnerVetConnections,
        loadOwnerFavorites,
        loadOwnerAppointments,
        loadOwnerDashboardBundle,
      } = useOwnerPanelStore.getState();
      const [petErr, profErr, vetDirErr, vetConnErr, favErr, cgDirErr, dashErr] = await Promise.all([
        reloadPetsFromSupabase(),
        reloadProfileFromSupabase(),
        loadDirectoryVeterinarians(),
        loadOwnerVetConnections(),
        loadOwnerFavorites(),
        loadDirectoryCaregivers(),
        loadOwnerDashboardBundle(),
      ]);
      void loadOwnerAppointments();
      if (cancelled) return;
      setPetsLoadError(petErr);
      setProfileLoadError(profErr);
      setVetDirectoryError(vetDirErr ?? vetConnErr ?? favErr ?? cgDirErr);
      setDashboardBundleError(dashErr);
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn]);

  return (
    <PanelAccessGuard requiredRole="hayvan_sahibi">
    <div className="relative w-full min-w-0 max-w-full overflow-x-hidden min-h-screen bg-muted/40">
      <div
        className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-primary/10 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-accent/10 blur-3xl"
        aria-hidden
      />

      <header className="relative z-10 w-full min-w-0 max-w-full border-b border-primary/10 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex w-full min-w-0 max-w-7xl flex-col gap-2 px-4 py-3 sm:gap-2 sm:px-6 lg:px-8">
          <div className="flex w-full min-w-0 items-start justify-between gap-3 sm:items-center">
            <Link href="/" className="flex min-w-0 items-center gap-2 text-primary">
              <LogoIcon />
              <BrandName className="min-w-0 text-xl font-semibold tracking-tight sm:text-2xl" />
            </Link>
            <div className="shrink-0 text-right">
              <p className="font-meta text-xs font-semibold uppercase tracking-wide text-primary">
                Panel
              </p>
              <p className="font-meta text-sm font-bold text-slate-900">Hayvan sahibi</p>
            </div>
          </div>
          <div className="min-w-0 sm:flex sm:flex-wrap sm:items-center sm:justify-end sm:gap-3">
            <PanelRoleSwitch />
            <SignOutButton />
          </div>
        </div>
      </header>

      <div className="relative z-10 mx-auto w-full min-w-0 max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {petsLoadError ? (
          <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 font-sans text-sm text-amber-950">
            Hayvanlar yüklenemedi: {petsLoadError}
          </p>
        ) : null}
        {profileLoadError ? (
          <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 font-sans text-sm text-amber-950">
            Profil yüklenemedi: {profileLoadError}
          </p>
        ) : null}
        {vetDirectoryError ? (
          <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 font-sans text-sm text-amber-950">
            Veteriner rehberi, bağlantılar, favoriler veya bakıcı listesi yüklenemedi: {vetDirectoryError}
          </p>
        ) : null}
        {dashboardBundleError ? (
          <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 font-sans text-sm text-amber-950">
            Özet verileri (mesajlar, bildirimler, ziyaret özeti) yüklenemedi: {dashboardBundleError}
          </p>
        ) : null}

        <div className="mb-8 flex justify-end">
          {isPremium ? (
            <Button type="button" href="/panel/hayvan-sahibi/ayarlar#paket" variant="outline" size="md">
              Paket ayarları
            </Button>
          ) : (
            <Button type="button" variant="primary" size="md" onClick={() => setPremiumModalOpen(true)}>
              Premium’a geç
            </Button>
          )}
        </div>

        <div className="grid w-full min-w-0 max-w-full gap-8 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] xl:gap-10">
          <aside className="space-y-4 lg:sticky lg:top-8 lg:self-start">
            <OwnerProfileCard />
            <div className="rounded-2xl border border-primary/24 bg-gradient-to-br from-primary/[0.20] via-white to-accent/[0.18] p-4 font-sans text-sm text-slate-600 shadow-lg shadow-primary/22 lg:hidden">
              Menüyü aşağıda bulabilirsiniz.
            </div>
          </aside>

          <section className="min-w-0 space-y-6">
            <OwnerSubNav />
            {children}
            {showFreeAd ? <FreeInternalAdBanner /> : null}
          </section>
        </div>
      </div>

      <PremiumUpsellModal
        open={premiumModalOpen}
        onClose={() => setPremiumModalOpen(false)}
        feature="owner_panel_premium"
      />
    </div>
    </PanelAccessGuard>
  );
}
