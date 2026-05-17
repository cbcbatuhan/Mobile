import { Section } from "@/components/ui/Section";

export function MissionSection() {
  return (
    <Section
      id="amacimiz"
      eyebrow="Amacımız Ne"
      title="Daha sakin günler, daha iyi bakım"
      description="AnimaBuddy’nin amacı; evcil hayvanların yaşam kalitesini destekleyen insanlar arasında güveni artırmak ve her adımı kolayca takip edilebilir kılmaktır."
      className="bg-white"
    >
      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-stretch">
        <div className="rounded-3xl bg-primary p-8 text-white shadow-lg shadow-primary/25 sm:p-10">
          <h3 className="font-meta text-2xl font-bold sm:text-3xl">
            İnsanlar arası güven, dostların konforu
          </h3>
          <p className="mt-4 font-sans text-base leading-relaxed text-white/90 sm:text-lg">
            Karmaşık koordinasyon yerine net görevler, doğru zamanda hatırlatma
            ve herkesin aynı tabloyu görmesi… Hepsi, küçük dostların daha
            huzurlu hissetmesi için.
          </p>
          <ul className="mt-8 space-y-3 font-meta text-sm text-white/90 sm:text-base">
            <li className="flex gap-2">
              <span className="mt-0.5 text-accent" aria-hidden>
                ●
              </span>
              Şeffaf bilgi paylaşımı
            </li>
            <li className="flex gap-2">
              <span className="mt-0.5 text-accent" aria-hidden>
                ●
              </span>
              Rol bazlı sade ekranlar
            </li>
            <li className="flex gap-2">
              <span className="mt-0.5 text-accent" aria-hidden>
                ●
              </span>
              Uzun vadede ölçeklenebilir mimari
            </li>
          </ul>
        </div>
        <div className="flex flex-col justify-between rounded-3xl border border-primary/15 bg-muted/50 p-8 sm:p-10">
          <div>
            <p className="font-meta text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Yaklaşımımız
            </p>
            <p className="mt-3 font-sans leading-relaxed text-slate-700">
              Ürün kararlarında önce güvenlik ve netlik, sonra sıcaklık ve
              sevimlilik gelir. Tasarımda abartıya kaçmadan, herkesin rahat
              okuyacağı bir dil kullanırız.
            </p>
          </div>
          <p className="mt-8 rounded-2xl border border-dashed border-primary/25 bg-white/70 p-4 font-meta text-sm text-slate-600">
            Bu alan; yol haritası, iş birlikleri veya sosyal sorumluluk
            mesajlarınız için genişletilebilir.
          </p>
        </div>
      </div>
    </Section>
  );
}
