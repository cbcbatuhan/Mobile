import { VeterinarianDetailRouteClient } from "@/components/owner-panel/VeterinarianDetailRouteClient";

export const metadata = { title: "Veteriner profili — Hayvan sahibi" };

type P = { params: Promise<{ vetId: string }> };

export default async function VeterinerProfilPage({ params }: P) {
  const { vetId } = await params;
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <VeterinarianDetailRouteClient vetId={vetId} />
    </div>
  );
}
