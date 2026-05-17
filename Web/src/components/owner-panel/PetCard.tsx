"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { Pet } from "@/types/owner-panel";
import { formatDateTr } from "@/lib/format-tr";
import { sortVaccinationCardsForDisplay } from "@/lib/vaccination-list-sort";
import { todayIsoLocal } from "@/lib/vaccination-dates";
import { cn } from "@/lib/cn";

const GENDER: Record<Pet["gender"], string> = {
  female: "Dişi",
  male: "Erkek",
  unknown: "Belirtilmedi",
};

type PetCardProps = {
  pet: Pet;
  onEdit: () => void;
  onDelete: () => void;
};

export function PetCard({ pet, onEdit, onDelete }: PetCardProps) {
  const [open, setOpen] = useState(false);

  const initials = pet.name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "?";

  return (
    <Card className="border-primary/24 bg-gradient-to-br from-muted via-primary/[0.14] to-primary/[0.20] p-5 shadow-lg shadow-primary/22 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 gap-4">
          <div
            className={cn(
              "relative flex h-[4.5rem] w-[4.5rem] shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-white shadow-sm",
              pet.photoUrl ? "border-primary/20" : "border-primary/15 bg-gradient-to-br from-primary/15 to-muted",
            )}
          >
            {pet.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={pet.photoUrl}
                alt={`${pet.name} fotoğrafı`}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="font-meta text-lg font-bold text-primary" aria-hidden>
                {initials}
              </span>
            )}
          </div>
          <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-meta text-2xl font-bold text-slate-900">{pet.name}</p>
            {pet.isCritical ? (
              <span className="inline-flex items-center rounded-full bg-rose-600 px-2.5 py-0.5 font-meta text-xs font-bold uppercase tracking-wide text-white">
                Kritik takip
              </span>
            ) : null}
          </div>
          <p className="mt-1 font-sans text-sm text-slate-600">
            {pet.species} · {pet.breed}
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 font-sans text-sm text-slate-700 sm:grid-cols-4">
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Yaş</dt>
              <dd className="font-semibold text-slate-900">{pet.ageYears} yıl</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Kilo</dt>
              <dd className="font-semibold text-slate-900">{pet.weightKg} kg</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Cinsiyet</dt>
              <dd className="font-semibold text-slate-900">{GENDER[pet.gender]}</dd>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <dt className="text-xs uppercase tracking-wide text-slate-500">Yaklaşan aşı</dt>
              <dd className="font-semibold text-slate-900">
                {pet.nextVaccineLabel && pet.nextVaccineDate ? (
                  <>
                    {pet.nextVaccineLabel}
                    <span className="mt-0.5 block text-xs font-normal text-slate-500">
                      {formatDateTr(pet.nextVaccineDate)}
                    </span>
                  </>
                ) : (
                  <span className="text-slate-500">Plan yok</span>
                )}
              </dd>
            </div>
          </dl>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          <Button href={`/panel/hayvan-sahibi/hayvanlar/${pet.id}`} variant="accent" size="md">
            Aşı takvimi
          </Button>
          <Button type="button" variant="outline" size="md" onClick={() => setOpen((o) => !o)}>
            {open ? "Detayı gizle" : "Detayları göster"}
          </Button>
          <Button type="button" variant="ghost" size="md" onClick={onEdit}>
            Düzenle
          </Button>
          <Button type="button" variant="outline" size="md" className="text-accent" onClick={onDelete}>
            Sil
          </Button>
        </div>
      </div>

      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-200",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <div className="mt-5 space-y-4 border-t border-primary/10 pt-5 font-sans text-sm text-slate-700">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Doğum tarihi
                </p>
                <p className="mt-1">{pet.birthDate ? formatDateTr(pet.birthDate) : "—"}</p>
              </div>
              <div>
                <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Güncellendi
                </p>
                <p className="mt-1">{formatDateTr(pet.updatedAt)}</p>
              </div>
            </div>
            <div>
              <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
                Sağlık notları
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">{pet.healthNotes || "—"}</p>
            </div>
            <div>
              <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
                Geçmiş hastalıklar
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">{pet.pastIllnesses?.trim() ? pet.pastIllnesses : "—"}</p>
            </div>
            <div>
              <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
                Güncel hastalıklar
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">
                {pet.currentIllnesses?.trim() ? pet.currentIllnesses : "—"}
              </p>
            </div>
            <div>
              <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
                Alerjiler
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">{pet.allergies || "—"}</p>
            </div>
            <div>
              <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
                Kullanılan ilaçlar ve tedavi
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">{pet.medications || "—"}</p>
            </div>
            <div className="rounded-xl border border-primary/15 bg-primary/[0.06] p-3 sm:col-span-2">
              <p className="font-meta text-xs font-semibold uppercase tracking-wide text-primary">
                Veteriner paylaşımı
              </p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Yapılan işlemler</p>
                  <p className="mt-0.5 whitespace-pre-wrap leading-relaxed text-slate-800">
                    {pet.vetProceduresShared?.trim() ? pet.vetProceduresShared : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Tedavi özeti</p>
                  <p className="mt-0.5 whitespace-pre-wrap leading-relaxed text-slate-800">
                    {pet.vetTreatmentShared?.trim() ? pet.vetTreatmentShared : "—"}
                  </p>
                </div>
              </div>
            </div>
            <div>
              <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
                Aşı kartları
              </p>
              {pet.vaccinationCards.length ? (
                <ul className="mt-2 space-y-2">
                  {sortVaccinationCardsForDisplay(pet.vaccinationCards, todayIsoLocal()).map((v) => (
                      <li
                        key={v.id}
                        className="flex flex-wrap justify-between gap-2 rounded-xl border border-primary/20 bg-gradient-to-r from-white to-primary/[0.18] px-3 py-2 font-sans text-sm text-slate-800"
                      >
                        <span className="font-medium">{v.vaccineName}</span>
                        <span className="text-slate-500">{formatDateTr(v.applicationDate)}</span>
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="mt-1 text-slate-500">Henüz kart yok — takvimden ekleyebilirsiniz.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
