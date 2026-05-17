"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { DirectoryProfileModal } from "@/components/owner-panel/DirectoryProfileModal";
import { ownerVeterinarianDetailPath } from "@/components/owner-panel/VeterinarianPublicDetailView";
import { SummaryStatCard } from "@/components/owner-panel/SummaryStatCard";
import { LinkedVeterinarianPanel } from "@/components/owner-panel/LinkedVeterinarianPanel";
import { CaregiverCard } from "@/components/owner-panel/CaregiverCard";
import { VeterinarianSummaryCard } from "@/components/owner-panel/VeterinarianSummaryCard";
import { PremiumUpsellModal } from "@/components/plan/PremiumUpsellModal";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Link from "next/link";
import { getCaregiverById, useOwnerPanelStore } from "@/stores/useOwnerPanelStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType, type OwnerUpsellFeature } from "@/lib/plan-gating";
import { formatDateTr, formatDateTimeTr } from "@/lib/format-tr";
import { todayIsoLocal } from "@/lib/vaccination-dates";
import { computeVaccinationRecordStatus } from "@/lib/vaccination-status";
import type { SharedOwnerAppointment } from "@/types/appointment-bridge";
import type { OwnerSystemNotification, Pet } from "@/types/owner-panel";

function upcomingAppointments(items: SharedOwnerAppointment[], ownerAbId: string, today: string) {
  return items
    .filter((a) => a.ownerAnimaBuddyId === ownerAbId)
    .filter((a) => {
      if (a.status === "pending") return true;
      if (a.status === "confirmed") return a.date >= today;
      return false;
    })
    .sort((a, b) => {
      const d = a.date.localeCompare(b.date);
      if (d !== 0) return d;
      return a.timeLabel.localeCompare(b.timeLabel);
    })
    .slice(0, 6);
}

const PREVIEW_LIMIT = 2;

type VaxAlert = { petId: string; petName: string; line: string; date: string; status: string };

const VAX_STATUS_LABEL: Record<string, string> = {
  gecikti: "Gecikmiş",
  bugun: "Bugün",
  yaklasiyor: "Yaklaşan",
  onay_bekleniyor: "Onay bekliyor",
};

/** Her hayvan için yalnızca takvimde en yakın (en erken tarihli) uyarılı aşı kaydı. */
function vaccinationNearestAlertPerPet(pets: Pet[], today: string): VaxAlert[] {
  const perPet: VaxAlert[] = [];
  for (const p of pets) {
    const candidates: VaxAlert[] = [];
    for (const c of p.vaccinationCards) {
      const st = computeVaccinationRecordStatus(c, today);
      if (st === "gecikti" || st === "onay_bekleniyor" || st === "bugun" || st === "yaklasiyor") {
        const due = c.applicationDate || c.nextDueDate || "";
        if (!due) continue;
        candidates.push({
          petId: p.id,
          petName: p.name,
          line: c.vaccineName,
          date: due,
          status: st,
        });
      }
    }
    if (!candidates.length) continue;
    candidates.sort((a, b) => a.date.localeCompare(b.date));
    perPet.push(candidates[0]);
  }
  return perPet.sort((a, b) => a.date.localeCompare(b.date));
}

function FootLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="font-meta text-xs font-semibold text-primary underline-offset-2 hover:underline">
      {children}
    </Link>
  );
}

function NotificationChips({ items }: { items: OwnerSystemNotification[] }) {
  if (!items.length) {
    return <p className="font-sans text-sm text-slate-500">Bildirim yok.</p>;
  }
  return (
    <div className="flex gap-3 overflow-x-auto pb-1 [-webkit-overflow-scrolling:touch]">
      {items.map((n) => (
        <article
          key={n.id}
          className="w-[min(100%,280px)] shrink-0 rounded-xl border border-slate-200/80 bg-white/95 p-3 shadow-sm sm:w-56"
        >
          <p className="line-clamp-2 font-meta text-xs font-bold text-slate-900">{n.title}</p>
          <p className="mt-1 line-clamp-2 font-sans text-xs text-slate-600">{n.body}</p>
          <p className="mt-2 font-meta text-[10px] text-slate-400">
            {formatDateTimeTr(n.createdAt)}
            {n.readAt == null ? " · Okunmadı" : ""}
          </p>
        </article>
      ))}
    </div>
  );
}

