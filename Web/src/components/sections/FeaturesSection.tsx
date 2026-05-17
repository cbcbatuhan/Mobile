import { Card } from "@/components/ui/Card";
import { Section } from "@/components/ui/Section";
import { cn } from "@/lib/cn";

const FEATURE_CARD_TONE = [
  "border-primary/24 bg-gradient-to-br from-primary/[0.22] via-white to-muted shadow-lg shadow-primary/22",
  "border-primary/22 bg-gradient-to-br from-muted via-white to-primary/[0.18] shadow-lg shadow-primary/20",
  "border-accent/26 bg-gradient-to-br from-accent/[0.22] via-white to-primary/[0.14] shadow-lg shadow-accent/18",
  "border-primary/24 bg-gradient-to-br from-white via-accent/[0.18] to-primary/[0.20] shadow-lg shadow-primary/22",
] as const;

const features = [
  {
    title: "Rol odaklı deneyim",
    description:
      "Sahip, veteriner ve bakıcı için ayrıntılar sadeleştirilir; herkes kendi işine odaklanır.",
    tag: "Kullanılabilirlik",
  },
  {
    title: "Randevu ve takvim uyumu",
    description:
      "Kontroller ve bakım seansları için net zaman çizelgesi; unutulmayı azaltan hatırlatmalar.",
    tag: "Düzen",
  },
  {
    title: "Güvenli paylaşım",
    description:
      "Notlar, ölçümler ve önemli uyarılar kontrollü şekilde paylaşılır.",
    tag: "Güven",
  },
  {
    title: "Büyümeye hazır yapı",
    description:
      "İçerik ve modüller ileride genişletilebilir; temiz bileşen mimarisi ile ölçeklenir.",
    tag: "Ölçek",
  },
];

export function FeaturesSection() {
  return (
    <Section
      id="ozellikler"
      eyebrow="Özellikler"
      title="Temel yetenekler, tek bir çatı altında"
      description="Landing aşamasında statik anlatım kullanıyoruz; ürünleştikçe bu kartlar gerçek ekranlar ve metriklerle güncellenebilir."
      className="bg-muted/60"
    >
      <div className="grid gap-6 sm:grid-cols-2">
        {features.map((feature, i) => (
          <Card
            key={feature.title}
            className={cn("flex flex-col", FEATURE_CARD_TONE[i % FEATURE_CARD_TONE.length])}
          >
            <span className="inline-flex w-fit rounded-full bg-accent/15 px-3 py-1 font-meta text-xs font-semibold uppercase tracking-wide text-accent">
              {feature.tag}
            </span>
            <h3 className="mt-4 font-meta text-xl font-bold text-slate-900 sm:text-2xl">
              {feature.title}
            </h3>
            <p className="mt-2 font-sans text-sm leading-relaxed text-slate-600 sm:text-base">
              {feature.description}
            </p>
          </Card>
        ))}
      </div>
    </Section>
  );
}
