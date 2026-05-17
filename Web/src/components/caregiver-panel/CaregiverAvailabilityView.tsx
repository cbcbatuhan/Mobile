"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SelectField } from "@/components/form/SelectField";
import { ToggleRow } from "@/components/form/ToggleRow";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/form/TextField";
import { formatDateTr, getTodayLocalIso } from "@/lib/format-tr";
import { parseIsoDate } from "@/lib/vaccination-dates";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  createDefaultCaregiverWeeklyAvailabilityTemplate,
  fetchCaregiverClosedDays,
  fetchCaregiverWeeklyAvailability,
  getCaregiverCalendarOverlays,
  replaceCaregiverWeeklyAvailability,
  setCaregiverClosedDayRpc,
  type CaregiverCalendarDayOverlay,
  type CaregiverWeeklyAvailabilityRow,
} from "@/lib/supabase/caregiver-availability";
import {
  deriveAvailabilitySummaryFromWeekly,
  deriveDirectoryAvailabilityFromWeekly,
  directoryAvailabilityStatusLabel,
  fetchCaregiverDirectoryAvailability,
  persistCaregiverDirectoryAvailability,
  type CaregiverDirectoryAvailabilityStatus,
} from "@/lib/supabase/caregiver-directory-availability";
import {
  snapVetWeeklyHalfHour,
  vetWeeklySlotTimesAfter,
  VET_WEEKLY_SLOT_TIMES,
} from "@/lib/supabase/vet-appointments";
import { formatDateTimeTr } from "@/lib/format-tr";
import { cn } from "@/lib/cn";

const ISO_DOW_LABEL: Record<number, string> = {
  1: "Pazartesi",
  2: "Salı",
  3: "Çarşamba",
  4: "Perşembe",
  5: "Cuma",
  6: "Cumartesi",
  7: "Pazar",
};

function weekdayTrFromIsoDate(iso: string): string {
  const d = parseIsoDate(iso);
  const js = d.getDay();
  const isoDow = js === 0 ? 7 : js;
  return ISO_DOW_LABEL[isoDow] ?? "";
}

const TIME_OPTIONS_START = VET_WEEKLY_SLOT_TIMES.slice(0, -1).map((t) => ({ value: t, label: t }));

const DIRECTORY_STATUS_OPTIONS: { value: CaregiverDirectoryAvailabilityStatus; label: string }[] = [
  { value: "musait", label: "Müsait" },
  { value: "sinirli", label: "Sınırlı" },
  { value: "musait_degil", label: "Müsait değil" },
];

function timeSelectOptions(times: readonly string[]): { value: string; label: string }[] {
  return times.map((t) => ({ value: t, label: t }));
}

