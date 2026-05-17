import { cn } from "@/lib/cn";

type AnimaBuddyIdReadonlyProps = {
  value: string;
  className?: string;
  label?: string;
};

/**
 * Sistem atanan AnimaBuddy ID; düzenlenemez (kopyalama / görüntüleme).
 */
export function AnimaBuddyIdReadonly({ value, className, label = "AnimaBuddy ID" }: AnimaBuddyIdReadonlyProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <p className="font-meta text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <div
        className="select-all break-all rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 font-mono text-sm font-semibold uppercase tracking-wide text-slate-900"
        title="Bu kimlik sistem tarafından atanır; değiştirilemez."
        role="status"
        aria-readonly
      >
        {value}
      </div>
      <p className="font-sans text-[11px] text-slate-500">Bu kimlik yalnızca görüntülenir; değiştirilemez.</p>
    </div>
  );
}
