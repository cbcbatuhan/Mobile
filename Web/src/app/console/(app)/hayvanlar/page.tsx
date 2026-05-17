import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { ConsolePetsClient } from "@/components/console/ConsolePetsClient";
import { fetchConsolePets } from "@/lib/console/data/pets";
import { requireConsoleFeature } from "@/lib/console/guard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type SearchParams = { q?: string };

export default async function ConsoleAnimalsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireConsoleFeature("animals");
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { rows, total } = await fetchConsolePets(supabase, { search: params.q, limit: 100 });

  return (
    <div className="space-y-8">
      <ConsoleSectionIntro
        title="Hayvan yönetimi"
        description="Hayvan kayıtları sahibi ile birlikte listelenir; her satırda aşı geçmişi açılabilir. Tüm okuma yolları Supabase RLS ile admin'e açıktır."
        bullets={[
          "Sahip detayına geçerek hesap bilgilerini açın.",
          "Aşı geçmişi tek tıkla genişletilir; manuel durum güncellemeleri Aşı kayıtları sayfasından yapılır.",
        ]}
      />
      <ConsolePetsClient rows={rows} total={total} initialSearch={params.q ?? ""} />
    </div>
  );
}
