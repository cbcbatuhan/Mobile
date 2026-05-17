import type { Metadata } from "next";
import { AuthShell } from "@/components/layout/AuthShell";
import { MockAuthForm } from "@/components/auth/MockAuthForm";

export const metadata: Metadata = {
  title: "Kayıt — AnimaBuddy",
  description: "AnimaBuddy’ye kayıt olun; ardından rollerinizi seçip rol bazlı ilk kurulum adımlarını tamamlayın.",
};

export default function KayitPage() {
  return (
    <AuthShell
      title="Kayıt ol"
      subtitle="Ardından rollerinizi seçip her rol için ilk kurulum adımlarını tamamlarsınız; veteriner formu yalnızca bu kayıt aşamasında (veya eksikse tamamlanana kadar) istenir."
    >
      <MockAuthForm mode="kayit" />
    </AuthShell>
  );
}
