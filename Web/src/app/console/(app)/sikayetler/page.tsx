import { ConsoleComplaintsClient } from "@/components/console/ConsoleComplaintsClient";
import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { fetchConsoleComplaints } from "@/lib/console/data/support";
import { requireConsoleFeature } from "@/lib/console/guard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ConsoleComplaintRow } from "@/types/console";

export const dynamic = "force-dynamic";

type SearchParams = { status?: string };
type StatusFilter = "all" | ConsoleComplaintRow["status"];

function pickStatus(v: string | undefined): StatusFilter {
  if (v === "all" || v === "pending" || v === "reviewing" || v === "resolved" || v === "dismissed") return v;
  return "pending";
}

export default async function ConsoleComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireConsoleFeature("complaints");
  const params = await searchParams;
  const status = pickStatus(params.status);
  const supabase = await createSupabaseServerClient();
  const { rows } = await fetchConsoleComplaints(supabase, {
    status: status === "all" ? undefined : status,
    limit: 100,
  });

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Şikayet yönetimi"
        description="`user_complaints` tablosundan canlı listelenir. Çözümler RPC üzerinden yazılır ve denetim günlüğüne kayıt düşer."
      />
      <ConsoleComplaintsClient rows={rows} adminEmail={session.email} initialStatus={status} />
    </div>
  );
}
