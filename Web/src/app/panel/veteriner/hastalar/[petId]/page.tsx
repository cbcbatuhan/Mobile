import { VeterinarianPatientDetailView } from "@/components/veterinarian-panel/VeterinarianPatientDetailView";

type P = { params: Promise<{ petId: string }> };

export default async function Page({ params }: P) {
  const { petId } = await params;
  return <VeterinarianPatientDetailView petId={petId} />;
}
