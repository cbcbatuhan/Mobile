"use client";

import { useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/form/SelectField";
import { TextAreaField } from "@/components/form/TextAreaField";
import { TextField } from "@/components/form/TextField";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createCareServiceProposalRpc, fetchCaregiverOfferingsForOwnerRpc } from "@/lib/supabase/messaging";
import { listCaregiverBookableStartTimes } from "@/lib/supabase/caregiver-availability";
import type { Pet } from "@/types/owner-panel";
import { CAREGIVER_SERVICE_LABELS, CAREGIVER_SERVICE_KINDS, type CaregiverServiceKind } from "@/types/caregiver-panel";
import { formatDateTimeTr, getTodayLocalIso } from "@/lib/format-tr";

type Props = {
  open: boolean;
  onClose: () => void;
  threadId: string;
  caregiverUserId: string;
  pets: Pet[];
  onCreated: () => void;
};

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function defaultNextDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function OwnerCareRequestFromChatModal({
  open,
  onClose,
  threadId,
  caregiverUserId,
  pets,
  onCreated,
}: Props) {
  const [offerings, setOfferings] = useState<Record<string, unknown>>({});
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [petId, setPetId] = useState("");
  const [serviceKind, setServiceKind] = useState("");
  const [durationHours, setDurationHours] = useState("");
  const [priceSnap, setPriceSnap] = useState("");
  const [startDate, setStartDate] = useState("");
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [bookableSlots, setBookableSlots] = useState<{ startAt: string; endAt: string; available: boolean }[]>([]);
  const [selectedStartIso, setSelectedStartIso] = useState("");

  const petOptions = useMemo(
    () => pets.map((p) => ({ value: p.id, label: p.name || "İsimsiz" })),
    [pets],
  );

  const serviceOptions = useMemo(() => {
    const opts: { value: string; label: string }[] = [];
    for (const kind of CAREGIVER_SERVICE_KINDS) {
      const o = asRecord(offerings[kind]);
      if (!o) continue;
      if (o.enabled !== true) continue;
      opts.push({
        value: kind,
        label: CAREGIVER_SERVICE_LABELS[kind as CaregiverServiceKind],
      });
    }
    return opts;
  }, [offerings]);

  useEffect(() => {
    if (!open) return;
    setStartDate(defaultNextDate());
    setDetail("");
    setFormErr(null);
    setServiceKind("");
    setDurationHours("");
    setPriceSnap("");
    setBookableSlots([]);
    setSelectedStartIso("");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setLoadErr(null);
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        const raw = await fetchCaregiverOfferingsForOwnerRpc(supabase, caregiverUserId);
        if (!cancelled) {
          setOfferings(raw);
          if (pets[0]) setPetId(pets[0].id);
        }
      } catch (e) {
        if (!cancelled) setLoadErr(e instanceof Error ? e.message : "Hizmetler yüklenemedi.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, caregiverUserId, pets]);

  const slotTimeOptions = useMemo(() => {
    const opts: { value: string; label: string }[] = [];
    for (const s of bookableSlots) {
      if (!s.available) continue;
      opts.push({
        value: s.startAt,
        label: formatDateTimeTr(s.startAt),
      });
    }
    return opts;
  }, [bookableSlots]);

  useEffect(() => {
    if (!open || !caregiverUserId || !startDate || !serviceKind) {
      setBookableSlots([]);
      setSelectedStartIso("");
      return;
    }
    const dh = parseInt(durationHours.replace(/\D/g, ""), 10);
    if (!Number.isFinite(dh) || dh < 1 || dh > 72) {
      setBookableSlots([]);
      setSelectedStartIso("");
      return;
    }
    let cancelled = false;
    (async () => {
      setSlotsLoading(true);
      setFormErr(null);
      try {
        getSupabaseEnv();
        const supabase = createSupabaseBrowserClient();
        const list = await listCaregiverBookableStartTimes(supabase, caregiverUserId, startDate, dh);
        if (!cancelled) {
          setBookableSlots(list);
          const first = list.find((x) => x.available);
          setSelectedStartIso(first?.startAt ?? "");
        }
      } catch (e) {
        if (!cancelled) {
          setBookableSlots([]);
          setSelectedStartIso("");
          setFormErr(e instanceof Error ? e.message : "Uygun saatler yüklenemedi.");
        }
      } finally {
        if (!cancelled) setSlotsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, caregiverUserId, startDate, serviceKind, durationHours]);

  function applyServiceSelection(kind: string) {
    setServiceKind(kind);
    const o = asRecord(offerings[kind]);
    if (!o) return;
    const dh = o.durationHours ?? o.duration_hours;
    if (typeof dh === "number" && Number.isFinite(dh)) setDurationHours(String(Math.round(dh)));
    else if (typeof dh === "string") setDurationHours(dh.replace(/\D/g, ""));
    const pt = o.priceTry ?? o.price_try;
    setPriceSnap(typeof pt === "string" ? pt : "");
  }

  async function submit() {
    setFormErr(null);
    if (!petId) {
      setFormErr("Hayvan seçin.");
      return;
    }
    if (!serviceKind) {
      setFormErr("Hizmet seçin.");
      return;
    }
    const dh = parseInt(durationHours.replace(/\D/g, ""), 10);
    if (!Number.isFinite(dh) || dh < 1 || dh > 72) {
      setFormErr("Süre için 1–72 arası tam sayı saat girin.");
      return;
    }
    if (!selectedStartIso) {
      setFormErr("Bakıcının müsait olduğu bir başlangıç saati seçin.");
      return;
    }
    setBusy(true);
    try {
      getSupabaseEnv();
      const supabase = createSupabaseBrowserClient();
      await createCareServiceProposalRpc(supabase, {
        threadId,
        petId,
        serviceKind,
        durationHours: dh,
        priceTrySnapshot: priceSnap.trim(),
        proposedStartAtIso: selectedStartIso,
        availabilityPreferences: {},
        detail: detail.trim(),
      });
      onCreated();
      onClose();
    } catch (e) {
      setFormErr(e instanceof Error ? e.message : "Kayıt başarısız.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hizmet talep et"
      description="Yalnızca bakıcının haftalık müsaitlik şablonuna uygun gün ve saatler listelenir; dolu bloklarla çakışan talepler engellenir."
      size="lg"
      footer={
        <div className="flex w-full flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" size="md" onClick={onClose} disabled={busy}>
            Vazgeç
          </Button>
          <Button type="button" variant="accent" size="md" disabled={busy} onClick={() => void submit()}>
            {busy ? "Gönderiliyor…" : "Talebi gönder"}
          </Button>
        </div>
      }
    >
      {loadErr ? <p className="text-sm text-accent">{loadErr}</p> : null}
      {formErr ? <p className="text-sm text-accent">{formErr}</p> : null}
      <div className="space-y-4">
        <SelectField
          label="Hizmet"
          name="svc"
          options={serviceOptions}
          placeholder={serviceOptions.length ? "Hizmet seçin" : "Açık hizmet yok"}
          value={serviceKind}
          onChange={(e) => {
            const v = e.target.value;
            applyServiceSelection(v);
          }}
          disabled={serviceOptions.length === 0}
          required
        />
        {priceSnap.trim() ? (
          <p className="font-sans text-xs text-slate-500">
            Bakıcının kartındaki ücret özeti: <span className="font-semibold text-slate-700">{priceSnap.trim()}</span>
          </p>
        ) : null}
        <TextField
          label="Süre (saat)"
          name="dh"
          inputMode="numeric"
          value={durationHours}
          onChange={(e) => setDurationHours(e.target.value.replace(/\D/g, ""))}
          hint="Hizmetin tahmini süresi (1–72 saat). Müsait başlangıçlar buna göre hesaplanır."
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Tarih"
            name="startDate"
            type="date"
            value={startDate}
            min={getTodayLocalIso()}
            onChange={(e) => setStartDate(e.target.value)}
            required
          />
          <SelectField
            label="Başlangıç (müsait saatler)"
            name="startSlot"
            options={slotTimeOptions}
            placeholder={
              slotsLoading ? "Yükleniyor…" : slotTimeOptions.length ? "Saat seçin" : "Bu gün için uygun saat yok"
            }
            value={selectedStartIso}
            onChange={(e) => setSelectedStartIso(e.target.value)}
            disabled={slotsLoading || slotTimeOptions.length === 0}
            required
          />
        </div>
        {slotsLoading ? <p className="font-sans text-xs text-slate-500">Müsait saatler kontrol ediliyor…</p> : null}
        {!slotsLoading && serviceKind && startDate && slotTimeOptions.length === 0 ? (
          <p className="font-sans text-xs text-amber-800">
            Bu tarih için uygun başlangıç yok. Tarihi değiştirin, süreyi kontrol edin veya bakıcının müsaitlik
            şablonunun tanımlı olduğundan emin olun.
          </p>
        ) : null}
        <SelectField
          label="Evcil hayvan"
          name="pet"
          options={petOptions}
          placeholder="Seçin"
          value={petId}
          onChange={(e) => setPetId(e.target.value)}
          required
        />
        <TextAreaField
          label="Açıklama / not (isteğe bağlı)"
          name="det"
          rows={3}
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          hint="Özel istekler veya bakıcıya iletmek istediğiniz kısa not."
        />
      </div>
    </Modal>
  );
}
