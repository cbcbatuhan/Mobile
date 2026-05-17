"use client";

import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { formatDateTr } from "@/lib/format-tr";
import type { LinkedOwnerPetSnapshot, LinkedOwnerSnapshot } from "@/types/vet-connections";
import type { PetGender } from "@/types/owner-panel";

function genderTr(g: PetGender) {
  if (g === "female") return "Dişi";
  if (g === "male") return "Erkek";
  return "Belirtilmedi";
}

type LinkedOwnerDetailModalProps = {
  open: boolean;
  owner: LinkedOwnerSnapshot | null;
  onClose: () => void;
  onSelectPet: (p: LinkedOwnerPetSnapshot) => void;
  onRegisterPet?: (p: LinkedOwnerPetSnapshot) => void;
  registerPetBusyId?: string | null;
  registerPetError?: string | null;
  /** Bağlı platform hayvanı bu veterinerin hasta listesindeyse id burada bulunur. */
  registeredLinkedPetIds?: ReadonlySet<string>;
  /** Bağlantıyı kaldırma onayına geç (üst bileşen diyalog açar). */
  onRequestUnlink?: () => void;
};

export function LinkedOwnerDetailModal({
  open,
  owner,
  onClose,
  onSelectPet,
  onRegisterPet,
  registerPetBusyId,
  registerPetError,
  registeredLinkedPetIds,
  onRequestUnlink,
}: LinkedOwnerDetailModalProps) {
  if (!owner) return null;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hayvan sahibi profili"
      size="md"
      className="max-w-lg"
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          {onRequestUnlink ? (
            <Button
              type="button"
              size="md"
              variant="outline"
              className="mr-auto border-rose-200 text-rose-900 hover:bg-rose-50"
              onClick={onRequestUnlink}
            >
              Bağlantıyı kaldır
            </Button>
          ) : null}
          <Button type="button" size="md" variant="outline" onClick={onClose}>
            Kapat
          </Button>
        </div>
      }
    >
      <div className="space-y-3 text-sm text-slate-800">
        <p>
          <span className="font-meta font-semibold text-slate-900">Ad soyad: </span>
          {owner.ownerName}
        </p>
        <p>
          <span className="font-meta font-semibold text-slate-900">AnimaBuddy ID: </span>
          <span className="font-mono text-xs text-slate-700">{owner.ownerAnimaBuddyId}</span>
        </p>
        <p>
          <span className="font-meta font-semibold text-slate-900">E-posta: </span>
          {owner.email}
        </p>
        <p>
          <span className="font-meta font-semibold text-slate-900">Telefon: </span>
          {owner.phone}
        </p>
        <p>
          <span className="font-meta font-semibold text-slate-900">Şehir / ilçe: </span>
          {owner.city} / {owner.district}
        </p>
        {owner.about ? (
          <div>
            <p className="font-meta font-semibold text-slate-900">Kısa profil</p>
            <p className="mt-1 leading-relaxed text-slate-700">{owner.about}</p>
          </div>
        ) : null}
        <div>
          <p className="font-meta font-semibold text-slate-900">Bağlı hayvanlar</p>
          {registerPetError ? (
            <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50/80 px-3 py-2 text-xs text-rose-900" role="alert">
              {registerPetError}
            </p>
          ) : null}
          {owner.pets.length ? (
            <ul className="mt-2 space-y-2">
              {owner.pets.map((p) => (
                <li key={p.id}>
                  <div className="flex flex-col gap-2 rounded-xl border border-primary/20 bg-white px-3 py-2.5 text-sm shadow-sm sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => onSelectPet(p)}
                      className="min-w-0 flex-1 text-left transition hover:text-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      <span className="font-meta font-bold text-slate-900">{p.name}</span>
                      <span className="ml-2 text-slate-500">
                        {p.species} · {p.breed}
                      </span>
                    </button>
                    {onRegisterPet ? (
                      (() => {
                        const already = registeredLinkedPetIds?.has(p.id) ?? false;
                        return (
                          <Button
                            type="button"
                            size="md"
                            variant={already ? "outline" : "primary"}
                            disabled={already || registerPetBusyId === p.id}
                            onClick={() => {
                              if (!already) onRegisterPet(p);
                            }}
                            className="shrink-0"
                            title={already ? "Bu hayvan hasta listenizde" : undefined}
                          >
                            {registerPetBusyId === p.id
                              ? "Ekleniyor…"
                              : already
                                ? "Eklendi"
                                : "Hayvan ekle"}
                          </Button>
                        );
                      })()
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-slate-500">—</p>
          )}
        </div>
      </div>
    </Modal>
  );
}

type LinkedPetDetailModalProps = {
  open: boolean;
  pet: LinkedOwnerPetSnapshot | null;
  onClose: () => void;
  ownerUserId: string | null;
  onRegisterAsPatient?: () => void;
  registerBusy?: boolean;
  registerError?: string | null;
  petAlreadyRegistered?: boolean;
};

export function LinkedPetDetailModal({
  open,
  pet,
  onClose,
  ownerUserId,
  onRegisterAsPatient,
  registerBusy,
  registerError,
  petAlreadyRegistered,
}: LinkedPetDetailModalProps) {
  if (!pet) return null;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${pet.name} — profil detayı`}
      className="max-w-2xl"
      size="md"
      footer={
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
          {registerError ? (
            <p className="w-full text-left text-xs text-rose-800 sm:order-first sm:mr-auto sm:w-auto" role="alert">
              {registerError}
            </p>
          ) : null}
          <Button type="button" size="md" variant="outline" onClick={onClose} disabled={registerBusy}>
            Kapat
          </Button>
          {petAlreadyRegistered ? (
            <Button type="button" size="md" variant="outline" disabled title="Bu hayvan hasta listenizde">
              Eklendi
            </Button>
          ) : onRegisterAsPatient && ownerUserId ? (
            <Button
              type="button"
              size="md"
              variant="primary"
              disabled={registerBusy}
              onClick={() => onRegisterAsPatient()}
            >
              {registerBusy ? "Ekleniyor…" : "Hayvan ekle"}
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="space-y-3.5 text-sm text-slate-800">
        <p>
          <span className="font-meta font-semibold text-slate-900">Ad: </span>
          {pet.name}
        </p>
        <p>
          <span className="font-meta font-semibold text-slate-900">Tür / cins: </span>
          {pet.species} / {pet.breed}
        </p>
        <p>
          <span className="font-meta font-semibold text-slate-900">Yaş: </span>
          {pet.ageYears} yıl
        </p>
        <p>
          <span className="font-meta font-semibold text-slate-900">Doğum tarihi: </span>
          {formatDateTr(pet.birthDate)}
        </p>
        <p>
          <span className="font-meta font-semibold text-slate-900">Kilo: </span>
          {pet.weightKg} kg
        </p>
        <p>
          <span className="font-meta font-semibold text-slate-900">Cinsiyet: </span>
          {genderTr(pet.gender)}
        </p>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-meta font-semibold text-slate-900">Sağlık notları</p>
            {pet.isCritical ? (
              <span className="inline-flex rounded-full bg-rose-600 px-2 py-0.5 font-meta text-[10px] font-bold uppercase tracking-wide text-white">
                Kritik
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 whitespace-pre-wrap text-slate-700">{pet.healthNotes || "—"}</p>
        </div>
        <div>
          <p className="font-meta font-semibold text-slate-900">Geçmiş hastalıklar</p>
          <p className="mt-0.5 whitespace-pre-wrap text-slate-700">{pet.pastIllnesses?.trim() ? pet.pastIllnesses : "—"}</p>
        </div>
        <div>
          <p className="font-meta font-semibold text-slate-900">Güncel hastalıklar</p>
          <p className="mt-0.5 whitespace-pre-wrap text-slate-700">{pet.currentIllnesses?.trim() ? pet.currentIllnesses : "—"}</p>
        </div>
        <div>
          <p className="font-meta font-semibold text-slate-900">Alerjiler</p>
          <p className="mt-0.5 whitespace-pre-wrap text-slate-700">{pet.allergies || "—"}</p>
        </div>
        <div>
          <p className="font-meta font-semibold text-slate-900">Kullanılan ilaçlar / tedavi</p>
          <p className="mt-0.5 whitespace-pre-wrap text-slate-700">{pet.medications || "—"}</p>
        </div>
        <div className="rounded-lg border border-primary/15 bg-primary/[0.06] p-3">
          <p className="font-meta font-semibold text-primary">Sahiple paylaşılan klinik özet</p>
          <div className="mt-2 space-y-2">
            <div>
              <p className="text-xs font-semibold text-slate-500">Yapılan işlemler</p>
              <p className="mt-0.5 whitespace-pre-wrap text-slate-800">{pet.vetProceduresShared?.trim() ? pet.vetProceduresShared : "—"}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">Tedavi özeti</p>
              <p className="mt-0.5 whitespace-pre-wrap text-slate-800">{pet.vetTreatmentShared?.trim() ? pet.vetTreatmentShared : "—"}</p>
            </div>
          </div>
        </div>
        <div>
          <p className="font-meta font-semibold text-slate-900">Aşı geçmişi (özet)</p>
          <ul className="mt-1 list-inside list-disc space-y-1 text-slate-700">
            {(pet.vaccinationHistoryLines ?? []).map((line, i) => (
              <li key={i} className="whitespace-pre-wrap pl-0.5">
                {line}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Modal>
  );
}
