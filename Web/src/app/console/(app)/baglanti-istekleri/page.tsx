import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { requireConsoleFeature } from "@/lib/console/guard";

export default async function ConsoleConnectionsPage() {
  await requireConsoleFeature("connection_requests");

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Bağlantı istekleri denetimi"
        description="Hayvan sahibi–veteriner veya sahip–bakıcı bağlantılarında şüpheli paternler ve toplu istek anomalileri."
      />
      <div className="rounded-xl border border-dashed border-slate-700/80 bg-slate-900/30 p-8 text-center text-sm text-slate-500">
        İstek tablosu ve onay/red akışı API ile yüklenecek.
      </div>
    </div>
  );
}
