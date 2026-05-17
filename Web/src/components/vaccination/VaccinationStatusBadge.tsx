import { cn } from "@/lib/cn";
import type { VaccinationStatus } from "@/types/vaccination";

const LABELS: Record<VaccinationStatus, string> = {
  yapildi: "Yapıldı / planlı",
  yaklasiyor: "Yaklaşıyor",
  gecikti: "Gecikti",
  onay_bekleniyor: "Onay bekleniyor",
  bugun: "Bugün",
};

const STYLES: Record<VaccinationStatus, string> = {
  yapildi:
    "border-emerald-200/90 bg-emerald-50 text-emerald-900 shadow-sm shadow-emerald-900/10",
  yaklasiyor:
    "border-amber-200/90 bg-amber-50 text-amber-950 shadow-sm shadow-amber-900/10",
  gecikti: "border-rose-200/90 bg-rose-50 text-rose-950 shadow-sm shadow-rose-900/10",
  onay_bekleniyor:
    "border-slate-200/90 bg-slate-50 text-slate-900 shadow-sm shadow-slate-900/10",
  bugun:
    "border-sky-400/95 bg-gradient-to-r from-sky-500 to-cyan-500 text-white ring-2 ring-sky-300/90 shadow-md shadow-sky-900/25",
};

type VaccinationStatusBadgeProps = {
  status: VaccinationStatus;
  className?: string;
};

export function VaccinationStatusBadge({ status, className }: VaccinationStatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-3 py-1 font-meta text-xs font-semibold uppercase tracking-wide",
        STYLES[status],
        className,
      )}
    >
      {LABELS[status]}
    </span>
  );
}
