"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useOwnerPanelStore } from "@/stores/useOwnerPanelStore";
import { useUserSessionStore } from "@/stores/useUserSessionStore";
import { getEffectivePlanType } from "@/lib/plan-gating";
import { formatDateTr } from "@/lib/format-tr";
import { VeterinarianCardLogo } from "@/components/owner-panel/veterinarian-owner-card-parts";

type LinkedVeterinarianPanelProps = {
  onViewVetProfile?: (vetId: string) => void;
};

export function LinkedVeterinarianPanel({ onViewVetProfile }: LinkedVeterinarianPanelProps = {}) {
  const planType = useUserSessionStore((s) => s.planType);
  const isPremium = useMemo(() => getEffectivePlanType({ planType }) === "premium", [planType]);
  const linkedVets = useOwnerPanelStore((s) => s.linkedVeterinarians);
  const removeLinkedVeterinarian = useOwnerPanelStore((s) => s.removeLinkedVeterinarian);
  const lastVisits = useOwnerPanelStore((s) => s.lastVetVisits);
  const isLoggedIn = useUserSessionStore((s) => s.isLoggedIn);
  const [unlinkErr, setUnlinkErr] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoggedIn) return;
    void useOwnerPanelStore.getState().loadOwnerVetConnections();
  }, [isLoggedIn]);

  if (linkedVets.length === 0) {
    return (
      <Card className="border-dashed border-primary/35 bg-gradient-to-br from-muted via-white to-accent/[0.18] p-6 text-center shadow-md shadow-primary/20">
        <p className="font-meta text-base font-bold text-slate-900">Bağlı veteriner yok</p>
        <p className="mt-2 font-sans text-sm text-slate-600">
          {isPremium ? (
            <>
              <Link href="/panel/hayvan-sahibi/veterinerler" className="font-semibold text-primary underline-offset-2 hover:underline">
                Veterinerler
              </Link>{" "}
              sekmesinden bağlantı isteği gönderebilir; hekim onayladıktan sonra klinik bu listede görünür.
            </>
          ) : (
            <>
              Free pakette veteriner bağlantısı kurulamaz. Yakın klinikleri{" "}
              <Link href="/panel/hayvan-sahibi/veterinerler" className="font-semibold text-primary underline-offset-2 hover:underline">
                Veterinerler
              </Link>{" "}
              listesinde görebilirsiniz; bağlantı ve randevu hattı için{" "}
              <Link href="/panel/hayvan-sahibi/ayarlar#paket" className="font-semibold text-primary underline-offset-2 hover:underline">
                Premium
              </Link>
              ’a geçin.
            </>
          )}
        </p>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden rounded-3xl border border-slate-200/70 bg-gradient-to-br from-white via-primary/[0.06] to-accent/[0.12] p-6 shadow-lg shadow-slate-900/[0.06] sm:p-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-meta text-xs font-semibold uppercase tracking-wide text-primary">
            Bağlı veterinerleriniz
          </p>
          <h3 className="mt-2 font-meta text-xl font-bold text-slate-900 sm:text-2xl">
            {linkedVets.length === 1 ? linkedVets[0].name : `${linkedVets.length} klinik`}
          </h3>
          <p className="mt-1 font-sans text-sm text-slate-600">
            Aşı formlarında varsayılan bilgiler için ilk bağlantı kullanılır.
          </p>
        </div>
        <Link
          href="/panel/hayvan-sahibi/veterinerler"
          className="font-meta text-sm font-semibold text-primary underline-offset-2 hover:underline"
        >
          Tümünü yönet →
        </Link>
      </div>

      <ul className="mt-6 space-y-3">
        {linkedVets.map((vet) => (
          <li
            key={vet.id}
            className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm shadow-slate-900/[0.04] transition hover:border-primary/25 hover:shadow-md sm:flex-row sm:items-center sm:justify-between sm:p-4"
          >
            <div className="flex min-w-0 flex-1 gap-3.5 sm:items-center">
              <VeterinarianCardLogo vet={vet} size="sm" />
              <div className="min-w-0">
                <p className="font-meta text-lg font-bold leading-snug tracking-tight text-slate-900">{vet.name}</p>
                <p className="mt-0.5 font-sans text-sm font-medium text-slate-600">{vet.clinicName}</p>
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              {onViewVetProfile ? (
                <Button type="button" variant="accent" size="md" onClick={() => onViewVetProfile(vet.id)} className="w-full font-meta sm:w-auto">
                  Profili gör
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="md"
                className="w-full sm:w-auto"
                onClick={() => {
                  setUnlinkErr(null);
                  void (async () => {
                    const err = await removeLinkedVeterinarian(vet.id);
                    if (err) setUnlinkErr(err);
                  })();
                }}
              >
                Bağlantıyı kaldır
              </Button>
            </div>
          </li>
        ))}
      </ul>

      {unlinkErr ? (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 font-sans text-sm text-amber-950">
          {unlinkErr}
        </p>
      ) : null}

      <div className="mt-6 rounded-2xl border border-primary/20 bg-gradient-to-r from-white to-primary/[0.16] p-4">
        <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
          Son ziyaret özeti
        </p>
        <ul className="mt-3 space-y-2">
          {lastVisits.slice(0, 2).map((v) => (
            <li key={v.id} className="flex flex-wrap justify-between gap-2 font-sans text-sm text-slate-700">
              <span>
                <span className="font-semibold text-slate-900">{v.petName}</span> — {v.clinicName}
              </span>
              <span className="text-slate-500">{formatDateTr(v.date)}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
