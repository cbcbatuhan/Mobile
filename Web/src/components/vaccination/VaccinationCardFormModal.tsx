"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SelectField } from "@/components/form/SelectField";
import { TextAreaField } from "@/components/form/TextAreaField";
import { TextField } from "@/components/form/TextField";
import { Button } from "@/components/ui/Button";
import {
  PET_VACCINE_OTHER_VALUE,
  PET_VACCINE_PRESET_LABELS,
  isPresetVaccineLabel,
} from "@/lib/pet-vaccine-options";
import { suggestIntervalMonths, suggestNextDueDate } from "@/lib/vaccination-intervals";
import { todayIsoLocal } from "@/lib/vaccination-dates";
import { buildVaccinationCardsOnSave, newVaccinationCardId } from "@/lib/vaccination-form-split";
import {
  getVaccinationRecordKind,
  vaccinationApplicationNeedsUserCompletion,
  vaccinationNextDueNeedsUserCompletion,
} from "@/lib/vaccination-status";
import type { Veterinarian } from "@/types/owner-panel";
import type { VaccinationCard, VaccinationPanelRole } from "@/types/vaccination";
import { isUuid } from "@/lib/supabase/pet-vaccination-records";
import { emptyVeterinarianBlock, veterinarianToVaccinationBlock } from "@/lib/vaccination-defaults";
import { VaccinationReminderEditor } from "@/components/vaccination/VaccinationReminderEditor";

const TYPE_OPTIONS = [
  ...PET_VACCINE_PRESET_LABELS.map((label) => ({ value: label, label })),
  { value: PET_VACCINE_OTHER_VALUE, label: "Diğer (elle yazın)" },
];

type VaccinationCardFormModalProps = {
  open: boolean;
  mode: "add" | "edit";
  initial: VaccinationCard | null;
  defaultVeterinarian: VaccinationCard["veterinarian"];
  /** Sahip paneli: `list_owner_vet_connection_state` ile gelen aktif bağlantılar. */
  linkedVeterinarians?: Veterinarian[];
  panelRole: VaccinationPanelRole;
  onClose: () => void;
  /** Sunucu kaydı başarısızsa hata metni döndürün; modal kapanmaz. */
  onSave: (cards: VaccinationCard[]) => void | Promise<string | null>;
};

function vetBlockMatchesLinked(v: Veterinarian, b: VaccinationCard["veterinarian"]): boolean {
  return (
    (v.name ?? "").trim() === b.name.trim() &&
    (v.clinicName ?? "").trim() === b.clinicName.trim() &&
    (v.clinicPhone ?? "").trim() === b.clinicPhone.trim() &&
    (v.clinicEmail ?? "").trim() === b.clinicEmail.trim()
  );
}

function emptyCard(defaultVet: VaccinationCard["veterinarian"], role: VaccinationPanelRole): VaccinationCard {
  const now = new Date().toISOString();
  return {
    id: newVaccinationCardId(),
    recordKind: "completed" as const,
    seriesId: null,
    vaccineName: "",
    vaccineType: PET_VACCINE_PRESET_LABELS[0],
    applicationDate: "",
    applicationCompletedByUser: null,
    applicationCompletedAt: null,
    nextDueDate: null,
    nextDueCompletedByUser: null,
    nextDueCompletedAt: null,
    nextDueManual: false,
    intervalMonths: 12,
    doseInfo: "",
    veterinarian: { ...defaultVet },
    healthObservations: "",
    reactionsAndWarnings: "",
    reminder: { enabled: true, value: 7, unit: "days" },
    createdAt: now,
    updatedAt: now,
    lastUpdatedByRole: role,
    createdByRole: role,
  };
}

