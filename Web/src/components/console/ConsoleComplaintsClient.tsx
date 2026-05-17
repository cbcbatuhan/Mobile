"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ConsoleComplaintRow } from "@/types/console";
import { useConsoleAuditStore } from "@/stores/useConsoleAuditStore";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { consoleUpdateComplaint } from "@/lib/console/data/support";

type StatusFilter = "all" | ConsoleComplaintRow["status"];

const STATUS_LABELS: Record<ConsoleComplaintRow["status"], string> = {
  pending: "Beklemede",
  reviewing: "İncelemede",
  resolved: "Çözüldü",
  dismissed: "Reddedildi",
};

function formatDate(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ConsoleComplaintsClient({
  rows,
  adminEmail,
  initialStatus,
  variant = "all",
}: {
  rows: ConsoleComplaintRow[];
  adminEmail: string;
  initialStatus: StatusFilter;
  variant?: "all" | "message";
}) {
  const router = useRouter();
  const append = useConsoleAuditStore((s) => s.append);
  const [pending, startTransition] = useTransition();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialStatus);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [note, setNote] = useState("");

  function applyStatus(next: StatusFilter) {
    setStatusFilter(next);
    const url = new URL(window.location.href);
    if (next === "all") url.searchParams.delete("status");
    else url.searchParams.set("status", next);
    startTransition(() => router.replace(url.pathname + (url.search ? url.search : ""), { scroll: false }));
  }

  async function update(
    row: ConsoleComplaintRow,
    status: ConsoleComplaintRow["status"],
    resolutionNote?: string,
  ) {
    setBusy(row.id);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      await consoleUpdateComplaint(supabase, {
        complaintId: row.id,
        status,
        resolutionNote,
      });
      append({
        adminEmail,
        action: `Şikayet: ${STATUS_LABELS[status]}`,
        target: row.id,
        meta: resolutionNote,
      });
      setNoteFor(null);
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
            ["reviewing", "İncelemede"],
            ["resolved", "Çözüldü"],
            ["dismissed", "Reddedildi"],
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
          Bu filtre için kayıt yok.
        </p>
      ) : null}

      <ul className="space-y-3">
        {rows.map((c) => {
          const inflight = busy === c.id;
          return (
            <li
              key={c.id}
              className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 ring-1 ring-white/5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] text-slate-500">{c.id.slice(0, 8)}</span>
                <div className="flex gap-1">
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                    {STATUS_LABELS[c.status]}
                  </span>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                    {c.context}
                  </span>
                </div>
              </div>
              <p className="mt-2 text-sm font-semibold text-slate-100">{c.subject}</p>
              <p className="mt-1 text-xs text-slate-400">
                Şikayet eden:{" "}
                <Link
                  href={`/console/kullanicilar/${c.complainantUserId}`}
                  className="text-indigo-200 hover:text-indigo-100"
                >
                  {c.complainantDisplayName || c.complainantEmail || "—"}
                </Link>
                {c.accusedUserId ? (
                  <>
                    {" · Hedef: "}
                    <Link
                      href={`/console/kullanicilar/${c.accusedUserId}`}
                      className="text-indigo-200 hover:text-indigo-100"
                    >
                      {c.accusedDisplayName || c.accusedEmail || "—"}
                    </Link>
                  </>
                ) : null}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-200">{c.body}</p>
              {variant === "message" && (c.relatedThreadId || c.relatedMessageId) ? (
                <p className="mt-2 font-mono text-[11px] text-amber-200">
                  Thread: {c.relatedThreadId ?? "—"} · Mesaj: {c.relatedMessageId ?? "—"}
                </p>
              ) : null}
              {c.resolutionNote ? (
                <p className="mt-2 rounded-lg border border-slate-700 p-2 text-xs text-slate-300">
                  Çözüm notu: {c.resolutionNote}
                </p>
              ) : null}
              <p className="mt-1 font-mono text-[10px] text-slate-500">{formatDate(c.createdAt)}</p>

              <div className="mt-3 flex flex-wrap gap-2">
                {(
                  [
                    ["reviewing", "İncelemeye al"],
                    ["resolved", "Çözüldü"],
                    ["dismissed", "Reddet"],
                    ["pending", "Bekleyene al"],
                  ] as const
                ).map(([key, label]) =>
                  c.status === key ? null : (
                    <button
                      key={key}
                      type="button"
                      disabled={inflight}
                      onClick={() => {
                        if (key === "resolved" || key === "dismissed") {
                          setNoteFor(c.id);
                          setNote("");
                        } else {
                          update(c, key);
                        }
                      }}
                      className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-200 hover:border-indigo-400/50 disabled:opacity-60"
                    >
                      {label}
                    </button>
                  ),
                )}
              </div>
              {noteFor === c.id ? (
                <div className="mt-3 space-y-2 rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-3">
                  <label className="block text-xs font-medium text-cyan-100">Çözüm notu (opsiyonel)</label>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={2}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400/60"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={inflight}
                      onClick={() => update(c, "resolved", note || undefined)}
                      className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      Çözüldü olarak kaydet
                    </button>
                    <button
                      type="button"
                      disabled={inflight}
                      onClick={() => update(c, "dismissed", note || undefined)}
                      className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      Reddet olarak kaydet
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNoteFor(null);
                        setNote("");
                      }}
                      className="rounded-md border border-slate-600 px-3 py-1.5 text-xs text-slate-200"
                    >
                      Vazgeç
                    </button>
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
