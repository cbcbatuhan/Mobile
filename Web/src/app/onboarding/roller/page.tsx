import type { Metadata } from "next";
import { AuthShell } from "@/components/layout/AuthShell";
import { RoleSelectionClient } from "@/components/onboarding/RoleSelectionClient";

export const metadata: Metadata = {
  title: "Rol seçimi — AnimaBuddy",
  description: "Kayıt sırasında AnimaBuddy’de hangi rollerde bulunmak istediğinizi seçin.",
};

export default function OnboardingRolesPage() {
  return (
    <AuthShell
      title="Hangi rollerde yer alacaksınız?"
      subtitle="Bu adım kayıt akışının parçasıdır; burada yeni roller tanımlanır. Giriş yaptıktan sonra gösterilen ekran ise yalnızca mevcut rolleriniz arasında seçim yapar."
      className="max-w-3xl lg:max-w-5xl"
    >
      <RoleSelectionClient />
    </AuthShell>
  );
}
