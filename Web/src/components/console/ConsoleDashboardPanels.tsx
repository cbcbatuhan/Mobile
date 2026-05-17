import type { ConsoleAuditRow, ConsoleDashboardMetrics } from "@/types/console";

function formatDate(iso: string) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function describeMeta(meta: Record<string, unknown> | null): string {
  if (!meta) return "";
  const keys = Object.keys(meta);
  if (keys.length === 0) return "";
  return keys
    .map((k) => {
      const v = meta[k];
      if (v === null || v === undefined) return null;
      const text = typeof v === "string" ? v : JSON.stringify(v);
      return `${k}: ${text}`;
    })
    .filter((s): s is string => Boolean(s))
    .join(" · ");
}

export function ConsoleDashboardPanels({
  audit,
  metrics,
}: {
  audit: ConsoleAuditRow[];
  metrics: ConsoleDashboardMetrics;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="rounded-xl border border-slate-800/80 bg-slate-900/35 p-4 ring-1 ring-white/5 lg:col-span-2">
        <h2 className="font-meta text-sm font-semibold text-white">Son yönetici aktiviteleri</h2>
        <ul className="mt-3 space-y-3 text-sm">
          {audit.length === 0 ? (
            <li className="rounded-lg border border-slate-800/60 bg-slate-950/40 p-3 text-xs text-slate-500">
              Henüz kayıt yok. Konsolda gerçekleştirilen işlemler burada listelenecek.
            </li>
          ) : null}
          {audit.map((row) => (
            <li key={row.id} className="rounded-lg border border-slate-800/60 bg-slate-950/40 p-3">
              <p className="font-mono text-[10px] text-slate-500">{formatDate(row.at)}</p>
              <p className="mt-1 font-medium text-slate-100">{row.action}</p>
              <p className="text-xs text-slate-400">{row.adminEmail ?? "—"}</p>
              {row.target ? <p className="mt-1 text-xs text-slate-300">Hedef: {row.target}</p> : null}
              {row.meta ? <p className="mt-1 text-[11px] text-slate-500">{describeMeta(row.meta)}</p> : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-slate-800/80 bg-slate-900/35 p-4 ring-1 ring-white/5">
        <h2 className="font-meta text-sm font-semibold text-white">Bekleyen iş kuyrukları</h2>
        <ul className="mt-3 space-y-2 text-sm">
          <DashboardQueueRow label="Veteriner onayı" count={metrics.pendingVetApps} href="/console/veteriner-basvurulari" />
          <DashboardQueueRow label="Bakıcı doğrulaması" count={metrics.pendingCaregiverApps} href="/console/bakici-basvurulari" />
          <DashboardQueueRow label="Yorum incelemesi" count={metrics.flaggedReviewsTotal} href="/console/yorumlar" />
          <DashboardQueueRow label="Destek talepleri" count={metrics.openTicketsTotal} href="/console/destek" />
          <DashboardQueueRow label="Şikayetler" count={metrics.openComplaintsTotal} href="/console/sikayetler" />
          <DashboardQueueRow label="Geciken aşılar" count={metrics.vaccinationsOverdue} href="/console/asilar?kind=overdue" />
        </ul>
      </section>
    </div>
  );
}

function DashboardQueueRow({ label, count, href }: { label: string; count: number; href: string }) {
  const positive = count > 0;
  return (
    <li className="flex items-center justify-between rounded-lg border border-slate-800/60 bg-slate-950/40 px-3 py-2">
      <span className="text-xs text-slate-300">{label}</span>
      <a
        href={href}
        className={
          positive
            ? "rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-200 ring-1 ring-amber-400/35 hover:bg-amber-500/25"
            : "rounded-full bg-emerald-500/10 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/30"
        }
      >
        {new Intl.NumberFormat("tr-TR").format(count)}
      </a>
    </li>
  );
}
