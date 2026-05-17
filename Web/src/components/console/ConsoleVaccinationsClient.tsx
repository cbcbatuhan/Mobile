"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ConsoleVaccinationRow } from "@/types/console";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { consoleSetVaccinationStatus } from "@/lib/console/data/vaccinations";
import { useConsoleAuditStore } from "@/stores/useConsoleAuditStore";

type KindFilter = "all" | "completed" | "scheduled" | "overdue";

function formatDate(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function badgeFor(status: ConsoleVaccinationRow["effectiveStatus"]): {
  className: string;
  label: string;
} {
  if (status === "completed") {
    return {
      className:
        "rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-400/35",
      label: "Tamamlandı",
    };
  }
  if (status === "overdue") {
    return {
      className:
        "rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-200 ring-1 ring-rose-400/35",
      label: "Gecikmiş",
    };
  }
  return {
    className:
      "rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-400/35",
    label: "Planlandı",
  };
}

export function ConsoleVaccinationsClient({
  rows,
  total,
  initialKind,
  initialSearch,
  adminEmail,
}: {
  rows: ConsoleVaccinationRow[];
  total: number;
  initialKind: KindFilter;
  initialSearch: string;
  adminEmail: string;
}) {
  const router = useRouter();
  const appendAudit = useConsoleAuditStore((s) => s.append);
  const [pending, startTransition] = useTransition();
  const [kind, setKind] = useState<KindFilter>(initialKind);
  const [q, setQ] = useState(initialSearch);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function applyFilters(next: Partial<{ kind: KindFilter; q: string }>) {
    const url = new URL(window.location.href);
    const k = next.kind ?? kind;
    const s = next.q ?? q;
    if (k === "all") url.searchParams.delete("kind");
    else url.searchParams.set("kind", k);
    if (s.trim()) url.searchParams.set("q", s.trim());
    else url.searchParams.delete("q");
    startTransition(() => router.replace(url.pathname + (url.search ? url.search : ""), { scroll: false }));
  }

  async function setStatus(row: ConsoleVaccinationRow, target: "completed" | "scheduled") {
    setBusy(row.id);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      await consoleSetVaccinationStatus(supabase, row.id, target);
      appendAudit({
        adminEmail,
        action: target === "completed" ? "Aşı tamamlandı olarak işaretlendi" : "Aşı planlandı olarak işaretlendi",
        target: row.vaccineName,
        meta: `${row.petName ?? "—"} · ${row.ownerEmail ?? "—"}`,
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
            ["all", "Tümü"],
            ["scheduled", "Planlanan"],
            ["completed", "Tamamlanan"],
            ["overdue", "Geciken"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setKind(key);
              applyFilters({ kind: key });
            }}
            className={
              kind === key
                ? "rounded-full bg-indigo-500/20 px-3 py-1.5 font-meta text-xs font-semibold text-indigo-100 ring-1 ring-indigo-400/40"
                : "rounded-full border border-slate-700/80 px-3 py-1.5 font-meta text-xs font-medium text-slate-300 hover:border-slate-600"
            }
          >
            {label}
          </button>
        ))}
      </div>

      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          applyFilters({ q });
        }}
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Aşı adı, hayvan veya sahip…"
          className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400/70 sm:w-72"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-indigo-400/40 disabled:opacity-60"
        >
          Ara
        </button>
        <span className="self-center font-mono text-[11px] text-slate-500">Toplam: {total}</span>
      </form>

      {error ? (
        <p className="rounded-lg border border-rose-700/60 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-slate-900/35 ring-1 ring-white/5">
        <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
          <thead className="bg-slate-950/50 font-meta text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Aşı</th>
              <th className="px-4 py-3">Hayvan / sahip</th>
              <th className="px-4 py-3">Tarih</th>
              <th className="px-4 py-3">Sonraki</th>
              <th className="px-4 py-3">Durum</th>
              <th className="px-4 py-3 text-right">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {rows.map((row) => {
              const badge = badgeFor(row.effectiveStatus);
              const inflight = busy === row.id;
              return (
                <tr key={row.id} className="text-slate-200">
                  <td className="px-4 py-3">
                    <p className="font-medium text-white">{row.vaccineName}</p>
                    <p className="text-[11px] text-slate-400">{row.vaccineType || "—"} · {row.doseInfo || "doz —"}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="text-slate-200">{row.petName ?? "Manuel hasta"}</p>
                    {row.ownerUserId ? (
                      <Link href={`/console/kullanicilar/${row.ownerUserId}`} className="text-indigo-200 hover:text-indigo-100">
                        {row.ownerDisplayName || row.ownerEmail || "—"}
                      </Link>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-400">{formatDate(row.applicationDate)}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-400">{formatDate(row.nextDueDate)}</td>
                  <td className="px-4 py-3">
                    <span className={badge.className}>{badge.label}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex flex-wrap justify-end gap-1">
                      {row.recordKind === "scheduled" ? (
                        <button
                          type="button"
                          disabled={inflight}
                          onClick={() => setStatus(row, "completed")}
                          className="rounded-md border border-emerald-800/60 bg-emerald-950/30 px-2 py-1 text-[11px] text-emerald-100 hover:border-emerald-400/50 disabled:opacity-60"
                        >
                          Tamamlandı yap
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={inflight}
                          onClick={() => setStatus(row, "scheduled")}
                          className="rounded-md border border-amber-800/50 px-2 py-1 text-[11px] text-amber-100 hover:border-amber-400/50 disabled:opacity-60"
                        >
                          Planlandıya çek
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 ? <p className="px-4 py-6 text-center text-sm text-slate-500">Kayıt yok.</p> : null}
      </div>
    </div>
  );
}
