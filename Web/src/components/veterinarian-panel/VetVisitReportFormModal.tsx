"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TextField } from "@/components/form/TextField";
import { TextAreaField } from "@/components/form/TextAreaField";
import type { VetVisitReportDraft, VetVisitReportUpdateFields } from "@/lib/supabase/vet-visit-reports";
import type { VeterinarianPatient, VetReport } from "@/types/veterinarian-panel";

export type VetVisitReportFormModalProps = {
  open: boolean;
  mode: "create" | "edit";
  /** Düzenleme modunda dolu rapor */
  editingReport: VetReport | null;
  patients: VeterinarianPatient[];
  onClose: () => void;
  onCreate: (draft: VetVisitReportDraft) => Promise<{ error: string | null; newReportId?: string }>;
  onUpdate: (patch: VetVisitReportUpdateFields) => Promise<{ error: string | null }>;
  onSuccessCreate: (newReportId: string) => void;
  onSuccessUpdate: (reportId: string) => void;
};

export function VetVisitReportFormModal({
  open,
  mode,
  editingReport,
  patients,
  onClose,
  onCreate,
  onUpdate,
  onSuccessCreate,
  onSuccessUpdate,
}: VetVisitReportFormModalProps) {
  const [petId, setPetId] = useState("");
  const [visitDate, setVisitDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [diagnosis, setDiagnosis] = useState("");
  const [procedures, setProcedures] = useState("");
  const [treatmentPlan, setTreatmentPlan] = useState("");
  const [prescription, setPrescription] = useState("");
  const [vetNote, setVetNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErr(null);
    if (mode === "edit" && editingReport) {
      setVisitDate(editingReport.visitDate.slice(0, 10));
      setDiagnosis(editingReport.diagnosis);
      setProcedures(editingReport.procedures);
      setTreatmentPlan(editingReport.treatmentPlan);
      setPrescription(editingReport.prescription);
      setVetNote(editingReport.vetNote);
      return;
    }
    setVisitDate(new Date().toISOString().slice(0, 10));
    setDiagnosis("");
    setProcedures("");
    setTreatmentPlan("");
    setPrescription("");
    setVetNote("");
    setPetId(patients[0]?.id ?? "");
  }, [open, mode, editingReport, patients]);

  async function submit() {
    setErr(null);
    if (mode === "create") {
      const patient = patients.find((p) => p.id === petId);
      if (!patient) {
        setErr("Hasta seçilmelidir.");
        return;
      }
      setSaving(true);
      const res = await onCreate({
        patient,
        visitDate,
        diagnosis,
        procedures,
        treatmentPlan,
        prescription,
        vetNote,
      });
      setSaving(false);
      if (res.error) setErr(res.error);
      else if (res.newReportId) onSuccessCreate(res.newReportId);
      else onClose();
      return;
    }
    if (!editingReport) {
      setErr("Rapor bulunamadı.");
      return;
    }
    setSaving(true);
    const res = await onUpdate({
      id: editingReport.id,
      visitDate,
      diagnosis,
      procedures,
      treatmentPlan,
      prescription,
      vetNote,
    });
    setSaving(false);
    if (res.error) setErr(res.error);
    else onSuccessUpdate(editingReport.id);
  }

  const title = mode === "create" ? "Yeni muayene raporu" : "Muayene raporunu düzenle";
  const description =
    mode === "create"
      ? "Aktif sahip bağlantısı olan platform hayvanları veya klinikte kayıtlı manuel hastalar için rapor oluşturulur."
      : "Metin alanlarını güncelleyip kaydedin; hasta değiştirilemez.";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      className="max-w-2xl"
      footer={
        <>
          <Button type="button" variant="ghost" size="md" onClick={onClose} disabled={saving}>
            İptal
          </Button>
          <Button type="button" variant="primary" size="md" onClick={() => void submit()} disabled={saving}>
            {saving ? "Kaydediliyor…" : mode === "create" ? "Raporu kaydet" : "Değişiklikleri kaydet"}
          </Button>
        </>
      }
    >
      <div className="max-h-[min(72vh,620px)] space-y-3 overflow-y-auto pr-1">
        {patients.length === 0 ? (
          <p className="font-sans text-sm text-amber-900">
            Hasta listesi boş. Önce <strong>Hastalar</strong> bölümünden kayıt ekleyin veya bağlı sahip hayvanını içe
            aktarın.
          </p>
        ) : (
          <>
            {mode === "edit" && editingReport ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 font-sans text-sm text-slate-700">
                <span className="font-meta text-xs font-bold text-slate-500">Hasta</span>
                <p className="mt-1 font-semibold text-slate-900">
                  {editingReport.petName} — {editingReport.ownerDisplayName ?? "—"}
                </p>
              </div>
            ) : (
              <label className="block">
                <span className="font-meta text-xs font-bold text-slate-700">Hasta</span>
                <select
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={petId}
                  onChange={(e) => setPetId(e.target.value)}
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.ownerName}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <TextField
              label="Muayene tarihi"
              name="vd"
              type="date"
              value={visitDate}
              onChange={(e) => setVisitDate(e.target.value)}
            />
            <TextAreaField
              label="Teşhis"
              name="di"
              rows={3}
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
            />
            <TextAreaField
              label="Uygulanan işlem"
              name="pr"
              rows={3}
              value={procedures}
              onChange={(e) => setProcedures(e.target.value)}
            />
            <TextAreaField
              label="Tedavi planı"
              name="tp"
              rows={3}
              value={treatmentPlan}
              onChange={(e) => setTreatmentPlan(e.target.value)}
            />
            <TextAreaField
              label="Reçete / ilaç"
              name="rx"
              rows={3}
              value={prescription}
              onChange={(e) => setPrescription(e.target.value)}
            />
            <TextAreaField
              label="Veteriner notu"
              name="vn"
              rows={3}
              value={vetNote}
              onChange={(e) => setVetNote(e.target.value)}
            />
            {err ? (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-sans text-sm text-rose-900">
                {err}
              </p>
            ) : null}
          </>
        )}
      </div>
    </Modal>
  );
}
