"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import type {
  ConsoleApplicationDocument,
  ConsoleCaregiverApplication,
  ConsoleCaregiverFlow,
  ConsoleCaregiverFlowState,
  ConsoleCaregiverSubmission,
  ConsoleCaregiverSubmissionStatus,
} from "@/types/console";
import { useConsoleAuditStore } from "@/stores/useConsoleAuditStore";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  consoleApproveCaregiverSubmission,
  consoleRejectCaregiverSubmission,
} from "@/lib/console/data/applications";
import {
  requestConsoleDocumentUrl,
  type ConsoleDocumentResolveResponse,
} from "@/lib/console/data/documents";
import { ConsoleDocumentViewerModal } from "./ConsoleDocumentViewerModal";

type StatusFilter = "all" | "pending_review" | "approved" | "rejected" | "none";

const ROLE_STATUS_LABELS: Record<ConsoleCaregiverFlowState["roleStatus"], string> = {
  none: "Başvuru yok",
  pending_review: "İncelemede",
  approved: "Onaylı",
  rejected: "Reddedildi",
};

const ROLE_STATUS_CLASSES: Record<ConsoleCaregiverFlowState["roleStatus"], string> = {
  none: "rounded-full bg-slate-700/60 px-2 py-0.5 text-[11px] font-semibold text-slate-200",
  pending_review: "rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200",
  approved: "rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200",
  rejected: "rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-200",
};

const SUBMISSION_STATUS_LABELS: Record<ConsoleCaregiverSubmissionStatus, string> = {
  pending_review: "İncelemede",
  approved: "Onaylandı",
  rejected: "Reddedildi",
  not_submitted: "Gönderilmedi",
};

const FLOW_TITLES: Record<ConsoleCaregiverFlow, string> = {
  safe: "Güvenli Bakıcı",
  professional: "Profesyonel Bakıcı",
};

const FLOW_REQUIREMENTS: Record<ConsoleCaregiverFlow, string> = {
  safe: "Kimlik fotoğrafı + adli sicil kaydı + selfie",
  professional: "Sertifika belgesi",
};

const CAREGIVER_DOC_LABELS: Record<string, string> = {
  identity: "Kimlik fotoğrafı",
  background_check: "Adli sicil kaydı",
  selfie: "Selfie doğrulama",
  certificate: "Sertifika",
  caregiver_certificate: "Sertifika (profil)",
};

function docTypeLabel(docType: string): string {
  return CAREGIVER_DOC_LABELS[docType] || docType || "Belge";
}

