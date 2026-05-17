import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const FREE_FEATURES = [
  "1 hayvan profili",
  "Aşı takvimi (tek hayvan)",
  "Uygulama içi bildirim ve hatırlatmalar",
  "Yakın veteriner ve bakıcı listesi (konuma göre sıralı)",
  "Temel rehber görünümü",
];

const PREMIUM_FEATURES = [
  "Sınırsız hayvan profili",
  "Sınırsız mesajlaşma ve randevu",
  "Veteriner bağlantısı ve ortak aşı takibi",
  "Gelişmiş arama ve detaylı filtreleme",
  "Bakıcı / veteriner tam detay sayfaları",
  "Öncelikli destek ve reklamsız deneyim",
  "Premium profil rozeti",
  "Sağlık geçmişi ve gelişmiş kayıtlar",
  "Öncelikli erişim ve hızlı danışma kanalları (yol haritası)",
];

export function PricingPlansSection() {
  return (
    <section
      id="paketler"
      className="scroll-mt-24 border-y border-primary/10 bg-gradient-to-b from-muted/50 via-white to-primary/[0.06] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="font-meta text-xs font-bold uppercase tracking-[0.2em] text-primary">Üyelik</p>
          <h2 className="mt-3 font-meta text-3xl font-bold text-slate-900 sm:text-4xl">Free veya Premium — net seçim</h2>
          <p className="mt-4 font-sans text-base leading-relaxed text-slate-600 sm:text-lg">
            AnimaBuddy’yi ücretsiz deneyin; ihtiyaç duyduğunuzda tek paketle tüm profesyonel özelliklere geçin. Gizli ücret yok;
            Premium ile reklamsız, öncelikli destekli tam deneyim.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-2 lg:gap-10">
          <Card className="flex flex-col border-slate-200/90 p-6 shadow-lg sm:p-8">
            <p className="font-meta text-xs font-bold uppercase tracking-wide text-slate-500">Free</p>
            <h3 className="mt-2 font-meta text-2xl font-bold text-slate-900">Başlangıç</h3>
            <p className="mt-2 font-sans text-sm text-slate-600">
              Tek hayvan, temel takip ve rehber. Mesajlaşma ve veteriner bağlantısı kapalı; gelişmiş arama ve detay
              profiller Premium’da.
            </p>
            <p className="mt-6 font-meta text-3xl font-bold text-slate-900">
              ₺0<span className="text-base font-normal text-slate-500"> / ay</span>
            </p>
            <ul className="mt-6 flex-1 space-y-2.5 font-sans text-sm text-slate-700">
              {FREE_FEATURES.map((f) => (
                <li key={f} className="flex gap-2">
                  <span className="text-primary" aria-hidden>
                    ✓
                  </span>
                  {f}
                </li>
              ))}
            </ul>
            <Button href="/kayit" variant="outline" size="lg" className="mt-8 w-full justify-center">
              Ücretsiz başla
            </Button>
          </Card>

          <Card className="relative flex flex-col overflow-hidden border-2 border-primary bg-gradient-to-br from-primary/[0.12] via-white to-accent/[0.18] p-6 shadow-2xl shadow-primary/30 sm:p-8">
            <span className="absolute right-4 top-4 rounded-full bg-primary px-3 py-1 font-meta text-[10px] font-bold uppercase tracking-wide text-white">
              Önerilen
            </span>
            <p className="font-meta text-xs font-bold uppercase tracking-wide text-primary">Premium</p>
            <h3 className="mt-2 font-meta text-2xl font-bold text-slate-900">Sınırsız + öncelik</h3>
            <p className="mt-2 font-sans text-sm text-slate-700">
              Tüm hayvanlarınız, mesajlar, randevular, gelişmiş arama, tam profiller, veteriner bağlantısı ve öncelikli
              destek — reklamsız.
            </p>
            <p className="mt-6 font-meta text-3xl font-bold text-primary">
              Demo<span className="text-base font-normal text-slate-600"> — panelden yükselt</span>
            </p>
            <ul className="mt-6 flex-1 space-y-2.5 font-sans text-sm text-slate-800">
              {PREMIUM_FEATURES.map((f) => (
                <li key={f} className="flex gap-2">
                  <span className="text-primary" aria-hidden>
                    ★
                  </span>
                  {f}
                </li>
              ))}
            </ul>
            <Button href="/giris" variant="primary" size="lg" className="mt-8 w-full justify-center shadow-lg">
              Giriş yap ve panelden Premium’a geç
            </Button>
            <p className="mt-3 text-center font-sans text-xs text-slate-600">
              Oturum açtıktan sonra{" "}
              <Link href="/panel/hayvan-sahibi/ayarlar#paket" className="font-semibold text-primary underline">
                Hesap ayarları → Paket
              </Link>{" "}
              bölümünden yükseltebilirsiniz (mock anahtar).
            </p>
          </Card>
        </div>
      </div>
    </section>
  );
}
