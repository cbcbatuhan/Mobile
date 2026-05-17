"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { VaccinationCalendar } from "@/components/vaccination/VaccinationCalendar";
import { buildCalendarMarkers } from "@/components/vaccination/vaccination-calendar-utils";
import { VaccinationCardFormModal } from "@/components/vaccination/VaccinationCardFormModal";
import { VaccinationReminderEditor } from "@/components/vaccination/VaccinationReminderEditor";
import { VaccinationStatusFilterChips } from "@/components/vaccination/VaccinationStatusFilterChips";
import { VaccinationStatusBadge } from "@/components/vaccination/VaccinationStatusBadge";
import { matchesVaccinationViewFilter, type VaccinationViewFilter } from "@/lib/vaccination-filters";
import { formatDateTr } from "@/lib/format-tr";
import { emptyVeterinarianBlock, veterinarianToVaccinationBlock } from "@/lib/vaccination-defaults";
import { sortVaccinationCardsForDisplay } from "@/lib/vaccination-list-sort";
import {
  computeVaccinationRecordStatus,
  daysUntilApplication,
  getVaccinationRecordKind,
} from "@/lib/vaccination-status";
import { todayIsoLocal } from "@/lib/vaccination-dates";
import {
  vaccinationRecordCreatedByRole,
  vaccinationRecordOriginBadge,
  vaccinationRecordOriginShortBadge,
  vaccinationRecordVetBlockHint,
  vaccinationRecordVetBlockTitle,
} from "@/lib/vaccination-record-origin";
import { useOwnerPanelStore } from "@/stores/useOwnerPanelStore";
import { mergeVeterinarianProfilesForDisplay } from "@/lib/supabase/veterinarian-profile";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";
import type { VeterinarianClinicProfile } from "@/types/veterinarian-panel";
import type { VaccinationCard, VaccinationPanelRole } from "@/types/vaccination";
import { cn } from "@/lib/cn";

type PetVaccinationWorkspaceProps = {
  petId: string;
  panelRole?: VaccinationPanelRole;
  /** `veterinarian` → klinik hasta mağazası; varsayılan owner. */
  dataSource?: "owner" | "veterinarian";
};

function vetBlockFromVetPanelProfile(
  p: VeterinarianClinicProfile,
): VaccinationCard["veterinarian"] {
  return {
    name: `Dr. ${p.firstName} ${p.lastName}`.replace(/\s+/g, " ").trim(),
    clinicName: p.workplaceName,
    clinicPhone: p.phone,
    clinicEmail: p.email,
    vetNote: "",
  };
}

