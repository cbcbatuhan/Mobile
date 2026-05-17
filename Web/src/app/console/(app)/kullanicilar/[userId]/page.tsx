import Link from "next/link";
import { notFound } from "next/navigation";
import { ConsoleSectionIntro } from "@/components/console/ConsoleSectionIntro";
import { ConsoleUserDetailClient } from "@/components/console/ConsoleUserDetailClient";
import { fetchConsoleUserDetail } from "@/lib/console/data/users";
import { requireConsoleFeature } from "@/lib/console/guard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ userId: string }> };

export default async function ConsoleUserDetailPage({ params }: Props) {
  const session = await requireConsoleFeature("users");
  const { userId } = await params;
  const supabase = await createSupabaseServerClient();
  const detail = await fetchConsoleUserDetail(supabase, userId);
  if (!detail) notFound();

  return (
    <div className="space-y-6">
      <Link href="/console/kullanicilar" className="text-xs font-medium text-indigo-300 hover:text-indigo-200">
        ← Kullanıcı listesine dön
      </Link>
      <ConsoleSectionIntro
        title={detail.row.fullName}
        description={`${detail.row.animaBuddyId || "—"} · ${detail.row.email || "—"}. Bu sayfadaki tüm aksiyonlar Supabase RPC üzerinden çalışır ve denetim günlüğüne yazılır.`}
      />
      <ConsoleUserDetailClient detail={detail} adminEmail={session.email} />
    </div>
  );
}
