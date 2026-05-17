import { Section } from "@/components/ui/Section";

export function IntroSection() {
  return (
    <Section className="bg-muted/60 py-14 md:py-20">
      <div className="mx-auto max-w-4xl text-center">
        <p className="font-meta text-xs font-semibold uppercase tracking-[0.22em] text-primary">
          Kısaca AnimaBuddy
        </p>
        <p className="mt-4 font-sans text-lg leading-relaxed text-slate-700 sm:text-xl">
          AnimaBuddy, evcil hayvan bakımını üç taraf için de sadeleştirir: sahip
          bilgilendirilir, veteriner süreçleri netleşir, bakıcı günlük rutinini
          düzenli paylaşır. Karmaşık mesaj trafiği yerine tek bir güvenilir
          düzen sunar.
        </p>
      </div>
    </Section>
  );
}
