"use client";

import { useEffect, useRef, useState } from "react";
import { SelectField } from "@/components/form/SelectField";
import { TextAreaField } from "@/components/form/TextAreaField";
import { TextField } from "@/components/form/TextField";
import { Button } from "@/components/ui/Button";
import { PetPhotoUploadField } from "@/components/owner-panel/PetPhotoUploadField";
import { revokePetBlobUrl } from "@/lib/pet-photo-url";
import type { Pet, PetDraft, PetGender } from "@/types/owner-panel";
const GENDER_OPTIONS = [
  { value: "female", label: "Dişi" },
  { value: "male", label: "Erkek" },
  { value: "unknown", label: "Belirtilmiyor" },
];

function petToDraft(pet: Pet): PetDraft {
  return {
    name: pet.name,
    species: pet.species,
    breed: pet.breed,
    photoUrl: pet.photoUrl,
    ageYears: pet.ageYears,
    birthDate: pet.birthDate,
    weightKg: pet.weightKg,
    gender: pet.gender,
    healthNotes: pet.healthNotes,
    pastIllnesses: pet.pastIllnesses,
    currentIllnesses: pet.currentIllnesses,
    allergies: pet.allergies,
    medications: pet.medications,
    vetProceduresShared: pet.vetProceduresShared,
    vetTreatmentShared: pet.vetTreatmentShared,
    isCritical: pet.isCritical,
    vaccinationCards: pet.vaccinationCards.map((c) => ({ ...c })),
    vaccinationRemindersEnabled: pet.vaccinationRemindersEnabled,
    nextVaccineDate: pet.nextVaccineDate,
    nextVaccineLabel: pet.nextVaccineLabel,
  };
}

const emptyDraft: PetDraft = {
  name: "",
  species: "",
  breed: "",
  photoUrl: null,
  ageYears: 0,
  birthDate: "",
  weightKg: 0,
  gender: "unknown",
  healthNotes: "",
  pastIllnesses: "",
  currentIllnesses: "",
  allergies: "",
  medications: "",
  vetProceduresShared: "",
  vetTreatmentShared: "",
  isCritical: false,
  vaccinationCards: [],
  vaccinationRemindersEnabled: true,
  nextVaccineDate: null,
  nextVaccineLabel: null,
};

type PetFormModalProps = {
  open: boolean;
  mode: "add" | "edit";
  pet: Pet | null;
  onClose: () => void;
  /** Başarıda null; hata metni dönerse modal açık kalır. `photoFile` yalnızca yeni seçilen dosya için dolu. */
  onSubmit: (draft: PetDraft, photoFile: File | null) => Promise<string | null> | string | null;
};

