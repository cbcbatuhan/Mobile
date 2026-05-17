import { PetVaccinationWorkspace } from "@/components/vaccination/PetVaccinationWorkspace";

type P = { params: Promise<{ petId: string }> };

export default async function Page({ params }: P) {
  const { petId } = await params;
  return (
    <PetVaccinationWorkspace petId={petId} panelRole="veterinarian" dataSource="veterinarian" />
  );
}
