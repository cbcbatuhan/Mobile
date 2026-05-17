"use client";

import { useCallback, useEffect, useState } from "react";
import { TextAreaField } from "@/components/form/TextAreaField";
import { TextField } from "@/components/form/TextField";
import { ToggleRow } from "@/components/form/ToggleRow";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useCaregiverPanelStore } from "@/stores/useCaregiverPanelStore";
import { CAREGIVER_SERVICE_LABELS } from "@/types/caregiver-panel";
import type { CaregiverServiceOffering } from "@/types/caregiver-panel";
import { cn } from "@/lib/cn";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  fetchCaregiverServiceOfferings,
  persistCaregiverServiceOfferings,
  serviceCardTitle,
  validateCaregiverServiceOfferings,
} from "@/lib/supabase/caregiver-services";

function errKey(kind: string, field: string) {
  return `${kind}:${field}`;
}

function DurationHoursControl({
  name,
  value,
  error,
  disabled,
  onChange,
}: {
  name: string;
  value: number | null;
  error?: string;
  disabled?: boolean;
  onChange: (next: number | null) => void;
}) {
  const display = value === null ? "" : String(value);
  return (
    <div className="space-y-1.5">
      <label htmlFor={name} className="block font-meta text-sm font-semibold text-slate-800">
        Süre (saat)
      </label>
      <div
        className={cn(
          "flex min-h-[48px] items-stretch overflow-hidden rounded-xl border bg-white shadow-sm outline-none transition",
          error ? "border-accent/70 ring-2 ring-accent/15" : "border-primary/15 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15",
          disabled && "pointer-events-none opacity-60",
        )}
      >
        <input
          id={name}
          name={name}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          disabled={disabled}
          aria-invalid={Boolean(error)}
          placeholder="Örn. 2"
          className="min-w-0 flex-1 border-0 bg-transparent px-4 py-3 font-sans text-sm text-slate-900 outline-none"
          value={display}
          onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, "");
            if (!raw) {
              onChange(null);
              return;
            }
            const n = parseInt(raw, 10);
            if (!Number.isFinite(n) || n === 0) {
              onChange(null);
              return;
            }
            onChange(Math.min(72, Math.max(1, n)));
          }}
        />
        <span className="flex shrink-0 items-center border-l border-primary/10 bg-muted/50 px-3 font-sans text-sm font-medium text-slate-600">
          / saat
        </span>
      </div>
      {error ? (
        <p role="alert" className="font-meta text-xs font-medium text-accent">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function CaregiverServicesView() {
  const services = useCaregiverPanelStore((s) => s.services);
  const updateService = useCaregiverPanelStore((s) => s.updateService);

  const [loadBusy, setLoadBusy] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [saveOk, setSaveOk] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const reload = useCallback(async () => {
    setLoadErr(null);
    setLoadBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      const rows = await fetchCaregiverServiceOfferings(supabase);
      useCaregiverPanelStore.getState().replaceServices(rows);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Hizmetler yüklenemedi.");
    } finally {
      setLoadBusy(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (!saveOk) return;
    const t = window.setTimeout(() => setSaveOk(null), 5000);
    return () => window.clearTimeout(t);
  }, [saveOk]);

  async function handleSave() {
    setSaveErr(null);
    setSaveOk(null);
    const v = validateCaregiverServiceOfferings(services);
    setFieldErrors(v);
    if (Object.keys(v).length > 0) return;

    setSaveBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await persistCaregiverServiceOfferings(supabase, services);
      const rows = await fetchCaregiverServiceOfferings(supabase);
      useCaregiverPanelStore.getState().replaceServices(rows);
      setSaveOk("Hizmet bilgileri kaydedildi.");
    } catch (e) {
      setSaveErr(e instanceof Error ? e.message : "Kayıt başarısız.");
    } finally {
      setSaveBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div>
          <h1 className="font-meta text-2xl font-bold text-slate-900">Hizmetler</h1>
          <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
            Her hizmeti açıp fiyat, süre (saat), açıklama ve kapsam bilgilerini tanımlayın. Yalnızca aktif hizmetler
            sahiplere gösterilir. Veriler hesabınıza kaydedilir.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="md" disabled={loadBusy} onClick={() => void reload()}>
            {loadBusy ? "Yükleniyor…" : "Yenile"}
          </Button>
          <Button type="button" variant="accent" size="md" disabled={saveBusy || loadBusy} onClick={() => void handleSave()}>
            {saveBusy ? "Kaydediliyor…" : "Kaydet"}
          </Button>
        </div>
      </div>

      {loadErr ? (
        <Card className="border-rose-200/80 bg-rose-50/40 p-4 sm:p-5">
          <p className="font-sans text-sm text-rose-900">Hizmetler yüklenemedi: {loadErr}</p>
          <Button type="button" className="mt-3" variant="accent" size="md" onClick={() => void reload()}>
            Tekrar dene
          </Button>
        </Card>
      ) : null}

      {saveErr ? (
        <Card className="border-rose-200/80 bg-rose-50/40 p-4 sm:p-5">
          <p className="font-sans text-sm text-rose-900">{saveErr}</p>
        </Card>
      ) : null}

      {saveOk ? (
        <Card className="border-emerald-200/80 bg-emerald-50/50 p-4 sm:p-5">
          <p className="font-sans text-sm text-emerald-900">{saveOk}</p>
        </Card>
      ) : null}

      {loadBusy && !loadErr ? (
        <Card className="border-primary/20 bg-white/80 p-5">
          <p className="font-sans text-sm text-slate-600">Hizmet bilgileri yükleniyor…</p>
        </Card>
      ) : null}

      {!loadBusy && !loadErr ? (
        <div className={`space-y-4 ${saveBusy ? "pointer-events-none opacity-70" : ""}`}>
          {services.map((svc) => (
            <ServiceCard
              key={svc.kind}
              svc={svc}
              fieldErrors={fieldErrors}
              updateService={updateService}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ServiceCard({
  svc,
  fieldErrors,
  updateService,
}: {
  svc: CaregiverServiceOffering;
  fieldErrors: Record<string, string>;
  updateService: (kind: CaregiverServiceOffering["kind"], patch: Partial<CaregiverServiceOffering>) => void;
}) {
  const defaultLabel = CAREGIVER_SERVICE_LABELS[svc.kind];
  return (
    <Card
      className={cn(
        "border-primary/20 p-4 sm:p-5",
        svc.enabled ? "bg-gradient-to-br from-white to-primary/[0.08]" : "bg-muted/50 opacity-90",
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-meta text-base font-bold text-slate-900">{serviceCardTitle(svc)}</p>
          <p className="mt-1 font-mono text-xs text-slate-500">{svc.kind}</p>
          {!svc.displayName.trim() ? (
            <p className="mt-1 font-sans text-xs text-slate-500">Varsayılan ad: {defaultLabel}</p>
          ) : null}
        </div>
        <ToggleRow
          title="Hizmet aktif"
          description="Kapatıldığında bu blok pasifleşir."
          checked={svc.enabled}
          onChange={(v) => updateService(svc.kind, { enabled: v })}
        />
      </div>
      {svc.enabled ? (
        <div className="mt-4 space-y-4 border-t border-primary/10 pt-4">
          <TextField
            label="Hizmet adı (isteğe bağlı)"
            name={`${svc.kind}-title`}
            hint={`Boş bırakılırsa “${defaultLabel}” kullanılır.`}
            value={svc.displayName}
            onChange={(e) => updateService(svc.kind, { displayName: e.target.value })}
          />
          <TextAreaField
            label="Açıklama"
            name={`${svc.kind}-desc`}
            rows={3}
            value={svc.description}
            onChange={(e) => updateService(svc.kind, { description: e.target.value })}
            hint="Hizmetin kapsamını sahibe anlatın."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Ücret (TRY)"
              name={`${svc.kind}-price`}
              inputMode="decimal"
              value={svc.priceTry}
              onChange={(e) => {
                const v = e.target.value.replace(/[^\d.,]/g, "");
                updateService(svc.kind, { priceTry: v });
              }}
              error={fieldErrors[errKey(svc.kind, "price")]}
            />
            <DurationHoursControl
              name={`${svc.kind}-hours`}
              value={svc.durationHours}
              error={fieldErrors[errKey(svc.kind, "duration")]}
              onChange={(next) => updateService(svc.kind, { durationHours: next })}
            />
          </div>
          <TextAreaField
            label="Kapsam ve özel şartlar"
            name={`${svc.kind}-cond`}
            rows={3}
            value={svc.conditionsText}
            onChange={(e) => updateService(svc.kind, { conditionsText: e.target.value })}
          />
        </div>
      ) : null}
    </Card>
  );
}
