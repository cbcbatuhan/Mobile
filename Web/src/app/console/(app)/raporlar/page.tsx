import { ConsoleReportsCharts } from "@/components/console/ConsoleReportsCharts";
import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { requireConsoleFeature } from "@/lib/console/guard";

export default async function ConsoleReportsPage() {
  await requireConsoleFeature("reports");

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Raporlama ve analiz"
        description="Günlük, haftalık ve aylık büyüme; aktif kullanıcı; hizmet tamamlanma; aşı ve gecikme trendleri; şehir ve güvenlik metrikleri."
      />
      <ConsoleReportsCharts />
    </div>
  );
}
