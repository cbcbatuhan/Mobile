import type { Metadata } from "next";
import { OwnerPetVaccinationPlanGate } from "@/components/owner-panel/OwnerPetVaccinationPlanGate";

type PageProps = {
  params: Promise<{ petId: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { petId } = await params;
  return {
    title: "Aşı takvimi — AnimaBuddy",
    description: `Evcil hayvan (${petId}) için aşı kartları ve takvim.`,
  };
}

export default async function PetVaccinationPage({ params }: PageProps) {
  const { petId } = await params;
  return <OwnerPetVaccinationPlanGate petId={petId} />;
}
