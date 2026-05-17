"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/form/TextField";
import { TextAreaField } from "@/components/form/TextAreaField";
import { SelectField } from "@/components/form/SelectField";
import { useOwnerPanelStore } from "@/stores/useOwnerPanelStore";
import { formatDateTr } from "@/lib/format-tr";
import { todayIsoLocal } from "@/lib/vaccination-dates";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { listVetFreeSlotsIstanbul, type VetSlotOption } from "@/lib/supabase/vet-appointments";
import type { SharedOwnerAppointment } from "@/types/appointment-bridge";
import type { VetAppointmentRequestStatus } from "@/types/veterinarian-panel";
import { cn } from "@/lib/cn";
import { OwnerPremiumLockScreen } from "@/components/owner-panel/OwnerPremiumLockScreen";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType } from "@/lib/plan-gating";

function tabFor(
  a: SharedOwnerAppointment,
  today: string,
): "bekleyen" | "onayli" | "red" | "gecmis" {
  if (a.status === "rejected") return "red";
  if (a.status === "pending") return "bekleyen";
  if (a.status === "cancelled") return "gecmis";
  if (a.status === "confirmed") {
    if (a.date < today) return "gecmis";
    return "onayli";
  }
  return "gecmis";
}

function slotLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function OwnerRandevularViewPremium() {
  const profile = useOwnerPanelStore((s) => s.profile);
  const pets = useOwnerPanelStore((s) => s.pets);
  const linkedVets = useOwnerPanelStore((s) => s.linkedVeterinarians);
  const items = useOwnerPanelStore((s) => s.ownerAppointments);
  const appointmentsLoaded = useOwnerPanelStore((s) => s.ownerAppointmentsLoaded);
  const appointmentsLoadErr = useOwnerPanelStore((s) => s.ownerAppointmentsError);
  const loadOwnerAppointments = useOwnerPanelStore((s) => s.loadOwnerAppointments);
  const requestOwnerAppointment = useOwnerPanelStore((s) => s.requestOwnerAppointment);
  const cancelOwnerAppointment = useOwnerPanelStore((s) => s.cancelOwnerAppointment);
  const today = todayIsoLocal();
  const mine = useMemo(
    () => items.filter((x) => x.ownerAnimaBuddyId === profile.animaBuddyId),
    [items, profile.animaBuddyId],
  );

  const vets = useMemo(() => linkedVets, [linkedVets]);

  const [tab, setTab] = useState<"bekleyen" | "onayli" | "red" | "gecmis" | "yeni">("bekleyen");
  const [vetId, setVetId] = useState("");
  const [petId, setPetId] = useState("");
  const [date, setDate] = useState(today);
  const [selectedSlotStart, setSelectedSlotStart] = useState<string | null>(null);
  const [slots, setSlots] = useState<VetSlotOption[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsErr, setSlotsErr] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [formErr, setFormErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cancelBusyId, setCancelBusyId] = useState<string | null>(null);
  const [listActionErr, setListActionErr] = useState<string | null>(null);

  useEffect(() => {
    void loadOwnerAppointments();
  }, [loadOwnerAppointments]);

  const resolvedVetId = vetId && vets.some((v) => v.id === vetId) ? vetId : (vets[0]?.id ?? "");
  const resolvedPetId = petId && pets.some((p) => p.id === petId) ? petId : (pets[0]?.id ?? "");

  const loadSlots = useCallback(async () => {
    if (!resolvedVetId || !date) {
      setSlots([]);
      setSelectedSlotStart(null);
      return;
    }
    setSlotsErr(null);
    setSlotsLoading(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const list = await listVetFreeSlotsIstanbul(supabase, resolvedVetId, date);
      setSlots(list);
      setSelectedSlotStart(null);
    } catch (e) {
      setSlots([]);
      setSlotsErr(e instanceof Error ? e.message : "Saatler yüklenemedi.");
    } finally {
      setSlotsLoading(false);
    }
  }, [resolvedVetId, date]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  const filtered = useMemo(() => {
    return mine.filter((a) => tabFor(a, today) === tab);
  }, [mine, tab, today]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormErr(null);
    if (!resolvedVetId || !resolvedPetId || !date || !selectedSlotStart || !reason.trim()) {
      setFormErr("Veteriner, hayvan, tarih, uygun bir saat aralığı ve randevu nedeni zorunludur.");
      return;
    }
    const v = vets.find((x) => x.id === resolvedVetId);
    const p = pets.find((x) => x.id === resolvedPetId);
    if (!v || !p) {
      setFormErr("Seçimler geçerli değil.");
      return;
    }
    setSubmitting(true);
    const err = await requestOwnerAppointment({
      vetUserId: v.id,
      petId: p.id,
      slotStartIso: selectedSlotStart,
      reason: reason.trim(),
      description: note.trim(),
    });
    setSubmitting(false);
    if (err) {
      setFormErr(err);
      void loadSlots();
      return;
    }
    setReason("");
    setNote("");
    setDone(true);
    setTab("bekleyen");
    window.setTimeout(() => setDone(false), 3500);
  }

  const tabs: { id: typeof tab; label: string }[] = [
    { id: "bekleyen", label: "Bekleyen" },
    { id: "onayli", label: "Onaylanmış" },
    { id: "red", label: "Reddedilmiş" },
    { id: "gecmis", label: "Geçmiş randevular" },
    { id: "yeni", label: "Yeni talep" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Randevular</h1>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Bağlı veterinerlerinizle randevu talebi oluşturun; saatler veterinerin kayıtlı müsaitlik şablonuna göre sunulur.
        </p>
      </div>

      {!appointmentsLoaded ? (
        <p className="font-sans text-sm text-slate-600">Randevular yükleniyor…</p>
      ) : null}
      {appointmentsLoadErr ? (
        <Card className="border-rose-200 bg-rose-50/80 p-4 font-sans text-sm text-rose-900">
          {appointmentsLoadErr}
          <Button type="button" variant="outline" size="md" className="mt-2" onClick={() => void loadOwnerAppointments()}>
            Yeniden dene
          </Button>
        </Card>
      ) : null}
      {listActionErr ? (
        <p className="font-sans text-sm text-rose-700" role="alert">
          {listActionErr}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Button
            key={t.id}
            type="button"
            size="md"
            variant={tab === t.id ? "primary" : "outline"}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {tab === "yeni" ? (
        <Card className="max-w-xl border-primary/20 p-5 sm:p-6">
          {vets.length === 0 ? (
            <p className="font-sans text-sm text-slate-600">
              Randevu için önce bir veterinerle bağlantı kurmalısınız.{" "}
              <a href="/panel/hayvan-sahibi/veterinerler" className="font-semibold text-primary underline">
                Veterinerler
              </a>
            </p>
          ) : (
            <form className="space-y-4" onSubmit={submit}>
              <SelectField
                name="vet"
                label="Veteriner"
                value={resolvedVetId}
                onChange={(e) => setVetId(e.target.value)}
                options={vets.map((v) => ({
                  value: v.id,
                  label: `${v.name} — ${v.clinicName}`,
                }))}
                required
              />
              <SelectField
                name="pet"
                label="Hayvan"
                value={resolvedPetId}
                onChange={(e) => setPetId(e.target.value)}
                options={pets.map((p) => ({ value: p.id, label: `${p.name} (${p.species})` }))}
                required
              />
              <TextField name="dt" type="date" label="Tarih" value={date} onChange={(e) => setDate(e.target.value)} required />
              <div>
                <p className="font-meta text-xs font-semibold text-slate-700">Uygun saatler (30 dk)</p>
                <p className="mt-0.5 font-sans text-xs text-slate-500">
                  Dolu veya geçmiş saatler seçilemez. Veteriner müsaitlik şablonunu güncellediyse listeyi yenileyin.
                </p>
                {slotsLoading ? (
                  <p className="mt-2 font-sans text-sm text-slate-600">Saatler yükleniyor…</p>
                ) : slotsErr ? (
                  <p className="mt-2 font-sans text-sm text-rose-700">{slotsErr}</p>
                ) : slots.length === 0 ? (
                  <p className="mt-2 font-sans text-sm text-slate-600">
                    Bu gün için açık slot yok. Başka bir tarih seçin veya veterinerinizin müsaitlik kaydını tamamlamasını
                    isteyin.
                  </p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {slots.map((s) => {
                      const sel = selectedSlotStart === s.startAt;
                      return (
                        <button
                          key={s.startAt}
                          type="button"
                          disabled={!s.available}
                          onClick={() => s.available && setSelectedSlotStart(s.startAt)}
                          className={cn(
                            "rounded-lg border px-3 py-2 font-sans text-sm transition",
                            !s.available && "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through",
                            s.available && !sel && "border-slate-200 bg-white text-slate-800 hover:border-primary/40",
                            s.available && sel && "border-primary bg-primary/10 font-semibold text-primary",
                          )}
                        >
                          {slotLabel(s.startAt)}
                          {!s.available ? " · Dolu" : ""}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <TextField name="rs" label="Randevu nedeni" value={reason} onChange={(e) => setReason(e.target.value)} required />
              <TextAreaField name="nt" label="Kısa açıklama" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
              {formErr ? (
                <p className="font-meta text-sm text-rose-700" role="alert">
                  {formErr}
                </p>
              ) : null}
              {done ? <p className="font-sans text-sm text-emerald-800">Talebiniz gönderildi.</p> : null}
              <Button type="submit" variant="primary" size="md" disabled={submitting || !selectedSlotStart}>
                {submitting ? "Gönderiliyor…" : "Talep oluştur"}
              </Button>
            </form>
          )}
        </Card>
      ) : (
        <ul className="space-y-3">
          {filtered.length === 0 ? (
            <li className="font-sans text-sm text-slate-500">Bu durumda kayıt yok.</li>
          ) : (
            filtered.map((a) => (
              <li key={a.id}>
                <Card className="border-primary/15 p-4 sm:p-5">
                  <p className="font-meta font-bold text-slate-900">{a.vetDisplayName}</p>
                  <p className="mt-1 text-sm text-slate-700">
                    {a.petName} · {formatDateTr(a.date)} {a.timeLabel}–{a.endTimeLabel}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">{a.reason}</p>
                  {a.description ? <p className="mt-1 text-xs text-slate-500">{a.description}</p> : null}
                  <p className="mt-2 font-meta text-xs font-semibold text-primary">
                    Durum: {statusLabel(a.status)}
                  </p>
                  {(a.status === "pending" || a.status === "confirmed") && (
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      className="mt-2"
                      disabled={cancelBusyId === a.id}
                      onClick={async () => {
                        setListActionErr(null);
                        setCancelBusyId(a.id);
                        const err = await cancelOwnerAppointment(a.id);
                        setCancelBusyId(null);
                        if (err) setListActionErr(err);
                      }}
                    >
                      {cancelBusyId === a.id ? "İptal…" : "Randevuyu iptal et"}
                    </Button>
                  )}
                </Card>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

function statusLabel(s: VetAppointmentRequestStatus): string {
  switch (s) {
    case "pending":
      return "Bekleyen";
    case "confirmed":
      return "Onaylanmış";
    case "rejected":
      return "Reddedilmiş";
    case "cancelled":
      return "İptal";
    default:
      return s;
  }
}

export function OwnerRandevularView() {
  const planType = useUserSessionStore((s) => s.planType);
  const isPremium = useMemo(() => getEffectivePlanType({ planType }) === "premium", [planType]);
  if (!isPremium) {
    return (
      <OwnerPremiumLockScreen
        feature="owner_appointments"
        heading="Randevular"
        intro="Free pakette veteriner randevuları kapalıdır. Aşağıda yerleşim önizlemesi; liste ve talep oluşturma Premium ile açılır."
        previews={[
          { title: "Örnek randevu talebi", subtitle: "Veteriner, tarih ve saat seçimi burada olur…" },
          { title: "Örnek liste", subtitle: "Bekleyen ve onaylı randevularınız burada listelenir…" },
        ]}
      />
    );
  }
  return <OwnerRandevularViewPremium />;
}