function formatDate(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

async function downloadDocumentBlob(url: string, fileName: string) {
  try {
    const res = await fetch(url, { cache: "no-store", credentials: "omit" });
    if (!res.ok) throw new Error(`HTTP_${res.status}`);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = fileName || "belge";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export function ConsoleCaregiverQueueClient({
  rows,
  adminEmail,
  initialStatus,
  initialFlow,
}: {
  rows: ConsoleCaregiverApplication[];
  adminEmail: string;
  initialStatus: StatusFilter;
  initialFlow: ConsoleCaregiverFlow;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const append = useConsoleAuditStore((s) => s.append);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialStatus);
  const [flow, setFlow] = useState<ConsoleCaregiverFlow>(initialFlow);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ConsoleCaregiverSubmission | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [viewerTarget, setViewerTarget] = useState<{ doc: ConsoleApplicationDocument; applicantLabel: string } | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleAudit = useCallback(
    (event: { action: string; target: string; meta?: string }) => {
      append({ adminEmail, ...event });
    },
    [append, adminEmail],
  );

  function buildUrl(nextFlow: ConsoleCaregiverFlow, nextStatus: StatusFilter): string {
    const url = new URL(window.location.href);
    if (nextFlow === "safe") url.searchParams.delete("flow");
    else url.searchParams.set("flow", nextFlow);
    if (nextStatus === "all") url.searchParams.delete("status");
    else url.searchParams.set("status", nextStatus);
    return url.pathname + (url.search ? url.search : "");
  }

  function applyStatus(next: StatusFilter) {
    setStatusFilter(next);
    startTransition(() => router.replace(buildUrl(flow, next), { scroll: false }));
  }

  function applyFlow(next: ConsoleCaregiverFlow) {
    setFlow(next);
    startTransition(() => router.replace(buildUrl(next, statusFilter), { scroll: false }));
  }

  async function approveSubmission(row: ConsoleCaregiverApplication, sub: ConsoleCaregiverSubmission) {
    setBusy(sub.id);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      await consoleApproveCaregiverSubmission(supabase, sub.id);
      append({
        adminEmail,
        action: `${FLOW_TITLES[sub.flow]} doğrulaması onaylandı`,
        target: row.email || row.userId,
        meta: row.applicantName,
      });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "İşlem başarısız");
    } finally {
      setBusy(null);
    }
  }

  async function rejectSubmission() {
    if (!rejectTarget) return;
    setBusy(rejectTarget.id);
    setError(null);
    const note = rejectNote.trim();
    if (!note) {
      setError("Red nedeni girmelisiniz.");
      setBusy(null);
      return;
    }
    try {
      const supabase = createSupabaseBrowserClient();
      await consoleRejectCaregiverSubmission(supabase, rejectTarget.id, note);
      append({
        adminEmail,
        action: `${FLOW_TITLES[rejectTarget.flow]} doğrulaması reddedildi`,
        target: rejectTarget.id,
        meta: note,
      });
      setRejectTarget(null);
      setRejectNote("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "İşlem başarısız");
    } finally {
      setBusy(null);
    }
  }

  async function onDownloadDoc(doc: ConsoleApplicationDocument, applicantLabel: string) {
    setDownloadingId(doc.id);
    setError(null);
    try {
      const data: ConsoleDocumentResolveResponse = await requestConsoleDocumentUrl(
        doc.scope,
        doc.id,
        "download",
      );
      await downloadDocumentBlob(data.url, data.fileName);
      append({
        adminEmail,
        action: "Belge indirildi",
        target: applicantLabel,
        meta: `${docTypeLabel(data.docType)} · ${data.fileName}`,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Belge indirilemedi");
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Doğrulama akışı"
        className="inline-flex rounded-xl border border-slate-700/70 bg-slate-900/60 p-1"
      >
        {(
          [
            ["safe", "Güvenli Bakıcı (Kimlik + Sicil + Selfie)"],
            ["professional", "Profesyonel Bakıcı (Sertifika)"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={flow === key}
            disabled={pending}
            onClick={() => applyFlow(key)}
            className={
              flow === key
                ? "rounded-lg bg-indigo-500/20 px-3 py-2 font-meta text-xs font-semibold text-indigo-100 ring-1 ring-indigo-400/40"
                : "rounded-lg px-3 py-2 font-meta text-xs font-medium text-slate-300 hover:text-white"
            }
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wide text-slate-500">
          {flow === "professional" ? "Sertifika durumu" : "Güvenli bakıcı durumu"}:
        </span>
        {(
          [
            ["pending_review", "İncelemede"],
            ["approved", "Onaylı"],
            ["rejected", "Reddedilen"],
            ["all", "Tümü"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            disabled={pending}
            onClick={() => applyStatus(key)}
            className={
              statusFilter === key
                ? "rounded-full bg-indigo-500/20 px-3 py-1.5 font-meta text-xs font-semibold text-indigo-100 ring-1 ring-indigo-400/40"
                : "rounded-full border border-slate-700/80 px-3 py-1.5 font-meta text-xs font-medium text-slate-300 hover:border-slate-600"
            }
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <p className="rounded-lg border border-rose-700/60 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      ) : null}

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-700/80 bg-slate-900/30 p-8 text-center text-sm text-slate-500">
          Bu filtre için başvuru yok.
        </p>
      ) : null}

      {rows.map((row) => {
        const state = flow === "professional" ? row.professional : row.safe;
        return (
          <article
            key={row.userId}
            className="space-y-4 rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 ring-1 ring-white/5"
          >
            <header className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="font-meta text-base font-semibold text-white">{row.applicantName}</h2>
                <p className="text-xs text-slate-400">{row.email}</p>
                <p className="mt-1 font-mono text-[11px] text-slate-500">
                  Güncellenme: {formatDate(row.updatedAt)} · Kayıt: {formatDate(row.registeredAt)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className={ROLE_STATUS_CLASSES[state.roleStatus]}>
                  {FLOW_TITLES[flow]}: {ROLE_STATUS_LABELS[state.roleStatus]}
                </span>
              </div>
            </header>

            <FlowBlock
              row={row}
              flow={flow}
              state={state}
              busy={busy}
              downloadingId={downloadingId}
              onView={(doc) => setViewerTarget({ doc, applicantLabel: row.applicantName })}
              onDownload={(doc) => onDownloadDoc(doc, row.applicantName)}
              onApprove={(sub) => approveSubmission(row, sub)}
              onRequestReject={(sub) => {
                setRejectTarget(sub);
                setRejectNote("");
                setError(null);
              }}
            />
          </article>
        );
      })}

      <p className="text-xs text-slate-500">
        Akışlar bağımsızdır. Bu sayfa yalnız <strong>{FLOW_TITLES[flow]}</strong> doğrulamasını listeler;
        diğer akışı incelemek için üstteki sekmeyi değiştirin. Bir akışın onayı / reddi diğer akışın
        durumunu hiçbir zaman değiştirmez. Reddedilen başvurular arşivlenir; bakıcı yeni belge gönderdiğinde
        yeni satır "Beklemede" olarak doğar.
      </p>

      {rejectTarget ? (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4" role="presentation">
          <button
            type="button"
            aria-label="Kapat"
            className="absolute inset-0 bg-slate-950/70"
            onClick={() => {
              setRejectTarget(null);
              setRejectNote("");
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-[111] w-full max-w-md space-y-3 rounded-2xl border border-slate-700/80 bg-slate-950 p-5 text-slate-100 shadow-2xl"
          >
            <h3 className="font-meta text-base font-semibold text-white">
              {FLOW_TITLES[rejectTarget.flow]} doğrulamasını reddet
            </h3>
            <p className="text-xs text-slate-400">
              Red nedeni hem audit log'a yazılır hem bakıcıya gösterilir. Submission arşivlenir; bakıcı yeni
              belge yükleyene kadar bu akış reddedilmiş olarak kalır.
            </p>
            <label className="block text-xs font-medium text-rose-100">Red gerekçesi</label>
            <textarea
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              rows={4}
              className="w-full rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none focus:border-rose-400/60"
              placeholder="Örn: Adli sicil kaydı son 6 ay tarihli olmalıdır."
            />
            {error ? (
              <p className="rounded-lg border border-rose-700/60 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                {error}
              </p>
            ) : null}
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectNote("");
                }}
                className="rounded-md border border-slate-600 px-3 py-1.5 text-xs text-slate-200"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={busy === rejectTarget.id}
                onClick={() => void rejectSubmission()}
                className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
              >
                {busy === rejectTarget.id ? "Kaydediliyor…" : "Reddi kaydet"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ConsoleDocumentViewerModal
        target={viewerTarget}
        onClose={() => setViewerTarget(null)}
        onAudit={handleAudit}
      />
    </div>
  );
}

function FlowBlock({
  row,
  flow,
  state,
  busy,
  downloadingId,
  onView,
  onDownload,
  onApprove,
  onRequestReject,
}: {
  row: ConsoleCaregiverApplication;
  flow: ConsoleCaregiverFlow;
  state: ConsoleCaregiverFlowState;
  busy: string | null;
  downloadingId: string | null;
  onView: (doc: ConsoleApplicationDocument) => void;
  onDownload: (doc: ConsoleApplicationDocument) => void;
  onApprove: (sub: ConsoleCaregiverSubmission) => void;
  onRequestReject: (sub: ConsoleCaregiverSubmission) => void;
}) {
  const active = state.active;
  const [historyOpen, setHistoryOpen] = useState(false);

  return (
    <section className="space-y-3 rounded-lg border border-slate-800/80 bg-slate-950/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-meta text-sm font-semibold text-white">{FLOW_TITLES[flow]}</h3>
          <p className="font-mono text-[11px] text-slate-500">{FLOW_REQUIREMENTS[flow]}</p>
        </div>
        <span className={ROLE_STATUS_CLASSES[state.roleStatus]}>{ROLE_STATUS_LABELS[state.roleStatus]}</span>
      </div>

      {!active ? (
        <p className="rounded-lg border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs text-slate-500">
          Bu akış için henüz gönderim yok.
        </p>
      ) : (
        <ActiveSubmissionCard
          submission={active}
          row={row}
          busy={busy}
          downloadingId={downloadingId}
          onView={onView}
          onDownload={onDownload}
          onApprove={() => onApprove(active)}
          onRequestReject={() => onRequestReject(active)}
        />
      )}

      {state.history.length > 0 ? (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="text-[11px] font-semibold text-indigo-200 hover:underline"
          >
            {historyOpen ? "Geçmişi gizle" : `Önceki gönderimler (${state.history.length})`}
          </button>
          {historyOpen ? (
            <ul className="mt-2 space-y-2">
              {state.history.map((sub) => (
                <li
                  key={sub.id}
                  className="rounded-md border border-slate-800/80 bg-slate-950/30 px-3 py-2 text-xs text-slate-300"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-slate-500">
                      {formatDate(sub.submittedAt)}
                    </span>
                    <span
                      className={
                        sub.status === "approved"
                          ? "text-emerald-300"
                          : sub.status === "rejected"
                            ? "text-rose-300"
                            : "text-amber-200"
                      }
                    >
                      {SUBMISSION_STATUS_LABELS[sub.status]}
                    </span>
                  </div>
                  {sub.rejectReason ? (
                    <p className="mt-1 whitespace-pre-line text-rose-200/90">
                      Red nedeni: {sub.rejectReason}
                    </p>
                  ) : null}
                  <ul className="mt-1.5 grid gap-1 sm:grid-cols-2">
                    {sub.documents.map((doc) => (
                      <li
                        key={doc.id}
                        className="flex flex-wrap items-center justify-between gap-1 rounded bg-slate-950/40 px-2 py-1 ring-1 ring-slate-800/80"
                      >
                        <span className="truncate">{docTypeLabel(doc.docType)}</span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => onView(doc)}
                            className="rounded border border-slate-700/80 px-1.5 py-0.5 text-[10px] text-slate-200 hover:border-slate-600"
                          >
                            Görüntüle
                          </button>
                          <button
                            type="button"
                            disabled={downloadingId === doc.id}
                            onClick={() => onDownload(doc)}
                            className="rounded bg-indigo-600/80 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                          >
                            {downloadingId === doc.id ? "…" : "İndir"}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function ActiveSubmissionCard({
  submission,
  row,
  busy,
  downloadingId,
  onView,
  onDownload,
  onApprove,
  onRequestReject,
}: {
  submission: ConsoleCaregiverSubmission;
  row: ConsoleCaregiverApplication;
  busy: string | null;
  downloadingId: string | null;
  onView: (doc: ConsoleApplicationDocument) => void;
  onDownload: (doc: ConsoleApplicationDocument) => void;
  onApprove: () => void;
  onRequestReject: () => void;
}) {
  const inflight = busy === submission.id;
  return (
    <div className="space-y-3 rounded-lg border border-slate-700/60 bg-slate-900/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-meta text-xs font-semibold text-slate-100">
            Aktif başvuru · {formatDate(submission.submittedAt)}
          </p>
          <p className="font-mono text-[10px] text-slate-500">Submission ID: {submission.id}</p>
        </div>
        <span
          className={
            submission.status === "approved"
              ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200"
              : submission.status === "rejected"
                ? "rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-200"
                : "rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200"
          }
        >
          {SUBMISSION_STATUS_LABELS[submission.status]}
        </span>
      </div>

      {submission.rejectReason ? (
        <p className="rounded-md border border-rose-700/40 bg-rose-950/30 px-2 py-1 text-[11px] text-rose-200">
          Red nedeni: {submission.rejectReason}
        </p>
      ) : null}

      <ul className="grid gap-2 sm:grid-cols-2">
        {submission.documents.length === 0 ? (
          <li className="rounded-lg border border-slate-800/80 bg-slate-950/40 px-3 py-2 text-xs text-slate-500 sm:col-span-2">
            Bu submission için belge bulunamadı.
          </li>
        ) : null}
        {submission.documents.map((doc) => (
          <li
            key={doc.id}
            className="flex flex-col gap-2 rounded-lg border border-slate-800/80 bg-slate-950/40 px-3 py-2 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-slate-200">{docTypeLabel(doc.docType)}</p>
                <p className="truncate font-mono text-[10px] text-slate-500">{doc.fileName}</p>
              </div>
              <span
                className={
                  doc.status === "approved"
                    ? "shrink-0 text-emerald-300"
                    : doc.status === "rejected"
                      ? "shrink-0 text-rose-300"
                      : "shrink-0 text-amber-200"
                }
              >
                {doc.status}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onView(doc)}
                className="rounded-md border border-slate-700/80 px-2 py-1 text-[11px] font-medium text-slate-100 hover:border-slate-600"
              >
                Görüntüle
              </button>
              <button
                type="button"
                disabled={downloadingId === doc.id}
                onClick={() => onDownload(doc)}
                className="rounded-md bg-indigo-600/90 px-2 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
              >
                {downloadingId === doc.id ? "İndiriliyor…" : "İndir"}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {submission.status === "pending_review" || submission.status === "rejected" ? (
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            disabled={inflight}
            onClick={onApprove}
            className="rounded-lg bg-emerald-600/90 px-3 py-1.5 font-meta text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
          >
            Onayla
          </button>
          {submission.status !== "rejected" ? (
            <button
              type="button"
              disabled={inflight}
              onClick={onRequestReject}
              className="rounded-lg bg-rose-600/90 px-3 py-1.5 font-meta text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
            >
              Reddet
            </button>
          ) : null}
          <span className="sr-only">{row.userId}</span>
        </div>
      ) : null}
    </div>
  );
}
