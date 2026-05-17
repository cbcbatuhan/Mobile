import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { ConsoleUserManagementClient } from "@/components/console/ConsoleUserManagementClient";
import { fetchConsoleUsers, type ConsoleListUsersFilters } from "@/lib/console/data/users";
import { requireConsoleFeature } from "@/lib/console/guard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type SearchParams = {
  role?: string;
  plan?: string;
  state?: string;
  q?: string;
};

function pickRoleFilter(v: string | undefined): ConsoleListUsersFilters["role"] {
  if (v === "all" || v === "admin" || v === "multi") return v;
  if (v === "veteriner" || v === "bakici" || v === "hayvan_sahibi") return v;
  return undefined;
}

function pickPlanFilter(v: string | undefined): ConsoleListUsersFilters["plan"] {
  if (v === "all" || v === "free" || v === "premium") return v;
  return undefined;
}

function pickStateFilter(v: string | undefined): ConsoleListUsersFilters["state"] {
  if (v === "all" || v === "active" || v === "suspended" || v === "deleted") return v;
  return undefined;
}

export default async function ConsoleUsersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireConsoleFeature("users");
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { rows, total } = await fetchConsoleUsers(supabase, {
    role: pickRoleFilter(params.role),
    plan: pickPlanFilter(params.plan),
    state: pickStateFilter(params.state),
    search: params.q,
    limit: 100,
  });

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Kullanıcı yönetimi"
        description={`Toplam ${total} kayıt listelenebilir. Filtreler URL üzerinden de paylaşılabilir; tüm aksiyonlar Supabase RLS politikaları ve denetim günlüğü üzerinden işlenir.`}
        bullets={[
          "Free / Premium paket atama ve kaldırma `subscriptions` tablosuna yazılır.",
          "Askıya alma kullanıcı oturumlarını anında etkisizleştirebilir; soft delete kalıcı pasiflik üretir.",
          "Sahte hesap tespiti skorlama servisi devreye alındığında bu ekranda flag olarak işaretlenir.",
        ]}
      />
      <ConsoleUserManagementClient
        rows={rows}
        adminEmail={session.email}
        currentFilters={{
          role: params.role ?? "all",
          plan: params.plan ?? "all",
          state: params.state ?? "all",
          q: params.q ?? "",
        }}
      />
    </div>
  );
}
