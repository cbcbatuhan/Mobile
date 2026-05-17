import { Button } from "@/components/ui/Button";
import { PetIllustration } from "@/components/icons/PetIllustration";

export function HeroSection() {
  return (
    <section
      className="relative overflow-hidden border-b border-primary/10 bg-white"
      aria-labelledby="hero-heading"
    >
      <div
        className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-primary/15 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-accent/15 blur-3xl"
        aria-hidden
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] md:py-24 lg:gap-16 lg:px-8">
        <div>
          <p className="font-meta text-xs font-semibold uppercase tracking-[0.22em] text-primary sm:text-sm">
            Evcil dostlarınız için güvenli bağlantı
          </p>
          <h1
            id="hero-heading"
            className="mt-4 font-meta text-4xl font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl lg:text-[3.25rem]"
          >
            AnimaBuddy ile bakım yolculuğunuz düzenli ve sakin
          </h1>
          <p className="mt-5 max-w-xl font-sans text-lg leading-relaxed text-slate-600 sm:text-xl">
            AnimaBuddy; evcil hayvan sahipleri, veteriner hekimler ve bakıcılar
            arasında güvenli, şeffaf ve düzenli bir bağlantı kuran bir
            platformdur. Randevulardan günlük notlara kadar her adımda yanınızda.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button href="/kayit" variant="accent" size="lg">
              Hemen Kayıt Ol
            </Button>
            <Button href="/giris" variant="outline" size="lg">
              Giriş Yap
            </Button>
          </div>
          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-primary/10 pt-8 font-meta text-sm text-slate-600 sm:gap-6">
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">
                Sahipler
              </dt>
              <dd className="mt-1 font-semibold text-slate-900">Tek yerden takip</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">
                Veteriner
              </dt>
              <dd className="mt-1 font-semibold text-slate-900">Net iletişim</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">
                Bakıcı
              </dt>
              <dd className="mt-1 font-semibold text-slate-900">Güven veren akış</dd>
            </div>
          </dl>
        </div>

        <div className="relative mx-auto w-full max-w-md md:max-w-none">
          <div className="relative rounded-[2rem] border border-primary/10 bg-muted/80 p-6 shadow-lg shadow-primary/10 sm:p-8">
            <PetIllustration className="h-auto w-full" />
            <p className="mt-4 text-center font-meta text-xs text-slate-500">
              Üretime yakın görsel yer tutucu — kendi görsellerinizle kolayca
              değiştirilebilir.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
