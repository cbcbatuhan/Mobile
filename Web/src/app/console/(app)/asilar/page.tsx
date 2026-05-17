import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { ConsoleVaccinationsClient } from "@/components/console/ConsoleVaccinationsClient";
import { fetchConsoleVaccinations } from "@/lib/console/data/vaccinations";
import { requireConsoleFeature } from "@/lib/console/guard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type SearchParams = { kind?: string; q?: string };

function pickKind(v: string | undefined): "all" | "completed" | "scheduled" | "overdue" {
  return v === "completed" || v === "scheduled" || v === "overdue" ? v : "all";
}

export default async function ConsoleVaccinationsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireConsoleFeature("vaccinations");
  const params = await searchParams;
  const kind = pickKind(params.kind);
  const supabase = await createSupabaseServerClient();
  const { rows, total } = await fetchConsoleVaccinations(supabase, {
    kind,
    search: params.q,
    limit: 100,
  });

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Aşı kayıtları"
        description="Tüm hayvanların aşı kayıtları (platform + manuel hastalar). Geciken kayıtlar İstanbul takvim günü baz alınarak hesaplanır."
        bullets={[
          "Planlanan kayıtlar manuel olarak tamamlandıya çekilebilir.",
          "Aşıları hayvan veya sahip adına göre filtreleyin.",
        ]}
      />
      <ConsoleVaccinationsClient
        rows={rows}
        total={total}
        initialKind={kind}
        initialSearch={params.q ?? ""}
        adminEmail={session.email}
      />
    </div>
  );
}
