"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import type { ConsoleUserRow } from "@/types/console";
import type { UserRole } from "@/types/onboarding";
import { ROLE_LABELS } from "@/types/onboarding";
import type { PlanType } from "@/types/plan";
import { useConsoleAuditStore } from "@/stores/useConsoleAuditStore";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  consoleSetUserPlan,
  consoleSetUserSuspension,
  consoleSoftDeleteUser,
  consoleRestoreUser,
} from "@/lib/console/data/users";
import { ConsoleUserPlanActionModal } from "@/components/console/ConsoleUserPlanActionModal";

type RoleFilter = "all" | UserRole | "multi" | "admin";
type PlanFilter = "all" | "free" | "premium";
type StateFilter = "all" | "active" | "suspended" | "deleted";

type CurrentFilters = {
  role: string;
  plan: string;
  state: string;
  q: string;
};

function roleLabels(roles: UserRole[]) {
  return roles.map((r) => ROLE_LABELS[r].title).join(", ") || "—";
}

function PlanBadge({ plan }: { plan: PlanType }) {
  const premium = plan === "premium";
  return (
    <span
      className={
        premium
          ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-400/35"
          : "rounded-full bg-slate-700/80 px-2 py-0.5 text-[11px] font-semibold text-slate-200 ring-1 ring-slate-500/50"
      }
    >
      {premium ? "Premium" : "Free"}
    </span>
  );
}

function pickRoleFilter(v: string): RoleFilter {
  if (v === "admin" || v === "multi") return v;
  if (v === "veteriner" || v === "bakici" || v === "hayvan_sahibi") return v;
  return "all";
}

function pickPlanFilter(v: string): PlanFilter {
  return v === "free" || v === "premium" ? v : "all";
}

function pickStateFilter(v: string): StateFilter {
  return v === "active" || v === "suspended" || v === "deleted" ? v : "all";
}

