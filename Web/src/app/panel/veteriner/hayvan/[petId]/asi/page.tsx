import { redirect } from "next/navigation";

type P = { params: Promise<{ petId: string }> };

export default async function LegacyVetAsiRedirect({ params }: P) {
  const { petId } = await params;
  redirect(`/panel/veteriner/hastalar/${petId}/asi`);
}