function addDaysIso(fromIso: string, days: number): string {
  const d = parseIsoDate(fromIso);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function CaregiverAvailabilityView() {
  const today = getTodayLocalIso();
  const [weeklyLocal, setWeeklyLocal] = useState<CaregiverWeeklyAvailabilityRow[]>(() =>
    createDefaultCaregiverWeeklyAvailabilityTemplate(),
  );
  const [closedDays, setClosedDays] = useState<string[]>([]);
  const [closedPick, setClosedPick] = useState("");
  const [overlays, setOverlays] = useState<CaregiverCalendarDayOverlay[]>([]);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [autosave, setAutosave] = useState<"idle" | "saving" | "saved">("idle");
  const [directoryStatus, setDirectoryStatus] = useState<CaregiverDirectoryAvailabilityStatus>("musait");
  const [directorySummary, setDirectorySummary] = useState("");
  const [autoSyncDirectory, setAutoSyncDirectory] = useState(false);
  const [directorySaveState, setDirectorySaveState] = useState<"idle" | "saving" | "saved">("idle");
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveInFlightRef = useRef(false);
  const autoSyncDirectoryRef = useRef(false);
  const weeklyLocalRef = useRef(weeklyLocal);

  useEffect(() => {
    weeklyLocalRef.current = weeklyLocal;
  }, [weeklyLocal]);

  useEffect(() => {
    autoSyncDirectoryRef.current = autoSyncDirectory;
  }, [autoSyncDirectory]);

  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysIso(today, i)), [today]);

  const sortedWeekly = useMemo(
    () => [...weeklyLocal].sort((a, b) => a.weekday_iso - b.weekday_iso),
    [weeklyLocal],
  );

  const overlayByDate = useMemo(() => {
    const m = new Map<string, CaregiverCalendarDayOverlay>();
    for (const o of overlays) m.set(o.date, o);
    return m;
  }, [overlays]);

  const syncDirectoryFromWeekly = useCallback(
    async (
      supabase: ReturnType<typeof createSupabaseBrowserClient>,
      rows: CaregiverWeeklyAvailabilityRow[],
      options?: { autoSync?: boolean },
    ) => {
      const status = deriveDirectoryAvailabilityFromWeekly(rows);
      const summary = deriveAvailabilitySummaryFromWeekly(rows);
      await persistCaregiverDirectoryAvailability(supabase, status, summary, {
        autoSync: options?.autoSync,
      });
      setDirectoryStatus(status);
      setDirectorySummary(summary);
      setDirectorySaveState("saved");
      window.setTimeout(() => setDirectorySaveState("idle"), 1800);
    },
    [],
  );

  const reloadAll = useCallback(async () => {
    setLoadErr(null);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const [w, closed, ov, directory] = await Promise.all([
        fetchCaregiverWeeklyAvailability(supabase),
        fetchCaregiverClosedDays(supabase, today, addDaysIso(today, 60)),
        getCaregiverCalendarOverlays(supabase, today, 7),
        fetchCaregiverDirectoryAvailability(supabase),
      ]);
      const { count, error: cErr } = await supabase
        .from("caregiver_weekly_availability")
        .select("caregiver_user_id", { count: "exact", head: true });
      if (!cErr && (count === 0 || count === null)) {
        await replaceCaregiverWeeklyAvailability(supabase, w);
      }
      setWeeklyLocal(w);
      setClosedDays(closed);
      setOverlays(ov);
      setDirectoryStatus(directory.status);
      setDirectorySummary(directory.summary);
      setAutoSyncDirectory(directory.autoSync);
      autoSyncDirectoryRef.current = directory.autoSync;
      if (directory.autoSync) {
        await syncDirectoryFromWeekly(supabase, w, { autoSync: true });
      }
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Yüklenemedi.");
    }
  }, [today, syncDirectoryFromWeekly]);

  useEffect(() => {
    void reloadAll();
  }, [reloadAll]);

  const saveDirectoryManual = useCallback(async () => {
    setSaveErr(null);
    setDirectorySaveState("saving");
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await persistCaregiverDirectoryAvailability(supabase, directoryStatus, directorySummary, {
        autoSync: false,
      });
      setAutoSyncDirectory(false);
      autoSyncDirectoryRef.current = false;
      setDirectorySaveState("saved");
      window.setTimeout(() => setDirectorySaveState("idle"), 1800);
    } catch (e) {
      setSaveErr(e instanceof Error ? e.message : "Rehber müsaitliği kaydedilemedi.");
      setDirectorySaveState("idle");
    }
  }, [directoryStatus, directorySummary]);

  const handleAutoSyncToggle = useCallback(
    async (enabled: boolean) => {
      setAutoSyncDirectory(enabled);
      autoSyncDirectoryRef.current = enabled;
      setSaveErr(null);
      setDirectorySaveState("saving");
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        if (enabled) {
          await syncDirectoryFromWeekly(supabase, weeklyLocal, { autoSync: true });
        } else {
          await persistCaregiverDirectoryAvailability(supabase, directoryStatus, directorySummary, {
            autoSync: false,
          });
          setDirectorySaveState("saved");
          window.setTimeout(() => setDirectorySaveState("idle"), 1800);
        }
      } catch (e) {
        setSaveErr(e instanceof Error ? e.message : "Rehber müsaitliği kaydedilemedi.");
        setDirectorySaveState("idle");
      }
    },
    [weeklyLocal, directoryStatus, directorySummary, syncDirectoryFromWeekly],
  );

  const runWeeklySave = useCallback(async () => {
    if (saveInFlightRef.current) return;
    saveInFlightRef.current = true;
    const rows = weeklyLocalRef.current;
    setSaveErr(null);
    setAutosave("saving");
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const res = await replaceCaregiverWeeklyAvailability(supabase, rows);
      if (!res.ok) {
        setSaveErr(res.error ?? "Kayıt başarısız.");
        setAutosave("idle");
      } else {
        if (autoSyncDirectoryRef.current) {
          await syncDirectoryFromWeekly(supabase, rows, { autoSync: true });
        }
        setAutosave("saved");
        window.setTimeout(() => setAutosave("idle"), 1800);
        const ov = await getCaregiverCalendarOverlays(supabase, today, 7);
        setOverlays(ov);
      }
    } catch (e) {
      setSaveErr(e instanceof Error ? e.message : "Kayıt başarısız.");
      setAutosave("idle");
    } finally {
      saveInFlightRef.current = false;
    }
  }, [syncDirectoryFromWeekly, today]);

  const scheduleAutosave = useCallback(() => {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = window.setTimeout(() => {
      autosaveTimerRef.current = null;
      void runWeeklySave();
    }, 750);
  }, [runWeeklySave]);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
        void runWeeklySave();
      }
    };
  }, [runWeeklySave]);

  const patchDay = useCallback(
    (weekdayIso: number, patch: Partial<CaregiverWeeklyAvailabilityRow>) => {
      setWeeklyLocal((rows) =>
        rows.map((r) => {
          if (r.weekday_iso !== weekdayIso) return r;
          const next = { ...r, ...patch };
          if (patch.is_day_off === false && !next.morning_enabled && !next.afternoon_enabled) {
            return {
              ...next,
              morning_enabled: true,
              morning_start: next.morning_start || "09:00",
              morning_end: next.morning_end || "12:00",
              afternoon_enabled: true,
              afternoon_start: next.afternoon_start || "13:00",
              afternoon_end: next.afternoon_end || "18:00",
            };
          }
          return next;
        }),
      );
      scheduleAutosave();
    },
    [scheduleAutosave],
  );

  async function addClosedDay() {
    const d = closedPick.trim().slice(0, 10);
    if (!d) return;
    setSaveErr(null);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await setCaregiverClosedDayRpc(supabase, d, true);
      setClosedPick("");
      await reloadAll();
    } catch (e) {
      setSaveErr(e instanceof Error ? e.message : "Kayıt başarısız.");
    }
  }

  async function removeClosedDay(d: string) {
    setSaveErr(null);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await setCaregiverClosedDayRpc(supabase, d, false);
      await reloadAll();
    } catch (e) {
      setSaveErr(e instanceof Error ? e.message : "Kaldırılamadı.");
    }
  }

  return (
    <div className="w-full min-w-0 max-w-full space-y-8">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Müsaitlik takvimi</h1>
        <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
          Haftalık şablon ve kapalı günler veritabanında saklanır. Hayvan sahipleri yalnızca bu aralıklara uygun saatlerde
          talep oluşturabilir. Onaylanmış bakım talepleri takvimde dolu görünür; bekleyen talepler ayrı renkle
          gösterilir, kesin doluluk yalnızca onaylı kayıtlarla hesaplanır.
        </p>
      </div>

      {loadErr ? (
        <Card className="border-rose-200 bg-rose-50/80 p-4 font-sans text-sm text-rose-900">
          {loadErr}
          <Button type="button" variant="outline" size="md" className="mt-2" onClick={() => void reloadAll()}>
            Yenile
          </Button>
        </Card>
      ) : null}
      {saveErr ? <p className="font-sans text-sm text-rose-700">{saveErr}</p> : null}

      <Card className="border-primary/25 bg-gradient-to-br from-primary/[0.06] via-white to-muted p-4 sm:p-5">
        <h2 className="font-meta text-sm font-bold text-slate-900">Keşfet rehberinde görünen müsaitlik</h2>
        <p className="mt-1 font-sans text-xs text-slate-600">
          Hayvan sahiplerinin Keşfet sekmesindeki kartınızda gösterilir. Şu an:{" "}
          <span className="font-semibold text-primary">{directoryAvailabilityStatusLabel(directoryStatus)}</span>
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <SelectField
            name="directoryAvailabilityStatus"
            label="Rehber durumu"
            options={DIRECTORY_STATUS_OPTIONS}
            value={directoryStatus}
            onChange={(e) => {
              setAutoSyncDirectory(false);
              setDirectoryStatus(e.target.value as CaregiverDirectoryAvailabilityStatus);
            }}
          />
          <TextField
            label="Kısa not (isteğe bağlı)"
            name="directoryAvailabilitySummary"
            value={directorySummary}
            onChange={(e) => {
              setAutoSyncDirectory(false);
              setDirectorySummary(e.target.value);
            }}
            placeholder="Örn. Hafta içi öğleden sonra müsaitim"
          />
        </div>
        <div className="mt-3 max-w-xl">
          <ToggleRow
            title="Haftalık şablona göre otomatik güncelle"
            description="Şablon kaydedildiğinde rehber durumu açık gün sayısına göre yeniden hesaplanır."
            checked={autoSyncDirectory}
            onChange={(v) => {
              if (directorySaveState !== "saving") void handleAutoSyncToggle(v);
            }}
            className="gap-2 rounded-xl p-3 sm:flex-row sm:items-center"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={directorySaveState === "saving" || autoSyncDirectory}
            onClick={() => void saveDirectoryManual()}
          >
            {directorySaveState === "saving" ? "Kaydediliyor…" : "Rehber durumunu kaydet"}
          </Button>
          {directorySaveState === "saving" ? (
            <p className="font-sans text-[11px] text-slate-500">Rehber durumu kaydediliyor…</p>
          ) : directorySaveState === "saved" ? (
            <p className="font-sans text-[11px] text-emerald-700">
              {autoSyncDirectory
                ? "Rehber durumu şablona göre kaydedildi"
                : "Rehber durumu kaydedildi"}
            </p>
          ) : autoSyncDirectory ? (
            <p className="font-sans text-[11px] text-slate-500">Şablon değişince rehber otomatik güncellenir.</p>
          ) : null}
        </div>
      </Card>

      <div className="min-h-[1.125rem]">
        {autosave === "saving" ? (
          <p className="font-sans text-[11px] text-slate-500">Şablon kaydediliyor…</p>
        ) : autosave === "saved" ? (
          <p className="font-sans text-[11px] text-emerald-700">Şablon kaydedildi</p>
        ) : null}
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="max-w-3xl space-y-3">
          <h2 className="font-meta text-xs font-bold uppercase tracking-wide text-slate-600">Haftalık şablon</h2>
          <ul className="space-y-2">
            {sortedWeekly.map((d) => (
              <li key={d.weekday_iso}>
                <Card
                  className={cn(
                    "border p-3 sm:p-4",
                    d.is_day_off ? "border-slate-200 bg-slate-100/50 opacity-90" : "border-primary/20 bg-white",
                  )}
                >
                  <p className="font-meta text-xs font-bold text-primary">{ISO_DOW_LABEL[d.weekday_iso] ?? d.weekday_iso}</p>
                  <div className="mt-2 max-w-md">
                    <ToggleRow
                      title="Bu gün kapalı"
                      description="Bu hafta gününe randevu ve talep yok."
                      checked={d.is_day_off}
                      onChange={(v) => patchDay(d.weekday_iso, { is_day_off: v })}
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
                          description="Sabah–öğle başlangıçları (30 dk ızgara)."
                          checked={d.morning_enabled}
                          onChange={(v) => patchDay(d.weekday_iso, { morning_enabled: v })}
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
                              patchDay(d.weekday_iso, { morning_start: start, morning_end: nextEnd });
                            }}
                            disabled={!d.morning_enabled}
                            className="[&_label]:text-xs [&_select]:py-2 [&_select]:text-xs"
                          />
                          <SelectField
                            name={`me-${d.weekday_iso}`}
                            label="Bitiş"
                            options={timeSelectOptions(vetWeeklySlotTimesAfter(snapVetWeeklyHalfHour(d.morning_start || "09:00")))}
                            value={snapVetWeeklyHalfHour(d.morning_end || "12:00")}
                            onChange={(e) => patchDay(d.weekday_iso, { morning_end: e.target.value })}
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
                          description="Öğle sonrası başlangıçları."
                          checked={d.afternoon_enabled}
                          onChange={(v) => patchDay(d.weekday_iso, { afternoon_enabled: v })}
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
                              patchDay(d.weekday_iso, { afternoon_start: start, afternoon_end: nextEnd });
                            }}
                            disabled={!d.afternoon_enabled}
                            className="[&_label]:text-xs [&_select]:py-2 [&_select]:text-xs"
                          />
                          <SelectField
                            name={`ae-${d.weekday_iso}`}
                            label="Bitiş"
                            options={timeSelectOptions(vetWeeklySlotTimesAfter(snapVetWeeklyHalfHour(d.afternoon_start || "13:00")))}
                            value={snapVetWeeklyHalfHour(d.afternoon_end || "18:00")}
                            onChange={(e) => patchDay(d.weekday_iso, { afternoon_end: e.target.value })}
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

        <div className="space-y-6">
          <Card className="border-primary/20 p-4 sm:p-5">
            <h2 className="font-meta text-sm font-bold text-slate-900">Kapalı günler</h2>
            <p className="mt-1 font-sans text-xs text-slate-600">
              Şablonda açık olsa bile seçtiğiniz tarih tamamen kapatılır.
            </p>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <TextField
                label="Tarih"
                name="closedPick"
                type="date"
                value={closedPick}
                min={today}
                onChange={(e) => setClosedPick(e.target.value)}
                className="min-w-[10rem]"
              />
              <Button type="button" variant="outline" size="md" onClick={() => void addClosedDay()}>
                Kapat
              </Button>
            </div>
            <ul className="mt-3 flex flex-wrap gap-2">
              {closedDays.map((d) => (
                <li
                  key={d}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-muted/40 px-2 py-1 font-sans text-xs"
                >
                  {formatDateTr(d)}
                  <button
                    type="button"
                    className="font-meta text-[10px] font-bold text-accent"
                    onClick={() => void removeClosedDay(d)}
                  >
                    Kaldır
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="border-primary/20 p-4 sm:p-5">
            <h2 className="font-meta text-sm font-bold text-slate-900">Önümüzdeki 7 gün</h2>
            <p className="mt-1 font-sans text-xs text-slate-500">
              Turuncu: bekleyen talep · Kırmızı ton: onaylı (kesin dolu) · Gri: geçmiş / tamamlandı · Çizgili: kapalı gün
            </p>
            <ul className="mt-3 space-y-3">
              {weekDays.map((dayIso) => {
                const o = overlayByDate.get(dayIso);
                return (
                  <li key={dayIso} className="rounded-xl border border-slate-100 px-3 py-2">
                    <p className="font-meta text-xs font-bold text-primary">
                      {formatDateTr(dayIso)}
                      <span className="ml-1.5 font-sans font-semibold text-slate-600">({weekdayTrFromIsoDate(dayIso)})</span>
                      {o?.closed ? (
                        <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                          Kapalı
                        </span>
                      ) : null}
                    </p>
                    {o?.pending?.length ? (
                      <p className="mt-1 font-meta text-[10px] font-semibold uppercase text-amber-800">Bekleyen</p>
                    ) : null}
                    <ul className="mt-0.5 space-y-0.5">
                      {(o?.pending ?? []).map((p) => (
                        <li key={p.proposalId ?? p.startAt} className="font-sans text-[11px] text-amber-950">
                          {p.petName}: {formatDateTimeTr(p.startAt)} – {formatDateTimeTr(p.endAt)}
                        </li>
                      ))}
                    </ul>
                    {o?.booked?.length ? (
                      <p className="mt-1 font-meta text-[10px] font-semibold uppercase text-rose-900">Onaylı (dolu)</p>
                    ) : null}
                    <ul className="mt-0.5 space-y-0.5">
                      {(o?.booked ?? []).map((b) => (
                        <li key={b.careRequestId ?? b.startAt} className="font-sans text-[11px] text-rose-950">
                          {b.petName}: {formatDateTimeTr(b.startAt)} – {formatDateTimeTr(b.endAt)}
                        </li>
                      ))}
                    </ul>
                    {o?.history?.length ? (
                      <p className="mt-1 font-meta text-[10px] font-semibold uppercase text-slate-500">Geçmiş</p>
                    ) : null}
                    <ul className="mt-0.5 space-y-0.5">
                      {(o?.history ?? []).map((h) => (
                        <li key={h.careRequestId ?? h.startAt} className="font-sans text-[11px] text-slate-500">
                          {h.petName} ({h.careRequestStatus ?? "—"}): {formatDateTimeTr(h.startAt)}
                        </li>
                      ))}
                    </ul>
                    {!o?.pending?.length && !o?.booked?.length && !o?.history?.length && !o?.closed ? (
                      <p className="mt-1 text-[11px] text-slate-400">—</p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
