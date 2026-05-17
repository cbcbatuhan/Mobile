import { MOCK_PETS } from "@/lib/owner-panel-mock";
import type { Pet } from "@/types/owner-panel";
import type { VeterinarianPatient } from "@/types/veterinarian-panel";

function clonePet(p: Pet): Pet {
  return {
    ...p,
    vaccinationCards: p.vaccinationCards.map((c) => ({ ...c })),
  };
}

export function ownerPanelMockPetToVetPatient(
  petId: string,
  extra: Pick<
    VeterinarianPatient,
    | "ownerName"
    | "ownerPhone"
    | "ownerEmail"
    | "animaBuddyOwnerUserId"
    | "pastIllnesses"
    | "currentIllnesses"
    | "vetProceduresShared"
    | "vetTreatmentShared"
    | "vetPrivateNotes"
    | "isCritical"
  >,
): VeterinarianPatient {
  const p = MOCK_PETS.find((x) => x.id === petId);
  if (!p) {
    throw new Error(`[veterinarian-patient-seed] pet not found: ${petId}`);
  }
  return { ...clonePet(p), ...extra };
}

export function petToVetPatient(
  pet: Pet,
  extra: Omit<VeterinarianPatient, keyof Pet>,
): VeterinarianPatient {
  return { ...clonePet(pet), ...extra };
}