export function VaccinationCardFormModal({
  open,
  mode,
  initial,
  defaultVeterinarian,
  linkedVeterinarians = [],
  panelRole,
  onClose,
  onSave,
}: VaccinationCardFormModalProps) {
  const defaultVetRef = useRef(defaultVeterinarian);
  defaultVetRef.current = defaultVeterinarian;
  const linkedListRef = useRef(linkedVeterinarians);
  linkedListRef.current = linkedVeterinarians;

  const [draft, setDraft] = useState<VaccinationCard>(() => emptyCard(defaultVeterinarian, panelRole));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [persistError, setPersistError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [customType, setCustomType] = useState("");
  /** Bağlı veteriner select’i; `draft.veterinarian` ile senkron tutulur, taslak sıfırlanırken yanlış eşleşme olmaz. */
  const [linkedPresetId, setLinkedPresetId] = useState("");
  /** Yeni kayıtta bağlı liste ana effect’te doldurulduysa veya geç yükleme uygulandıysa true; tekrar ezilmez. */
  const linkedAddSeededRef = useRef(false);

  useEffect(() => {
    if (!open) {
      linkedAddSeededRef.current = false;
      return;
    }
    setErrors({});
    setPersistError(null);
    setSaving(false);
    const linked = linkedListRef.current;
    if (mode === "edit" && initial) {
      setDraft({
        ...initial,
        applicationCompletedAt: initial.applicationCompletedAt ?? null,
        applicationCompletedByUser:
          initial.applicationCompletedByUser === true || initial.applicationCompletedByUser === false
            ? initial.applicationCompletedByUser
            : null,
        nextDueCompletedAt: initial.nextDueCompletedAt ?? null,
        nextDueCompletedByUser:
          initial.nextDueCompletedByUser === true || initial.nextDueCompletedByUser === false
            ? initial.nextDueCompletedByUser
            : null,
        recordKind: getVaccinationRecordKind(initial),
        seriesId: initial.seriesId ?? null,
      });
      setCustomType(
        initial.vaccineType && !isPresetVaccineLabel(initial.vaccineType) ? initial.vaccineType : "",
      );
      const m = linked.find((x) => vetBlockMatchesLinked(x, initial.veterinarian));
      setLinkedPresetId(m?.id ?? "");
      linkedAddSeededRef.current = true;
    } else {
      const first = linked[0];
      const vetBlock = first ? veterinarianToVaccinationBlock(first) : { ...defaultVetRef.current };
      setDraft(emptyCard(vetBlock, panelRole));
      setCustomType("");
      setLinkedPresetId(first?.id ?? "");
      linkedAddSeededRef.current = Boolean(first);
    }
  }, [open, mode, initial, panelRole]);

  useEffect(() => {
    if (!open || mode !== "add") return;
    if (linkedAddSeededRef.current) return;
    if (linkedVeterinarians.length === 0) return;
    const first = linkedVeterinarians[0];
    let applied = false;
    setDraft((prev) => {
      if (prev.vaccineName.trim() || (prev.applicationDate ?? "").trim()) return prev;
      applied = true;
      return { ...prev, veterinarian: veterinarianToVaccinationBlock(first) };
    });
    if (applied) {
      linkedAddSeededRef.current = true;
      setLinkedPresetId(first.id);
    }
  }, [open, mode, linkedVeterinarians]);

  const showLinkedVetPicker = panelRole === "owner" && linkedVeterinarians.length > 0;

  const linkedVetOptions = useMemo(
    () => [
      { value: "", label: "Manuel / farklı veteriner" },
      ...linkedVeterinarians.map((v) => ({
        value: v.id,
        label: `${(v.name ?? "").trim() || "—"} · ${(v.clinicName ?? "").trim() || "—"}`,
      })),
    ],
    [linkedVeterinarians],
  );

  if (!open) return null;

  const today = todayIsoLocal();
  const isScheduled = getVaccinationRecordKind(draft) === "scheduled";
  const showNextPlanFields =
    !isScheduled && Boolean(draft.applicationDate) && draft.applicationDate <= today;

  const typeSelectValue =
    draft.vaccineType && isPresetVaccineLabel(draft.vaccineType)
      ? draft.vaccineType
      : PET_VACCINE_OTHER_VALUE;

  function resolvedVaccineType(): string {
    if (typeSelectValue === PET_VACCINE_OTHER_VALUE) return customType.trim();
    return draft.vaccineType;
  }

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!draft.vaccineName.trim()) e.vaccineName = "Aşı adı kısa da olsa girilmelidir.";
    const vt = resolvedVaccineType();
    if (!vt) e.vaccineType = "Aşı türü seçin veya yazın.";
    if (!draft.applicationDate) e.applicationDate = "Uygulama tarihi seçin.";
    if (vaccinationApplicationNeedsUserCompletion(draft, today)) {
      e.applicationCompleted = "Bu aşı yapıldı mı? Lütfen Evet veya Hayır seçin.";
    }
    if (showNextPlanFields && vaccinationNextDueNeedsUserCompletion(draft, today)) {
      e.nextDueCompleted =
        "Sonraki aşı tarihi geçmiş veya bugün. Bu tarihteki aşı yapıldı mı? Lütfen Evet veya Hayır seçin.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSuggestNext() {
    const vt = resolvedVaccineType();
    if (!draft.applicationDate || !vt) return;
    const months = draft.intervalMonths ?? suggestIntervalMonths(vt);
    const next = suggestNextDueDate(draft.applicationDate, vt, months);
    const clearNext = !next || next > today;
    setDraft((d) => ({
      ...d,
      nextDueDate: next,
      nextDueManual: false,
      intervalMonths: months,
      ...(clearNext ? { nextDueCompletedByUser: null, nextDueCompletedAt: null } : {}),
    }));
  }

  async function handleSubmit() {
    if (!validate()) return;
    setPersistError(null);
    setSaving(true);
    try {
      const vt = resolvedVaccineType();
      const now = new Date().toISOString();
      const applicationCompletedByUser =
        draft.applicationDate > today ? null : draft.applicationCompletedByUser;
      const nextDueCompletedByUser =
        !draft.nextDueDate || draft.nextDueDate > today ? null : draft.nextDueCompletedByUser;
      const resolvedLinkedVetId =
        panelRole === "owner" &&
        linkedPresetId &&
        isUuid(linkedPresetId) &&
        linkedVeterinarians.some((v) => v.id === linkedPresetId)
          ? linkedPresetId
          : null;
      const createdByRole: VaccinationCard["createdByRole"] =
        mode === "add"
          ? panelRole
          : (draft.createdByRole ?? initial?.createdByRole ?? "owner");
      const pre: VaccinationCard = {
        ...draft,
        vaccineType: vt,
        applicationCompletedByUser,
        nextDueCompletedByUser,
        linkedVetUserId: resolvedLinkedVetId,
        createdByRole,
        updatedAt: now,
        lastUpdatedByRole: panelRole,
        createdAt: mode === "add" ? now : draft.createdAt,
        id: mode === "add" ? newVaccinationCardId() : draft.id,
      };
      const cards = buildVaccinationCardsOnSave(pre, {
        mode,
        todayIso: today,
        savedAtIso: now,
        initial: mode === "edit" && initial ? initial : null,
        panelRole,
      });
      const out = onSave(cards);
      const err = out instanceof Promise ? await out : null;
      if (err) {
        setPersistError(err);
        return;
      }
      onClose();
    } catch (e) {
      setPersistError(e instanceof Error ? e.message : "Kayıt başarısız.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal>
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm"
        aria-label="Kapat"
        onClick={onClose}
      />
      <div className="relative z-10 flex max-h-[min(92vh,920px)] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-amber-100/90 bg-white shadow-2xl shadow-amber-900/15 sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4 border-b border-amber-100/90 bg-gradient-to-r from-amber-50/80 to-white px-5 py-4 sm:px-8">
          <div>
            <p className="font-meta text-xs font-semibold uppercase tracking-wide text-primary">
              Aşı kartı
            </p>
            <h2 className="mt-1 font-meta text-xl font-bold text-slate-900 sm:text-2xl">
              {mode === "add" ? "Yeni kayıt" : "Kaydı güncelle"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-amber-200/80 px-3 py-1 font-meta text-sm font-semibold text-slate-600 hover:bg-amber-50"
          >
            Kapat
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8">
          <section className="rounded-2xl border border-amber-100/90 bg-white/90 p-4 sm:p-5">
            <p className="font-meta text-sm font-bold text-slate-900">Temel bilgiler</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <TextField
                label="Aşı adı"
                name="vaccineName"
                required
                hint="Kart başlığında görünür"
                value={draft.vaccineName}
                error={errors.vaccineName}
                onChange={(e) => setDraft((d) => ({ ...d, vaccineName: e.target.value }))}
              />
              <SelectField
                label="Aşı türü"
                name="vaccineType"
                options={TYPE_OPTIONS}
                value={typeSelectValue}
                error={errors.vaccineType}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === PET_VACCINE_OTHER_VALUE) {
                    setCustomType("");
                    setDraft((d) => ({
                      ...d,
                      vaccineType: "",
                      vaccineName: "",
                      intervalMonths: 12,
                    }));
                  } else {
                    setCustomType("");
                    const months = suggestIntervalMonths(v);
                    setDraft((d) => ({
                      ...d,
                      vaccineType: v,
                      vaccineName: v,
                      intervalMonths: months,
                    }));
                  }
                }}
              />
              {typeSelectValue === PET_VACCINE_OTHER_VALUE ? (
                <TextField
                  label="Özel aşı türü"
                  name="customType"
                  value={customType}
                  onChange={(e) => {
                    const v = e.target.value;
                    setCustomType(v);
                    setDraft((d) => ({
                      ...d,
                      vaccineType: v,
                      vaccineName: d.vaccineName.trim() ? d.vaccineName : v,
                    }));
                  }}
                  className="sm:col-span-2"
                />
              ) : null}
              <TextField
                label={
                  isScheduled || (draft.applicationDate && draft.applicationDate > today)
                    ? "Plan tarihi"
                    : "Uygulama tarihi"
                }
                name="applicationDate"
                type="date"
                required
                value={draft.applicationDate}
                error={errors.applicationDate}
                onChange={(e) => {
                  const v = e.target.value;
                  setDraft((d) => {
                    if (v > today) {
                      return {
                        ...d,
                        applicationDate: v,
                        applicationCompletedByUser: null,
                        applicationCompletedAt: null,
                        nextDueDate: null,
                        nextDueCompletedByUser: null,
                        nextDueCompletedAt: null,
                      };
                    }
                    return {
                    ...d,
                    applicationDate: v,
                    applicationCompletedByUser: null,
                    applicationCompletedAt: null,
                    nextDueCompletedByUser: null,
                    nextDueCompletedAt: null,
                    };
                  });
                }}
              />
              {draft.applicationDate && draft.applicationDate <= today ? (
                <fieldset className="sm:col-span-2 rounded-2xl border border-primary/15 bg-muted/30 p-4">
                  <legend className="px-1 font-meta text-sm font-bold text-slate-900">
                    Bu aşı yapıldı mı?
                  </legend>
                  <p className="mb-3 font-sans text-xs text-slate-600">
                    Geçmiş veya bugünkü tarihlerde durumu siz netleştirin; sistem tahmin yapmaz.
                  </p>
                  <div className="flex flex-wrap gap-4 font-sans text-sm text-slate-800">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="applicationCompleted"
                        className="h-4 w-4 border-primary/30 text-primary focus:ring-primary"
                        checked={draft.applicationCompletedByUser === true}
                        onChange={() => {
                          setDraft((d) => ({ ...d, applicationCompletedByUser: true }));
                          setErrors((er) => {
                            const n = { ...er };
                            delete n.applicationCompleted;
                            return n;
                          });
                        }}
                      />
                      Evet, yapıldı
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="applicationCompleted"
                        className="h-4 w-4 border-primary/30 text-primary focus:ring-primary"
                        checked={draft.applicationCompletedByUser === false}
                        onChange={() => {
                          setDraft((d) => ({ ...d, applicationCompletedByUser: false }));
                          setErrors((er) => {
                            const n = { ...er };
                            delete n.applicationCompleted;
                            return n;
                          });
                        }}
                      />
                      Hayır, henüz yapılmadı
                    </label>
                  </div>
                  {errors.applicationCompleted ? (
                    <p className="mt-2 font-meta text-xs font-medium text-accent" role="alert">
                      {errors.applicationCompleted}
                    </p>
                  ) : null}
                </fieldset>
              ) : draft.applicationDate && draft.applicationDate > today ? (
                <p className="rounded-2xl border border-amber-100/90 bg-amber-50/50 p-4 font-sans text-sm text-slate-700 sm:col-span-2">
                  İleri tarihli uygulama planı <strong>yaklaşıyor</strong> olarak gösterilir; yapıldı
                  sorusu bu tarih için gerekmez.
                </p>
              ) : null}
              {showNextPlanFields ? (
              <TextField
                label="Sonraki aşı planı (ayrı kayıt oluşur)"
                name="nextDueDate"
                type="date"
                value={draft.nextDueDate ?? ""}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    nextDueDate: e.target.value || null,
                    nextDueManual: true,
                    nextDueCompletedByUser: null,
                    nextDueCompletedAt: null,
                  }))
                }
              />
              ) : null}
              {showNextPlanFields && draft.nextDueDate && draft.nextDueDate <= today ? (
                <fieldset className="sm:col-span-2 rounded-2xl border border-amber-100/90 bg-amber-50/40 p-4">
                  <legend className="px-1 font-meta text-sm font-bold text-slate-900">
                    Sonraki aşı tarihinde yapılması planlanan aşı gerçekleşti mi?
                  </legend>
                  <p className="mb-3 font-sans text-xs text-slate-600">
                    Bu tarih bugün veya geçmişteyse her kayıt için ayrı onay gerekir; sistem otomatik
                    gecikmiş saymaz.
                  </p>
                  <div className="flex flex-wrap gap-4 font-sans text-sm text-slate-800">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="nextDueCompleted"
                        className="h-4 w-4 border-primary/30 text-primary focus:ring-primary"
                        checked={draft.nextDueCompletedByUser === true}
                        onChange={() => {
                          setDraft((d) => ({ ...d, nextDueCompletedByUser: true }));
                          setErrors((er) => {
                            const n = { ...er };
                            delete n.nextDueCompleted;
                            return n;
                          });
                        }}
                      />
                      Evet, yapıldı
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="nextDueCompleted"
                        className="h-4 w-4 border-primary/30 text-primary focus:ring-primary"
                        checked={draft.nextDueCompletedByUser === false}
                        onChange={() => {
                          setDraft((d) => ({ ...d, nextDueCompletedByUser: false }));
                          setErrors((er) => {
                            const n = { ...er };
                            delete n.nextDueCompleted;
                            return n;
                          });
                        }}
                      />
                      Hayır, henüz yapılmadı
                    </label>
                  </div>
                  {errors.nextDueCompleted ? (
                    <p className="mt-2 font-meta text-xs font-medium text-accent" role="alert">
                      {errors.nextDueCompleted}
                    </p>
                  ) : null}
                </fieldset>
              ) : showNextPlanFields && draft.nextDueDate && draft.nextDueDate > today ? (
                <p className="rounded-2xl border border-amber-100/90 bg-amber-50/50 p-4 font-sans text-sm text-slate-700 sm:col-span-2">
                  Planlı aşı, kayıt ayrı “planlı” kart olarak oluşturulur. Takvimde yaklaşan
                  (planlı) günle görünür.
                </p>
              ) : null}
              {showNextPlanFields ? (
              <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center">
                <Button type="button" variant="outline" size="md" onClick={handleSuggestNext}>
                  Sonraki tarihi otomatik hesapla
                </Button>
                <label className="flex items-center gap-2 font-sans text-sm text-slate-600">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-amber-300 text-primary focus:ring-primary"
                    checked={draft.nextDueManual}
                    onChange={(e) => setDraft((d) => ({ ...d, nextDueManual: e.target.checked }))}
                  />
                  Sonraki tarihi elle girdim (otomatik öneriyi yok say)
                </label>
              </div>
              ) : null}
              <TextField
                label="Yenileme aralığı (ay)"
                name="intervalMonths"
                type="number"
                min={0}
                max={36}
                inputMode="numeric"
                value={draft.intervalMonths == null ? "" : String(draft.intervalMonths)}
                onChange={(e) => {
                  const n = e.target.value === "" ? null : Math.min(36, Math.max(0, Number(e.target.value)));
                  setDraft((d) => ({ ...d, intervalMonths: n }));
                }}
                className="sm:col-span-2"
              />
              <TextField
                label="Doz bilgisi"
                name="doseInfo"
                value={draft.doseInfo}
                onChange={(e) => setDraft((d) => ({ ...d, doseInfo: e.target.value }))}
                className="sm:col-span-2"
              />
            </div>
          </section>

          <section className="rounded-2xl border border-primary/15 bg-gradient-to-br from-muted/50 via-white to-primary/[0.08] p-4 sm:p-5">
            <p className="font-meta text-sm font-bold text-slate-900">Veteriner & klinik</p>
            {showLinkedVetPicker ? (
              <div className="mt-4">
                <SelectField
                  label="Bağlı veterineriniz"
                  name="linkedVetPreset"
                  hint="Listeyi sunucudaki aktif bağlantılarınızdan doldurur; aşağıdaki alanları istediğiniz gibi düzenleyebilirsiniz."
                  options={linkedVetOptions}
                  value={linkedPresetId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setLinkedPresetId(id);
                    if (!id) {
                      setDraft((d) => ({ ...d, veterinarian: emptyVeterinarianBlock() }));
                      return;
                    }
                    const picked = linkedVeterinarians.find((x) => x.id === id);
                    if (picked) {
                      setDraft((d) => ({ ...d, veterinarian: veterinarianToVaccinationBlock(picked) }));
                    }
                  }}
                />
              </div>
            ) : null}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <TextField
                label="Veteriner adı"
                name="vetName"
                value={draft.veterinarian.name}
                onChange={(e) => {
                  setLinkedPresetId("");
                  setDraft((d) => ({
                    ...d,
                    veterinarian: { ...d.veterinarian, name: e.target.value },
                  }));
                }}
              />
              <TextField
                label="Klinik adı"
                name="clinicName"
                value={draft.veterinarian.clinicName}
                onChange={(e) => {
                  setLinkedPresetId("");
                  setDraft((d) => ({
                    ...d,
                    veterinarian: { ...d.veterinarian, clinicName: e.target.value },
                  }));
                }}
              />
              <TextField
                label="Klinik telefon"
                name="clinicPhone"
                value={draft.veterinarian.clinicPhone}
                onChange={(e) => {
                  setLinkedPresetId("");
                  setDraft((d) => ({
                    ...d,
                    veterinarian: { ...d.veterinarian, clinicPhone: e.target.value },
                  }));
                }}
              />
              <TextField
                label="Klinik e-posta"
                name="clinicEmail"
                type="email"
                value={draft.veterinarian.clinicEmail}
                onChange={(e) => {
                  setLinkedPresetId("");
                  setDraft((d) => ({
                    ...d,
                    veterinarian: { ...d.veterinarian, clinicEmail: e.target.value },
                  }));
                }}
              />
              <TextAreaField
                label="Veteriner notu"
                name="vetNote"
                rows={3}
                className="sm:col-span-2"
                value={draft.veterinarian.vetNote}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    veterinarian: { ...d.veterinarian, vetNote: e.target.value },
                  }))
                }
              />
            </div>
          </section>

          <section className="rounded-2xl border border-amber-100/90 bg-white/90 p-4 sm:p-5">
            <p className="font-meta text-sm font-bold text-slate-900">Gözlem & reaksiyon</p>
            <div className="mt-4 space-y-4">
              <TextAreaField
                label="Aşı sonrası gözlemler"
                name="healthObservations"
                rows={3}
                hint="Enerji, iştah, davranış değişiklikleri…"
                value={draft.healthObservations}
                onChange={(e) => setDraft((d) => ({ ...d, healthObservations: e.target.value }))}
              />
              <TextAreaField
                label="Yan etkiler ve dikkat notları"
                name="reactionsAndWarnings"
                rows={3}
                value={draft.reactionsAndWarnings}
                onChange={(e) => setDraft((d) => ({ ...d, reactionsAndWarnings: e.target.value }))}
              />
            </div>
          </section>

          <VaccinationReminderEditor
            value={draft.reminder}
            onChange={(reminder) => setDraft((d) => ({ ...d, reminder }))}
          />
        </div>

        {persistError ? (
          <p
            role="alert"
            className="border-t border-amber-100/90 bg-white px-5 py-3 font-sans text-sm text-accent sm:px-8"
          >
            {persistError}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 border-t border-amber-100/90 bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-8">
          <Button type="button" variant="outline" size="lg" onClick={onClose} disabled={saving}>
            Vazgeç
          </Button>
          <Button type="button" variant="accent" size="lg" onClick={() => void handleSubmit()} disabled={saving}>
            {saving ? "Kaydediliyor…" : "Kaydet"}
          </Button>
        </div>
      </div>
    </div>
  );
}
