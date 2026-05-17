import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { requireConsoleFeature } from "@/lib/console/guard";

export default async function ConsoleBadgesPage() {
  await requireConsoleFeature("badges");

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Rozet yönetimi"
        description="Onaylı Veteriner, Güvenli Bakıcı, Doğrulanmış Bakıcı ve kampanya rozetleri; kriter ve son kullanma tarihleri."
      />
      <div className="rounded-xl border border-dashed border-slate-700/80 bg-slate-900/30 p-8 text-center text-sm text-slate-500">
        Rozet tanımları ve atama geçmişi burada yönetilecek.
      </div>
    </div>
  );
}
