"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/form/SelectField";
import { ToggleRow } from "@/components/form/ToggleRow";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";
import { formatDateTr } from "@/lib/format-tr";
import { vetAppointmentStatusLabelTr } from "@/lib/vet-appointment-status-tr";
import { parseIsoDate, todayIsoLocal } from "@/lib/vaccination-dates";
import { cn } from "@/lib/cn";
import type { VetAppointment } from "@/types/veterinarian-panel";
import {
  snapVetWeeklyHalfHour,
  vetWeeklySlotTimesAfter,
  VET_WEEKLY_SLOT_TIMES,
  type VetWeeklyAvailabilityRow,
} from "@/lib/supabase/vet-appointments";

function Bar({ p }: { p: number }) {
  return (
    <div className="h-2 w-full max-w-40 overflow-hidden rounded-full bg-slate-200">
      <div
        className="h-2 bg-primary/80"
        style={{ width: `${Math.min(100, Math.round(p * 100))}%` }}
        aria-label={`Doluluk %${Math.round(p * 100)}`}
        role="meter"
        aria-valuenow={Math.round(p * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
      />
    </div>
  );
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const ISO_DOW_LABEL: Record<number, string> = {
  1: "Pazartesi",
  2: "Salı",
  3: "Çarşamba",
  4: "Perşembe",
  5: "Cuma",
  6: "Cumartesi",
  7: "Pazar",
};

/** Yerel `yyyy-MM-dd` → ISO hafta günü (1=Pzt … 7=Paz). */
function weekdayTrFromIsoDate(iso: string): string {
  const d = parseIsoDate(iso);
  const js = d.getDay();
  const isoDow = js === 0 ? 7 : js;
  return ISO_DOW_LABEL[isoDow] ?? "";
}

const TIME_OPTIONS_START = VET_WEEKLY_SLOT_TIMES.slice(0, -1).map((t) => ({ value: t, label: t }));

function timeSelectOptions(times: readonly string[]): { value: string; label: string }[] {
  return times.map((t) => ({ value: t, label: t }));
}

type Tab = "bekleyen" | "onayli" | "red" | "gecmis" | "musaitlik";

export function VeterinarianAppointmentsView() {
  const appointments = useVeterinarianPanelStore((s) => s.appointments);
  const weeklyAvailability = useVeterinarianPanelStore((s) => s.weeklyAvailability);
  const loadApts = useVeterinarianPanelStore((s) => s.loadVetAppointmentsFromSupabase);
  const loadWeekly = useVeterinarianPanelStore((s) => s.loadVetWeeklyAvailabilityFromSupabase);
  const saveWeekly = useVeterinarianPanelStore((s) => s.saveVetWeeklyAvailabilityToSupabase);
  const patchDay = useVeterinarianPanelStore((s) => s.patchWeeklyAvailabilityDay);
  const updateStatus = useVeterinarianPanelStore((s) => s.updateVetAppointmentStatus);
  const cancelApt = useVeterinarianPanelStore((s) => s.cancelVetAppointment);

  const [aptErr, setAptErr] = useState<string | null>(null);
  const [weeklyErr, setWeeklyErr] = useState<string | null>(null);
  const [saveWeeklyErr, setSaveWeeklyErr] = useState<string | null>(null);
  const [weeklyAutosave, setWeeklyAutosave] = useState<"idle" | "saving" | "saved">("idle");
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const weeklySaveInFlightRef = useRef(false);
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setAptErr(null);
      const e = await loadApts();
      if (!cancelled && e) setAptErr(e);
    })();
    return () => {
      cancelled = true;
    };
  }, [loadApts]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setWeeklyErr(null);
      const e = await loadWeekly();
      if (!cancelled && e) setWeeklyErr(e);
    })();
    return () => {
      cancelled = true;
    };
  }, [loadWeekly]);

  const today = todayIsoLocal();
  const [tab, setTab] = useState<Tab>("bekleyen");

  /** Bugün (yerel) dahil, sonraki 6 gün — toplam 7 gün; her gün `today` ile kayar. */
  const calendarAnchor = useMemo(() => {
    const d = parseIsoDate(today);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [today]);
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => toIso(addDays(calendarAnchor, i))),
    [calendarAnchor],
  );

  const bekleyen = useMemo(() => appointments.filter((a) => a.requestStatus === "pending"), [appointments]);
  const red = useMemo(() => appointments.filter((a) => a.requestStatus === "rejected"), [appointments]);
  const onayliAktif = useMemo(
    () => appointments.filter((a) => a.requestStatus === "confirmed" && a.date >= today),
    [appointments, today],
  );
  const gecmis = useMemo(
    () =>
      appointments.filter(
        (a) => a.requestStatus === "cancelled" || (a.requestStatus === "confirmed" && a.date < today),
      ),
    [appointments, today],
  );

  const sortedWeekly = useMemo(
    () => [...weeklyAvailability].sort((a, b) => a.weekday_iso - b.weekday_iso),
    [weeklyAvailability],
  );

  const runWeeklySave = useCallback(async () => {
    if (weeklySaveInFlightRef.current) return;
    weeklySaveInFlightRef.current = true;
    setSaveWeeklyErr(null);
    setWeeklyAutosave("saving");
    try {
      const err = await saveWeekly();
      if (err) {
        setSaveWeeklyErr(err);
        setWeeklyAutosave("idle");
      } else {
        setWeeklyAutosave("saved");
        window.setTimeout(() => setWeeklyAutosave("idle"), 1800);
      }
    } finally {
      weeklySaveInFlightRef.current = false;
    }
  }, [saveWeekly]);

  const scheduleWeeklyAutosave = useCallback(() => {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      autosaveTimerRef.current = null;
      void runWeeklySave();
    }, 750);
  }, [runWeeklySave]);

  useEffect(() => {
    if (tab !== "musaitlik") {
      if (autosaveTimerRef.current != null) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
        void runWeeklySave();
      }
    }
  }, [tab, runWeeklySave]);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current != null) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
        void useVeterinarianPanelStore.getState().saveVetWeeklyAvailabilityToSupabase();
      }
    };
  }, []);

  const onVetStatus = useCallback(
    async (id: string, st: "confirmed" | "rejected") => {
      setStatusBusyId(id);
      const err = await updateStatus(id, st);
      setStatusBusyId(null);
      if (err) setAptErr(err);
    },
    [updateStatus],
  );

  const onVetCancel = useCallback(
    async (id: string) => {
      setStatusBusyId(id);
      const err = await cancelApt(id);
      setStatusBusyId(null);
      if (err) setAptErr(err);
    },
    [cancelApt],
  );

  function listForTab(): VetAppointment[] {
    switch (tab) {
      case "bekleyen":
        return bekleyen;
      case "onayli":
        return onayliAktif;
      case "red":
        return red;
      case "gecmis":
        return gecmis;
      default:
        return [];
    }
  }

  const rows = listForTab();

  const updateDay = useCallback(
    (weekdayIso: number, patch: Partial<VetWeeklyAvailabilityRow>) => {
      patchDay(weekdayIso, patch);
      scheduleWeeklyAutosave();
    },
    [patchDay, scheduleWeeklyAutosave],
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Randevular</h1>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Talepler ve müsaitlik Supabase üzerinden kayıtlıdır; onaylı sekmede takvim her zaman bugünden başlayan 7
          günlük pencerede gösterilir.
        </p>
        <p className="mt-1 font-sans text-xs text-slate-500">Bugün: {formatDateTr(today)}</p>
      </div>

      {aptErr ? (
        <Card className="border-rose-200 bg-rose-50/80 p-4 font-sans text-sm text-rose-900">
          {aptErr}
          <Button
            type="button"
            variant="outline"
            size="md"
            className="mt-2"
            onClick={() => {
              void loadApts().then((e) => setAptErr(e));
            }}
          >
            Randevuları yenile
          </Button>
        </Card>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["bekleyen", "Bekleyen talepler"],
            ["onayli", "Onaylanmış & takvim"],
            ["red", "Reddedilenler"],
            ["gecmis", "Geçmiş"],
            ["musaitlik", "Müsaitlik"],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            type="button"
            size="md"
            variant={tab === id ? "primary" : "outline"}
            onClick={() => setTab(id)}
          >
            {label}
          </Button>
        ))}
      </div>

      {tab === "musaitlik" ? (
        <div className="max-w-3xl">
          <h2 className="font-meta text-xs font-bold uppercase tracking-wide text-slate-600">Haftalık müsaitlik şablonu</h2>
          <p className="mt-1 max-w-xl font-sans text-[11px] leading-snug text-slate-500">
            Sabah/öğle ve öğle sonrası blokları; 30 dk adımlarla seçim. Değişiklikler kısa gecikmeyle otomatik kaydedilir.
          </p>
          {weeklyErr ? (
            <p className="mt-2 font-sans text-sm text-rose-700">{weeklyErr}</p>
          ) : null}
          {saveWeeklyErr ? (
            <p className="mt-2 font-sans text-sm text-rose-700">{saveWeeklyErr}</p>
          ) : null}
          <div className="mt-1.5 min-h-[1.125rem]">
            {weeklyAutosave === "saving" ? (
              <p className="font-sans text-[11px] text-slate-500">Kaydediliyor…</p>
            ) : weeklyAutosave === "saved" ? (
              <p className="font-sans text-[11px] text-emerald-700">Kaydedildi</p>
            ) : null}
          </div>
          <ul className="mt-2 space-y-2">
            {sortedWeekly.map((d) => (
              <li key={d.weekday_iso}>
                <Card
                  className={cn(
                    "border p-3 sm:p-4",
                    d.is_day_off ? "border-slate-200 bg-slate-100/50 opacity-90" : "border-primary/20 bg-white",
                  )}
                >
                  <p className="font-meta text-xs font-bold text-primary">
                    {ISO_DOW_LABEL[d.weekday_iso] ?? d.weekday_iso}
                  </p>
                  <div className="mt-2 max-w-md">
                    <ToggleRow
                      title="Bu gün kapalı"
                      description="Randevuya kapalı."
                      checked={d.is_day_off}
                      onChange={(v) => updateDay(d.weekday_iso, { is_day_off: v })}
                      className="gap-2 rounded-xl p-3 sm:flex-row sm:items-center"
                    />
                  </div>
                  {!d.is_day_off ? (
                    <>
                      <p className="mt-2 font-meta text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Sabah – öğle
                      </p>
                      <div className="mt-1.5 grid max-w-lg gap-2 sm:grid-cols-2">
                        <ToggleRow
                          title="Bu blok açık"
                          description="Sabah–öğle slotları."
                          checked={d.morning_enabled}
                          onChange={(v) => updateDay(d.weekday_iso, { morning_enabled: v })}
                          className="gap-2 rounded-xl p-3 sm:flex-row sm:items-center"
                        />
                        <div className="sm:col-span-2 grid gap-2 sm:grid-cols-2">
                          <SelectField
                            name={`ms-${d.weekday_iso}`}
                            label="Başlangıç"
                            options={TIME_OPTIONS_START}
                            value={snapVetWeeklyHalfHour(d.morning_start || "09:00")}
                            onChange={(e) => {
                              const start = e.target.value;
                              const ends = vetWeeklySlotTimesAfter(start);
                              const nextEnd = ends.includes(d.morning_end) ? d.morning_end : (ends[0] ?? d.morning_end);
                              updateDay(d.weekday_iso, { morning_start: start, morning_end: nextEnd });
                            }}
                            disabled={!d.morning_enabled}
                            className="[&_label]:text-xs [&_select]:py-2 [&_select]:text-xs"
                          />
                          <SelectField
                            name={`me-${d.weekday_iso}`}
                            label="Bitiş"
                            options={timeSelectOptions(vetWeeklySlotTimesAfter(snapVetWeeklyHalfHour(d.morning_start || "09:00")))}
                            value={snapVetWeeklyHalfHour(d.morning_end || "12:00")}
                            onChange={(e) => updateDay(d.weekday_iso, { morning_end: e.target.value })}
                            disabled={!d.morning_enabled}
                            className="[&_label]:text-xs [&_select]:py-2 [&_select]:text-xs"
                          />
                        </div>
                      </div>
                      <p className="mt-2 font-meta text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Öğle sonrası – akşam
                      </p>
                      <div className="mt-1.5 grid max-w-lg gap-2 sm:grid-cols-2">
                        <ToggleRow
                          title="Bu blok açık"
                          description="Öğle sonrası slotları."
                          checked={d.afternoon_enabled}
                          onChange={(v) => updateDay(d.weekday_iso, { afternoon_enabled: v })}
                          className="gap-2 rounded-xl p-3 sm:flex-row sm:items-center"
                        />
                        <div className="sm:col-span-2 grid gap-2 sm:grid-cols-2">
                          <SelectField
                            name={`as-${d.weekday_iso}`}
                            label="Başlangıç"
                            options={TIME_OPTIONS_START}
                            value={snapVetWeeklyHalfHour(d.afternoon_start || "13:00")}
                            onChange={(e) => {
                              const start = e.target.value;
                              const ends = vetWeeklySlotTimesAfter(start);
                              const nextEnd = ends.includes(d.afternoon_end) ? d.afternoon_end : (ends[0] ?? d.afternoon_end);
                              updateDay(d.weekday_iso, { afternoon_start: start, afternoon_end: nextEnd });
                            }}
                            disabled={!d.afternoon_enabled}
                            className="[&_label]:text-xs [&_select]:py-2 [&_select]:text-xs"
                          />
                          <SelectField
                            name={`ae-${d.weekday_iso}`}
                            label="Bitiş"
                            options={timeSelectOptions(vetWeeklySlotTimesAfter(snapVetWeeklyHalfHour(d.afternoon_start || "13:00")))}
                            value={snapVetWeeklyHalfHour(d.afternoon_end || "18:00")}
                            onChange={(e) => updateDay(d.weekday_iso, { afternoon_end: e.target.value })}
                            disabled={!d.afternoon_enabled}
                            className="[&_label]:text-xs [&_select]:py-2 [&_select]:text-xs"
                          />
                        </div>
                      </div>
                    </>
                  ) : null}
                </Card>
              </li>
            ))}
          </ul>
        </div>
      ) : tab === "onayli" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-primary/20 p-5 sm:p-6">
            <p className="font-meta text-sm font-bold text-slate-900">Onaylanmış randevular</p>
            <ul className="mt-3 space-y-2">
              {onayliAktif.length === 0 ? (
                <li className="text-sm text-slate-500">Kayıt yok.</li>
              ) : (
                onayliAktif.map((a) => (
                  <li
                    key={a.id}
                    className="rounded-2xl border border-slate-100 bg-muted/20 px-4 py-3 text-sm text-slate-800"
                  >
                    <p className="font-meta font-bold text-slate-900">
                      {formatDateTr(a.date)} {a.timeLabel}–{a.endTimeLabel} — {a.petName}
                    </p>
                    <p className="text-slate-600">{a.ownerName}</p>
                    <p className="text-xs text-slate-500">{a.reason}</p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="md"
                      className="mt-2"
                      disabled={statusBusyId === a.id}
                      onClick={() => void onVetCancel(a.id)}
                    >
                      İptal
                    </Button>
                  </li>
                ))
              )}
            </ul>
          </Card>
          <Card className="border-primary/20 p-5 sm:p-6">
            <p className="font-meta text-sm font-bold text-slate-900">Takvim (onaylı)</p>
            <p className="mt-1 font-sans text-xs text-slate-500">
              {formatDateTr(weekDays[0] ?? today)} ({weekdayTrFromIsoDate(weekDays[0] ?? today)}) –{" "}
              {formatDateTr(weekDays[6] ?? today)} ({weekdayTrFromIsoDate(weekDays[6] ?? today)}); bugünden itibaren 7
              gün
            </p>
            <ul className="mt-3 space-y-3">
              {weekDays.map((dayIso) => {
                const dayApts = onayliAktif.filter((a) => a.date === dayIso);
                return (
                  <li key={dayIso} className="rounded-xl border border-slate-100 px-3 py-2">
                    <p className="font-meta text-xs font-bold text-primary">
                      {formatDateTr(dayIso)}
                      <span className="ml-1.5 font-sans font-semibold text-slate-600">
                        ({weekdayTrFromIsoDate(dayIso)})
                      </span>
                    </p>
                    {dayApts.length === 0 ? (
                      <p className="text-xs text-slate-400">—</p>
                    ) : (
                      <ul className="mt-1 space-y-1">
                        {dayApts.map((a) => (
                          <li key={a.id} className="font-sans text-xs text-slate-700">
                            {a.timeLabel} {a.petName} ({a.ownerName})
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      ) : (
        <Card className="border-primary/20 p-5 sm:p-6">
          <ul className="space-y-2">
            {rows.length === 0 ? (
              <li className="text-sm text-slate-500">Kayıt yok.</li>
            ) : (
              rows.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-col gap-2 rounded-2xl border border-slate-100 bg-muted/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-meta font-bold text-slate-900">
                      {a.timeLabel}–{a.endTimeLabel} — {a.petName} ({a.ownerName})
                    </p>
                    <p className="text-sm text-slate-600">{a.reason}</p>
                    <p className="text-xs text-slate-500">{formatDateTr(a.date)}</p>
                  </div>
                  <div className="flex flex-col items-stretch gap-2 sm:items-end">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      Yoğunluk
                      <Bar p={a.slotLoad} />
                    </div>
                    {a.isEmergency ? (
                      <span className="w-fit rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-900">
                        Acil
                      </span>
                    ) : null}
                    {tab === "bekleyen" && a.requestStatus === "pending" ? (
                      <div className="flex flex-wrap gap-1">
                        <Button
                          type="button"
                          size="md"
                          variant="primary"
                          disabled={statusBusyId === a.id}
                          onClick={() => void onVetStatus(a.id, "confirmed")}
                        >
                          Kabul
                        </Button>
                        <Button
                          type="button"
                          size="md"
                          variant="ghost"
                          disabled={statusBusyId === a.id}
                          onClick={() => void onVetStatus(a.id, "rejected")}
                        >
                          Red
                        </Button>
                        <Button
                          type="button"
                          size="md"
                          variant="outline"
                          disabled={statusBusyId === a.id}
                          onClick={() => void onVetCancel(a.id)}
                        >
                          İptal
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs font-semibold text-slate-600">
                        Durum: {vetAppointmentStatusLabelTr(a.requestStatus)}
                      </span>
                    )}
                  </div>
                </li>
              ))
            )}
          </ul>
        </Card>
      )}
    </div>
  );
}
