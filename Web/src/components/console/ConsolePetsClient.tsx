"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition } from "react";
import type { ConsolePetRow, ConsolePetVaccinationDetail } from "@/types/console";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { fetchConsolePetVaccinations } from "@/lib/console/data/pets";

function formatDate(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("tr-TR", { dateStyle: "short" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ConsolePetsClient({
  rows,
  total,
  initialSearch,
}: {
  rows: ConsolePetRow[];
  total: number;
  initialSearch: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(initialSearch);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [history, setHistory] = useState<Record<string, ConsolePetVaccinationDetail[]>>({});
  const [loadingPetId, setLoadingPetId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function applySearch() {
    const url = new URL(window.location.href);
    if (q.trim()) url.searchParams.set("q", q.trim());
    else url.searchParams.delete("q");
    startTransition(() => router.replace(url.pathname + (url.search ? url.search : ""), { scroll: false }));
  }

  async function toggle(petId: string) {
    if (expanded === petId) {
      setExpanded(null);
      return;
    }
    setExpanded(petId);
    if (history[petId]) return;
    setLoadingPetId(petId);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const data = await fetchConsolePetVaccinations(supabase, petId);
      setHistory((prev) => ({ ...prev, [petId]: data }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Aşı geçmişi yüklenemedi");
    } finally {
      setLoadingPetId(null);
    }
  }

  return (
    <div className="space-y-4">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          applySearch();
        }}
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Hayvan veya sahip ara…"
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
              <th className="px-4 py-3">Hayvan</th>
              <th className="px-4 py-3">Tür / cins</th>
              <th className="px-4 py-3">Sahip</th>
              <th className="px-4 py-3">Aşı</th>
              <th className="px-4 py-3">Son aşı</th>
              <th className="px-4 py-3">Kayıt</th>
              <th className="px-4 py-3 text-right">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {rows.map((row) => (
              <Fragment key={row.id}>
                <tr className="text-slate-200">
                  <td className="px-4 py-3 font-medium text-white">{row.name}</td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {row.species || "—"} · {row.breed || "—"}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <Link
                      href={`/console/kullanicilar/${row.ownerUserId}`}
                      className="text-indigo-200 hover:text-indigo-100"
                    >
                      {row.ownerDisplayName || row.ownerEmail || "—"}
                    </Link>
                    <p className="font-mono text-[10px] text-slate-500">{row.ownerAnimaBuddyId}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-300">{row.vaccinationCount}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                    {formatDate(row.lastVaccinationDate)}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{formatDate(row.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggle(row.id)}
                      className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-200 hover:border-indigo-400/50"
                    >
                      {expanded === row.id ? "Kapat" : "Aşı geçmişi"}
                    </button>
                  </td>
                </tr>
                {expanded === row.id ? (
                  <tr className="bg-slate-950/40">
                    <td colSpan={7} className="px-4 py-3">
                      {loadingPetId === row.id ? (
                        <p className="text-xs text-slate-500">Yükleniyor…</p>
                      ) : history[row.id]?.length ? (
                        <ul className="space-y-2 text-xs">
                          {history[row.id].map((v) => (
                            <li
                              key={v.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-800/70 bg-slate-900/60 px-3 py-2"
                            >
                              <div>
                                <p className="text-sm font-medium text-slate-100">{v.vaccineName}</p>
                                <p className="text-[11px] text-slate-400">
                                  {v.vaccineType || "—"} · {v.doseInfo || "doz —"}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="font-mono text-[11px] text-slate-300">
                                  {formatDate(v.applicationDate)}
                                </p>
                                <span
                                  className={
                                    v.recordKind === "completed"
                                      ? "text-[10px] font-semibold text-emerald-300"
                                      : "text-[10px] font-semibold text-amber-200"
                                  }
                                >
                                  {v.recordKind === "completed" ? "Tamamlandı" : "Planlandı"}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-slate-500">Aşı kaydı yok.</p>
                      )}
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-slate-500">Hayvan bulunamadı.</p>
        ) : null}
      </div>
    </div>
  );
}
