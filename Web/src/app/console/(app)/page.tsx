import { requireConsoleFeature } from "@/lib/console/guard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchConsoleDashboardSummary } from "@/lib/console/data/dashboard";
import { fetchConsoleRecentAudit } from "@/lib/console/data/audit";
import { ConsoleDashboardPanels } from "@/components/console/ConsoleDashboardPanels";
import { ConsoleStatGrid } from "@/components/console/ConsoleStatGrid";

export const dynamic = "force-dynamic";

export default async function ConsoleHomePage() {
  await requireConsoleFeature("dashboard");
  const supabase = await createSupabaseServerClient();
  const [metrics, audit] = await Promise.all([
    fetchConsoleDashboardSummary(supabase),
    fetchConsoleRecentAudit(supabase, 25),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-meta text-xl font-semibold text-white sm:text-2xl">Sistem özeti</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-400">
          Tüm sayılar canlı veritabanından okunur ve sayfa yenilemesinde güncellenir.
        </p>
      </div>
      <ConsoleStatGrid metrics={metrics} />
      <ConsoleDashboardPanels audit={audit} metrics={metrics} />
    </div>
  );
}
