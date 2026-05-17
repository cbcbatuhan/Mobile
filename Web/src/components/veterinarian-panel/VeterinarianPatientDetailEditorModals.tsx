"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/form/TextField";
import { TextAreaField } from "@/components/form/TextAreaField";
import { SelectField } from "@/components/form/SelectField";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";
import type { PetGender } from "@/types/owner-panel";
import type { VeterinarianPatient, VetPatientPersistInput } from "@/types/veterinarian-panel";

const GENDERS: { value: PetGender; label: string }[] = [
  { value: "female", label: "Dişi" },
  { value: "male", label: "Erkek" },
  { value: "unknown", label: "Belirtilmedi" },
];

export type VetPatientDetailEditMode =
  | null
  | "identity"
  | "vitals"
  | "healthNotes"
  | "pastIllnesses"
  | "currentIllnesses"
  | "allergies"
  | "medications"
  | "vetProceduresShared"
  | "vetTreatmentShared"
  | "vetPrivateNotes";

type Props = {
  patient: VeterinarianPatient;
  mode: VetPatientDetailEditMode;
  onClose: () => void;
};

export function VeterinarianPatientDetailEditorModals({ patient, mode, onClose }: Props) {
  const persist = useVeterinarianPanelStore((s) => s.persistPatientToSupabase);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [name, setName] = useState(patient.name);
  const [species, setSpecies] = useState(patient.species);
  const [breed, setBreed] = useState(patient.breed);
  const [birthDate, setBirthDate] = useState(patient.birthDate);
  const [weightKg, setWeightKg] = useState(String(patient.weightKg));
  const [gender, setGender] = useState<PetGender>(patient.gender);
  const [isCritical, setIsCritical] = useState(patient.isCritical);
  const [text, setText] = useState("");

  useEffect(() => {
    if (!mode) return;
    setErr(null);
    setName(patient.name);
    setSpecies(patient.species);
    setBreed(patient.breed);
    setBirthDate(patient.birthDate);
    setWeightKg(String(patient.weightKg));
    setGender(patient.gender);
    setIsCritical(patient.isCritical);
    const map: Record<Exclude<VetPatientDetailEditMode, null | "identity" | "vitals" | "healthNotes">, string> = {
      pastIllnesses: patient.pastIllnesses,
      currentIllnesses: patient.currentIllnesses,
      allergies: patient.allergies,
      medications: patient.medications,
      vetProceduresShared: patient.vetProceduresShared,
      vetTreatmentShared: patient.vetTreatmentShared,
      vetPrivateNotes: patient.vetPrivateNotes,
    };
    if (mode === "healthNotes") {
      setText(patient.healthNotes);
    } else if (mode !== "identity" && mode !== "vitals") {
      setText(map[mode] ?? "");
    }
  }, [mode, patient]);

  if (!mode) return null;

  async function savePatch(patch: VetPatientPersistInput) {
    setErr(null);
    setSaving(true);
    const apiErr = await persist(patient.id, patch);
    setSaving(false);
    if (apiErr) {
      setErr(apiErr);
      return;
    }
    onClose();
  }

  if (mode === "identity") {
    return (
      <Modal
        open
        onClose={onClose}
        title="Kimlik bilgileri"
        size="md"
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button type="button" variant="outline" size="md" onClick={onClose} disabled={saving}>
              Vazgeç
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={saving}
              onClick={() =>
                void savePatch({
                  name,
                  species,
                  breed,
                })
              }
            >
              {saving ? "Kaydediliyor…" : "Kaydet"}
            </Button>
          </div>
        }
      >
        {err ? <p className="mb-3 text-sm text-rose-800">{err}</p> : null}
        <div className="space-y-3">
          <TextField label="Ad" value={name} onChange={(e) => setName(e.target.value)} />
          <TextField label="Tür" value={species} onChange={(e) => setSpecies(e.target.value)} />
          <TextField label="Irk" value={breed} onChange={(e) => setBreed(e.target.value)} />
        </div>
      </Modal>
    );
  }

  if (mode === "vitals") {
    return (
      <Modal
        open
        onClose={onClose}
        title="Yaş / kilo / cinsiyet"
        size="md"
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button type="button" variant="outline" size="md" onClick={onClose} disabled={saving}>
              Vazgeç
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={saving}
              onClick={() =>
                void savePatch({
                  birthDate,
                  weightKg: Number.parseFloat(weightKg) || 0,
                  gender,
                })
              }
            >
              {saving ? "Kaydediliyor…" : "Kaydet"}
            </Button>
          </div>
        }
      >
        {err ? <p className="mb-3 text-sm text-rose-800">{err}</p> : null}
        <div className="space-y-3">
          <TextField label="Doğum (YYYY-MM-DD)" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
          <TextField label="Kilo (kg)" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
          <SelectField
            name="gender"
            label="Cinsiyet"
            options={GENDERS}
            value={gender}
            onChange={(e) => setGender(e.target.value as PetGender)}
          />
        </div>
      </Modal>
    );
  }

  if (mode === "healthNotes") {
    return (
      <Modal
        open
        onClose={onClose}
        title="Sağlık notları ve kritik takip"
        size="md"
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button type="button" variant="outline" size="md" onClick={onClose} disabled={saving}>
              Vazgeç
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={saving}
              onClick={() => void savePatch({ healthNotes: text, isCritical })}
            >
              {saving ? "Kaydediliyor…" : "Kaydet"}
            </Button>
          </div>
        }
      >
        {err ? <p className="mb-3 text-sm text-rose-800">{err}</p> : null}
        <div className="mb-4 rounded-xl border border-amber-200/90 bg-amber-50/50 px-3 py-2.5 font-sans text-xs text-amber-950">
          <strong className="font-meta">Kritik takip</strong> sağlık notlarıyla aynı bölümde tutulur; bağlı platform
          hayvanında sahip hesabında da güncellenir.
        </div>
        <label className="mb-4 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-3 text-sm text-slate-800">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-400 text-rose-600 focus:ring-rose-500"
            checked={isCritical}
            onChange={(e) => setIsCritical(e.target.checked)}
          />
          <span>
            <span className="font-meta font-semibold text-slate-900">Kritik hasta / sıkı takip</span>
            <span className="mt-1 block text-xs leading-relaxed text-slate-600">
              İşaretliyse hasta listesinde ve sahip panelinde dikkat çekici şekilde gösterilir.
            </span>
          </span>
        </label>
        <TextAreaField
          label="Sağlık notları"
          name="healthNotes"
          rows={8}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </Modal>
    );
  }

  const titles: Record<Exclude<VetPatientDetailEditMode, null | "identity" | "vitals" | "healthNotes">, string> = {
    pastIllnesses: "Geçmiş hastalıklar",
    currentIllnesses: "Güncel hastalıklar",
    allergies: "Alerjiler",
    medications: "İlaçlar ve tedavi",
    vetProceduresShared: "Yapılan işlemler (sahip görünür)",
    vetTreatmentShared: "Tedavi özeti (sahip görünür)",
    vetPrivateNotes: "Veteriner özel notları",
  };

  const title = titles[mode];

  function patchForMode(): VetPatientPersistInput {
    switch (mode) {
      case "pastIllnesses":
        return { pastIllnesses: text };
      case "currentIllnesses":
        return { currentIllnesses: text };
      case "allergies":
        return { allergies: text };
      case "medications":
        return { medications: text };
      case "vetProceduresShared":
        return { vetProceduresShared: text };
      case "vetTreatmentShared":
        return { vetTreatmentShared: text };
      case "vetPrivateNotes":
        return { vetPrivateNotes: text };
      default:
        return {};
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      size="md"
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button type="button" variant="outline" size="md" onClick={onClose} disabled={saving}>
            Vazgeç
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={saving}
            onClick={() => void savePatch(patchForMode())}
          >
            {saving ? "Kaydediliyor…" : "Kaydet"}
          </Button>
        </div>
      }
    >
      {err ? <p className="mb-3 text-sm text-rose-800">{err}</p> : null}
      {mode === "vetPrivateNotes" ? (
        <p className="mb-2 font-sans text-xs text-slate-500">Bu alan hayvan sahibi panelinde gösterilmez.</p>
      ) : mode === "vetProceduresShared" || mode === "vetTreatmentShared" ? (
        <p className="mb-2 font-sans text-xs text-slate-500">
          Bağlı platform hayvanlarında bu metin sahip hesabındaki hayvan kartında görünür.
        </p>
      ) : null}
      <TextAreaField label={title} name="clinical" rows={8} value={text} onChange={(e) => setText(e.target.value)} />
    </Modal>
  );
}
