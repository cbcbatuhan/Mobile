import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { requireConsoleFeature } from "@/lib/console/guard";

export default async function ConsoleNotificationsPage() {
  await requireConsoleFeature("notifications");

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Bildirim yönetimi"
        description="Push, e-posta ve in-app şablonları; kampanya ve sistem mesajları; kullanıcı segmentlerine gönderim kuyruğu."
      />
      <div className="rounded-xl border border-dashed border-slate-700/80 bg-slate-900/30 p-8 text-center text-sm text-slate-500">
        Şablon listesi ve gönderim geçmişi API ile yüklenecek.
      </div>
    </div>
  );
}
