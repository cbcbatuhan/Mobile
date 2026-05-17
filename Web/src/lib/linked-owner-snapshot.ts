import { formatDateTr } from "@/lib/format-tr";
import type { OwnerProfile, Pet } from "@/types/owner-panel";
import type { LinkedOwnerPetSnapshot, LinkedOwnerSnapshot } from "@/types/vet-connections";
import type { VaccinationCard } from "@/types/vaccination";

function vaccinationHistoryLines(cards: VaccinationCard[]): string[] {
  if (!cards.length) return ["Kayıtlı aşı geçmişi yok (panel özet)."];
  return cards.map((c) => {
    const applied = c.applicationDate ? formatDateTr(c.applicationDate) : "—";
    const next = c.nextDueDate ? ` · sonraki: ${formatDateTr(c.nextDueDate)}` : "";
    return `${c.vaccineName} — uygulama: ${applied}${next}`;
  });
}

function petToLinked(p: Pet): LinkedOwnerPetSnapshot {
  return {
    id: p.id,
    name: p.name,
    species: p.species,
    breed: p.breed,
    ageYears: p.ageYears,
    birthDate: p.birthDate,
    weightKg: p.weightKg,
    gender: p.gender,
    healthNotes: p.healthNotes,
    pastIllnesses: p.pastIllnesses,
    currentIllnesses: p.currentIllnesses,
    allergies: p.allergies,
    medications: p.medications,
    vetProceduresShared: p.vetProceduresShared,
    vetTreatmentShared: p.vetTreatmentShared,
    isCritical: p.isCritical,
    vaccinationHistoryLines: vaccinationHistoryLines(p.vaccinationCards),
  };
}

export function buildLinkedOwnerSnapshotFromOwnerData(input: {
  profile: OwnerProfile;
  pets: Pet[];
  ownerUserId?: string;
}): LinkedOwnerSnapshot {
  const { profile, pets } = input;
  return {
    ownerUserId: input.ownerUserId ?? "",
    ownerName: `${profile.firstName} ${profile.lastName}`.trim(),
    ownerAnimaBuddyId: profile.animaBuddyId,
    petNames: pets.map((p) => p.name),
    email: profile.email,
    phone: profile.phone,
    city: profile.city,
    district: profile.district,
    about: profile.about,
    pets: pets.map(petToLinked),
  };
}
