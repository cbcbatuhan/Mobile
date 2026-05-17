import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { requireConsoleFeature } from "@/lib/console/guard";

export default async function ConsoleContentPage() {
  await requireConsoleFeature("content_faq");

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="İçerik ve SSS yönetimi"
        description="Yasal metinler, yardım makaleleri, SSS ve sürüm notları. Yayın akışı ve önizleme."
      />
      <div className="rounded-xl border border-dashed border-slate-700/80 bg-slate-900/30 p-8 text-center text-sm text-slate-500">
        Markdown / blok editör entegrasyonu için yer tutucu.
      </div>
    </div>
  );
}
