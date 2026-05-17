import { Section } from "@/components/ui/Section";

const items = [
  {
    title: "Bağlantıyı düzenleriz",
    body: "Sahip, veteriner ve bakıcı rollerini netleştirir; herkesin görmesi gereken bilgiyi doğru yerde toplarız.",
    icon: "🧭",
  },
  {
    title: "Güven veren akışlar kurarız",
    body: "Onaylar, bildirimler ve paylaşılan notlar gibi adımları sadeleştirerek yanlış anlaşılmaları azaltırız.",
    icon: "🛡️",
  },
  {
    title: "Günlük bakımı görünür kılarız",
    body: "İlaç saatleri, kontroller veya gezinti notları gibi rutinleri takip edilebilir hale getiririz.",
    icon: "🐕",
  },
];

export function WhatWeDoSection() {
  return (
    <Section
      id="ne-yapiyoruz"
      eyebrow="Ne Yapıyoruz"
      title="Üç taraf için ortak bir düzen"
      description="AnimaBuddy yalnızca bir mesajlaşma ekranı değil; bakım yolculuğunu uçtan uca daha anlaşılır kılan bir yapı sunar."
      className="bg-muted/60"
    >
      <div className="grid gap-6 md:grid-cols-3">
        {items.map((item) => (
          <article
            key={item.title}
            className="flex h-full flex-col rounded-2xl border border-primary/10 bg-white p-6 shadow-sm shadow-primary/5 sm:p-7"
          >
            <span
              className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-2xl"
              aria-hidden
            >
              {item.icon}
            </span>
            <h3 className="mt-4 font-meta text-xl font-bold text-slate-900">
              {item.title}
            </h3>
            <p className="mt-2 flex-1 font-sans text-sm leading-relaxed text-slate-600 sm:text-base">
              {item.body}
            </p>
          </article>
        ))}
      </div>
    </Section>
  );
}
