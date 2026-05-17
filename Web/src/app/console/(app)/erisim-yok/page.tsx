import Link from "next/link";

export default function ConsoleForbiddenPage() {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-amber-500/25 bg-amber-500/5 p-8 text-center ring-1 ring-amber-400/20">
      <p className="font-meta text-xs font-semibold uppercase tracking-[0.2em] text-amber-200/90">Yetki</p>
      <h1 className="mt-2 font-meta text-lg font-semibold text-white">Bu bölüme erişiminiz yok</h1>
      <p className="mt-2 text-sm text-slate-400">
        İşlem günlüğü ve güvenlik politikaları gereği yalnızca atanmış konsol rolleri ilgili menüleri görür.
      </p>
      <Link
        href="/console"
        className="mt-6 inline-flex rounded-lg bg-indigo-500 px-4 py-2 font-meta text-sm font-semibold text-white hover:bg-indigo-400"
      >
        Özete dön
      </Link>
    </div>
  );
}
