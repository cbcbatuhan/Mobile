import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getConsoleSession } from "@/lib/console/session";
import { ConsoleGirisForm } from "@/components/console/ConsoleGirisForm";

export default async function ConsoleGirisPage() {
  const session = await getConsoleSession();
  if (session) redirect("/console");

  return (
    <div className="flex min-h-[100dvh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-800/80 bg-slate-900/70 p-8 shadow-2xl shadow-black/40 ring-1 ring-white/5">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/20 text-sm font-bold text-indigo-100 ring-1 ring-indigo-400/30">
            AB
          </div>
          <h1 className="font-meta text-lg font-semibold text-white">Yönetim Konsolu</h1>
          <p className="mt-1 text-sm text-slate-400">
            Bu alan genel web arayüzünden ayrıdır. Yetkili personel girişi gereklidir.
          </p>
        </div>
        <Suspense
          fallback={<p className="text-center font-meta text-sm text-slate-500">Form yükleniyor…</p>}
        >
          <ConsoleGirisForm />
        </Suspense>
        <p className="mt-6 text-center text-[11px] leading-relaxed text-slate-500">
          Konsol girişi Supabase Auth ile yapılır; hesabın{" "}
          <span className="font-mono text-slate-400">platform_admin_roles</span> tablosunda satırı olmalıdır.
          Alt alan adı için <span className="font-mono text-slate-400">CONSOLE_REQUIRE_HOST</span> kullanılabilir.
        </p>
      </div>
    </div>
  );
}
