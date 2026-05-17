import type { Metadata } from "next";
import { AuthShell } from "@/components/layout/AuthShell";
import { MockAuthForm } from "@/components/auth/MockAuthForm";

export const metadata: Metadata = {
  title: "Giriş — AnimaBuddy",
  description: "AnimaBuddy hesabınıza giriş yapın; birden fazla rolünüz varsa kısa bir rol seçimi, tek rolde doğrudan panele yönlendirme.",
};

export default function GirisPage() {
  return (
    <AuthShell
      title="Giriş yap"
      subtitle="Girişten sonra yalnızca kayıtlı rolleriniz arasında hızlı seçim yaparsınız; birden fazla rol yoksa doğrudan ilgili panele yönlendirilirsiniz."
    >
      <MockAuthForm mode="giris" />
    </AuthShell>
  );
}