export function PetFormModal({ open, mode, pet, onClose, onSubmit }: PetFormModalProps) {
  const [draft, setDraft] = useState<PetDraft>(emptyDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const draftPhotoRef = useRef<string | null>(null);
  const pendingPhotoFileRef = useRef<File | null>(null);
  const committedRef = useRef(false);

  useEffect(() => {
    draftPhotoRef.current = draft.photoUrl;
  }, [draft.photoUrl]);

  useEffect(() => {
    if (!open) return;
    committedRef.current = false;
    return () => {
      if (!committedRef.current) {
        revokePetBlobUrl(draftPhotoRef.current);
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    /* Modal açıldığında taslak senkronu (controlled modal) */
    /* eslint-disable react-hooks/set-state-in-effect */
    setErrors({});
    setSubmitError(null);
    if (mode === "edit" && pet) setDraft(petToDraft(pet));
    else setDraft(emptyDraft);
    pendingPhotoFileRef.current = null;
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, mode, pet]);

  if (!open) return null;

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!draft.name.trim()) e.name = "İsim gereklidir.";
    if (!draft.species.trim()) e.species = "Tür gereklidir.";
    if (!draft.breed.trim()) e.breed = "Cins gereklidir.";
    if (!draft.birthDate) e.birthDate = "Doğum tarihi seçin.";
    if (draft.ageYears < 0 || draft.ageYears > 40) e.ageYears = "0–40 arası bir yaş girin.";
    if (draft.weightKg <= 0 || draft.weightKg > 120) e.weightKg = "Geçerli bir kilo girin.";

    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handlePetPhotoChange(file: File | null, previewUrl: string | null) {
    pendingPhotoFileRef.current = file;
    setDraft((d) => {
      revokePetBlobUrl(d.photoUrl);
      return { ...d, photoUrl: previewUrl };
    });
    setErrors((x) => ({ ...x, photoUrl: "" }));
  }

  async function handleSubmit() {
    if (!validate()) return;
    setSubmitError(null);
    setSaving(true);
    try {
      const err = await Promise.resolve(onSubmit({ ...draft }, pendingPhotoFileRef.current));
      if (err) {
        setSubmitError(err);
        return;
      }
      committedRef.current = true;
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal>
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        aria-label="Kapat"
        onClick={onClose}
      />
      <div className="relative z-10 flex max-h-[min(92vh,880px)] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-primary/10 bg-white shadow-2xl shadow-primary/15 sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4 border-b border-primary/10 px-5 py-4 sm:px-8">
          <div>
            <p className="font-meta text-xs font-semibold uppercase tracking-wide text-primary">
              Evcil hayvan
            </p>
            <h2 className="mt-1 font-meta text-xl font-bold text-slate-900 sm:text-2xl">
              {mode === "add" ? "Yeni dost ekle" : "Kaydı güncelle"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-primary/15 px-3 py-1 font-meta text-sm font-semibold text-slate-600 hover:bg-muted"
          >
            Kapat
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8">
          <section className="rounded-2xl border border-primary/22 bg-gradient-to-br from-muted via-white to-primary/[0.18] p-4 sm:p-5">
            <p className="font-meta text-sm font-bold text-slate-900">Temel bilgiler</p>
            <div className="mt-4">
              <PetPhotoUploadField
                previewUrl={draft.photoUrl}
                onPhotoChange={handlePetPhotoChange}
                error={errors.photoUrl}
              />
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <TextField
                label="İsim"
                name="name"
                required
                value={draft.name}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, name: e.target.value }));
                  setErrors((x) => ({ ...x, name: "" }));
                }}
                error={errors.name}
              />
              <TextField
                label="Tür"
                name="species"
                required
                hint="Örn. Kedi, Köpek"
                value={draft.species}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, species: e.target.value }));
                  setErrors((x) => ({ ...x, species: "" }));
                }}
                error={errors.species}
              />
              <TextField
                label="Cins"
                name="breed"
                required
                value={draft.breed}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, breed: e.target.value }));
                  setErrors((x) => ({ ...x, breed: "" }));
                }}
                error={errors.breed}
              />
              <TextField
                label="Yaş (yıl)"
                name="ageYears"
                type="number"
                inputMode="numeric"
                min={0}
                max={40}
                required
                value={Number.isFinite(draft.ageYears) ? String(draft.ageYears) : ""}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, ageYears: Number(e.target.value) || 0 }));
                  setErrors((x) => ({ ...x, ageYears: "" }));
                }}
                error={errors.ageYears}
              />
              <TextField
                label="Doğum tarihi"
                name="birthDate"
                type="date"
                required
                value={draft.birthDate}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, birthDate: e.target.value }));
                  setErrors((x) => ({ ...x, birthDate: "" }));
                }}
                error={errors.birthDate}
              />
              <TextField
                label="Kilo (kg)"
                name="weightKg"
                type="number"
                inputMode="decimal"
                step="0.1"
                min={0}
                required
                value={Number.isFinite(draft.weightKg) ? String(draft.weightKg) : ""}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, weightKg: Number(e.target.value) || 0 }));
                  setErrors((x) => ({ ...x, weightKg: "" }));
                }}
                error={errors.weightKg}
              />
              <SelectField
                label="Cinsiyet"
                name="gender"
                options={GENDER_OPTIONS}
                value={draft.gender}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, gender: e.target.value as PetGender }))
                }
              />
            </div>
          </section>

          <section className="rounded-2xl border border-primary/22 bg-gradient-to-br from-white via-accent/[0.16] to-primary/[0.18] p-4 sm:p-5">
            <p className="font-meta text-sm font-bold text-slate-900">Sağlık ve aşı</p>
            <div className="mt-4 space-y-4">
              <TextAreaField
                label="Sağlık notları"
                name="healthNotes"
                rows={3}
                value={draft.healthNotes}
                onChange={(e) => setDraft((d) => ({ ...d, healthNotes: e.target.value }))}
              />
              {mode === "edit" && pet?.isCritical ? (
                <div
                  className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 font-sans text-sm text-rose-950"
                  role="status"
                >
                  <p className="font-meta text-sm font-bold text-rose-900">Kritik takip</p>
                  <p className="mt-1 text-xs leading-relaxed text-rose-900/90">
                    Bağlı veterineriniz bu kaydı sıkı takip gerektirecek şekilde işaretledi. Bu işareti yalnızca
                    klinik güncelleyebilir; değişince burada da güncellenir.
                  </p>
                </div>
              ) : null}
              <TextAreaField
                label="Geçmiş hastalıklar"
                name="pastIllnesses"
                rows={2}
                hint="Önceki tanılar, ameliyatlar veya önemli epizodlar."
                value={draft.pastIllnesses}
                onChange={(e) => setDraft((d) => ({ ...d, pastIllnesses: e.target.value }))}
              />
              <TextAreaField
                label="Güncel hastalıklar"
                name="currentIllnesses"
                rows={2}
                hint="Şu an takip edilen tanı veya belirtiler."
                value={draft.currentIllnesses}
                onChange={(e) => setDraft((d) => ({ ...d, currentIllnesses: e.target.value }))}
              />
              <TextAreaField
                label="Alerjiler"
                name="allergies"
                rows={2}
                value={draft.allergies}
                onChange={(e) => setDraft((d) => ({ ...d, allergies: e.target.value }))}
              />
              <TextAreaField
                label="Kullanılan ilaçlar ve tedavi"
                name="medications"
                rows={2}
                value={draft.medications}
                onChange={(e) => setDraft((d) => ({ ...d, medications: e.target.value }))}
              />
              {mode === "edit" && pet ? (
                <div className="rounded-xl border border-primary/15 bg-primary/[0.06] p-4 font-sans text-sm text-slate-700">
                  <p className="font-meta text-sm font-bold text-slate-900">Veteriner paylaşımı (salt okunur)</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Bağlı klinik bu alanları günceller; sahip tarafında yalnızca görüntülenir.
                  </p>
                  <div className="mt-3 space-y-3">
                    <div>
                      <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Yapılan işlemler
                      </p>
                      <p className="mt-1 whitespace-pre-wrap leading-relaxed text-slate-800">
                        {pet.vetProceduresShared?.trim() ? pet.vetProceduresShared : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Tedavi özeti
                      </p>
                      <p className="mt-1 whitespace-pre-wrap leading-relaxed text-slate-800">
                        {pet.vetTreatmentShared?.trim() ? pet.vetTreatmentShared : "—"}
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}
              <div className="rounded-xl border border-amber-100/90 bg-amber-50/40 p-4 font-sans text-sm text-slate-700">
                <p className="font-meta text-sm font-bold text-slate-900">Aşı kartları</p>
                <p className="mt-2 leading-relaxed">
                  Aşıları sıcak ve anlaşılır takvimde yönetmek için hayvanınızı kaydettikten sonra{" "}
                  <strong>Hayvanlarım</strong> üzerinden <strong>Aşı takvimine</strong> gidebilirsiniz.
                </p>
                {mode === "edit" && pet ? (
                  <div className="mt-4">
                    <Button href={`/panel/hayvan-sahibi/hayvanlar/${pet.id}`} variant="accent" size="lg">
                      Aşı takvimine git
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>
          </section>
        </div>

        {submitError ? (
          <div className="border-t border-rose-100 bg-rose-50/90 px-5 py-3 sm:px-8">
            <p className="text-center font-sans text-sm text-rose-900">{submitError}</p>
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2 border-t border-primary/10 bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-8">
          <Button type="button" variant="outline" size="lg" onClick={onClose} disabled={saving}>
            Vazgeç
          </Button>
          <Button
            type="button"
            variant="accent"
            size="lg"
            disabled={saving}
            onClick={() => void handleSubmit()}
          >
            {saving ? "Kaydediliyor…" : mode === "add" ? "Kaydet ve listeye ekle" : "Güncelle"}
          </Button>
        </div>
      </div>
    </div>
  );
}
