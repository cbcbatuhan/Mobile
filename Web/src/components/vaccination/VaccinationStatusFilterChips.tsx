"use client";

import { cn } from "@/lib/cn";
import {
  VACCINATION_FILTER_LABELS,
  type VaccinationViewFilter,
} from "@/lib/vaccination-filters";

type Props = {
  value: VaccinationViewFilter;
  onChange: (f: VaccinationViewFilter) => void;
  className?: string;
  id?: string;
};

const ORDER: VaccinationViewFilter[] = ["tumu", "bugun", "yaklasiyor", "yapildi", "gecikti"];

export function VaccinationStatusFilterChips({ value, onChange, className, id }: Props) {
  return (
    <div
      className={cn("flex flex-wrap gap-2", className)}
      role="group"
      aria-label="Aşı durumuna göre filtrele"
      id={id}
    >
      {ORDER.map((f) => {
        const active = value === f;
        return (
          <button
            key={f}
            type="button"
            onClick={() => onChange(f)}
            className={cn(
              "whitespace-nowrap rounded-full border px-3.5 py-1.5 font-meta text-xs font-bold transition sm:text-sm",
              active
                ? "border-primary bg-primary text-white shadow-md shadow-primary/20"
                : "border-slate-200 bg-white text-slate-700 hover:border-primary/30 hover:bg-muted/50",
            )}
            aria-pressed={active}
          >
            {VACCINATION_FILTER_LABELS[f]}
          </button>
        );
      })}
    </div>
  );
}
