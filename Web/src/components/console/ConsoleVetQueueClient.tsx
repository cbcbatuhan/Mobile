"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import type { ConsoleApplicationDocument, ConsoleVetApplication } from "@/types/console";
import { useConsoleAuditStore } from "@/stores/useConsoleAuditStore";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { consoleApproveVet, consoleRejectVet } from "@/lib/console/data/applications";
import {
  requestConsoleDocumentUrl,
  type ConsoleDocumentResolveResponse,
} from "@/lib/console/data/documents";
import { ConsoleDocumentViewerModal } from "./ConsoleDocumentViewerModal";

type StatusFilter = "all" | "pending" | "approved" | "rejected";

const STATUS_LABELS: Record<ConsoleVetApplication["status"], string> = {
  pending: "Beklemede",
  approved: "Onaylı",
  rejected: "Reddedildi",
};

const STATUS_CLASSES: Record<ConsoleVetApplication["status"], string> = {
  pending: "rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200",
  approved: "rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200",
  rejected: "rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-200",
};

const VET_DOC_LABELS: Record<string, string> = {
  diploma: "Diploma",
  clinic_license: "Klinik ruhsatı",
  identity_verification: "Kimlik doğrulama",
};

function docTypeLabel(docType: string): string {
  return VET_DOC_LABELS[docType] || docType || "Belge";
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

function formatDate(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ConsoleVetQueueClient({
  rows,
  adminEmail,
  initialStatus,
}: {
  rows: ConsoleVetApplication[];
  adminEmail: string;
  initialStatus: StatusFilter;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const append = useConsoleAuditStore((s) => s.append);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialStatus);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewerTarget, setViewerTarget] = useState<{ doc: ConsoleApplicationDocument; applicantLabel: string } | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleAudit = useCallback(
    (event: { action: string; target: string; meta?: string }) => {
      append({ adminEmail, ...event });
    },
    [append, adminEmail],
  );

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

  function applyStatus(next: StatusFilter) {
    setStatusFilter(next);
    const url = new URL(window.location.href);
    if (next === "all") url.searchParams.delete("status");
    else url.searchParams.set("status", next);
    startTransition(() => router.replace(url.pathname + (url.search ? url.search : ""), { scroll: false }));
  }

  async function approve(row: ConsoleVetApplication) {
    setBusy(row.userId);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      await consoleApproveVet(supabase, row.userId);
      append({
        adminEmail,
        action: "Veteriner başvurusu onaylandı",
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

  async function reject(row: ConsoleVetApplication) {
    setBusy(row.userId);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      await consoleRejectVet(supabase, row.userId, note);
      append({
        adminEmail,
        action: "Veteriner başvurusu reddedildi",
        target: row.email || row.userId,
        meta: note.trim() || undefined,
      });
      setActiveId(null);
      setNote("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "İşlem başarısız");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["pending", "Beklemede"],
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
        const inflight = busy === row.userId;
        return (
          <article
            key={row.userId}
            className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 ring-1 ring-white/5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-meta text-base font-semibold text-white">{row.applicantName}</h2>
                  <span className={STATUS_CLASSES[row.status]}>{STATUS_LABELS[row.status]}</span>
                </div>
                <p className="text-xs text-slate-400">{row.email}</p>
                <p className="mt-1 font-mono text-[11px] text-slate-500">
                  Güncellenme: {formatDate(row.updatedAt)} · Kayıt: {formatDate(row.registeredAt)}
                </p>
                {row.rejectReason ? (
                  <p className="mt-1 text-[11px] text-rose-200">Red nedeni: {row.rejectReason}</p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                {row.status !== "approved" ? (
                  <button
                    type="button"
                    disabled={inflight}
                    className="rounded-lg bg-emerald-600/90 px-3 py-2 font-meta text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                    onClick={() => approve(row)}
                  >
                    Onayla
                  </button>
                ) : null}
                {row.status !== "rejected" ? (
                  <button
                    type="button"
                    disabled={inflight}
                    className="rounded-lg bg-rose-600/90 px-3 py-2 font-meta text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
                    onClick={() => setActiveId(row.userId)}
                  >
                    Reddet
                  </button>
                ) : null}
              </div>
            </div>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {row.documents.length === 0 ? (
                <li className="rounded-lg border border-slate-800/80 bg-slate-950/40 px-3 py-2 text-xs text-slate-500 sm:col-span-2">
                  Henüz belge yüklenmedi.
                </li>
              ) : null}
              {row.documents.map((doc) => (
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
                      onClick={() => setViewerTarget({ doc, applicantLabel: row.applicantName })}
                      className="rounded-md border border-slate-700/80 px-2 py-1 text-[11px] font-medium text-slate-100 hover:border-slate-600"
                    >
                      Görüntüle
                    </button>
                    <button
                      type="button"
                      disabled={downloadingId === doc.id}
                      onClick={() => onDownloadDoc(doc, row.applicantName)}
                      className="rounded-md bg-indigo-600/90 px-2 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                    >
                      {downloadingId === doc.id ? "İndiriliyor…" : "İndir"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            {activeId === row.userId ? (
              <div className="mt-4 space-y-2 rounded-lg border border-rose-500/30 bg-rose-500/5 p-3">
                <label className="block text-xs font-medium text-rose-100">Red gerekçesi / not</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none focus:border-rose-400/60"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={inflight}
                    className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                    onClick={() => reject(row)}
                  >
                    Reddi kaydet
                  </button>
                  <button
                    type="button"
                    className="rounded-md border border-slate-600 px-3 py-1.5 text-xs text-slate-200"
                    onClick={() => {
                      setActiveId(null);
                      setNote("");
                    }}
                  >
                    Vazgeç
                  </button>
                </div>
              </div>
            ) : null}
          </article>
        );
      })}
      <p className="text-xs text-slate-500">
        Onaylanan veterinerlerin uygulamada <strong className="text-slate-300">Onaylı Veteriner</strong> erişimi
        açılır. Belgeler KVKK kapsamında yalnızca yetkili konsol kullanıcılarına gösterilir.
      </p>

      <ConsoleDocumentViewerModal
        target={viewerTarget}
        onClose={() => setViewerTarget(null)}
        onAudit={handleAudit}
      />
    </div>
  );
}
