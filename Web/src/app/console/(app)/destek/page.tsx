import { ConsoleSupportTicketsClient } from "@/components/console/ConsoleSupportTicketsClient";
import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { fetchConsoleSupportTickets } from "@/lib/console/data/support";
import { requireConsoleFeature } from "@/lib/console/guard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ConsoleSupportTicketRow } from "@/types/console";

export const dynamic = "force-dynamic";

type SearchParams = { status?: string };
type StatusFilter = "all" | ConsoleSupportTicketRow["status"];

function pickStatus(v: string | undefined): StatusFilter {
  if (v === "all" || v === "open" || v === "in_progress" || v === "resolved" || v === "closed") return v;
  return "open";
}

export default async function ConsoleSupportPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireConsoleFeature("support_tickets");
  const params = await searchParams;
  const status = pickStatus(params.status);
  const supabase = await createSupabaseServerClient();
  const { rows } = await fetchConsoleSupportTickets(supabase, {
    status: status === "all" ? undefined : status,
    limit: 100,
  });

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Destek talepleri"
        description="`support_tickets` tablosundan gerçek zamanlı listelenir. Durum ve öncelik değişiklikleri RPC ile yazılır ve denetim günlüğüne düşer."
      />
      <ConsoleSupportTicketsClient rows={rows} adminEmail={session.email} initialStatus={status} />
    </div>
  );
}
