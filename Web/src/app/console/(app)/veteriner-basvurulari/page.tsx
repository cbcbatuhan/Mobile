import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { ConsoleVetQueueClient } from "@/components/console/ConsoleVetQueueClient";
import { fetchConsoleVetApplications } from "@/lib/console/data/applications";
import { requireConsoleFeature } from "@/lib/console/guard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type SearchParams = { status?: string };

type StatusFilter = "all" | "pending" | "approved" | "rejected";

function pickStatus(v: string | undefined): StatusFilter {
  return v === "pending" || v === "approved" || v === "rejected" ? v : v === "all" ? "all" : "pending";
}

export default async function ConsoleVetApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireConsoleFeature("vet_verification");
  const params = await searchParams;
  const status = pickStatus(params.status);
  const supabase = await createSupabaseServerClient();
  const { rows } = await fetchConsoleVetApplications(supabase, {
    status: status === "all" ? undefined : status,
    limit: 100,
  });

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Veteriner doğrulama"
        description="Diploma, klinik işletme belgesi ve kimlik doğrulama belgeleri yalnızca yetkili konsol kullanıcılarına gösterilir. Onay sonrası uygulamada Onaylı Veteriner erişimi açılır."
      />
      <ConsoleVetQueueClient rows={rows} adminEmail={session.email} initialStatus={status} />
    </div>
  );
}
