"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ConsoleUserDetail } from "@/types/console";
import type { PlanType } from "@/types/plan";
import { ROLE_LABELS } from "@/types/onboarding";
import { useConsoleAuditStore } from "@/stores/useConsoleAuditStore";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  consoleRestoreUser,
  consoleSetUserPlan,
  consoleSetUserSuspension,
  consoleSoftDeleteUser,
} from "@/lib/console/data/users";
import { Button } from "@/components/ui/Button";
import { ConsoleUserPlanActionModal } from "@/components/console/ConsoleUserPlanActionModal";

function PlanBadge({ plan }: { plan: PlanType }) {
  const premium = plan === "premium";
  return (
    <span
      className={
        premium
          ? "rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/35"
          : "rounded-full bg-slate-700/80 px-3 py-1 text-xs font-semibold text-slate-200 ring-1 ring-slate-500/50"
      }
    >
      {premium ? "Premium" : "Free"}
    </span>
  );
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ConsoleUserDetailClient({
  detail,
  adminEmail,
}: {
  detail: ConsoleUserDetail;
  adminEmail: string;
}) {
  const router = useRouter();
  const row = detail.row;
  const appendAudit = useConsoleAuditStore((s) => s.append);
  const [modal, setModal] = useState<null | { mode: "grant" | "revoke" }>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canManage = !row.isPlatformAdmin;

  async function doMutation(fn: () => Promise<void>, audit: () => void) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      audit();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "İşlem başarısız");
    } finally {
      setBusy(false);
    }
  }

  async function commitPlan(mode: "grant" | "revoke") {
    const next: PlanType = mode === "grant" ? "premium" : "free";
    const supabase = createSupabaseBrowserClient();
    await doMutation(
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

  async function toggleSuspension() {
    const supabase = createSupabaseBrowserClient();
    const next = !row.isSuspended;
    await doMutation(
      () => consoleSetUserSuspension(supabase, row.id, next),
      () =>
        appendAudit({
          adminEmail,
          action: next ? "Kullanıcı askıya alındı" : "Askıdan çıkarıldı",
          target: row.email || row.id,
          meta: row.fullName,
        }),
    );
  }

  async function softDelete() {
    if (!confirm(`${row.fullName} hesabı soft delete edilecek.`)) return;
    const supabase = createSupabaseBrowserClient();
    await doMutation(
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

  async function restore() {
    const supabase = createSupabaseBrowserClient();
    await doMutation(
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
        open={modal !== null}
        onClose={() => setModal(null)}
        mode={modal?.mode ?? "grant"}
        row={modal ? row : null}
        onConfirm={() => {
          if (modal) commitPlan(modal.mode);
        }}
      />

      <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-5 text-sm text-slate-300 ring-1 ring-white/5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <p className="font-mono text-xs text-indigo-200">{row.animaBuddyId || "—"}</p>
            <p className="text-xs text-slate-500">{row.email || "—"}</p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Paket</span>
              <PlanBadge plan={row.planType} />
              <span
                className={
                  row.accountState === "active"
                    ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200"
                    : row.accountState === "suspended"
                      ? "rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200"
                      : "rounded-full bg-slate-700/60 px-2 py-0.5 text-[11px] font-semibold text-slate-200"
                }
              >
                {row.accountState === "active"
                  ? "Aktif"
                  : row.accountState === "suspended"
                    ? "Askıda"
                    : "Silme bekliyor"}
              </span>
            </div>
          </div>
          {canManage ? (
            <div className="flex flex-wrap gap-2">
              {row.planType !== "premium" ? (
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  disabled={busy}
                  onClick={() => setModal({ mode: "grant" })}
                >
                  Premium yap
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  disabled={busy}
                  onClick={() => setModal({ mode: "revoke" })}
                >
                  Premium&apos;u kaldır
                </Button>
              )}
              {row.deletedAt ? (
                <Button type="button" variant="outline" size="md" disabled={busy} onClick={restore}>
                  Geri al
                </Button>
              ) : (
                <>
                  <Button type="button" variant="outline" size="md" disabled={busy} onClick={toggleSuspension}>
                    {row.isSuspended ? "Askıdan al" : "Askıya al"}
                  </Button>
                  <Button type="button" variant="ghost" size="md" disabled={busy} onClick={softDelete}>
                    Sil
                  </Button>
                </>
              )}
            </div>
          ) : null}
        </div>

        {error ? (
          <p className="mt-4 rounded-lg border border-rose-700/60 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        ) : null}

        <dl className="mt-6 grid gap-3 border-t border-slate-800/80 pt-6 text-xs sm:grid-cols-2">
          <div>
            <dt className="font-semibold text-slate-500">Roller</dt>
            <dd className="mt-1 text-slate-200">
              {row.isPlatformAdmin
                ? "Platform admin"
                : row.roles.map((r) => ROLE_LABELS[r].title).join(", ") || "—"}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Hesap durumu</dt>
            <dd className="mt-1 text-slate-200">
              {row.accountFrozen ? "Kullanıcı tarafından donduruldu · " : ""}
              {row.deletedAt
                ? `Soft delete (${formatDate(row.deletedAt)})`
                : row.isSuspended
                  ? "Askıda"
                  : "Aktif"}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Doğrulama</dt>
            <dd className="mt-1 text-slate-200">{row.verificationSummary}</dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Kayıt</dt>
            <dd className="mt-1 text-slate-200">{formatDate(row.registeredAt)}</dd>
          </div>
        </dl>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-800/80 bg-slate-900/35 p-4 ring-1 ring-white/5">
          <h2 className="font-meta text-sm font-semibold text-white">Hayvanlar ({detail.petsCount})</h2>
          {detail.pets.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">Kayıtlı hayvan yok.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {detail.pets.map((pet) => (
                <li key={pet.id} className="rounded-lg border border-slate-800/60 bg-slate-950/40 px-3 py-2">
                  <p className="text-sm font-medium text-slate-100">{pet.name}</p>
                  <p className="text-[11px] text-slate-400">
                    {pet.species || "—"} · {pet.breed || "—"} · Kayıt: {formatDate(pet.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-800/80 bg-slate-900/35 p-4 ring-1 ring-white/5">
          <h2 className="font-meta text-sm font-semibold text-white">Doğrulama özeti</h2>
          <ul className="mt-3 space-y-2 text-xs text-slate-300">
            <li>
              Veteriner durumu: <span className="text-slate-100">{detail.vetAccessStatus ?? "—"}</span> · Belge:{" "}
              {detail.vetDocsCount}
            </li>
            <li>
              Bakıcı durumu: <span className="text-slate-100">{detail.caregiverVerificationStatus ?? "—"}</span> · Belge:{" "}
              {detail.caregiverDocsCount}
            </li>
          </ul>
        </section>
      </div>

      <section className="rounded-xl border border-slate-800/80 bg-slate-900/35 p-4 ring-1 ring-white/5">
        <h2 className="font-meta text-sm font-semibold text-white">Son denetim kayıtları</h2>
        {detail.recentAudit.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">Bu kullanıcıyı etkileyen kayıt yok.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-xs">
            {detail.recentAudit.map((row) => (
              <li key={row.id} className="rounded-lg border border-slate-800/60 bg-slate-950/40 px-3 py-2">
                <p className="font-mono text-[10px] text-slate-500">{formatDate(row.at)}</p>
                <p className="mt-1 text-slate-100">{row.action}</p>
                <p className="text-[11px] text-slate-400">{row.adminEmail ?? "—"}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
