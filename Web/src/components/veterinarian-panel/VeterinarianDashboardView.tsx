"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatDateTimeTr, formatDateTr } from "@/lib/format-tr";
import { computeVaccinationRecordStatus } from "@/lib/vaccination-status";
import { todayIsoLocal } from "@/lib/vaccination-dates";
import { vaccinationCardEligibleForVetHub } from "@/lib/vet-vaccination-hub";
import { mergeVeterinarianProfilesForDisplay } from "@/lib/supabase/veterinarian-profile";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { cn } from "@/lib/cn";
import type { OwnerToVetConnectionRequest } from "@/types/vet-connections";
import type { VetAppointment } from "@/types/veterinarian-panel";
import { vetAppointmentStatusLabelTr } from "@/lib/vet-appointment-status-tr";
import type { VetDashboardSystemNotice } from "@/types/vet-dashboard";

function ownerRequestDisplayName(r: OwnerToVetConnectionRequest): string {
  const p = r.ownerProfile;
  const full = `${p.firstName} ${p.lastName}`.trim();
  if (full) return full;
  if (p.displayName.trim()) return p.displayName.trim();
  return r.ownerAnimaBuddyId || "Sahip";
}

function appointmentSortKey(a: VetAppointment): string {
  return `${a.date}T${a.timeLabel}:00`;
}

/** Bugünkü kart: bekleyen + onaylı (iptal/red yok). */
function isDashboardActiveAppointment(a: VetAppointment): boolean {
  return a.requestStatus === "pending" || a.requestStatus === "confirmed";
}

/** Yaklaşan randevular kutusu: yalnızca veteriner onayı verilmiş randevular. */
function isConfirmedAppointment(a: VetAppointment): boolean {
  return a.requestStatus === "confirmed";
}

function systemNoticeCardClass(priority: VetDashboardSystemNotice["priority"]): string {
  if (priority === "urgent") return "border-rose-300/90 bg-rose-50/50";
  if (priority === "warning") return "border-amber-300/90 bg-amber-50/40";
  return "border-slate-200 bg-white";
}

