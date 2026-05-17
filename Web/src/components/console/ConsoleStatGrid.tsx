import type { ConsoleDashboardMetrics } from "@/types/console";

const items: { key: keyof ConsoleDashboardMetrics; label: string }[] = [
  { key: "usersTotal", label: "Toplam kullanıcı" },
  { key: "vetsTotal", label: "Toplam veteriner" },
  { key: "caregiversTotal", label: "Toplam bakıcı" },
  { key: "ownersTotal", label: "Toplam hayvan sahibi" },
  { key: "petsTotal", label: "Toplam hayvan" },
  { key: "premiumTotal", label: "Premium abonelik" },
  { key: "vaccinationsToday", label: "Bugünkü aşı kaydı" },
  { key: "vaccinationsOverdue", label: "Geciken aşı" },
  { key: "pendingVetApps", label: "Bekleyen veteriner onayı" },
  { key: "pendingCaregiverApps", label: "Bekleyen bakıcı doğrulaması" },
  { key: "flaggedReviewsTotal", label: "İncelenecek yorum" },
  { key: "openTicketsTotal", label: "Açık destek talebi" },
  { key: "openComplaintsTotal", label: "Açık şikayet" },
  { key: "suspendedTotal", label: "Askıdaki hesap" },
  { key: "deletedTotal", label: "Silinmiş hesap" },
];

function formatNumber(n: number) {
  return new Intl.NumberFormat("tr-TR").format(n);
}

export function ConsoleStatGrid({ metrics }: { metrics: ConsoleDashboardMetrics }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {items.map((item) => (
        <div
          key={item.key}
          className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 ring-1 ring-white/5"
        >
          <p className="font-meta text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            {item.label}
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-white">{formatNumber(metrics[item.key])}</p>
        </div>
      ))}
    </div>
  );
}