export function ConsoleUserManagementClient({
  rows,
  adminEmail,
  currentFilters,
}: {
  rows: ConsoleUserRow[];
  adminEmail: string;
  currentFilters: CurrentFilters;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(currentFilters.q);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>(pickRoleFilter(currentFilters.role));
  const [planFilter, setPlanFilter] = useState<PlanFilter>(pickPlanFilter(currentFilters.plan));
  const [stateFilter, setStateFilter] = useState<StateFilter>(pickStateFilter(currentFilters.state));
  const [planModal, setPlanModal] = useState<null | { mode: "grant" | "revoke"; row: ConsoleUserRow }>(null);
  const [busyRow, setBusyRow] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const appendAudit = useConsoleAuditStore((s) => s.append);

  function applyFilters(next?: Partial<{ role: RoleFilter; plan: PlanFilter; state: StateFilter; q: string }>) {
    const url = new URL(window.location.href);
    const set = (k: string, v: string) => {
      if (!v || v === "all" || v === "") url.searchParams.delete(k);
      else url.searchParams.set(k, v);
    };
    set("role", next?.role ?? roleFilter);
    set("plan", next?.plan ?? planFilter);
    set("state", next?.state ?? stateFilter);
    set("q", next?.q ?? q);
    startTransition(() => router.replace(url.pathname + (url.search ? url.search : ""), { scroll: false }));
  }

  const filtered = useMemo(() => rows, [rows]);

  async function withBusy(rowId: string, fn: () => Promise<void>, audit?: () => void) {
    setError(null);
    setBusyRow(rowId);
    try {
      await fn();
      audit?.();
      router.refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "İşlem başarısız";
      setError(msg);
    } finally {
      setBusyRow(null);
    }
  }

  async function applyPlanFromModal() {
    if (!planModal) return;
    const { mode, row } = planModal;
    const next: PlanType = mode === "grant" ? "premium" : "free";
    const supabase = createSupabaseBrowserClient();
    await withBusy(
      row.id,
      () => consoleSetUserPlan(supabase, row.id, next),
      () =>
        appendAudit({
          adminEmail,
          action: mode === "grant" ? "Üyelik: Premium atandı" : "Üyelik: Premium kaldırıldı",
          target: row.email || row.id,
          meta: `${row.fullName} · ${row.animaBuddyId}`,
        }),
    );
  }

  async function toggleSuspension(row: ConsoleUserRow) {
    const supabase = createSupabaseBrowserClient();
    const next = !row.isSuspended;
    await withBusy(
      row.id,
      () => consoleSetUserSuspension(supabase, row.id, next),
      () =>
        appendAudit({
          adminEmail,
          action: next ? "Kullanıcı askıya alındı" : "Kullanıcı askıdan çıkarıldı",
          target: row.email || row.id,
          meta: row.fullName,
        }),
    );
  }

  async function softDelete(row: ConsoleUserRow) {
    if (!confirm(`${row.fullName} hesabı pasif duruma alınacak. Onaylıyor musunuz?`)) return;
    const supabase = createSupabaseBrowserClient();
    await withBusy(
      row.id,
      () => consoleSoftDeleteUser(supabase, row.id),
      () =>
        appendAudit({
          adminEmail,
          action: "Hesap soft delete",
          target: row.email || row.id,
          meta: row.fullName,
        }),
    );
  }

  async function restore(row: ConsoleUserRow) {
    const supabase = createSupabaseBrowserClient();
    await withBusy(
      row.id,
      () => consoleRestoreUser(supabase, row.id),
      () =>
        appendAudit({
          adminEmail,
          action: "Hesap geri alındı",
          target: row.email || row.id,
          meta: row.fullName,
        }),
    );
  }

  return (
    <div className="space-y-6">
      <ConsoleUserPlanActionModal
        open={planModal !== null}
        onClose={() => setPlanModal(null)}
        mode={planModal?.mode ?? "grant"}
        row={planModal?.row ?? null}
        onConfirm={applyPlanFromModal}
      />

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <span className="w-full font-meta text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:w-auto sm:py-1.5">
            Rol
          </span>
          {(
            [
              ["all", "Tümü"],
              ["hayvan_sahibi", "Hayvan sahibi"],
              ["veteriner", "Veteriner"],
              ["bakici", "Bakıcı"],
              ["multi", "Çok rollü"],
              ["admin", "Adminler"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setRoleFilter(key);
                applyFilters({ role: key });
              }}
              className={
                roleFilter === key
                  ? "rounded-full bg-indigo-500/20 px-3 py-1.5 font-meta text-xs font-semibold text-indigo-100 ring-1 ring-indigo-400/40"
                  : "rounded-full border border-slate-700/80 px-3 py-1.5 font-meta text-xs font-medium text-slate-300 hover:border-slate-600"
              }
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="w-full font-meta text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:w-auto sm:py-1.5">
            Paket
          </span>
          {(
            [
              ["all", "Tüm paketler"],
              ["free", "Yalnızca Free"],
              ["premium", "Yalnızca Premium"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setPlanFilter(key);
                applyFilters({ plan: key });
              }}
              className={
                planFilter === key
                  ? "rounded-full bg-amber-500/15 px-3 py-1.5 font-meta text-xs font-semibold text-amber-100 ring-1 ring-amber-400/40"
                  : "rounded-full border border-slate-700/80 px-3 py-1.5 font-meta text-xs font-medium text-slate-300 hover:border-slate-600"
              }
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="w-full font-meta text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:w-auto sm:py-1.5">
            Durum
          </span>
          {(
            [
              ["all", "Tümü"],
              ["active", "Aktif"],
              ["suspended", "Askıda"],
              ["deleted", "Silinmiş"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setStateFilter(key);
                applyFilters({ state: key });
              }}
              className={
                stateFilter === key
                  ? "rounded-full bg-cyan-500/15 px-3 py-1.5 font-meta text-xs font-semibold text-cyan-100 ring-1 ring-cyan-400/35"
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
            placeholder="AnimaBuddy ID, ad veya e-posta ara…"
            className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400/70 sm:w-72"
          />
          <button
            type="submit"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-indigo-400/40"
          >
            Ara
          </button>
        </form>
      </div>

      {error ? (
        <p className="rounded-lg border border-rose-700/60 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-slate-900/35 ring-1 ring-white/5">
        <div className="max-h-[70vh] overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
            <thead className="bg-slate-950/50 font-meta text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">AnimaBuddy ID</th>
                <th className="px-4 py-3">Ad soyad</th>
                <th className="px-4 py-3">E-posta</th>
                <th className="px-4 py-3">Paket</th>
                <th className="px-4 py-3">Roller</th>
                <th className="px-4 py-3">Hesap</th>
                <th className="px-4 py-3">Doğrulama</th>
                <th className="px-4 py-3">Kayıt</th>
                <th className="px-4 py-3 text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.map((row) => {
                const busy = busyRow === row.id || pending;
                return (
                  <tr key={row.id} className="text-slate-200">
                    <td className="px-4 py-3 font-mono text-xs text-indigo-200">{row.animaBuddyId || "—"}</td>
                    <td className="px-4 py-3 font-medium text-white">{row.fullName}</td>
                    <td className="px-4 py-3 text-xs text-slate-400">{row.email || "—"}</td>
                    <td className="px-4 py-3">
                      <PlanBadge plan={row.planType} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-300">
                      {row.isPlatformAdmin ? (
                        <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-[11px] font-semibold text-indigo-100 ring-1 ring-indigo-400/30">
                          Platform admin
                        </span>
                      ) : (
                        roleLabels(row.roles)
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className={
                          row.accountState === "active"
                            ? "text-emerald-300"
                            : row.accountState === "suspended"
                              ? "text-amber-200"
                              : "text-slate-400"
                        }
                      >
                        {row.accountState === "active"
                          ? "Aktif"
                          : row.accountState === "suspended"
                            ? "Askıda"
                            : "Silme bekliyor"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">{row.verificationSummary}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                      {row.registeredAt ? row.registeredAt.slice(0, 10) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-1">
                        <Link
                          href={`/console/kullanicilar/${row.id}`}
                          className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-200 hover:border-indigo-400/50"
                        >
                          Detay
                        </Link>
                        {!row.isPlatformAdmin ? (
                          <>
                            {row.planType !== "premium" ? (
                              <button
                                type="button"
                                disabled={busy}
                                className="rounded-md border border-emerald-800/60 bg-emerald-950/30 px-2 py-1 text-[11px] text-emerald-100 hover:border-emerald-400/50 disabled:opacity-60"
                                onClick={() => setPlanModal({ mode: "grant", row })}
                              >
                                Premium yap
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                className="rounded-md border border-slate-600 px-2 py-1 text-[11px] text-slate-200 hover:border-amber-400/45 disabled:opacity-60"
                                onClick={() => setPlanModal({ mode: "revoke", row })}
                              >
                                Premium&apos;u kaldır
                              </button>
                            )}
                            {row.deletedAt ? (
                              <button
                                type="button"
                                disabled={busy}
                                className="rounded-md border border-emerald-700/60 px-2 py-1 text-[11px] text-emerald-100 hover:border-emerald-400/50 disabled:opacity-60"
                                onClick={() => restore(row)}
                              >
                                Geri al
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-amber-100 hover:border-amber-400/50 disabled:opacity-60"
                                  onClick={() => toggleSuspension(row)}
                                >
                                  {row.isSuspended ? "Askıdan al" : "Askıya al"}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  className="rounded-md border border-rose-900/50 px-2 py-1 text-[11px] text-rose-200 hover:border-rose-400/50 disabled:opacity-60"
                                  onClick={() => softDelete(row)}
                                >
                                  Sil
                                </button>
                              </>
                            )}
                          </>
                        ) : (
                          <span className="text-[10px] text-slate-600">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">Kayıt bulunamadı.</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
