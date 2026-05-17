import { ConsoleReviewsModerationClient } from "@/components/console/ConsoleReviewsModerationClient";
import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { fetchConsoleFlaggedReviews } from "@/lib/console/data/reviews";
import { requireConsoleFeature } from "@/lib/console/guard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type SearchParams = { status?: string };
type ReviewFilter = "all" | "flagged" | "published" | "pending_review" | "hidden";

function pickStatus(v: string | undefined): ReviewFilter {
  if (v === "all" || v === "published" || v === "pending_review" || v === "hidden") return v;
  return "flagged";
}

export default async function ConsoleReviewsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireConsoleFeature("reviews");
  const params = await searchParams;
  const status = pickStatus(params.status);
  const supabase = await createSupabaseServerClient();
  const { rows } = await fetchConsoleFlaggedReviews(supabase, { status, limit: 100 });

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Yorum ve puanlama moderasyonu"
        description="Raporlanan, beklemede olan veya gizlenmiş yorumlar. `user_complaints` üzerinden açık şikayet sayıları join edilir."
      />
      <ConsoleReviewsModerationClient rows={rows} adminEmail={session.email} initialStatus={status} />
    </div>
  );
}
