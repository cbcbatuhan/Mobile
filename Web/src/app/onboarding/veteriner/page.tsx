import type { Metadata } from "next";
import { AuthShell } from "@/components/layout/AuthShell";
import { VeterinarianOnboardingClient } from "@/components/onboarding/VeterinarianOnboardingClient";

export const metadata: Metadata = {
  title: "Veteriner onboarding — AnimaBuddy",
  description: "Veteriner hekim profilinizi ve mesleki bilgilerinizi tamamlayın.",
};

export default function VeterinerOnboardingPage() {
  return (
    <AuthShell
      title="Veteriner profilinizi oluşturun"
      subtitle="Üç bölüm halinde ilerleyeceksiniz. Mesleki bilgiler admin onayına tabidir."
      className="max-w-3xl lg:max-w-4xl"
    >
      <VeterinarianOnboardingClient />
    </AuthShell>
  );
}
