import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { requireConsoleFeature } from "@/lib/console/guard";

export default async function ConsoleExportPage() {
  await requireConsoleFeature("data_export");

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Veri dışa aktarma raporları"
        description="KVKK ve denetim için zaman damgalı CSV/Parquet dışa aktarımları; erişim kaydı zorunludur."
      />
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="rounded-lg border border-slate-600 bg-slate-900/50 px-4 py-2 font-meta text-xs font-semibold text-slate-100 hover:border-indigo-400/50"
        >
          Kullanıcılar (CSV)
        </button>
        <button
          type="button"
          className="rounded-lg border border-slate-600 bg-slate-900/50 px-4 py-2 font-meta text-xs font-semibold text-slate-100 hover:border-indigo-400/50"
        >
          Aşı kayıtları (CSV)
        </button>
        <button
          type="button"
          className="rounded-lg border border-slate-600 bg-slate-900/50 px-4 py-2 font-meta text-xs font-semibold text-slate-100 hover:border-indigo-400/50"
        >
          Denetim günlüğü (JSON)
        </button>
      </div>
      <p className="text-xs text-slate-500">
        Üretimde bu düğmeler imzalı URL veya arka plan işi tetikler; indirme bağlantısı kısa ömürlü olur.
      </p>
    </div>
  );
}
