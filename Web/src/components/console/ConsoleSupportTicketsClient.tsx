"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ConsoleSupportTicketRow } from "@/types/console";
import { useConsoleAuditStore } from "@/stores/useConsoleAuditStore";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { consoleUpdateSupportTicket } from "@/lib/console/data/support";

type StatusFilter = "all" | ConsoleSupportTicketRow["status"];

const STATUS_LABELS: Record<ConsoleSupportTicketRow["status"], string> = {
  open: "Açık",
  in_progress: "İşlemde",
  resolved: "Çözüldü",
  closed: "Kapandı",
};

const PRIORITY_LABELS: Record<ConsoleSupportTicketRow["priority"], string> = {
  low: "Düşük",
  normal: "Normal",
  high: "Yüksek",
};

function formatDate(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ConsoleSupportTicketsClient({
  rows,
  adminEmail,
  initialStatus,
}: {
  rows: ConsoleSupportTicketRow[];
  adminEmail: string;
  initialStatus: StatusFilter;
}) {
  const router = useRouter();
  const append = useConsoleAuditStore((s) => s.append);
  const [pending, startTransition] = useTransition();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialStatus);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function applyStatus(next: StatusFilter) {
    setStatusFilter(next);
    const url = new URL(window.location.href);
    if (next === "all") url.searchParams.delete("status");
    else url.searchParams.set("status", next);
    startTransition(() => router.replace(url.pathname + (url.search ? url.search : ""), { scroll: false }));
  }

  async function updateStatus(row: ConsoleSupportTicketRow, status: ConsoleSupportTicketRow["status"]) {
    setBusy(row.id);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      await consoleUpdateSupportTicket(supabase, { ticketId: row.id, status });
      append({
        adminEmail,
        action: `Destek talebi: ${STATUS_LABELS[status]}`,
        target: row.id,
        meta: row.subject,
      });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "İşlem başarısız");
    } finally {
      setBusy(null);
    }
  }

  async function updatePriority(row: ConsoleSupportTicketRow, priority: ConsoleSupportTicketRow["priority"]) {
    setBusy(row.id);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      await consoleUpdateSupportTicket(supabase, { ticketId: row.id, priority });
      append({
        adminEmail,
        action: `Destek önceliği: ${PRIORITY_LABELS[priority]}`,
        target: row.id,
        meta: row.subject,
      });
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
            ["open", "Açık"],
            ["in_progress", "İşlemde"],
            ["resolved", "Çözüldü"],
            ["closed", "Kapandı"],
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
          Bu filtre için talep yok.
        </p>
      ) : null}

      <ul className="space-y-3">
        {rows.map((t) => {
          const inflight = busy === t.id;
          return (
            <li
              key={t.id}
              className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 ring-1 ring-white/5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] text-slate-500">{t.id.slice(0, 8)}</span>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                    {STATUS_LABELS[t.status]}
                  </span>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                    {PRIORITY_LABELS[t.priority]}
                  </span>
                </div>
              </div>
              <p className="mt-2 text-sm font-semibold text-slate-100">{t.subject}</p>
              <p className="mt-1 text-xs text-slate-400">
                <Link href={`/console/kullanicilar/${t.requesterUserId}`} className="text-indigo-200 hover:text-indigo-100">
                  {t.requesterDisplayName || t.requesterEmail || "—"}
                </Link>
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-200">{t.body}</p>
              <p className="mt-2 font-mono text-[10px] text-slate-500">
                {formatDate(t.createdAt)} · Güncellenme: {formatDate(t.updatedAt)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(
                  [
                    ["in_progress", "İşleme al"],
                    ["resolved", "Çözüldü"],
                    ["closed", "Kapat"],
                    ["open", "Açık"],
                  ] as const
                ).map(([key, label]) =>
                  t.status === key ? null : (
                    <button
                      key={key}
                      type="button"
                      disabled={inflight}
                      onClick={() => updateStatus(t, key)}
                      className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-200 hover:border-indigo-400/50 disabled:opacity-60"
                    >
                      {label}
                    </button>
                  ),
                )}
                <span className="text-[10px] text-slate-600">|</span>
                {(
                  [
                    ["high", "Yüksek"],
                    ["normal", "Normal"],
                    ["low", "Düşük"],
                  ] as const
                ).map(([key, label]) =>
                  t.priority === key ? null : (
                    <button
                      key={key}
                      type="button"
                      disabled={inflight}
                      onClick={() => updatePriority(t, key)}
                      className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-amber-100 hover:border-amber-400/50 disabled:opacity-60"
                    >
                      Öncelik: {label}
                    </button>
                  ),
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
