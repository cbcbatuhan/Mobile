import { Section } from "@/components/ui/Section";

const stats = [
  { label: "Aktif oturum hedefi", value: "10K+", hint: "placeholder" },
  { label: "Memnuniyet odağı", value: "%99", hint: "tasarım amaçlı" },
  { label: "Destek yanıtı", value: "< 24s", hint: "örnek metin" },
];

const quotes = [
  {
    quote:
      "“Veterinerimle aynı bilgiyi paylaşmak artık dağınık değil; her şey düzenli.”",
    name: "Ayşe K.",
    role: "Evcil hayvan sahibi",
  },
  {
    quote:
      "“Klinik günümde netlik çok değerli. AnimaBuddy sakin bir akış vaat ediyor.”",
    name: "Dr. Mert T.",
    role: "Veteriner hekim",
  },
  {
    quote:
      "“Bakıcı olarak günlük notlarımın karşılık bulması güven veriyor.”",
    name: "Elif S.",
    role: "Pet bakıcısı",
  },
];

export function TrustSection() {
  return (
    <Section
      id="guven"
      eyebrow="Güven"
      title="Topluluğa güven veren, sakin bir ton"
      description="Gerçek kullanıcı yorumları eklendiğinde bu alan çok daha güçlü olacak. Şimdilik üretime yakın bir düzen ve yer tutucu içerikler kullanıyoruz."
      className="bg-white"
    >
      <div className="grid gap-4 rounded-3xl border border-primary/10 bg-muted/40 p-6 sm:grid-cols-3 sm:p-8">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl bg-white p-5 text-center shadow-sm shadow-primary/5"
          >
            <p className="font-meta text-3xl font-bold tabular-nums text-primary sm:text-4xl">
              {stat.value}
            </p>
            <p className="mt-2 font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">
              {stat.label}
            </p>
            <p className="mt-1 font-sans text-xs text-slate-400">{stat.hint}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {quotes.map((item) => (
          <figure
            key={item.name}
            className="flex h-full flex-col rounded-2xl border border-primary/10 bg-white p-6 shadow-sm shadow-primary/5"
          >
            <blockquote className="flex-1 font-sans text-sm leading-relaxed text-slate-700 sm:text-base">
              {item.quote}
            </blockquote>
            <figcaption className="mt-6 border-t border-primary/10 pt-4">
              <p className="font-meta text-sm font-semibold text-slate-900">
                {item.name}
              </p>
              <p className="font-meta text-xs text-slate-500">{item.role}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}
