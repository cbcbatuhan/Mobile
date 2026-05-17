import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/layout/AuthShell";
import { OnboardingCompleteActions } from "@/components/onboarding/OnboardingCompleteActions";
import { Card } from "@/components/ui/Card";

export const metadata: Metadata = {
  title: "Onboarding tamamlandı — AnimaBuddy",
  description: "Seçtiğiniz roller için onboarding adımlarını tamamladınız.",
};

export default function OnboardingCompletePage() {
  return (
    <AuthShell
      title="Harika, ilk adımlar tamam"
      subtitle="Seçtiğiniz roller için onboarding akışını tamamladınız. Dashboard entegrasyonu bir sonraki aşamada eklenecek."
    >
      <Card className="border-primary/26 bg-gradient-to-br from-white via-primary/[0.18] to-accent/[0.22] shadow-xl shadow-primary/25">
        <p className="font-sans text-sm leading-relaxed text-slate-600 sm:text-base">
          Bu ekran, pano yerine geçici bir bitiş noktasıdır. Ürün ilerledikçe burası
          doğrudan uygulama içi deneyime bağlanacaktır.
        </p>
        <OnboardingCompleteActions />
        <p className="mt-6 font-meta text-xs text-slate-500">
          İpucu: Geliştirici konsolunda veteriner gönderimi için mock log kayıtlarını
          görebilirsiniz.
        </p>
        <Link
          href="/giris"
          className="mt-4 inline-block font-meta text-sm font-semibold text-primary underline-offset-2 hover:underline"
        >
          Giriş sayfasına git
        </Link>
      </Card>
    </AuthShell>
  );
}