export function PetVaccinationWorkspace({
  petId,
  panelRole = "owner",
  dataSource = "owner",
}: PetVaccinationWorkspaceProps) {
  const router = useRouter();
  const petOwner = useOwnerPanelStore((s) => s.pets.find((p) => p.id === petId) ?? null);
  const petVet = useVeterinarianPanelStore((s) => s.patients.find((p) => p.id === petId) ?? null);
  const pet = dataSource === "veterinarian" ? petVet : petOwner;

  const linkedVeterinarians = useOwnerPanelStore((s) => s.linkedVeterinarians);
  const loadOwnerVetConnections = useOwnerPanelStore((s) => s.loadOwnerVetConnections);
  const updateCardsOwner = useOwnerPanelStore((s) => s.updatePetVaccinationCards);
  const setRemindersOwner = useOwnerPanelStore((s) => s.setPetVaccinationRemindersEnabled);
  const updateCardsVet = useVeterinarianPanelStore((s) => s.updatePatientVaccinationCards);
  const setRemindersVet = useVeterinarianPanelStore((s) => s.setPatientVaccinationRemindersEnabled);
  const loadVetPatients = useVeterinarianPanelStore((s) => s.loadPatientsFromSupabase);
  const vetPersonal = useVeterinarianPanelStore((s) => s.personalProfile);
  const vetClinicBranding = useVeterinarianPanelStore((s) => s.clinicProfile);
  const vetClinicProfile = useMemo(
    () => mergeVeterinarianProfilesForDisplay(vetPersonal, vetClinicBranding),
    [vetPersonal, vetClinicBranding],
  );

  const [vetPatientHydrated, setVetPatientHydrated] = useState(dataSource !== "veterinarian");
  const [vetPatientHydrateErr, setVetPatientHydrateErr] = useState<string | null>(null);

  const [anchorMonth, setAnchorMonth] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [editing, setEditing] = useState<VaccinationCard | null>(null);
  const [vaxFilter, setVaxFilter] = useState<VaccinationViewFilter>("tumu");
  const [vaxError, setVaxError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedDate(null);
  }, [vaxFilter]);

  useEffect(() => {
    if (dataSource !== "owner") return;
    void loadOwnerVetConnections();
  }, [dataSource, loadOwnerVetConnections]);

  useEffect(() => {
    if (dataSource !== "veterinarian") {
      setVetPatientHydrated(true);
      setVetPatientHydrateErr(null);
      return;
    }
    let cancelled = false;
    setVetPatientHydrated(false);
    setVetPatientHydrateErr(null);
    void (async () => {
      if (useVeterinarianPanelStore.getState().patients.some((x) => x.id === petId)) {
        if (!cancelled) setVetPatientHydrated(true);
        return;
      }
      const err = await loadVetPatients();
      if (cancelled) return;
      setVetPatientHydrated(true);
      if (err) setVetPatientHydrateErr(err);
    })();
    return () => {
      cancelled = true;
    };
  }, [dataSource, petId, loadVetPatients]);

  const defaultVet = useMemo(() => {
    if (dataSource === "veterinarian") return vetBlockFromVetPanelProfile(vetClinicProfile);
    if (linkedVeterinarians.length > 0) return veterinarianToVaccinationBlock(linkedVeterinarians[0]);
    return emptyVeterinarianBlock();
  }, [dataSource, vetClinicProfile, linkedVeterinarians]);

  const markers = useMemo(
    () => (pet ? buildCalendarMarkers(pet.vaccinationCards) : {}),
    [pet],
  );

  const filteredCards = useMemo(() => {
    if (!pet) return [];
    if (!selectedDate) return pet.vaccinationCards;
    return pet.vaccinationCards.filter(
      (c) => c.applicationDate === selectedDate || c.nextDueDate === selectedDate,
    );
  }, [pet, selectedDate]);

  const today = todayIsoLocal();

  const summaryCardsFiltered = useMemo(() => {
    if (!pet) return [];
    const filtered = pet.vaccinationCards.filter((c) => {
      const due = (c.applicationDate ?? "").trim().slice(0, 10);
      return matchesVaccinationViewFilter(computeVaccinationRecordStatus(c, today), vaxFilter, {
        dueDateIso: due,
        todayIso: today,
      });
    });
    return sortVaccinationCardsForDisplay(filtered, today);
  }, [pet, vaxFilter, today]);

  const cardsMatchingFilter = useMemo(() => {
    if (!pet) return [];
    const base = selectedDate ? filteredCards : pet.vaccinationCards;
    const filtered = base.filter((c) => {
      const due = (c.applicationDate ?? "").trim().slice(0, 10);
      return matchesVaccinationViewFilter(computeVaccinationRecordStatus(c, today), vaxFilter, {
        dueDateIso: due,
        todayIso: today,
      });
    });
    return sortVaccinationCardsForDisplay(filtered, today);
  }, [pet, selectedDate, filteredCards, vaxFilter, today]);

  if (dataSource === "veterinarian" && !vetPatientHydrated) {
    return (
      <Card className="border-primary/20 p-8 text-center font-sans text-slate-600">
        Hasta aşı kayıtları yükleniyor…
      </Card>
    );
  }

  if (dataSource === "veterinarian" && vetPatientHydrateErr) {
    return (
      <Card className="border-rose-200 p-8 text-center font-sans text-sm text-rose-900">
        {vetPatientHydrateErr}{" "}
        <Link href="/panel/veteriner/hastalar" className="font-semibold text-primary underline">
          Hastalara dön
        </Link>
      </Card>
    );
  }

  if (!pet) {
    return (
      <Card className="border-primary/20 p-8 text-center font-sans text-slate-600">
        Bu kayıt bulunamadı.{" "}
        <Link
          href={dataSource === "veterinarian" ? "/panel/veteriner/hastalar" : "/panel/hayvan-sahibi/hayvanlar"}
          className="font-semibold text-primary underline"
        >
          {dataSource === "veterinarian" ? "Hastalara dön" : "Hayvanlarıma dön"}
        </Link>
      </Card>
    );
  }

  const petInitials = pet.name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "?";

  function closeModal() {
    setEditing(null);
    setModalOpen(false);
  }

  function openAdd() {
    setModalMode("add");
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(card: VaccinationCard) {
    setModalMode("edit");
    setEditing(card);
    setModalOpen(true);
  }

  async function handleSaveCards(cards: VaccinationCard[]): Promise<string | null> {
    const current =
      dataSource === "veterinarian"
        ? useVeterinarianPanelStore.getState().patients.find((p) => p.id === petId) ?? null
        : useOwnerPanelStore.getState().pets.find((p) => p.id === petId) ?? null;
    if (!current) return null;
    const m = new Map(current.vaccinationCards.map((c) => [c.id, c] as const));
    if (editing) m.delete(editing.id);
    for (const c of cards) m.set(c.id, c);
    const list = sortVaccinationCardsForDisplay(Array.from(m.values()), todayIsoLocal());
    if (dataSource === "veterinarian") {
      setVaxError(null);
      const err = await updateCardsVet(current.id, list);
      if (err) setVaxError(err);
      return err;
    }
    setVaxError(null);
    const err = await updateCardsOwner(current.id, list);
    if (err) return err;
    const withReminder = cards.find((c) => c.reminder.enabled);
    if (withReminder && current.vaccinationRemindersEnabled) {
      // eslint-disable-next-line no-console
      console.log(
        `[AnimaBuddy mock bildirim] Sahip — ${current.name} / ${withReminder.vaccineName}: hatırlatma ${withReminder.reminder.value} ${withReminder.reminder.unit === "days" ? "gün" : "saat"} önce.`,
      );
    }
    return null;
  }

  async function handleDelete(cardId: string) {
    const current =
      dataSource === "veterinarian"
        ? useVeterinarianPanelStore.getState().patients.find((p) => p.id === petId) ?? null
        : useOwnerPanelStore.getState().pets.find((p) => p.id === petId) ?? null;
    if (!current) return;
    if (!window.confirm("Bu aşı kartını silmek istediğinize emin misiniz?")) return;
    if (dataSource === "veterinarian") {
      setVaxError(null);
      const next = current.vaccinationCards.filter((c) => c.id !== cardId);
      const err = await updateCardsVet(current.id, next);
      if (err) setVaxError(err);
      return;
    }
    setVaxError(null);
    const err = await updateCardsOwner(
      current.id,
      current.vaccinationCards.filter((c) => c.id !== cardId),
    );
    if (err) setVaxError(err);
  }

  return (
    <div className="w-full min-w-0 max-w-full space-y-8 overflow-x-hidden">
      {vaxError ? (
        <p className="rounded-xl border border-accent/30 bg-accent/5 px-4 py-3 font-sans text-sm text-accent">
          {vaxError}
        </p>
      ) : null}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-4">
          <div
            className={cn(
              "relative mt-8 flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-white shadow-sm sm:mt-10 sm:h-20 sm:w-20",
              pet.photoUrl ? "border-primary/20" : "border-primary/15 bg-gradient-to-br from-primary/12 to-muted",
            )}
          >
            {pet.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={pet.photoUrl}
                alt={`${pet.name} fotoğrafı`}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="font-meta text-xl font-bold text-primary sm:text-2xl" aria-hidden>
                {petInitials}
              </span>
            )}
          </div>
          <div className="min-w-0">
          <Button type="button" variant="ghost" size="md" className="-ml-1 mb-2" onClick={() => router.back()}>
            ← Geri
          </Button>
          <p className="font-meta text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Aşı dostu takvim
          </p>
          <h1 className="mt-2 font-meta text-3xl font-bold text-slate-900 sm:text-4xl">{pet.name}</h1>
          <p className="mt-2 max-w-xl font-sans text-sm leading-relaxed text-slate-600 sm:text-base">
            {pet.species} · {pet.breed}. Tarihleri takvimden seçebilir, yaklaşan ve geçen aşıları renkli
            işaretlerle ayırt edebilirsiniz. Burası soğuk bir klinik ekranı değil; evdeki düzeninizi
            yansıtan sıcak bir planlayıcı.
          </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <Button type="button" variant="accent" size="lg" onClick={openAdd}>
            Yeni aşı kaydı
          </Button>
          <Link
            href={dataSource === "veterinarian" ? "/panel/veteriner/hastalar" : "/panel/hayvan-sahibi/hayvanlar"}
            className="font-meta text-sm font-semibold text-primary underline-offset-2 hover:underline"
          >
            {dataSource === "veterinarian" ? "Hasta listesi" : "Tüm hayvanlar"}
          </Link>
        </div>
      </div>

      {panelRole === "owner" && dataSource === "owner" ? (
        <Card className="border-primary/15 bg-gradient-to-br from-white to-primary/[0.06] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p className="font-meta text-sm font-bold text-slate-900">Sağlık özeti</p>
            {pet.isCritical ? (
              <span className="inline-flex shrink-0 items-center rounded-full bg-rose-600 px-2.5 py-1 font-meta text-xs font-bold uppercase tracking-wide text-white">
                Kritik takip
              </span>
            ) : null}
          </div>
          <div className="mt-4 grid gap-4 font-sans text-sm text-slate-700 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Geçmiş hastalıklar</p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">
                {pet.pastIllnesses?.trim() ? pet.pastIllnesses : "—"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Güncel hastalıklar</p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">
                {pet.currentIllnesses?.trim() ? pet.currentIllnesses : "—"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Alerjiler</p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">{pet.allergies?.trim() ? pet.allergies : "—"}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">İlaçlar ve tedavi</p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">
                {pet.medications?.trim() ? pet.medications : "—"}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">Veteriner paylaşımı</p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Yapılan işlemler</p>
                  <p className="mt-0.5 whitespace-pre-wrap leading-relaxed">
                    {pet.vetProceduresShared?.trim() ? pet.vetProceduresShared : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Tedavi özeti</p>
                  <p className="mt-0.5 whitespace-pre-wrap leading-relaxed">
                    {pet.vetTreatmentShared?.trim() ? pet.vetTreatmentShared : "—"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Card>
      ) : null}

      {panelRole === "veterinarian" && dataSource === "veterinarian" ? (
        <p className="rounded-2xl border border-primary/15 bg-primary/[0.06] px-4 py-3 font-sans text-sm text-slate-700">
          Bağlı platform hayvanlarında aşı kayıtları veritabanına yazılır; manuel klinik hastalarda yalnızca bu
          klinikte görünür.
        </p>
      ) : null}

      <Card className="border-amber-100/90 bg-gradient-to-br from-amber-50/50 via-white to-primary/[0.12] p-5 shadow-lg shadow-amber-900/10 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-meta text-sm font-bold text-slate-900">Hayvan bazlı hatırlatmalar</p>
            <p className="mt-1 font-sans text-xs text-slate-600 sm:text-sm">
              Kapattığınızda bu dost için otomatik aşı bildirimleri gönderilmez (mock). Her kartta ayrıca
              ince ayar yapabilirsiniz.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-full border border-amber-200/80 bg-white px-4 py-2 font-meta text-sm font-semibold text-slate-800 shadow-sm">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-amber-300 text-primary focus:ring-primary"
              checked={pet.vaccinationRemindersEnabled}
              onChange={(e) => {
                if (dataSource === "veterinarian") {
                  void (async () => {
                    setVaxError(null);
                    const err = await setRemindersVet(pet.id, e.target.checked);
                    if (err) setVaxError(err);
                  })();
                  return;
                }
                void (async () => {
                  setVaxError(null);
                  const err = await setRemindersOwner(pet.id, e.target.checked);
                  if (err) setVaxError(err);
                })();
              }}
            />
            Hatırlatmalar açık
          </label>
        </div>
      </Card>

      <div className="max-w-3xl">
        <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Aşı listesi filtre</p>
        <VaccinationStatusFilterChips
          className="mt-2"
          value={vaxFilter}
          onChange={setVaxFilter}
        />
        <p className="mt-2 font-sans text-xs text-slate-500">
          Aşağıdaki özet ve aşı kartları, seçili duruma uyar. “Tümü” dışındayken sadece onay bekleyen
          (henüz sınıflandırılamayan) kayıtlar gizlenir.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <VaccinationCalendar
          anchorMonth={anchorMonth}
          onAnchorMonthChange={setAnchorMonth}
          markersByDate={markers}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
        />

        <div className="space-y-4">
          <Card className="border-primary/18 bg-white/95 p-5 shadow-md shadow-primary/10">
            <p className="font-meta text-sm font-bold text-slate-900">Özet</p>
            <ul className="mt-3 space-y-3 font-sans text-sm text-slate-700">
              {summaryCardsFiltered.length === 0 ? (
                <li className="rounded-lg border border-dashed border-slate-200 py-4 text-center text-slate-500">
                  Seçili filtreye uyan aşı yok. Farklı bir filtre veya &quot;Tümü&quot; deneyin.
                </li>
              ) : null}
              {summaryCardsFiltered.map((c) => {
                const st = computeVaccinationRecordStatus(c, today);
                const k = getVaccinationRecordKind(c);
                const dLeft = daysUntilApplication(c.applicationDate, today);
                const originShort = vaccinationRecordOriginShortBadge(vaccinationRecordCreatedByRole(c));
                return (
                  <li
                    key={c.id}
                    className="flex flex-col gap-2 rounded-xl bg-muted/40 px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="flex min-w-0 flex-wrap items-center gap-2 font-medium text-slate-900">
                      <span className="min-w-0 truncate">{c.vaccineName}</span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-1.5 py-0.5 font-meta text-[9px] font-bold uppercase",
                          originShort.className,
                        )}
                      >
                        {originShort.text}
                      </span>
                      {k === "scheduled" ? (
                        <span className="font-sans text-[10px] font-normal text-amber-800">(planlı)</span>
                      ) : null}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <span className="text-xs text-slate-600">
                        {k === "scheduled" || c.applicationDate > today ? "Plan" : "Tarih"}{" "}
                        {formatDateTr(c.applicationDate)}
                        {dLeft !== null && c.applicationDate > today && dLeft > 0
                          ? ` · ${dLeft} gün sonra`
                          : dLeft !== null && c.applicationDate <= today && dLeft < 0
                            ? ` · ${Math.abs(dLeft)} gün önce`
                            : dLeft === 0
                              ? " · bugün"
                              : ""}
                      </span>
                      <VaccinationStatusBadge status={st} className="!text-[10px]" />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
          {selectedDate ? (
            <p className="font-sans text-xs text-slate-600">
              Seçilen gün: <strong>{formatDateTr(selectedDate)}</strong> — aşağıda yalnızca bu güne denk
              gelen kayıtlar listelenir. Tümünü görmek için takvimde aynı güne tekrar dokunun.
            </p>
          ) : null}
        </div>
      </div>

      <section>
        <h2 className="font-meta text-xl font-bold text-slate-900">Aşı kartları</h2>
        <p className="mt-1 font-sans text-sm text-slate-600">
          Her kart tek bir aşı kaydıdır; üstteki etiket kaydın veteriner mi yoksa hayvan sahibi tarafından mı
          oluşturulduğunu gösterir. Filtre yukarıdaki seçimle aynıdır.
        </p>
        <div className="mt-5 grid gap-5">
          {cardsMatchingFilter.map((card) => (
              <VaccinationCardSummary
                key={card.id}
                card={card}
                todayIso={today}
                panelRole={panelRole}
                remindersGloballyOn={pet.vaccinationRemindersEnabled}
                onEdit={() => openEdit(card)}
                onDelete={() => handleDelete(card.id)}
                onReminderChange={(reminder) => {
                  const pid = pet.id;
                  const resolveCurrent = () =>
                    dataSource === "veterinarian"
                      ? useVeterinarianPanelStore.getState().patients.find((p) => p.id === pid)?.vaccinationCards ??
                        []
                      : useOwnerPanelStore.getState().pets.find((p) => p.id === pid)?.vaccinationCards ?? [];
                  const next = resolveCurrent().map((c) =>
                    c.id === card.id ? { ...c, reminder, updatedAt: new Date().toISOString() } : c,
                  );
                  void (async () => {
                    setVaxError(null);
                    if (dataSource === "veterinarian") {
                      const err = await updateCardsVet(pid, next);
                      if (err) setVaxError(err);
                      return;
                    }
                    const err = await updateCardsOwner(pid, next);
                    if (err) setVaxError(err);
                  })();
                }}
              />
            ))}
          {!pet.vaccinationCards.length ? (
            <Card className="border-dashed border-amber-200/90 bg-amber-50/40 p-8 text-center font-sans text-slate-600">
              Henüz kayıt yok. İlk aşınızı ekleyerek takvimi canlandırın.
            </Card>
          ) : null}
          {pet.vaccinationCards.length > 0 && cardsMatchingFilter.length === 0 ? (
            <Card className="border-dashed border-slate-200 py-6 text-center font-sans text-sm text-slate-600">
              Seçili filtre + (varsa) takvim gününe uyan aşı kartı yok. Filtreyi &quot;Tümü&quot; yapın veya
              farklı bir gün seçin.
            </Card>
          ) : null}
        </div>
      </section>

      <VaccinationCardFormModal
        open={modalOpen}
        mode={modalMode}
        initial={editing}
        defaultVeterinarian={defaultVet}
        linkedVeterinarians={dataSource === "owner" ? linkedVeterinarians : []}
        panelRole={panelRole}
        onClose={closeModal}
        onSave={handleSaveCards}
      />
    </div>
  );
}

type VaccinationCardSummaryProps = {
  card: VaccinationCard;
  todayIso: string;
  panelRole: VaccinationPanelRole;
  remindersGloballyOn: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onReminderChange: (r: VaccinationCard["reminder"]) => void;
};

function VaccinationCardSummary({
  card,
  todayIso,
  panelRole,
  remindersGloballyOn,
  onEdit,
  onDelete,
  onReminderChange,
}: VaccinationCardSummaryProps) {
  const status = computeVaccinationRecordStatus(card, todayIso);
  const kind = getVaccinationRecordKind(card);
  const originRole = vaccinationRecordCreatedByRole(card);
  const originBadge = vaccinationRecordOriginBadge(originRole);
  const appLeft = daysUntilApplication(card.applicationDate, todayIso);
  const showPlanCountdown = card.applicationDate > todayIso && appLeft !== null && appLeft > 0;

  return (
    <Card
      className={cn(
        "overflow-hidden border shadow-lg transition",
        status === "gecikti" && "border-rose-200/90 shadow-rose-900/10",
        status === "yaklasiyor" && "border-amber-200/90 shadow-amber-900/10",
        status === "yapildi" && "border-emerald-100/90 shadow-emerald-900/10",
        status === "onay_bekleniyor" && "border-slate-200/90 shadow-slate-900/10",
        status === "bugun" && "border-sky-400/80 shadow-sky-900/15 ring-1 ring-sky-300/60",
      )}
    >
      <div
        className={cn(
          "h-1.5 w-full",
          originRole === "veterinarian" ? "bg-emerald-500" : "bg-amber-400",
        )}
        aria-hidden
      />
      <div className="border-b border-slate-100/90 bg-gradient-to-r from-white via-amber-50/30 to-primary/[0.08] px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-meta text-xs font-semibold uppercase tracking-wide text-primary">
              {card.vaccineType}
            </p>
            <h3 className="mt-1 font-meta text-xl font-bold text-slate-900">{card.vaccineName}</h3>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 font-meta text-[10px] font-bold uppercase",
                  kind === "scheduled" ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-600",
                )}
              >
                {kind === "scheduled" ? "Planlı" : "Tamamlandı"}
              </span>
              <VaccinationStatusBadge status={status} />
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 font-meta text-[10px] font-bold uppercase leading-tight",
                  originBadge.className,
                )}
              >
                {originBadge.text}
              </span>
              {showPlanCountdown ? (
                <span className="rounded-full bg-white/90 px-3 py-1 font-sans text-xs font-medium text-slate-700 shadow-sm">
                  {kind === "scheduled" ? "Plan" : "Uygulama"} · {appLeft} gün sonra
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="md" onClick={onEdit}>
              Düzenle
            </Button>
            {panelRole === "owner" || panelRole === "veterinarian" ? (
              <Button type="button" variant="ghost" size="md" className="text-accent" onClick={onDelete}>
                Sil
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid gap-6 px-5 py-5 sm:grid-cols-2 sm:px-6">
        <dl className="space-y-3 font-sans text-sm text-slate-700">
          <div>
            <dt className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
              {kind === "scheduled" ? "Plan tarihi" : "Uygulama tarihi"}
            </dt>
            <dd className="mt-0.5 font-semibold text-slate-900">{formatDateTr(card.applicationDate)}</dd>
          </div>
          <div>
            <dt className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">Doz</dt>
            <dd className="mt-0.5 whitespace-pre-wrap">{card.doseInfo || "—"}</dd>
          </div>
        </dl>

        <div
          className={cn(
            "rounded-2xl border p-4",
            originRole === "veterinarian"
              ? "border-emerald-200/80 bg-emerald-50/35"
              : "border-amber-200/70 bg-amber-50/30",
          )}
        >
          <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
            {vaccinationRecordVetBlockTitle(originRole)}
          </p>
          {vaccinationRecordVetBlockHint(originRole) ? (
            <p className="mt-1 font-sans text-xs leading-snug text-slate-600">
              {vaccinationRecordVetBlockHint(originRole)}
            </p>
          ) : null}
          <p className="mt-2 font-meta text-base font-bold text-slate-900">{card.veterinarian.name || "—"}</p>
          <p className="font-sans text-sm text-slate-700">{card.veterinarian.clinicName || "—"}</p>
          <p className="mt-2 font-sans text-sm text-slate-600">{card.veterinarian.clinicPhone || "—"}</p>
          {card.veterinarian.clinicEmail ? (
            <p className="font-sans text-sm text-primary">{card.veterinarian.clinicEmail}</p>
          ) : null}
          {card.veterinarian.vetNote ? (
            <p className="mt-3 rounded-xl bg-white/80 p-3 font-sans text-sm leading-relaxed text-slate-700">
              {card.veterinarian.vetNote}
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-4 border-t border-slate-100/90 px-5 py-5 sm:px-6">
        <TextBlock title="Sağlık gözlemleri" body={card.healthObservations} />
        <TextBlock title="Reaksiyonlar & dikkat" body={card.reactionsAndWarnings} />
      </div>

      <div className="border-t border-amber-100/80 bg-amber-50/20 px-5 py-5 sm:px-6">
        <VaccinationReminderEditor
          value={card.reminder}
          disabled={!remindersGloballyOn}
          onChange={(reminder) => {
            if (!remindersGloballyOn) return;
            onReminderChange(reminder);
          }}
        />
        {!remindersGloballyOn ? (
          <p className="mt-2 font-sans text-xs text-slate-500">
            Hayvan genelinde hatırlatmalar kapalı. Üstteki anahtarı açarak kart bazlı ayarları
            yeniden etkinleştirebilirsiniz.
          </p>
        ) : null}
      </div>
    </Card>
  );
}

function TextBlock({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</p>
      <p className="mt-1 whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-700">
        {body?.trim() ? body : "—"}
      </p>
    </div>
  );
}
