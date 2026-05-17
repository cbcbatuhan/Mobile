"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TextField } from "@/components/form/TextField";
import { TextAreaField } from "@/components/form/TextAreaField";
import { SelectField } from "@/components/form/SelectField";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";
import type { PetGender } from "@/types/owner-panel";

const GENDERS: { value: PetGender; label: string }[] = [
  { value: "female", label: "Dişi" },
  { value: "male", label: "Erkek" },
  { value: "unknown", label: "Belirtilmedi" },
];

const empty = {
  name: "",
  species: "",
  breed: "",
  ageYears: "",
  birthDate: "",
  weightKg: "",
  gender: "unknown" as PetGender,
  ownerName: "",
  ownerPhone: "",
  ownerEmail: "",
  healthNotes: "",
  pastIllnesses: "",
  currentIllnesses: "",
  allergies: "",
  medications: "",
  vetProceduresShared: "",
  vetTreatmentShared: "",
};

export function VeterinarianNewPatientView() {
  const router = useRouter();
  const add = useVeterinarianPanelStore((s) => s.addPatientFromDraft);
  const [f, setF] = useState(empty);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (!f.name.trim() || !f.species.trim() || !f.ownerName.trim() || !f.birthDate.trim()) {
      setErr("Ad, tür, doğum tarihi ve en az sahip adı gerekir.");
      return;
    }
    setErr(null);
    setSaving(true);
    const apiErr = await add({ ...f, ageYears: f.ageYears, weightKg: f.weightKg });
    setSaving(false);
    if (apiErr) {
      setErr(apiErr);
      return;
    }
    router.push("/panel/veteriner/hastalar");
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div>
        <h1 className="font-meta text-2xl font-bold text-slate-900">Yeni hasta (klinik)</h1>
        <p className="mt-1 font-sans text-sm text-slate-600">
          Kayıt klinik veritabanına yazılır; sayfa yenilense de hastalar listesinde kalır. Kayıtlı hayvan sahibi
          hesabıyla eşleştirme, varsa bağlantılar / teklif akışları üzerinden ayrıca yapılır.
        </p>
      </div>
      <Card className="border-primary/20 p-5 sm:p-6">
        {err ? <p className="mb-4 text-sm text-accent">{err}</p> : null}
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Hasta adı" required name="n" value={f.name} onChange={(e) => setF((s) => ({ ...s, name: e.target.value }))} />
            <TextField label="Tür" required name="s" value={f.species} onChange={(e) => setF((s) => ({ ...s, species: e.target.value }))} />
          </div>
          <TextField label="Irk" name="b" value={f.breed} onChange={(e) => setF((s) => ({ ...s, breed: e.target.value }))} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Doğum (YYYY-MM-DD)" required name="bd" value={f.birthDate} onChange={(e) => setF((s) => ({ ...s, birthDate: e.target.value }))} />
            <TextField label="Yaş (yıl, yaklaşık)" name="age" value={f.ageYears} onChange={(e) => setF((s) => ({ ...s, ageYears: e.target.value }))} />
            <TextField label="Ağırlık (kg)" name="w" value={f.weightKg} onChange={(e) => setF((s) => ({ ...s, weightKg: e.target.value }))} />
            <SelectField
              name="g"
              label="Cinsiyet"
              options={GENDERS}
              value={f.gender}
              onChange={(e) => setF((s) => ({ ...s, gender: e.target.value as PetGender }))}
            />
          </div>
          <h2 className="pt-2 font-meta text-sm font-bold text-slate-900">Sahip iletişim (klinik)</h2>
          <p className="font-sans text-xs text-slate-500">
            Buradaki bilgiler yalnızca klinik kartı içindir; platformdaki hayvan sahibi hesabıyla otomatik
            eşleştirme yapılmaz.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Sahip adı" required name="on" value={f.ownerName} onChange={(e) => setF((s) => ({ ...s, ownerName: e.target.value }))} />
            <TextField label="Telefon" name="op" value={f.ownerPhone} onChange={(e) => setF((s) => ({ ...s, ownerPhone: e.target.value }))} />
            <TextField label="E-posta" name="oe" value={f.ownerEmail} onChange={(e) => setF((s) => ({ ...s, ownerEmail: e.target.value }))} />
          </div>
          <TextAreaField label="Sağlık & klinik not" name="h" rows={3} value={f.healthNotes} onChange={(e) => setF((s) => ({ ...s, healthNotes: e.target.value }))} />
          <TextAreaField label="Geçmiş hastalıklar" name="p" rows={2} value={f.pastIllnesses} onChange={(e) => setF((s) => ({ ...s, pastIllnesses: e.target.value }))} />
          <TextAreaField label="Güncel hastalıklar" name="ci" rows={2} value={f.currentIllnesses} onChange={(e) => setF((s) => ({ ...s, currentIllnesses: e.target.value }))} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextAreaField label="Alerjiler" name="a" rows={2} value={f.allergies} onChange={(e) => setF((s) => ({ ...s, allergies: e.target.value }))} />
            <TextAreaField label="İlaçlar ve tedavi" name="m" rows={2} value={f.medications} onChange={(e) => setF((s) => ({ ...s, medications: e.target.value }))} />
          </div>
          <TextAreaField
            label="Yapılan işlemler (sahip görünür)"
            name="proc"
            rows={2}
            hint="Bağlı platform hayvanında sahip kartında gösterilir."
            value={f.vetProceduresShared}
            onChange={(e) => setF((s) => ({ ...s, vetProceduresShared: e.target.value }))}
          />
          <TextAreaField
            label="Tedavi özeti (sahip görünür)"
            name="treat"
            rows={2}
            value={f.vetTreatmentShared}
            onChange={(e) => setF((s) => ({ ...s, vetTreatmentShared: e.target.value }))}
          />
          <div className="flex flex-wrap gap-2 pt-2">
            <Button type="button" variant="primary" onClick={() => void submit()} disabled={saving}>
              {saving ? "Kaydediliyor…" : "Kaydet"}
            </Button>
            <Button type="button" variant="outline" onClick={() => router.push("/panel/veteriner/hastalar")} disabled={saving}>
              Vazgeç
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
