import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { ConsoleCaregiverQueueClient } from "@/components/console/ConsoleCaregiverQueueClient";
import { fetchConsoleCaregiverApplications } from "@/lib/console/data/applications";
import { requireConsoleFeature } from "@/lib/console/guard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ConsoleCaregiverFlow } from "@/types/console";

export const dynamic = "force-dynamic";

type SearchParams = { status?: string; flow?: string };

type StatusFilter = "all" | "pending_review" | "approved" | "rejected" | "none";

function pickStatus(v: string | undefined): StatusFilter {
  if (v === "pending_review" || v === "approved" || v === "rejected" || v === "none") return v;
  if (v === "all") return "all";
  return "pending_review";
}

function pickFlow(v: string | undefined): ConsoleCaregiverFlow {
  return v === "professional" ? "professional" : "safe";
}

export default async function ConsoleCaregiverApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireConsoleFeature("caregiver_verification");
  const params = await searchParams;
  const status = pickStatus(params.status);
  const flow = pickFlow(params.flow);
  const supabase = await createSupabaseServerClient();
  const { rows } = await fetchConsoleCaregiverApplications(supabase, {
    status: status === "all" ? undefined : status,
    limit: 100,
    flow,
  });

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Bakıcı denetimi ve doğrulama"
        description="Kimlik + sabıka + selfie (Güvenli Bakıcı) ve sertifika (Profesyonel Bakıcı) iki ayrı kuyrukta yönetilir. Bir akışın onayı / reddi diğerini etkilemez."
      />
      <ConsoleCaregiverQueueClient
        rows={rows}
        adminEmail={session.email}
        initialStatus={status}
        initialFlow={flow}
      />
    </div>
  );
}
