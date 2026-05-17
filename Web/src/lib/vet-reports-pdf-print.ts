import type { VeterinarianClinicProfile, VeterinarianPatient, VetReport } from "@/types/veterinarian-panel";
import { formatDateTr } from "@/lib/format-tr";
import { singleReportSummaryLines } from "@/lib/vet-visit-report-detail";

export type VetSingleVisitReportPrintPayload = {
  clinic: VeterinarianClinicProfile;
  report: VetReport;
  patient: VeterinarianPatient | null;
};

function esc(s: string): string {
  return (s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatMultilineHtml(s: string): string {
  const raw = s ?? "";
  if (!raw.trim()) return "—";
  return raw
    .split("\n")
    .map((line) => esc(line))
    .join("<br/>");
}

function clinicBlockHtml(clinic: VeterinarianClinicProfile): string {
  const vetLine = esc(`${clinic.firstName} ${clinic.lastName}`.trim());
  return `
    <div style="border-bottom:2px solid #0d9488;padding-bottom:12px;margin-bottom:16px;">
      <div style="font-size:18px;font-weight:700;color:#0f172a;">${esc(clinic.workplaceName || "Klinik")}</div>
      <div style="font-size:12px;color:#475569;margin-top:4px;">
        ${vetLine}
        ${clinic.licenseNumber ? ` · Ruhsat: ${esc(clinic.licenseNumber)}` : ""}
      </div>
      <div style="font-size:11px;color:#64748b;margin-top:6px;">
        ${esc(clinic.clinicAddress || "")}<br/>
        Tel: ${esc(clinic.phone || "—")} · E-posta: ${esc(clinic.email || "—")}
      </div>
    </div>
  `;
}

function sectionRow(label: string, htmlValue: string): string {
  return `
    <div style="margin-bottom:12px;padding:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
      <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.04em;">${esc(label)}</div>
      <div style="margin-top:6px;font-size:12px;color:#0f172a;line-height:1.45;">${htmlValue}</div>
    </div>
  `;
}

/** Yazdırma ve PDF üretimi için aynı HTML gövdesi (güvenli kaçışlı). */
export function buildSingleVisitReportBodyHtml(payload: VetSingleVisitReportPrintPayload): string {
  const { clinic, report, patient } = payload;
  const summaryLines = singleReportSummaryLines(report);

  const contact =
    patient && (patient.ownerPhone || patient.ownerEmail)
      ? `<p style="font-size:11px;color:#475569;margin:0 0 12px;">${esc(
          [patient.ownerPhone ? `Tel: ${patient.ownerPhone}` : "", patient.ownerEmail ? `E-posta: ${patient.ownerEmail}` : ""]
            .filter(Boolean)
            .join(" · "),
        )}</p>`
      : "";

  const summaryHtml = `<div style="margin-top:8px;padding:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:11px;color:#0f172a;">
    <strong>Özet</strong><ul style="margin:6px 0 0 16px;padding-left:18px;">${summaryLines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
  </div>`;

  return `
    ${clinicBlockHtml(clinic)}
    <h1 style="font-size:20px;margin:0 0 6px;">Muayene raporu</h1>
    <p style="font-size:11px;color:#64748b;margin:0 0 16px;">
      Rapor no: <strong>${esc(report.id)}</strong> · Oluşturulma: <strong>${esc(formatDateTr(report.createdAt.slice(0, 10)))}</strong>
    </p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
      <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;">
        <div style="font-size:10px;font-weight:700;color:#64748b;">Muayene tarihi</div>
        <div style="font-size:13px;font-weight:600;color:#0f172a;margin-top:4px;">${esc(formatDateTr(report.visitDate))}</div>
      </div>
      <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;">
        <div style="font-size:10px;font-weight:700;color:#64748b;">Hasta / sahip</div>
        <div style="font-size:13px;font-weight:600;color:#0f172a;margin-top:4px;">${esc(report.petName)}</div>
        <div style="font-size:11px;color:#475569;margin-top:2px;">${esc(report.ownerDisplayName ?? "—")}</div>
      </div>
    </div>
    ${contact}
    ${sectionRow("Teşhis", formatMultilineHtml(report.diagnosis))}
    ${sectionRow("Uygulanan işlem", formatMultilineHtml(report.procedures))}
    ${sectionRow("Tedavi planı", formatMultilineHtml(report.treatmentPlan))}
    ${sectionRow("Reçete / ilaç", formatMultilineHtml(report.prescription))}
    ${sectionRow("Veteriner notu", formatMultilineHtml(report.vetNote))}
    ${summaryHtml}
  `;
}

function buildPrintDocumentHtml(payload: VetSingleVisitReportPrintPayload): string {
  const bodyInner = buildSingleVisitReportBodyHtml(payload);
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"/><title>${esc(`Muayene raporu — ${payload.report.petName}`)}</title>
  <style>
    body { font-family: ui-sans-serif, system-ui, sans-serif; color: #0f172a; padding: 24px; margin: 0; background: #fff; }
    @media print {
      body { padding: 0; }
      a[href]:after { content: none !important; }
    }
  </style></head><body>
    ${bodyInner}
  </body></html>`;
}

function openBlobDocumentWindow(html: string, opts: { autoPrint: boolean }): void {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const w = window.open(url, "_blank", "width=960,height=900");
  if (!w) {
    URL.revokeObjectURL(url);
    return;
  }
  const revokeLater = () => {
    setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* noop */
      }
    }, 120_000);
  };

  if (opts.autoPrint) {
    const triggerPrint = () => {
      setTimeout(() => {
        try {
          w.focus();
          w.print();
        } catch {
          /* noop */
        }
        revokeLater();
      }, 300);
    };
    try {
      if (w.document.readyState === "complete") triggerPrint();
      else w.addEventListener("load", triggerPrint, { once: true });
    } catch {
      w.addEventListener("load", triggerPrint, { once: true });
    }
  } else {
    revokeLater();
  }
}

/** Yazdır: print-friendly sayfa açılır ve tarayıcı yazdırma iletişim kutusu gösterilir. */
export function openVetSingleVisitReportPrint(payload: VetSingleVisitReportPrintPayload): void {
  const html = buildPrintDocumentHtml(payload);
  openBlobDocumentWindow(html, { autoPrint: true });
}

/**
 * PDF: yeni sekme açmadan, iframe içinde tam belge render edilir; html2pdf ile gerçek .pdf indirilir.
 * (Ekran dışı div’de html2canvas genelde boş görüntü üretir; iframe + boyutlandırma bu sorunu giderir.)
 */
export async function downloadVetSingleVisitReportPdf(payload: VetSingleVisitReportPrintPayload): Promise<void> {
  const mod = await import("html2pdf.js");
  const html2pdf = mod.default ?? mod;
  const html = buildPrintDocumentHtml(payload);

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.title = "pdf-render";
  iframe.style.cssText = [
    "position:fixed",
    "left:0",
    "top:0",
    "width:794px",
    "min-height:1123px",
    "border:0",
    "margin:0",
    "padding:0",
    "opacity:1",
    "pointer-events:none",
    "transform:translate(-120vw,0)",
    "z-index:-1",
  ].join(";");

  const safeId = payload.report.id.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 40);

  document.body.appendChild(iframe);
  const idoc = iframe.contentDocument;
  if (!idoc) {
    document.body.removeChild(iframe);
    throw new Error("PDF iframe belgesi oluşturulamadı.");
  }
  idoc.open();
  idoc.write(html);
  idoc.close();

  await new Promise<void>((resolve) => {
    const done = () => resolve();
    if (idoc.readyState === "complete") requestAnimationFrame(done);
    else iframe.addEventListener("load", done, { once: true });
  });

  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  const body = idoc.body;
  if (!body?.innerText?.trim()) {
    document.body.removeChild(iframe);
    throw new Error("PDF içeriği boş; rapor verisi yüklenemedi.");
  }

  try {
    await html2pdf()
      .set({
        margin: [10, 10, 10, 10],
        filename: `muayene-raporu-${safeId}.pdf`,
        image: { type: "jpeg", quality: 0.95 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          logging: false,
          width: 794,
          windowWidth: 794,
        },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      })
      .from(body)
      .save();
  } finally {
    iframe.remove();
  }
}
