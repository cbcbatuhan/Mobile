"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SummaryStatCard } from "@/components/owner-panel/SummaryStatCard";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useCaregiverBadges, useCaregiverPanelStore } from "@/stores/useCaregiverPanelStore";
import { CAREGIVER_BADGE_LABELS } from "@/types/caregiver-panel";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { fetchCaregiverDashboardBundle } from "@/lib/supabase/caregiver-dashboard-bundle";
import { fetchCaregiverVerificationState } from "@/lib/supabase/caregiver-verification";
import { formatDateTimeTr } from "@/lib/format-tr";

export function CaregiverDashboardView() {
  const profile = useCaregiverPanelStore((s) => s.profile);
  const requests = useCaregiverPanelStore((s) => s.requests);
  const messages = useCaregiverPanelStore((s) => s.messages);
  const reviews = useCaregiverPanelStore((s) => s.reviews);
  const counts = useCaregiverPanelStore((s) => s.dashboardCounts);
  const ratingAvg = useCaregiverPanelStore((s) => s.dashboardRatingAvg);
  const systemNotifications = useCaregiverPanelStore((s) => s.systemNotifications);
  const syncFromCaregiverDashboardBundle = useCaregiverPanelStore((s) => s.syncFromCaregiverDashboardBundle);
  const setVerificationState = useCaregiverPanelStore((s) => s.setCaregiverVerificationState);

  const [loadBusy, setLoadBusy] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [loadOk, setLoadOk] = useState(false);

  const reload = useCallback(async () => {
    setLoadErr(null);
    setLoadBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const [bundle, verificationState] = await Promise.all([
        fetchCaregiverDashboardBundle(supabase),
        fetchCaregiverVerificationState(supabase).catch(() => null),
      ]);
      syncFromCaregiverDashboardBundle(bundle);
      if (verificationState) setVerificationState(verificationState);
      setLoadOk(true);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Özet yüklenemedi.");
      setLoadOk(false);
    } finally {
      setLoadBusy(false);
    }
  }, [syncFromCaregiverDashboardBundle, setVerificationState]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadErr(null);
      setLoadBusy(true);
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        const [bundle, verificationState] = await Promise.all([
          fetchCaregiverDashboardBundle(supabase),
          fetchCaregiverVerificationState(supabase).catch(() => null),
        ]);
        if (cancelled) return;
        syncFromCaregiverDashboardBundle(bundle);
        if (verificationState) setVerificationState(verificationState);
        setLoadOk(true);
      } catch (e) {
        if (!cancelled) {
          setLoadErr(e instanceof Error ? e.message : "Özet yüklenemedi.");
          setLoadOk(false);
        }
      } finally {
        if (!cancelled) setLoadBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [syncFromCaregiverDashboardBundle, setVerificationState]);

  const stats = useMemo(
    () => ({
      active: counts.careActive,
      pending: counts.carePending,
      /** Veritabanında ayrı randevu tarihi olmadan: açık (bekleyen + aktif) talep toplamı. */
      openPipeline: counts.careOpenPipeline,
      unread: counts.unreadMessages,
      avg: ratingAvg,
      completed: counts.careCompleted,
      reviewsCount: counts.reviewsPublished,
      reviews30d: counts.reviewsLast30Days,
      activeLinks: counts.activeOwnerLinks,
      notifUnread: counts.unreadNotifications,
    }),
    [counts, ratingAvg],
  );

  const badges = useCaregiverBadges();

  const isEmptySnapshot =
    loadOk &&
    !loadErr &&
    stats.active === 0 &&
    stats.pending === 0 &&
    stats.completed === 0 &&
    stats.openPipeline === 0 &&
    stats.unread === 0 &&
    stats.reviewsCount === 0 &&
    systemNotifications.length === 0;

  const avgDisplay = stats.reviewsCount === 0 ? "—" : stats.avg.toFixed(1);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div>
          <p className="font-meta text-xs font-semibold uppercase tracking-[0.2em] text-primary">Özet</p>
          <h1 className="mt-2 font-meta text-2xl font-bold text-slate-900 sm:text-3xl">
            Merhaba, {profile.firstName}
          </h1>
          <p className="mt-2 max-w-2xl font-sans text-sm text-slate-600">
            Operasyonel durumunuzu tek bakışta görün; veriler hesabınıza göre sunucudan yüklenir.
          </p>
        </div>
        <Button type="button" variant="outline" size="md" disabled={loadBusy} onClick={() => void reload()}>
          {loadBusy ? "Yenileniyor…" : "Yenile"}
        </Button>
      </div>

      {loadErr ? (
        <Card className="border-rose-200/80 bg-rose-50/40 p-4 sm:p-5">
          <p className="font-sans text-sm text-rose-900">Özet verileri yüklenemedi: {loadErr}</p>
          <Button type="button" className="mt-3" variant="accent" size="md" onClick={() => void reload()}>
            Tekrar dene
          </Button>
        </Card>
      ) : null}

      {loadBusy && !loadErr ? (
        <Card className="border-primary/20 bg-white/80 p-5 sm:p-6">
          <p className="font-sans text-sm text-slate-600">Özet verileri yükleniyor…</p>
        </Card>
      ) : null}

      {isEmptySnapshot ? (
        <Card className="border-primary/15 bg-muted/40 p-5 sm:p-6">
          <p className="font-meta text-sm font-semibold text-slate-900">Henüz kayıtlı aktivite yok</p>
          <p className="mt-1 font-sans text-sm text-slate-600">
            Talep, mesaj veya değerlendirme oluştuğunda özet kartları burada dolar. Talepler ve müsaitlik için ilgili
            sekmeleri kullanın.
          </p>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryStatCard title="Aktif bakım talepleri" eyebrow="Talepler" href="/panel/bakici/talepler" tone={0}>
          <p className="font-meta text-3xl font-bold text-primary">{stats.active}</p>
          <p className="mt-1 text-xs text-slate-500">Onaylanmış ve devam eden işler.</p>
        </SummaryStatCard>
        <SummaryStatCard title="Bekleyen istekler" eyebrow="Talepler" href="/panel/bakici/talepler" tone={1}>
          <p className="font-meta text-3xl font-bold text-primary">{stats.pending}</p>
          <p className="mt-1 text-xs text-slate-500">Yanıt bekleyen talepler.</p>
        </SummaryStatCard>
        <SummaryStatCard title="Yaklaşan randevular" eyebrow="Takvim" href="/panel/bakici/musaitlik" tone={2}>
          <p className="font-meta text-3xl font-bold text-primary">{stats.openPipeline}</p>
          <p className="mt-1 text-xs text-slate-500">
            İptal edilmemiş bekleyen ve aktif bakım taleplerinizin toplamı (takvim müsaitliği ayrı kayıt).
          </p>
        </SummaryStatCard>
        <SummaryStatCard title="Okunmamış mesajlar" eyebrow="Mesajlar" href="/panel/bakici/mesajlar" tone={3}>
          <p className="font-meta text-3xl font-bold text-primary">{stats.unread}</p>
          <p className="mt-1 text-xs text-slate-500">Sahiplerden gelen okunmamış iletiler.</p>
        </SummaryStatCard>
        <SummaryStatCard title="Ortalama puan" eyebrow="Değerlendirmeler" href="/panel/bakici/degerlendirmeler" tone={0}>
          <p className="font-meta text-3xl font-bold text-primary">
            {avgDisplay}{" "}
            {stats.reviewsCount > 0 ? (
              <span className="text-lg text-amber-600">★</span>
            ) : (
              <span className="text-sm font-sans font-normal text-slate-500">(yorum yok)</span>
            )}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.reviewsCount} yayınlanmış değerlendirme; son 30 günde {stats.reviews30d} yeni yorum.
          </p>
        </SummaryStatCard>
        <SummaryStatCard title="Tamamlanan bakım" eyebrow="Geçmiş" href="/panel/bakici/talepler" tone={1}>
          <p className="font-meta text-3xl font-bold text-primary">{stats.completed}</p>
          <p className="mt-1 text-xs text-slate-500">Tamamlanan talep sayısı.</p>
        </SummaryStatCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-primary/20 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-meta text-sm font-bold text-slate-900">Sistem bildirimleri</p>
            {stats.notifUnread > 0 ? (
              <span className="rounded-full bg-primary/15 px-2.5 py-0.5 font-meta text-xs font-semibold text-primary">
                {stats.notifUnread} okunmamış
              </span>
            ) : (
              <span className="font-sans text-xs text-slate-500">Okunmamış yok</span>
            )}
          </div>
          <p className="mt-1 font-sans text-xs text-slate-500">
            Yalnızca size iletilen kayıtlar; aktif sahip bağlantısı:{" "}
            <span className="font-semibold text-slate-700">{stats.activeLinks}</span>.
          </p>
          <ul className="mt-4 max-h-56 space-y-3 overflow-y-auto pr-1">
            {systemNotifications.length === 0 ? (
              <li className="font-sans text-sm text-slate-500">Henüz bildirim yok.</li>
            ) : (
              systemNotifications.map((n) => (
                <li
                  key={n.id}
                  className={`rounded-lg border px-3 py-2.5 text-sm ${
                    n.readAt ? "border-slate-200/80 bg-slate-50/60" : "border-primary/25 bg-primary/[0.06]"
                  }`}
                >
                  <p className="font-meta text-xs font-semibold text-primary">{n.title}</p>
                  <p className="mt-0.5 line-clamp-2 font-sans text-xs text-slate-600">{n.body}</p>
                  <p className="mt-1 font-sans text-[11px] text-slate-400">
                    {n.createdAt ? formatDateTimeTr(n.createdAt) : ""}
                    {n.kind ? ` · ${n.kind}` : ""}
                  </p>
                </li>
              ))
            )}
          </ul>
        </Card>

        <Card className="border-primary/22 bg-gradient-to-br from-white via-primary/[0.08] to-muted p-5 sm:p-6">
          <p className="font-meta text-sm font-bold text-slate-900">Güven rozetleri</p>
          <p className="mt-1 font-sans text-sm text-slate-600">
            Profil doğrulama, tamamlanan işler ve değerlendirmelerinize göre hesaplanır.
          </p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {badges.length === 0 ? (
              <li className="font-sans text-sm text-slate-500">
                Henüz rozet yok — doğrulama ve yorumlarınızı tamamlayın.
              </li>
            ) : (
              badges.map((id) => (
                <li
                  key={id}
                  className="rounded-full border border-primary/20 bg-primary/5 px-4 py-2 font-meta text-xs font-semibold text-primary"
                >
                  {CAREGIVER_BADGE_LABELS[id].title}
                </li>
              ))
            )}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button href="/panel/bakici/guven" variant="outline" size="md">
              Güven & doğrulama
            </Button>
            <Button href="/panel/bakici/profil" variant="accent" size="md">
              Profili düzenle
            </Button>
          </div>
        </Card>
      </div>

      <p className="text-center font-sans text-xs text-slate-500">
        Çoklu rol oturumunda{" "}
        <Link href="/giris/roller" className="font-semibold text-primary underline-offset-2 hover:underline">
          rol seçimine
        </Link>{" "}
        dönebilirsiniz.
      </p>
    </div>
  );
}
