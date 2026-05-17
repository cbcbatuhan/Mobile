"use client";

import Link from "next/link";
import { useState } from "react";
import { useVeterinarianPanelStore } from "@/stores/useVeterinarianPanelStore";
import { formatDateTr } from "@/lib/format-tr";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { todayIsoLocal } from "@/lib/vaccination-dates";
import { vaccinationRecordNeedsClinicAttention } from "@/lib/vaccination-status";
import { cn } from "@/lib/cn";

export function VeterinarianPatientsListView() {
  const patients = useVeterinarianPanelStore((s) => s.patients);
  const removeVetPatient = useVeterinarianPanelStore((s) => s.removeVetPatient);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [removeErr, setRemoveErr] = useState<string | null>(null);
  const today = todayIsoLocal();

  async function handleRemove(petId: string, petName: string) {
    if (
      !window.confirm(
        `“${petName}” kaydını klinik listenizden kaldırmak istediğinize emin misiniz? Bu işlem geri alınamaz; platform hayvanı silinmez.`,
      )
    ) {
      return;
    }
    setRemoveErr(null);
    setRemovingId(petId);
    const err = await removeVetPatient(petId);
    setRemovingId(null);
    if (err) setRemoveErr(err);
  }

  return (
    <div className="w-full min-w-0 max-w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-meta text-2xl font-bold text-slate-900">Hastalar (klinik kayıt)</h1>
          <p className="mt-1 max-w-2xl font-sans text-sm text-slate-600">
            Klinikte tutulan tam kayıt; platform hayvan sahibi hesabıyla eşleştirme ayrı akıştır (bağlantı / bağlı
            hayvan). Manuel açılan hastalar yalnız buradaki sahip iletişim bilgileriyle görünür.
          </p>
        </div>
        <Button href="/panel/veteriner/hastalar/yeni" variant="primary" size="md">
          Yeni hasta
        </Button>
      </div>
      {removeErr ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-900" role="alert">
          {removeErr}
        </p>
      ) : null}
      <div className="grid gap-4">
        {patients.map((p) => {
          const openCards = p.vaccinationCards.filter((c) => vaccinationRecordNeedsClinicAttention(c, today));
          return (
            <Card
              key={p.id}
              className={cn(
                "border p-4 sm:p-5",
                p.isCritical && "border-rose-200 bg-rose-50/20",
                !p.isCritical && "border-primary/20 bg-white",
              )}
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="font-meta text-lg font-bold text-slate-900">
                    {p.name}{" "}
                    {p.isCritical ? (
                      <span className="ml-1 rounded bg-rose-200 px-2 py-0.5 text-xs font-bold text-rose-900">
                        Dikkat
                      </span>
                    ) : null}
                  </p>
                  <p className="font-sans text-sm text-slate-600">
                    {p.species} / {p.breed} — Sahip: {p.ownerName}
                  </p>
                  {p.animaBuddyOwnerUserId ? (
                    <p className="mt-0.5 font-sans text-xs text-primary">
                      Platform sahip hesabı: <span className="font-mono">{p.animaBuddyOwnerUserId}</span>
                    </p>
                  ) : (
                    <p className="mt-0.5 font-sans text-xs text-slate-500">Platform sahip hesabı eşleştirilmemiş</p>
                  )}
                  <p className="mt-2 line-clamp-2 font-sans text-xs text-slate-600">
                    <span className="text-slate-500">Geçmiş:</span> {p.pastIllnesses?.trim() || "—"}{" "}
                    <span className="text-slate-400">·</span> <span className="text-slate-500">Güncel:</span>{" "}
                    {p.currentIllnesses?.trim() || "—"}
                  </p>
                  <p className="mt-1 line-clamp-2 font-sans text-xs text-slate-600">
                    <span className="text-slate-500">İlaç/tedavi:</span> {p.medications?.trim() || "—"}{" "}
                    <span className="text-slate-400">·</span> <span className="text-slate-500">Vet tedavi:</span>{" "}
                    {p.vetTreatmentShared?.trim() || "—"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button href={`/panel/veteriner/hastalar/${p.id}`} variant="outline" size="md">
                    Kayıt
                  </Button>
                  <Button href={`/panel/veteriner/hastalar/${p.id}/asi`} variant="accent" size="md">
                    Aşı kartı
                  </Button>
                  {p.vetClinicRecordId ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      disabled={removingId === p.id}
                      onClick={() => void handleRemove(p.id, p.name)}
                      className="border-rose-200 text-rose-900 hover:bg-rose-50"
                    >
                      {removingId === p.id ? "Kaldırılıyor…" : "Hastayı kaldır"}
                    </Button>
                  ) : null}
                </div>
              </div>
              {p.nextVaccineDate ? (
                <p className="mt-3 border-t border-slate-100 pt-3 font-sans text-xs text-slate-600">
                  Sıradaki: {p.nextVaccineLabel} — {formatDateTr(p.nextVaccineDate)} · açık işlem: {openCards.length}
                </p>
              ) : null}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
