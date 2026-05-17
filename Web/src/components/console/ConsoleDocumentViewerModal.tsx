"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ConsoleApplicationDocument } from "@/types/console";
import {
  isImageContentType,
  isPdfContentType,
  requestConsoleDocumentUrl,
  type ConsoleDocumentResolveResponse,
} from "@/lib/console/data/documents";

type Target = { doc: ConsoleApplicationDocument; applicantLabel: string };

type Props = {
  target: Target | null;
  onClose: () => void;
  onAudit?: (event: { action: string; target: string; meta?: string }) => void;
};

type ViewState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: ConsoleDocumentResolveResponse };

function describeDocType(docType: string): string {
  switch (docType) {
    case "diploma":
      return "Diploma";
    case "clinic_license":
      return "Klinik ruhsatı";
    case "identity_verification":
      return "Kimlik doğrulama";
    case "caregiver_certificate":
      return "Bakıcı sertifikası";
    default:
      return docType || "Belge";
  }
}

async function triggerDownload(url: string, fileName: string) {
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
    // Fallback: aynı sekmede aç; tarayıcı download yönlendirmesini halleder.
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export function ConsoleDocumentViewerModal({ target, onClose, onAudit }: Props) {
  const [state, setState] = useState<ViewState>({ kind: "loading" });
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    setState({ kind: "loading" });
    requestConsoleDocumentUrl(target.doc.scope, target.doc.id, "view")
      .then((data) => {
        if (cancelled) return;
        setState({ kind: "ready", data });
        onAudit?.({
          action: "Belge görüntülendi",
          target: target.applicantLabel,
          meta: `${describeDocType(data.docType)} · ${data.fileName}`,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : typeof err === "string" ? err : "Belge açılamadı";
        setState({ kind: "error", message });
      });
    return () => {
      cancelled = true;
    };
    // onAudit kasıtlı olarak dependency dışında: yeni belge her açıldığında refetch tek tetikleyicidir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.doc.id, target?.doc.scope]);

  useEffect(() => {
    if (!target) return;
    function onKey(ev: KeyboardEvent) {
      if (ev.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [target, onClose]);

  if (!target || typeof document === "undefined") return null;

  async function onDownload() {
    if (!target) return;
    setDownloading(true);
    try {
      const data = await requestConsoleDocumentUrl(target.doc.scope, target.doc.id, "download");
      await triggerDownload(data.url, data.fileName);
      onAudit?.({
        action: "Belge indirildi",
        target: target.applicantLabel,
        meta: `${describeDocType(data.docType)} · ${data.fileName}`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "İndirme başarısız";
      setState({ kind: "error", message });
    } finally {
      setDownloading(false);
    }
  }

  const titleType = describeDocType(target.doc.docType);

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-6" role="presentation">
      <button
        type="button"
        aria-label="Belgeyi kapat"
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-[121] flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 text-slate-100 shadow-2xl ring-1 ring-white/5"
      >
        <header className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 bg-slate-900/60 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 className="truncate font-meta text-sm font-semibold text-white sm:text-base">
              {titleType} — {target.applicantLabel}
            </h2>
            {state.kind === "ready" ? (
              <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">{state.data.fileName}</p>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onDownload}
              disabled={downloading || state.kind === "loading"}
              className="rounded-lg bg-indigo-600/90 px-3 py-1.5 font-meta text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {downloading ? "Hazırlanıyor…" : "İndir"}
            </button>
            {state.kind === "ready" ? (
              <a
                href={state.data.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-slate-700/80 px-3 py-1.5 font-meta text-xs font-semibold text-slate-100 hover:border-slate-600"
              >
                Yeni sekmede aç
              </a>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700/80 px-3 py-1.5 font-meta text-xs font-semibold text-slate-200 hover:border-slate-600"
            >
              Kapat
            </button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col items-center justify-center bg-slate-900/40">
          {state.kind === "loading" ? (
            <p className="text-sm text-slate-400">Belge hazırlanıyor…</p>
          ) : null}

          {state.kind === "error" ? (
            <div className="mx-6 max-w-md rounded-xl border border-rose-700/60 bg-rose-950/40 p-4 text-center text-sm text-rose-100">
              <p className="font-meta font-semibold">Belge açılamadı</p>
              <p className="mt-2 text-xs text-rose-200/90">
                Sunucu hatası: <span className="font-mono">{state.message}</span>
              </p>
              <p className="mt-2 text-[11px] text-rose-200/70">
                Lütfen oturumunuzu kontrol edin ve tekrar deneyin. Sorun sürerse belge ekibinizden destek
                isteyin.
              </p>
            </div>
          ) : null}

          {state.kind === "ready" ? (
            isPdfContentType(state.data.contentType) ? (
              <iframe
                title={`${titleType} — ${state.data.fileName}`}
                src={state.data.url}
                className="h-full w-full bg-white"
              />
            ) : isImageContentType(state.data.contentType) ? (
              <div className="flex h-full w-full items-center justify-center overflow-auto bg-slate-950 p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={state.data.url}
                  alt={`${titleType} — ${state.data.fileName}`}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            ) : (
              <div className="mx-6 max-w-md rounded-xl border border-slate-700/80 bg-slate-950/60 p-5 text-center text-sm text-slate-200">
                <p className="font-meta font-semibold text-white">Önizleme desteklenmiyor</p>
                <p className="mt-2 text-xs text-slate-400">
                  Bu dosya türü ({state.data.contentType || "bilinmiyor"}) için tarayıcı içi önizleme
                  yok. Belgeyi cihazınıza indirip yerel görüntüleyici ile açabilirsiniz.
                </p>
                <button
                  type="button"
                  onClick={onDownload}
                  className="mt-4 rounded-lg bg-indigo-600/90 px-3 py-1.5 font-meta text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Belgeyi indir
                </button>
              </div>
            )
          ) : null}
        </div>

        <footer className="shrink-0 border-t border-slate-800/80 bg-slate-900/60 px-4 py-2 text-[11px] text-slate-500 sm:px-5">
          Bu bağlantı 5 dakika geçerlidir ve yalnızca yetkili admin oturumu ile çalışır. Görüntüleme
          ve indirme işlemleri <span className="text-slate-300">admin_audit_logs</span> tablosuna
          kaydedilir.
        </footer>
      </div>
    </div>,
    document.body,
  );
}
