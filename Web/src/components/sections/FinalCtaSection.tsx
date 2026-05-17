import { Button } from "@/components/ui/Button";

export function FinalCtaSection() {
  return (
    <section
      id="cta"
      className="border-t border-primary/10 bg-gradient-to-br from-primary/10 via-white to-accent/10 py-16 md:py-20"
      aria-labelledby="cta-heading"
    >
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <h2
          id="cta-heading"
          className="font-meta text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
        >
          Dostlarınız için daha düzenli bir başlangıç
        </h2>
        <p className="mx-auto mt-4 max-w-2xl font-sans text-base leading-relaxed text-slate-600 sm:text-lg">
          Henüz erken erişim sürecindeysek bile, ilginizi kaydetmek ve size haber
          vermek için kayıt olmanız yeterli. Giriş yapan kullanıcılar için akış
          ileride genişletilecektir.
        </p>
        <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:justify-center">
          <Button href="/kayit" variant="accent" size="lg">
            Kayıt Ol
          </Button>
          <Button href="/giris" variant="outline" size="lg">
            Giriş Yap
          </Button>
        </div>
        <p className="mt-6 font-meta text-xs text-slate-500">
          Kayıt ve giriş sayfaları şimdilik yönlendirme amaçlıdır; asıl ürün
          akışı sonraki aşamalarda eklenecektir.
        </p>
      </div>
    </section>
  );
}
