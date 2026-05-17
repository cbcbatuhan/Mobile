import type { Metadata } from "next";
import { AuthShell } from "@/components/layout/AuthShell";
import { SimpleRoleOnboardingClient } from "@/components/onboarding/SimpleRoleOnboardingClient";

export const metadata: Metadata = {
  title: "Hayvan sahibi onboarding — AnimaBuddy",
  description: "Hayvan sahibi rolü için onboarding adımı.",
};

export default function HayvanSahibiOnboardingPage() {
  return (
    <AuthShell
      title="Hayvan sahibi olarak devam"
      subtitle="Bu rol için ayrıntılı onboarding yakında eklenecek."
    >
      <SimpleRoleOnboardingClient
        expectedRole="hayvan_sahibi"
        title="Hayvan sahibi onboarding"
        description="Sahip profilinizi zenginleştirecek adımlar ileride eklenecek. Şimdilik akışı tamamlayıp sıradaki role veya bitiş ekranına geçebilirsiniz."
      />
    </AuthShell>
  );
}
