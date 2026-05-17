import { ConsoleMessagesModerationClient } from "@/components/console/ConsoleMessagesModerationClient";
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

export default async function ConsoleMessagesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireConsoleFeature("messages_moderation");
  const params = await searchParams;
  const status = pickStatus(params.status);
  const supabase = await createSupabaseServerClient();
  const { rows } = await fetchConsoleComplaints(supabase, {
    status: status === "all" ? undefined : status,
    limit: 100,
  });
  const messageOnly = rows.filter((r) => r.context === "message");

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Mesajlaşma denetimi"
        description="Yalnızca raporlanan veya güvenlik incelemesi kapsamındaki konuşmalar. Tam içerik erişimi ayrı yetki ve gerekçe kaydı gerektirir."
      />
      <ConsoleMessagesModerationClient rows={messageOnly} adminEmail={session.email} initialStatus={status} />
    </div>
  );
}
