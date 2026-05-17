"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { TextField } from "@/components/form/TextField";
import { mergeVeterinarianProfilesForDisplay } from "@/lib/supabase/veterinarian-profile";
import {
  downloadVetSingleVisitReportPdf,
  openVetSingleVisitReportPrint,
  type VetSingleVisitReportPrintPayload,
} from "@/lib/vet-reports-pdf-print";
import { getPatientForReport } from "@/lib/vet-visit-report-detail";
import { formatDateTr } from "@/lib/format-tr";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";
import type { VetReport } from "@/types/veterinarian-panel";
import { VetVisitReportDetailModal } from "@/components/veterinarian-panel/VetVisitReportDetailModal";
import { VetVisitReportFormModal } from "@/components/veterinarian-panel/VetVisitReportFormModal";

function defaultDateRange(): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to.getTime() - 90 * 86400000);
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

function inDateRange(isoDay: string, from: string, to: string): boolean {
  const d = (isoDay ?? "").slice(0, 10);
  if (!d) return false;
  return d >= from && d <= to;
}

export function VeterinarianReportsView() {
  const patients = useVeterinarianPanelStore((s) => s.patients);
  const reports = useVeterinarianPanelStore((s) => s.reports);
  const reportsLoading = useVeterinarianPanelStore((s) => s.reportsLoading);
  const reportsError = useVeterinarianPanelStore((s) => s.reportsError);
  const personalProfile = useVeterinarianPanelStore((s) => s.personalProfile);
  const clinicProfile = useVeterinarianPanelStore((s) => s.clinicProfile);
  const loadPatientsFromSupabase = useVeterinarianPanelStore((s) => s.loadPatientsFromSupabase);
  const loadVisitReportsFromSupabase = useVeterinarianPanelStore((s) => s.loadVisitReportsFromSupabase);
  const saveVisitReportToSupabase = useVeterinarianPanelStore((s) => s.saveVisitReportToSupabase);
  const updateVisitReportToSupabase = useVeterinarianPanelStore((s) => s.updateVisitReportToSupabase);

  const [range, setRange] = useState(defaultDateRange);
  const [patientKey, setPatientKey] = useState<string>("");
  const [ownerQuery, setOwnerQuery] = useState("");
  const [procedureQ, setProcedureQ] = useState("");
  const [prescriptionQ, setPrescriptionQ] = useState("");

  const [detailReport, setDetailReport] = useState<VetReport | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [formEditingReport, setFormEditingReport] = useState<VetReport | null>(null);

  const clinicDisplay = useMemo(
    () => mergeVeterinarianProfilesForDisplay(personalProfile, clinicProfile),
    [personalProfile, clinicProfile],
  );

  const hydrate = useCallback(async () => {
    await loadPatientsFromSupabase();
    await loadVisitReportsFromSupabase();
  }, [loadPatientsFromSupabase, loadVisitReportsFromSupabase]);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const filteredVisits = useMemo(() => {
    const oq = ownerQuery.trim().toLowerCase();
    const pq = procedureQ.trim().toLowerCase();
    const rxq = prescriptionQ.trim().toLowerCase();
    return reports.filter((r) => {
      if (!inDateRange(r.visitDate, range.from, range.to)) return false;
      if (patientKey && r.petId !== patientKey) return false;
      if (oq && !(r.ownerDisplayName ?? "").toLowerCase().includes(oq)) return false;
      if (pq && !r.procedures.toLowerCase().includes(pq) && !r.diagnosis.toLowerCase().includes(pq)) return false;
      if (rxq && !r.prescription.toLowerCase().includes(rxq) && !r.treatmentPlan.toLowerCase().includes(rxq))
        return false;
      return true;
    });
  }, [reports, range, patientKey, ownerQuery, procedureQ, prescriptionQ]);

  const loading = reportsLoading;
  const error = reportsError;

  const reportExportPayload = useCallback(
    (r: VetReport): VetSingleVisitReportPrintPayload => ({
      clinic: clinicDisplay,
      report: r,
      patient: getPatientForReport(r, patients) ?? null,
    }),
    [clinicDisplay, patients],
  );

  const detailPatient = useMemo(
    () => (detailReport ? getPatientForReport(detailReport, patients) : undefined),
    [detailReport, patients],
  );

  function openCreateForm() {
    setFormMode("create");
    setFormEditingReport(null);
    setFormOpen(true);
  }

  function openEditFromDetail() {
    if (!detailReport) return;
    const snapshot = detailReport;
    setDetailReport(null);
    setFormMode("edit");
    setFormEditingReport(snapshot);
    setFormOpen(true);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-meta text-2xl font-bold text-slate-900">Raporlar</h1>
          <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
            Muayene raporları veritabanında saklanır; kayıtları açıp düzenleyebilir, PDF indirerek veya yazdırarak
            güncel içeriği dışa aktarabilirsiniz.
          </p>
        </div>
        <Button type="button" variant="primary" size="md" onClick={openCreateForm} disabled={loading}>
          Rapor yaz
        </Button>
      </div>

      {error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 font-sans text-sm text-rose-900">
          {error}
        </p>
      ) : null}

      <Card className="border-primary/20 p-5 sm:p-6">
        <p className="font-meta text-sm font-bold text-slate-900">Filtreler</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <TextField
            label="Başlangıç tarihi"
            name="rfrom"
            type="date"
            value={range.from}
            onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
          />
          <TextField
            label="Bitiş tarihi"
            name="rto"
            type="date"
            value={range.to}
            onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
          />
          <label className="block">
            <span className="font-meta text-xs font-bold text-slate-700">Hasta</span>
            <select
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              value={patientKey}
              onChange={(e) => setPatientKey(e.target.value)}
            >
              <option value="">Tüm hastalar</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <TextField
            label="Hayvan sahibi (içerir)"
            name="ownq"
            value={ownerQuery}
            onChange={(e) => setOwnerQuery(e.target.value)}
          />
          <TextField
            label="İşlem / teşhis (içerir)"
            name="procq"
            value={procedureQ}
            onChange={(e) => setProcedureQ(e.target.value)}
          />
          <TextField
            label="Tedavi / reçete metni (içerir)"
            name="rxq"
            value={prescriptionQ}
            onChange={(e) => setPrescriptionQ(e.target.value)}
          />
        </div>
      </Card>

      <section>
        <h2 className="font-meta text-lg font-bold text-slate-900">Muayene raporları</h2>
        {loading ? <p className="mt-2 font-sans text-sm text-slate-600">Yükleniyor…</p> : null}
        {!loading && filteredVisits.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center font-sans text-sm text-slate-600">
            Bu filtrelerle kayıt yok.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {filteredVisits.map((r) => (
              <li key={r.id}>
                <Card className="border-slate-200 p-4">
                  <p className="font-meta font-bold text-slate-900">
                    {r.petName} — {formatDateTr(r.visitDate)}
                  </p>
                  <p className="mt-0.5 font-sans text-xs text-slate-500">
                    Sahip: {r.ownerDisplayName ?? "—"}
                    {r.printReady ? " · yazdırmaya hazır" : ""}
                  </p>
                  <p className="mt-2 font-sans text-sm text-slate-700">{r.diagnosis}</p>
                  {r.procedures ? (
                    <p className="mt-1 font-sans text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">İşlem:</span> {r.procedures}
                    </p>
                  ) : null}
                  {r.treatmentPlan ? (
                    <p className="mt-1 font-sans text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">Tedavi:</span> {r.treatmentPlan}
                    </p>
                  ) : null}
                  {r.prescription ? (
                    <p className="mt-1 font-sans text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">Reçete:</span> {r.prescription}
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button type="button" variant="ghost" size="md" className="min-h-9 px-4 text-sm" onClick={() => setDetailReport(r)}>
                      Raporu aç
                    </Button>
                    <Button
                      type="button"
                      variant="accent"
                      size="md"
                      className="min-h-9 px-4 text-sm"
                      onClick={() => void downloadVetSingleVisitReportPdf(reportExportPayload(r))}
                    >
                      PDF indir
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      className="min-h-9 px-4 text-sm"
                      onClick={() => openVetSingleVisitReportPrint(reportExportPayload(r))}
                    >
                      Yazdır
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <VetVisitReportDetailModal
        open={Boolean(detailReport)}
        onClose={() => setDetailReport(null)}
        report={detailReport}
        clinic={clinicDisplay}
        patient={detailPatient}
        onEdit={openEditFromDetail}
        onPdf={() => {
          if (!detailReport) return;
          void downloadVetSingleVisitReportPdf(reportExportPayload(detailReport));
        }}
        onPrint={() => {
          if (!detailReport) return;
          openVetSingleVisitReportPrint(reportExportPayload(detailReport));
        }}
      />

      <VetVisitReportFormModal
        open={formOpen}
        mode={formMode}
        editingReport={formMode === "edit" ? formEditingReport : null}
        patients={patients}
        onClose={() => {
          setFormOpen(false);
          setFormMode("create");
          setFormEditingReport(null);
        }}
        onCreate={saveVisitReportToSupabase}
        onUpdate={updateVisitReportToSupabase}
        onSuccessCreate={(newId) => {
          setFormOpen(false);
          setFormMode("create");
          setFormEditingReport(null);
          const fresh = useVeterinarianPanelStore.getState().reports.find((x) => x.id === newId);
          if (fresh) setDetailReport(fresh);
        }}
        onSuccessUpdate={(reportId) => {
          setFormOpen(false);
          setFormMode("create");
          setFormEditingReport(null);
          const fresh = useVeterinarianPanelStore.getState().reports.find((x) => x.id === reportId);
          if (fresh) setDetailReport(fresh);
        }}
      />
    </div>
  );
}
