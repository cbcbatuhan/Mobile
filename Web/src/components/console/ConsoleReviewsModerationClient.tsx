"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ConsoleReviewRow } from "@/types/console";
import { useConsoleAuditStore } from "@/stores/useConsoleAuditStore";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { consoleDeleteReview, consoleSetReviewVisibility } from "@/lib/console/data/reviews";

type ReviewFilter = "all" | "flagged" | "published" | "pending_review" | "hidden";

const STATUS_CLASSES: Record<ConsoleReviewRow["moderationStatus"], string> = {
  published: "text-emerald-300",
  pending_review: "text-amber-200",
  hidden: "text-rose-300",
};

function formatDate(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ConsoleReviewsModerationClient({
  rows,
  adminEmail,
  initialStatus,
}: {
  rows: ConsoleReviewRow[];
  adminEmail: string;
  initialStatus: ReviewFilter;
}) {
  const router = useRouter();
  const append = useConsoleAuditStore((s) => s.append);
  const [pending, startTransition] = useTransition();
  const [statusFilter, setStatusFilter] = useState<ReviewFilter>(initialStatus);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeReason, setActiveReason] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  function applyStatus(next: ReviewFilter) {
    setStatusFilter(next);
    const url = new URL(window.location.href);
    if (next === "flagged") url.searchParams.delete("status");
    else url.searchParams.set("status", next);
    startTransition(() => router.replace(url.pathname + (url.search ? url.search : ""), { scroll: false }));
  }

  async function setVisibility(
    row: ConsoleReviewRow,
    status: ConsoleReviewRow["moderationStatus"],
    note?: string,
  ) {
    setBusy(row.id);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      await consoleSetReviewVisibility(supabase, row.id, status, note);
      append({
        adminEmail,
        action:
          status === "hidden"
            ? "Yorum gizlendi"
            : status === "published"
              ? "Yorum yayınlandı"
              : "Yorum incelemeye alındı",
        target: row.id,
        meta: note,
      });
      setActiveReason(null);
      setReason("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "İşlem başarısız");
    } finally {
      setBusy(null);
    }
  }

  async function removeReview(row: ConsoleReviewRow) {
    if (!confirm("Bu yorum kalıcı olarak silinecek.")) return;
    setBusy(row.id);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      await consoleDeleteReview(supabase, row.id);
      append({
        adminEmail,
        action: "Yorum silindi",
        target: row.id,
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
            ["flagged", "Bayraklı"],
            ["pending_review", "İncelemede"],
            ["hidden", "Gizli"],
            ["published", "Yayında"],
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
          Bu filtre için yorum yok.
        </p>
      ) : null}

      {rows.map((row) => {
        const inflight = busy === row.id;
        return (
          <article
            key={row.id}
            className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 ring-1 ring-white/5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                  {row.rating} / 5
                </span>
                <span className={`text-[11px] font-semibold ${STATUS_CLASSES[row.moderationStatus]}`}>
                  {row.moderationStatus}
                </span>
                {row.openComplaints > 0 ? (
                  <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                    {row.openComplaints} açık şikayet
                  </span>
                ) : null}
              </div>
              <span className="font-mono text-[10px] text-slate-500">{formatDate(row.submittedAt)}</span>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Yorumu yapan:{" "}
              <Link href={`/console/kullanicilar/${row.reviewerUserId}`} className="text-indigo-200 hover:text-indigo-100">
                {row.reviewerDisplayName || row.reviewerEmail || "—"}
              </Link>{" "}
              · Hedef:{" "}
              <Link href={`/console/kullanicilar/${row.targetUserId}`} className="text-indigo-200 hover:text-indigo-100">
                {row.targetDisplayName || row.targetEmail || "—"}
              </Link>
            </p>
            <p className="mt-2 text-sm text-slate-200">&ldquo;{row.comment}&rdquo;</p>
            {row.hiddenAt ? (
              <p className="mt-2 text-[11px] text-rose-200">
                Gizlendi: {formatDate(row.hiddenAt)}
                {row.hiddenReason ? ` · ${row.hiddenReason}` : ""}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-2">
              {row.moderationStatus !== "published" ? (
                <button
                  type="button"
                  disabled={inflight}
                  className="rounded-md border border-emerald-700/60 px-3 py-1.5 text-xs text-emerald-100 hover:border-emerald-400/50 disabled:opacity-60"
                  onClick={() => setVisibility(row, "published")}
                >
                  Yayınla
                </button>
              ) : null}
              {row.moderationStatus !== "hidden" ? (
                <button
                  type="button"
                  disabled={inflight}
                  className="rounded-md border border-amber-700/60 px-3 py-1.5 text-xs text-amber-100 hover:border-amber-400/50 disabled:opacity-60"
                  onClick={() => setActiveReason(row.id)}
                >
                  Gizle
                </button>
              ) : null}
              <button
                type="button"
                disabled={inflight}
                className="rounded-md border border-rose-900/60 px-3 py-1.5 text-xs text-rose-200 hover:border-rose-400/50 disabled:opacity-60"
                onClick={() => removeReview(row)}
              >
                Sil
              </button>
            </div>
            {activeReason === row.id ? (
              <div className="mt-3 space-y-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
                <label className="block text-xs font-medium text-amber-100">Gizleme nedeni (opsiyonel)</label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none focus:border-amber-400/60"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={inflight}
                    className="rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 disabled:opacity-60"
                    onClick={() => setVisibility(row, "hidden", reason || undefined)}
                  >
                    Gizlemeyi kaydet
                  </button>
                  <button
                    type="button"
                    className="rounded-md border border-slate-600 px-3 py-1.5 text-xs text-slate-200"
                    onClick={() => {
                      setActiveReason(null);
                      setReason("");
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
    </div>
  );
}