export function VeterinarianDashboardView() {
  const access = useUserSessionStore((s) => s.veterinarianAccessStatus);
  const patients = useVeterinarianPanelStore((s) => s.patients);
  const appointments = useVeterinarianPanelStore((s) => s.appointments);
  const stats = useVeterinarianPanelStore((s) => s.stats);
  const vetPersonal = useVeterinarianPanelStore((s) => s.personalProfile);
  const vetClinicBranding = useVeterinarianPanelStore((s) => s.clinicProfile);
  const profile = useMemo(
    () => mergeVeterinarianProfilesForDisplay(vetPersonal, vetClinicBranding),
    [vetPersonal, vetClinicBranding],
  );
  const ownerToVetConnectionRequests = useVeterinarianPanelStore((s) => s.ownerToVetConnectionRequests);
  const recentPatients = useVeterinarianPanelStore((s) => s.vetDashboardRecentPatients);
  const systemNotices = useVeterinarianPanelStore((s) => s.vetDashboardSystemNotices);
  const recentMessages = useVeterinarianPanelStore((s) => s.vetDashboardRecentMessages);
  const dashLoaded = useVeterinarianPanelStore((s) => s.vetDashboardLoaded);
  const dashErr = useVeterinarianPanelStore((s) => s.vetDashboardLoadError);
  const reloadDash = useVeterinarianPanelStore((s) => s.loadVetDashboardSummary);

  const today = todayIsoLocal();

  const todaysApts = useMemo(
    () =>
      appointments
        .filter((a) => isDashboardActiveAppointment(a) && a.date === today)
        .sort((a, b) => a.timeLabel.localeCompare(b.timeLabel)),
    [appointments, today],
  );

  const upcomingAppointments = useMemo(() => {
    return [...appointments]
      .filter((a) => isConfirmedAppointment(a) && a.date >= today)
      .sort((a, b) => appointmentSortKey(a).localeCompare(appointmentSortKey(b)))
      .slice(0, 8);
  }, [appointments, today]);

  const pendingUpcomingAppointments = useMemo(() => {
    return [...appointments]
      .filter((a) => a.requestStatus === "pending" && a.date >= today)
      .sort((a, b) => appointmentSortKey(a).localeCompare(appointmentSortKey(b)))
      .slice(0, 6);
  }, [appointments, today]);

  const todaysVaccineRows = useMemo(() => {
    const r: { pet: string; petId: string; name: string; st: string }[] = [];
    for (const p of patients) {
      for (const c of p.vaccinationCards) {
        if (!vaccinationCardEligibleForVetHub(c)) continue;
        const due = c.applicationDate.trim().slice(0, 10);
        if (due !== today) continue;
        const st = computeVaccinationRecordStatus(c, today);
        r.push({ pet: p.name, petId: p.id, name: c.vaccineName, st });
      }
    }
    return r;
  }, [patients, today]);

  const critical = useMemo(() => patients.filter((p) => p.isCritical), [patients]);

  const isApproved = access == null || access === "approved";

  return (
    <div className="w-full min-w-0 max-w-full space-y-8">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-meta text-2xl font-bold text-slate-900 sm:text-3xl">Günlük operasyon</h1>
          {isApproved ? (
            <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-3 py-0.5 font-meta text-xs font-bold text-primary">
              Onaylı veteriner
            </span>
          ) : null}
        </div>
        <p className="mt-1 max-w-2xl text-pretty font-sans text-sm text-slate-600 sm:text-base">
          Dr. {profile.firstName} {profile.lastName} — {profile.workplaceName}. Veriler klinik kayıtlarınız ve
          bağlantılarınız üzerinden canlı yüklenir.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Button href="/panel/veteriner/hastalar/yeni" variant="primary" size="md" className="justify-center">
          Yeni hasta ekle
        </Button>
        <Button href="/panel/veteriner/hastalar" variant="accent" size="md" className="justify-center">
          Hasta listesi
        </Button>
        <Button href="/panel/veteriner/raporlar" variant="outline" size="md" className="justify-center">
          Raporlar
        </Button>
        <Button href="/panel/veteriner/mesajlar" variant="outline" size="md" className="justify-center">
          Mesajlar
        </Button>
      </div>

      {!dashLoaded ? (
        <Card className="border-primary/20 p-6 text-center font-sans text-sm text-slate-600">
          Özet ve randevu verileri yükleniyor…
        </Card>
      ) : null}

      {dashErr ? (
        <Card className="border-rose-200 bg-rose-50/80 p-5">
          <p className="font-sans text-sm text-rose-900">{dashErr}</p>
          <Button type="button" variant="outline" size="md" className="mt-3" onClick={() => void reloadDash()}>
            Yeniden dene
          </Button>
        </Card>
      ) : null}

      {dashLoaded && !dashErr ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Card className="border-primary/20 p-4">
            <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Toplam hasta</p>
            <p className="mt-1 font-mono text-2xl font-bold text-primary">{stats.totalPatients}</p>
          </Card>
          <Card className="border-primary/20 p-4">
            <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Bağlantılarım</p>
            <p className="mt-1 font-mono text-2xl font-bold text-primary">{stats.linkedPatientCount}</p>
          </Card>
          <Card className="border-rose-200/70 p-4">
            <p className="font-meta text-xs font-semibold uppercase tracking-wide text-rose-800">Kritik hasta</p>
            <p className="mt-1 font-mono text-2xl font-bold text-rose-700">{stats.criticalPatientCount}</p>
          </Card>
          <Card className="border-primary/20 p-4">
            <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
              Bu hafta yapılacak aşı
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-primary">{stats.weekVaccinationCount}</p>
          </Card>
          <Card className="border-slate-200 p-4 sm:col-span-2 lg:col-span-1">
            <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Bugünkü randevu</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900">{stats.todayPatientCount}</p>
          </Card>
        </div>
      ) : null}

      {dashLoaded && !dashErr ? (
        <Card
          className={cn(
            "p-5 sm:p-6",
            todaysVaccineRows.length > 0
              ? "border-2 border-primary/35 bg-gradient-to-r from-primary/[0.12] to-white"
              : "border-slate-200",
          )}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className={cn("font-meta text-sm font-bold", todaysVaccineRows.length > 0 ? "text-primary" : "text-slate-900")}>
                Bugün yapılacak aşılar
              </p>
              <p className="mt-0.5 font-sans text-xs text-slate-600">
                Tarih: {formatDateTr(today)} — hasta kartlarınızdaki aşı kayıtlarında sonraki tarihi bugün olanlar listelenir.
              </p>
            </div>
            <Button href="/panel/veteriner/asilar" variant="outline" size="md" className="shrink-0">
              Aşı yönetimine git
            </Button>
          </div>
          {todaysVaccineRows.length > 0 ? (
            <ul className="mt-4 space-y-2">
              {todaysVaccineRows.map((row) => (
                <li
                  key={`${row.petId}-${row.name}`}
                  className="flex flex-wrap items-baseline justify-between gap-2 font-sans text-sm"
                >
                  <Link
                    className="font-semibold text-primary underline-offset-2 hover:underline"
                    href={`/panel/veteriner/hastalar/${row.petId}/asi`}
                  >
                    {row.pet}
                  </Link>
                  <span>
                    {row.name}{" "}
                    <span
                      className={cn(
                        "ml-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                        row.st === "gecikti" && "bg-rose-100 text-rose-800",
                        row.st === "yaklasiyor" && "bg-amber-100 text-amber-900",
                      )}
                    >
                      {row.st}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 font-sans text-sm leading-relaxed text-slate-600">
              Bugün için <span className="font-semibold text-slate-800">planlanmış veya vadesi gelmiş</span> bir aşı satırı
              görünmüyor. Aşıları hasta detayındaki aşı sekmesinden güncellediğinizde liste burada belirir. Henüz hasta
              eklemediyseniz önce{" "}
              <Link href="/panel/veteriner/hastalar/yeni" className="font-semibold text-primary underline">
                yeni hasta
              </Link>{" "}
              oluşturabilirsiniz.
            </p>
          )}
        </Card>
      ) : null}

      {recentPatients.length > 0 ? (
        <Card className="border-primary/20 p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-meta text-sm font-bold text-slate-900">Son eklenen hastalar</p>
              <p className="mt-0.5 font-sans text-xs text-slate-600">Klinik kayıt oluşturulma sırasına göre.</p>
            </div>
            <Button href="/panel/veteriner/hastalar" variant="outline" size="md">
              Tüm hastalar
            </Button>
          </div>
          <ul className="mt-4 divide-y divide-slate-100">
            {recentPatients.map((p) => (
              <li key={p.clinicRecordId} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0">
                <div>
                  <Link
                    href={`/panel/veteriner/hastalar/${p.routePatientId}`}
                    className="font-meta text-sm font-bold text-primary underline-offset-2 hover:underline"
                  >
                    {p.displayName}
                  </Link>
                  <p className="font-sans text-xs text-slate-600">
                    {p.species || "—"} · {p.ownerDisplayName}
                    {p.isCritical ? (
                      <span className="ml-2 font-semibold text-rose-700">· Kritik</span>
                    ) : null}
                  </p>
                </div>
                <span className="font-sans text-xs text-slate-500">
                  {formatDateTr(p.createdAt.slice(0, 10))}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : dashLoaded && !dashErr ? (
        <Card className="border-slate-200 p-5 font-sans text-sm text-slate-600">
          Henüz klinik hasta kaydı yok.{" "}
          <Link href="/panel/veteriner/hastalar/yeni" className="font-semibold text-primary underline">
            Yeni hasta ekleyin
          </Link>{" "}
          veya bağlı sahip hayvanını kaydedin.
        </Card>
      ) : null}

      <Card className="min-w-0 border-primary/20 p-5 sm:p-6">
        <p className="font-meta text-sm font-bold text-slate-900">Bugünkü randevular</p>
        <p className="mt-1 font-sans text-xs text-slate-500">{formatDateTr(today)}</p>
        <ul className="mt-4 space-y-3">
          {todaysApts.length ? (
            todaysApts.map((a) => (
              <li
                key={a.id}
                className="flex flex-col gap-1 rounded-xl border border-slate-100 bg-muted/30 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-meta text-sm font-semibold text-slate-900">
                    {a.timeLabel} — {a.petName}
                  </p>
                  <p className="font-sans text-xs text-slate-600">{a.ownerName}</p>
                  <p className="font-sans text-xs text-slate-600">{a.reason}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {a.isEmergency ? (
                    <span className="rounded bg-rose-100 px-2 py-0.5 font-meta text-[10px] font-bold text-rose-800">
                      Acil
                    </span>
                  ) : null}
                  {a.requestStatus === "pending" ? (
                    <span className="font-meta text-[10px] font-semibold text-amber-700">Onay bekliyor</span>
                  ) : null}
                  <span className="text-xs text-slate-500">{vetAppointmentStatusLabelTr(a.requestStatus)}</span>
                </div>
              </li>
            ))
          ) : (
            <li className="font-sans text-sm text-slate-500">Bugün için kayıtlı randevu yok.</li>
          )}
        </ul>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="border-rose-200/70 bg-rose-50/30 p-5 sm:p-6">
          <p className="font-meta text-sm font-bold text-rose-900">Kritik / sıkı takip</p>
          <p className="mt-1 font-sans text-xs text-rose-800/90">
            Liste, veritabanında <span className="font-semibold">kritik işareti</span> açık hastaları gösterir. Özet:{" "}
            <span className="font-semibold">güncel hastalık</span> ve <span className="font-semibold">sağlık notları</span>{" "}
            (geçmiş hastalıklar hasta detayında).
          </p>
          <ul className="mt-4 space-y-3">
            {critical.length ? (
              critical.map((p) => (
                <li
                  key={p.id}
                  className="rounded-xl border border-rose-200/80 bg-white/80 px-3 py-3 shadow-sm shadow-rose-900/5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      className="font-meta text-sm font-bold text-primary underline-offset-2 hover:underline"
                      href={`/panel/veteriner/hastalar/${p.id}`}
                    >
                      {p.name}
                    </Link>
                    <span className="inline-flex shrink-0 items-center rounded-full bg-rose-600 px-2 py-0.5 font-meta text-[10px] font-bold uppercase tracking-wide text-white">
                      Kritik takip
                    </span>
                  </div>
                  <dl className="mt-2 space-y-1.5 font-sans text-xs text-slate-700">
                    <div>
                      <dt className="font-semibold text-slate-600">Güncel hastalıklar</dt>
                      <dd className="mt-0.5 line-clamp-3 whitespace-pre-wrap text-slate-800">
                        {p.currentIllnesses?.trim() ? p.currentIllnesses : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-600">Sağlık notları</dt>
                      <dd className="mt-0.5 line-clamp-3 whitespace-pre-wrap text-slate-800">
                        {p.healthNotes?.trim() ? p.healthNotes : "—"}
                      </dd>
                    </div>
                  </dl>
                </li>
              ))
            ) : (
              <li className="font-sans text-sm text-slate-600">Kritik işareti yok.</li>
            )}
          </ul>
        </Card>

        <Card className="border-slate-200/90 p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="font-meta text-sm font-bold text-slate-900">Sistem & iş kutusu</p>
            <Button href="/panel/veteriner/baglantilar" variant="outline" size="md">
              Bağlantılar
            </Button>
          </div>

          <div className="mt-4 space-y-5">
            <div>
              <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Sistem bildirimleri</p>
              {systemNotices.length ? (
                <ul className="mt-2 space-y-2 font-sans text-sm text-slate-700">
                  {systemNotices.map((n) => (
                    <li key={n.id} className={cn("rounded-lg border px-3 py-2", systemNoticeCardClass(n.priority))}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-semibold text-slate-900">{n.title}</span>
                        {n.publishedAt ? (
                          <span className="text-xs text-slate-500">{formatDateTimeTr(n.publishedAt)}</span>
                        ) : null}
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{n.body}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 font-sans text-sm text-slate-500">Yönetici tarafından yayınlanmış duyuru yok.</p>
              )}
            </div>

            <div>
              <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Bekleyen bağlantı istekleri</p>
              {ownerToVetConnectionRequests.length ? (
                <ul className="mt-2 space-y-2 font-sans text-sm text-slate-700">
                  {ownerToVetConnectionRequests.map((r) => (
                    <li key={r.id} className="rounded-lg border border-amber-200/80 bg-amber-50/40 px-3 py-2">
                      <p className="font-semibold text-slate-900">{ownerRequestDisplayName(r)}</p>
                      <p className="text-xs text-slate-600">
                        {r.ownerProfile.city}
                        {r.ownerProfile.district ? ` / ${r.ownerProfile.district}` : ""} · {r.ownerProfile.phone} ·{" "}
                        {r.ownerProfile.email}
                      </p>
                      {r.message ? (
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">&quot;{r.message}&quot;</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 font-sans text-sm text-slate-500">Bekleyen istek yok.</p>
              )}
            </div>

            <div>
              <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Onay bekleyen randevular</p>
              {pendingUpcomingAppointments.length ? (
                <ul className="mt-2 space-y-2 font-sans text-sm text-slate-700">
                  {pendingUpcomingAppointments.map((a) => (
                    <li key={a.id} className="rounded-lg border border-amber-200/80 bg-amber-50/35 px-3 py-2">
                      <p className="font-semibold text-slate-900">
                        {formatDateTr(a.date)} · {a.timeLabel} — {a.petName}
                      </p>
                      <p className="text-xs text-slate-600">{a.ownerName}</p>
                      <p className="text-xs text-slate-500 line-clamp-2">{a.reason}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 font-sans text-sm text-slate-500">Bugünden itibaren onay bekleyen randevu yok.</p>
              )}
              <Button href="/panel/veteriner/randevu" variant="ghost" size="md" className="mt-2 px-0 text-xs font-semibold text-primary">
                Randevulara git
              </Button>
            </div>

            <div>
              <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Yaklaşan randevular</p>
              {upcomingAppointments.length ? (
                <ul className="mt-2 space-y-2 font-sans text-sm text-slate-700">
                  {upcomingAppointments.map((a) => (
                    <li key={a.id} className="rounded-lg border border-slate-100 bg-white px-3 py-2">
                      <p className="font-semibold text-slate-900">
                        {formatDateTr(a.date)} · {a.timeLabel} — {a.petName}
                      </p>
                      <p className="text-xs text-slate-600">{a.ownerName}</p>
                      <p className="text-xs text-slate-500 line-clamp-2">{a.reason}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 font-sans text-sm text-slate-500">Onaylı ve bugünden sonraki randevu yok.</p>
              )}
            </div>

            <div>
              <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Yeni gelen mesajlar</p>
              {recentMessages.length ? (
                <ul className="mt-2 space-y-2 font-sans text-sm text-slate-700">
                  {recentMessages.map((m) => (
                    <li key={`${m.threadId}-${m.sentAt}`} className="rounded-lg border border-primary/15 bg-primary/[0.04] px-3 py-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-semibold text-slate-900">{m.senderName}</span>
                        <span className="text-xs text-slate-500">{formatDateTimeTr(m.sentAt)}</span>
                      </div>
                      {m.petName ? <p className="text-xs text-primary">Hayvan: {m.petName}</p> : null}
                      <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-slate-700">{m.preview}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 font-sans text-sm text-slate-500">Sahipten gelen yeni mesaj yok.</p>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
