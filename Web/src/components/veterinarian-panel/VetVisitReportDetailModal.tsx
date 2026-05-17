"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { formatDateTr } from "@/lib/format-tr";
import { singleReportSummaryLines } from "@/lib/vet-visit-report-detail";
import type { VeterinarianClinicProfile, VeterinarianPatient, VetReport } from "@/types/veterinarian-panel";

export type VetVisitReportDetailModalProps = {
  open: boolean;
  onClose: () => void;
  report: VetReport | null;
  clinic: VeterinarianClinicProfile;
  patient: VeterinarianPatient | undefined;
  onEdit: () => void;
  onPdf: () => void;
  onPrint: () => void;
};

function Block({ label, value }: { label: string; value: string }) {
  if (!value?.trim()) return null;
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
      <p className="font-meta text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 whitespace-pre-wrap font-sans text-sm text-slate-800">{value}</p>
    </div>
  );
}

export function VetVisitReportDetailModal({
  open,
  onClose,
  report,
  clinic,
  patient,
  onEdit,
  onPdf,
  onPrint,
}: VetVisitReportDetailModalProps) {
  const summaryLines = useMemo(() => {
    if (!report) return [];
    return singleReportSummaryLines(report);
  }, [report]);

  if (!report) return null;

  const vetLine = `${clinic.firstName} ${clinic.lastName}`.trim();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Muayene raporu"
      description="Bu ekrandaki içerik PDF ve yazdırma çıktısı ile aynıdır."
      className="max-w-3xl"
      footer={
        <>
          <Button type="button" variant="ghost" size="md" onClick={onClose}>
            Kapat
          </Button>
          <Button type="button" variant="outline" size="md" onClick={onEdit}>
            Raporu düzenle
          </Button>
          <Button type="button" variant="accent" size="md" onClick={onPdf}>
            PDF indir
          </Button>
          <Button type="button" variant="primary" size="md" onClick={onPrint}>
            Yazdır
          </Button>
        </>
      }
    >
      <div className="max-h-[min(70vh,640px)] space-y-4 overflow-y-auto pr-1">
        <p className="font-sans text-xs text-slate-500">
          <span className="font-semibold text-slate-700">Rapor no:</span> {report.id}
          <span className="mx-2 text-slate-300">|</span>
          <span className="font-semibold text-slate-700">Oluşturulma:</span>{" "}
          {formatDateTr(report.createdAt.slice(0, 10))}
        </p>
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
          <p className="font-meta text-base font-bold text-slate-900">{clinic.workplaceName || "Klinik"}</p>
          <p className="mt-1 font-sans text-xs text-slate-600">
            {vetLine}
            {clinic.licenseNumber ? ` · Ruhsat: ${clinic.licenseNumber}` : ""}
          </p>
          <p className="mt-2 font-sans text-xs text-slate-600">
            {clinic.clinicAddress || "—"}
            <br />
            Tel: {clinic.phone || "—"} · E-posta: {clinic.email || "—"}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-3">
            <p className="font-meta text-xs font-bold text-slate-500">Muayene tarihi</p>
            <p className="mt-1 font-sans text-sm font-semibold text-slate-900">{formatDateTr(report.visitDate)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-3">
            <p className="font-meta text-xs font-bold text-slate-500">Hasta</p>
            <p className="mt-1 font-sans text-sm font-semibold text-slate-900">{report.petName}</p>
            <p className="mt-0.5 font-sans text-xs text-slate-600">Sahip: {report.ownerDisplayName ?? "—"}</p>
          </div>
        </div>

        {patient ? (
          <div className="rounded-xl border border-slate-100 bg-white p-3 font-sans text-xs text-slate-600">
            <p className="font-meta text-xs font-bold text-slate-500">İletişim (hasta kartı)</p>
            <p className="mt-1">
              {patient.ownerPhone ? `Tel: ${patient.ownerPhone}` : null}
              {patient.ownerPhone && patient.ownerEmail ? " · " : null}
              {patient.ownerEmail ? `E-posta: ${patient.ownerEmail}` : null}
              {!patient.ownerPhone && !patient.ownerEmail ? "—" : null}
            </p>
          </div>
        ) : null}

        <Block label="Teşhis" value={report.diagnosis} />
        <Block label="Uygulanan işlem" value={report.procedures} />
        <Block label="Tedavi planı" value={report.treatmentPlan} />
        <Block label="Reçete / ilaç" value={report.prescription} />
        <Block label="Veteriner notu" value={report.vetNote} />

        <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
          <p className="font-meta text-xs font-bold uppercase tracking-wide text-slate-500">Özet</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 font-sans text-sm text-slate-700">
            {summaryLines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
      </div>
    </Modal>
  );
}
