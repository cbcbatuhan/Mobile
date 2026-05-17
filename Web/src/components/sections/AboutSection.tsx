import { Section } from "@/components/ui/Section";

export function AboutSection() {
  return (
    <Section
      id="hakkimizda"
      eyebrow="Hakkımızda"
      title="Sıcak ama ciddi: dostlarınız bizim için önemli"
      description="AnimaBuddy ekibi olarak evcil hayvanların refahını merkeze alan, insanlar arası iletişimi kolaylaştıran ve güveni önceleyen bir ürün geliştiriyoruz."
      className="bg-white"
    >
      <div className="grid gap-8 md:grid-cols-2 md:gap-12">
        <div className="rounded-2xl border border-primary/10 bg-muted/40 p-6 sm:p-8">
          <h3 className="font-meta text-xl font-bold text-slate-900 sm:text-2xl">
            Kimiz?
          </h3>
          <p className="mt-3 font-sans leading-relaxed text-slate-600">
            Ürün, tasarım ve saha deneyimini bir araya getiren küçük ama kararlı
            bir ekibiz. Amacımız; evcil hayvan sahiplerinin kendini yalnız
            hissetmediği, uzmanların zamanını verimli kullandığı ve bakıcıların
            emeğinin görüldüğü bir ekosistem kurmak.
          </p>
        </div>
        <div className="rounded-2xl border border-primary/10 bg-white p-6 shadow-sm shadow-primary/5 sm:p-8">
          <h3 className="font-meta text-xl font-bold text-slate-900 sm:text-2xl">
            Nasıl çalışırız?
          </h3>
          <p className="mt-3 font-sans leading-relaxed text-slate-600">
            Önce güvenli iletişim ve anlaşılır akışlar, sonra keyifli detaylar.
            Tasarım dilimiz sade; metinler net; etkileşimler öngörülebilir.
            Böylece hem ilk kullanımda hem yoğun günlerde kafa karışıklığına
            yer bırakmayız.
          </p>
        </div>
      </div>
    </Section>
  );
}