export function DashboardView() {
  const router = useRouter();
  const [profileTarget, setProfileTarget] = useState<{ kind: "caregiver"; id: string } | null>(null);
  const [upsell, setUpsell] = useState<OwnerUpsellFeature | null>(null);
  const [msgBusyId, setMsgBusyId] = useState<string | null>(null);
  const planType = useUserSessionStore((s) => s.planType);
  const isPremium = useMemo(() => getEffectivePlanType({ planType }) === "premium", [planType]);
  const isLoggedIn = useUserSessionStore((s) => s.isLoggedIn);
  const pets = useOwnerPanelStore((s) => s.pets);
  const profile = useOwnerPanelStore((s) => s.profile);
  const messages = useOwnerPanelStore((s) => s.messages);
  const favoriteIds = useOwnerPanelStore((s) => s.favoriteCaregiverIds);
  const favoriteCgPending = useOwnerPanelStore((s) => s.favoriteCaregiverTogglePending);
  const directoryCaregivers = useOwnerPanelStore((s) => s.directoryCaregivers);
  const viewedIds = useOwnerPanelStore((s) => s.viewedCaregiverIds);
  const workedIds = useOwnerPanelStore((s) => s.workedCaregiverIds);
  const lastVisits = useOwnerPanelStore((s) => s.lastVetVisits);
  const ownerAppointments = useOwnerPanelStore((s) => s.ownerAppointments);
  const ownerAppointmentsLoaded = useOwnerPanelStore((s) => s.ownerAppointmentsLoaded);
  const ownerAppointmentsError = useOwnerPanelStore((s) => s.ownerAppointmentsError);
  const careRequests = useOwnerPanelStore((s) => s.careRequests);
  const systemNotifications = useOwnerPanelStore((s) => s.systemNotifications);
  const ownerDashboardLoading = useOwnerPanelStore((s) => s.ownerDashboardLoading);
  const ownerDashboardError = useOwnerPanelStore((s) => s.ownerDashboardError);
  const loadOwnerDashboardBundle = useOwnerPanelStore((s) => s.loadOwnerDashboardBundle);
  const loadOwnerAppointments = useOwnerPanelStore((s) => s.loadOwnerAppointments);
  const toggleFavorite = useOwnerPanelStore((s) => s.toggleFavoriteCaregiver);
  const sendVetConnectionRequest = useOwnerPanelStore((s) => s.sendVetConnectionRequest);
  const cancelVetConnectionRequestForVet = useOwnerPanelStore((s) => s.cancelVetConnectionRequestForVet);
  const removeLinkedVeterinarian = useOwnerPanelStore((s) => s.removeLinkedVeterinarian);
  const directoryVeterinarians = useOwnerPanelStore((s) => s.directoryVeterinarians);
  const linkedIds = useOwnerPanelStore((s) => s.linkedVeterinarianIds);
  const pendingVetIds = useOwnerPanelStore((s) => s.pendingVetConnectionIds);
  const linkedVets = useOwnerPanelStore((s) => s.linkedVeterinarians);
  const [vetActionErr, setVetActionErr] = useState<string | null>(null);
  const [favoriteErr, setFavoriteErr] = useState<string | null>(null);

  const refreshSnapshot = useCallback(() => {
    void Promise.all([loadOwnerDashboardBundle(), loadOwnerAppointments()]);
  }, [loadOwnerDashboardBundle, loadOwnerAppointments]);

  useEffect(() => {
    if (!isLoggedIn) return;
    void Promise.all([
      useOwnerPanelStore.getState().loadDirectoryVeterinarians(),
      useOwnerPanelStore.getState().loadOwnerVetConnections(),
      useOwnerPanelStore.getState().loadDirectoryCaregivers(),
      useOwnerPanelStore.getState().loadOwnerFavorites(),
    ]);
  }, [isLoggedIn]);

  useEffect(() => {
    if (!isLoggedIn) return;
    refreshSnapshot();
  }, [isLoggedIn, refreshSnapshot]);

  const today = todayIsoLocal();
  const unread = useMemo(
    () => (isPremium ? messages.reduce((acc, m) => acc + m.unreadCount, 0) : 0),
    [isPremium, messages],
  );

  const upcomingVax = useMemo(() => {
    return pets
      .filter((p) => p.nextVaccineDate && p.nextVaccineLabel)
      .map((p) => ({
        id: p.id,
        line: `${p.name}: ${p.nextVaccineLabel}`,
        date: p.nextVaccineDate as string,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [pets]);

  const vaxAlerts = useMemo(() => vaccinationNearestAlertPerPet(pets, today), [pets, today]);

  const apptUpcoming = useMemo(
    () => upcomingAppointments(ownerAppointments, profile.animaBuddyId, today),
    [ownerAppointments, profile.animaBuddyId, today],
  );

  const activeCareList = useMemo(
    () => careRequests.filter((c) => c.status === "beklemede" || c.status === "devam"),
    [careRequests],
  );
  const activeCareCount = activeCareList.length;

  const favoritePreviewAll = useMemo(() => {
    return favoriteIds.flatMap((id) => {
      const c = getCaregiverById(id);
      return c ? [c] : [];
    });
  }, [favoriteIds, directoryCaregivers]);
  const favoritePreview = useMemo(
    () => favoritePreviewAll.slice(0, PREVIEW_LIMIT),
    [favoritePreviewAll],
  );

  const suggestionCaregivers = useMemo(() => {
    const set = new Set([...workedIds, ...viewedIds]);
    return directoryCaregivers.filter((c) => set.has(c.id));
  }, [directoryCaregivers, viewedIds, workedIds]);

  async function tryToggleFavoriteCaregiver(caregiverId: string) {
    setFavoriteErr(null);
    const err = await toggleFavorite(caregiverId);
    if (err) setFavoriteErr(err);
  }

  function tryOpenCaregiverProfile(id: string) {
    setProfileTarget({ kind: "caregiver", id });
  }

  function openMessagesWithCaregiver(caregiverId: string) {
    if (!isPremium) {
      setUpsell("messages");
      return;
    }
    setMsgBusyId(caregiverId);
    try {
      router.push(`/panel/hayvan-sahibi/mesajlar?startCaregiver=${encodeURIComponent(caregiverId)}`);
    } finally {
      setMsgBusyId(null);
    }
  }

  function openVeterinarianProfile(id: string) {
    if (!isPremium) {
      setUpsell("directory_detail");
      return;
    }
    router.push(ownerVeterinarianDetailPath(id));
  }

  async function tryVetConnect(vetId: string) {
    setVetActionErr(null);
    if (!isPremium) {
      setUpsell("vet_connection");
      return;
    }
    const err = await sendVetConnectionRequest(vetId);
    if (err) setVetActionErr(err);
  }

  const notifStrip = useMemo(() => systemNotifications.slice(0, 8), [systemNotifications]);
  const unreadNotifCount = useMemo(
    () => systemNotifications.filter((n) => n.readAt == null).length,
    [systemNotifications],
  );

  return (
    <div className="space-y-8">
      <PremiumUpsellModal open={upsell !== null} onClose={() => setUpsell(null)} feature={upsell ?? "generic"} />
      <DirectoryProfileModal
        open={profileTarget !== null}
        onClose={() => setProfileTarget(null)}
        target={profileTarget}
        onRequestPremium={(f) => setUpsell(f)}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-meta text-2xl font-bold text-slate-900">Özet</h2>
          <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
            Kayıtlarınız sunucudan yüklenir; bu sayfaya her gelişinizde veriler yenilenir.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="md" disabled={ownerDashboardLoading} onClick={() => refreshSnapshot()}>
            {ownerDashboardLoading ? "Yenileniyor…" : "Yenile"}
          </Button>
        </div>
      </div>

      {ownerDashboardError ? (
        <Card className="border-rose-200 bg-rose-50/90 p-4 font-sans text-sm text-rose-900">
          <p>{ownerDashboardError}</p>
          <Button type="button" variant="outline" size="md" className="mt-3" onClick={() => void loadOwnerDashboardBundle()}>
            Özeti tekrar yükle
          </Button>
        </Card>
      ) : null}

      {ownerDashboardLoading ? (
        <p className="font-sans text-sm text-slate-600" aria-live="polite">
          Özet verileri güncelleniyor…
        </p>
      ) : null}

      {vetActionErr ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 font-sans text-sm text-amber-950">{vetActionErr}</p>
      ) : null}
      {favoriteErr ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 font-sans text-sm text-rose-900">{favoriteErr}</p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SummaryStatCard
          title="Genel durum"
          tone={0}
          compact
          footer={<FootLink href="/panel/hayvan-sahibi/hayvanlar">Hayvanlarım</FootLink>}
        >
          <ul className="space-y-1.5 text-slate-800">
            <li>
              <span className="font-semibold">{pets.length}</span> kayıtlı hayvan
            </li>
            <li>
              <span className="font-semibold">{linkedVets.length}</span> bağlı veteriner
            </li>
            <li>
              <span className="font-semibold">{activeCareCount}</span> açık bakım talebi
            </li>
            <li>
              <span className="font-semibold">{unreadNotifCount}</span> okunmamış bildirim
            </li>
          </ul>
        </SummaryStatCard>

        <SummaryStatCard
          title="Yaklaşan aşılar"
          tone={1}
          compact
          footer={
            upcomingVax.length > PREVIEW_LIMIT ? (
              <FootLink href="/panel/hayvan-sahibi/hayvanlar">Tümünü gör</FootLink>
            ) : upcomingVax.length ? (
              <FootLink href="/panel/hayvan-sahibi/hayvanlar">Hayvanlarım</FootLink>
            ) : null
          }
        >
          {upcomingVax.length ? (
            <ul className="space-y-1.5">
              {upcomingVax.slice(0, PREVIEW_LIMIT).map((u) => (
                <li key={u.id}>
                  <Link
                    href={`/panel/hayvan-sahibi/hayvanlar/${u.id}`}
                    className="flex flex-col rounded-lg py-0.5 transition hover:bg-primary/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="line-clamp-2 font-semibold text-slate-800">{u.line}</span>
                    <span className="text-xs text-slate-500">{formatDateTr(u.date)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm leading-snug">Planlı sonraki aşı yok veya kayıt ekleyin.</p>
          )}
        </SummaryStatCard>

        <SummaryStatCard
          title="Aşı uyarıları"
          tone={2}
          compact
          footer={
            vaxAlerts.length > PREVIEW_LIMIT ? (
              <FootLink href="/panel/hayvan-sahibi/hayvanlar">Tümünü gör</FootLink>
            ) : vaxAlerts.length ? (
              <FootLink href="/panel/hayvan-sahibi/hayvanlar">Hayvan detayı</FootLink>
            ) : null
          }
        >
          {vaxAlerts.length ? (
            <ul className="space-y-1.5">
              {vaxAlerts.slice(0, PREVIEW_LIMIT).map((u) => (
                <li key={u.petId}>
                  <Link
                    href={`/panel/hayvan-sahibi/hayvanlar/${u.petId}`}
                    className="flex flex-col rounded-lg py-0.5 transition hover:bg-primary/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="line-clamp-2 font-semibold text-slate-800">
                      {u.petName}: {u.line}
                    </span>
                    <span className="text-xs text-slate-500">
                      {formatDateTr(u.date)} · {VAX_STATUS_LABEL[u.status] ?? u.status}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm leading-snug">Uyarılı aşı kaydı yok.</p>
          )}
        </SummaryStatCard>

        <SummaryStatCard
          title="Yaklaşan randevular"
          tone={3}
          compact
          onPress={!isPremium ? () => setUpsell("owner_appointments") : undefined}
          footer={
            isPremium ? (
              <FootLink href="/panel/hayvan-sahibi/randevular">
                {apptUpcoming.length > PREVIEW_LIMIT ? "Tümünü gör" : "Randevulara git"}
              </FootLink>
            ) : null
          }
        >
          {!isPremium ? (
            <p className="text-sm leading-snug text-slate-600">Randevu özeti Premium ile açılır.</p>
          ) : !ownerAppointmentsLoaded ? (
            <p className="text-sm text-slate-600">Yükleniyor…</p>
          ) : ownerAppointmentsError ? (
            <p className="text-sm text-rose-700">{ownerAppointmentsError}</p>
          ) : apptUpcoming.length ? (
            <ul className="space-y-1.5">
              {apptUpcoming.slice(0, PREVIEW_LIMIT).map((a) => (
                <li key={a.id} className="min-w-0">
                  <span className="line-clamp-2 font-semibold text-slate-800">
                    {a.vetDisplayName} — {a.petName}
                  </span>
                  <span className="text-xs text-slate-500">
                    {formatDateTr(a.date)} {a.timeLabel}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm leading-snug">Yakın tarihte randevu yok.</p>
          )}
        </SummaryStatCard>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SummaryStatCard
          title="Son veteriner ziyaretleri"
          tone={0}
          compact
          footer={
            lastVisits.length > PREVIEW_LIMIT ? (
              <FootLink href="/panel/hayvan-sahibi/hayvanlar">Tümünü gör</FootLink>
            ) : lastVisits.length ? (
              <FootLink href="/panel/hayvan-sahibi/hayvanlar">Hayvanlarım</FootLink>
            ) : null
          }
        >
          {lastVisits.length ? (
            <ul className="space-y-1.5">
              {lastVisits.slice(0, PREVIEW_LIMIT).map((v) => (
                <li key={v.id} className="min-w-0">
                  <span className="line-clamp-2 font-semibold text-slate-800">
                    {v.petName} — {v.clinicName}
                  </span>
                  <span className="block text-xs text-slate-500">{formatDateTr(v.date)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm leading-snug">Ziyaret raporu yok.</p>
          )}
        </SummaryStatCard>

        <SummaryStatCard
          title="Okunmamış mesajlar"
          tone={1}
          compact
          onPress={!isPremium ? () => setUpsell("messages") : undefined}
          footer={isPremium ? <FootLink href="/panel/hayvan-sahibi/mesajlar">Mesajlara git</FootLink> : null}
        >
          <p className="font-meta text-3xl font-bold text-primary">{isPremium ? unread : "—"}</p>
          <p className="mt-1 text-xs leading-snug text-slate-500">
            {isPremium ? "Liste Mesajlar sekmesinde." : "Premium ile açılır."}
          </p>
        </SummaryStatCard>

        <SummaryStatCard
          title="Aktif bakım talepleri"
          tone={2}
          compact
          onPress={!isPremium ? () => setUpsell("owner_care_requests") : undefined}
          footer={
            isPremium ? (
              <FootLink href="/panel/hayvan-sahibi/bakim-talepleri">
                {activeCareCount > PREVIEW_LIMIT ? "Tümünü gör" : "Taleplere git"}
              </FootLink>
            ) : null
          }
        >
          {!isPremium ? (
            <p className="text-sm leading-snug text-slate-600">Premium ile açılır.</p>
          ) : activeCareCount ? (
            <ul className="space-y-1.5">
              {activeCareList.slice(0, PREVIEW_LIMIT).map((c) => (
                  <li key={c.id} className="min-w-0">
                    <span className="line-clamp-2 font-semibold text-slate-800">{c.title}</span>
                    <span className="block text-xs font-normal text-slate-500">
                      {c.petName} · {c.status === "beklemede" ? "Beklemede" : "Devam"}
                    </span>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="text-sm leading-snug">Açık talep yok.</p>
          )}
        </SummaryStatCard>

        <SummaryStatCard
          title="Bakıcılar (favoriler)"
          tone={3}
          compact
          footer={
            <FootLink href="/panel/hayvan-sahibi/bakicilar">
              {favoritePreviewAll.length > PREVIEW_LIMIT ? "Tümünü gör" : "Bakıcılar"}
            </FootLink>
          }
        >
          {favoritePreview.length ? (
            <ul className="space-y-1.5">
              {favoritePreview.slice(0, PREVIEW_LIMIT).map((c) => (
                <li key={c.id} className="line-clamp-2 font-semibold text-slate-800">
                  {c.name}{" "}
                  <span className="text-xs font-normal text-slate-500">★ {c.rating.toFixed(1)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm leading-snug">Favori yok.</p>
          )}
        </SummaryStatCard>
      </div>

      <section
        className="rounded-2xl border border-primary/20 bg-gradient-to-r from-white via-muted/40 to-primary/[0.08] p-4 shadow-md shadow-primary/10 sm:p-5"
        aria-labelledby="dash-notif-heading"
      >
        <div className="flex flex-col gap-4 landscape:flex-row landscape:items-stretch lg:flex-row lg:items-stretch">
          <div className="shrink-0 lg:w-52">
            <h3 id="dash-notif-heading" className="font-meta text-base font-bold text-slate-900">
              Sistem bildirimleri
            </h3>
            <p className="mt-1 font-sans text-xs text-slate-600">
              {unreadNotifCount > 0 ? (
                <>
                  <span className="font-semibold text-primary">{unreadNotifCount}</span> okunmamış
                </>
              ) : (
                "Tümü okundu veya bildirim yok."
              )}
            </p>
            {systemNotifications.length > notifStrip.length ? (
              <p className="mt-3">
                <FootLink href="/panel/hayvan-sahibi/ayarlar">Bildirim tercihleri</FootLink>
              </p>
            ) : null}
          </div>
          <div className="min-h-[112px] min-w-0 flex-1 rounded-xl border border-slate-200/60 bg-white/80 p-3 sm:min-h-[120px]">
            <NotificationChips items={notifStrip} />
          </div>
        </div>
      </section>

      <LinkedVeterinarianPanel onViewVetProfile={(id) => openVeterinarianProfile(id)} />

      <section className="space-y-4">
        <div>
          <p className="font-meta text-xs font-semibold uppercase tracking-wide text-primary">Önerilen profesyoneller</p>
          <h3 className="mt-1 font-meta text-xl font-bold text-slate-900">Daha önce baktığınız veya çalıştığınız bakıcılar</h3>
          <p className="mt-2 max-w-2xl font-sans text-sm text-slate-600">
            Kartlardan favoriye ekleyebilir, müsaitlik ve puan bilgisini hızlıca görebilirsiniz.
          </p>
        </div>
        {suggestionCaregivers.length === 0 ? (
          <p className="font-sans text-sm text-slate-500">Rehberde görüntülediğiniz bakıcı yok; Bakıcılar sekmesinden keşfedin.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {suggestionCaregivers.map((c) => (
              <CaregiverCard
                key={c.id}
                caregiver={c}
                favorited={favoriteIds.includes(c.id)}
                onViewProfile={() => tryOpenCaregiverProfile(c.id)}
                onToggleFavorite={() => void tryToggleFavoriteCaregiver(c.id)}
                favoriteBusy={Boolean(favoriteCgPending[c.id])}
                onMessage={() => openMessagesWithCaregiver(c.id)}
                messageBusy={msgBusyId === c.id}
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-meta text-xs font-semibold uppercase tracking-wide text-primary">Veteriner önerileri</p>
            <h3 className="mt-1 font-meta text-xl font-bold text-slate-900">Bağlantı kurabileceğiniz klinikler</h3>
            <p className="mt-2 max-w-2xl font-sans text-sm text-slate-600">
              Tüm liste, favoriler ve bağlantı yönetimi için{" "}
              <Link href="/panel/hayvan-sahibi/veterinerler" className="font-semibold text-primary underline-offset-2 hover:underline">
                Veterinerler
              </Link>{" "}
              sekmesini kullanın.
            </p>
          </div>
          <Link
            href="/panel/hayvan-sahibi/veterinerler"
            className="font-meta text-sm font-semibold text-primary underline-offset-2 hover:underline"
          >
            Veterinerlere git →
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {directoryVeterinarians.slice(0, 6).map((v) => (
            <VeterinarianSummaryCard
              key={v.id}
              vet={v}
              linked={linkedIds.includes(v.id)}
              pendingRequest={pendingVetIds.includes(v.id)}
              onRequestConnection={() => void tryVetConnect(v.id)}
              onUnlink={() => void removeLinkedVeterinarian(v.id)}
              onCancelRequest={() => void cancelVetConnectionRequestForVet(v.id)}
              onOpenProfile={() => openVeterinarianProfile(v.id)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
