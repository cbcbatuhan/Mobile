import type { Metadata } from "next";
import { AuthShell } from "@/components/layout/AuthShell";
import { SimpleRoleOnboardingClient } from "@/components/onboarding/SimpleRoleOnboardingClient";

export const metadata: Metadata = {
  title: "Bakıcı onboarding — AnimaBuddy",
  description: "Bakıcı rolü için onboarding adımı.",
};

export default function BakiciOnboardingPage() {
  return (
    <AuthShell
      title="Bakıcı olarak devam"
      subtitle="Bu rol için ayrıntılı onboarding yakında eklenecek."
    >
      <SimpleRoleOnboardingClient
        expectedRole="bakici"
        title="Bakıcı onboarding"
        description="Bakıcı profilinizi oluşturma adımları bir sonraki sürümde detaylandırılacak. Şimdilik akışı tamamlayıp sıradaki role veya bitiş ekranına geçebilirsiniz."
      />
    </AuthShell>
  );
}
