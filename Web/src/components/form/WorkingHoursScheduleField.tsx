"use client";

import type { VeterinarianWorkingHours } from "@/types/onboarding";
import { cn } from "@/lib/cn";
import { TIME_SLOT_OPTIONS } from "@/lib/working-hours";
import { SelectField } from "@/components/form/SelectField";

export type WorkingHoursScheduleFieldProps = {
  label?: string;
  value: VeterinarianWorkingHours;
  onChange: (next: VeterinarianWorkingHours) => void;
  error?: string;
  className?: string;
};

export function WorkingHoursScheduleField({
  label = "Çalışma saatleri",
  value,
  onChange,
  error,
  className,
}: WorkingHoursScheduleFieldProps) {
  return (
    <fieldset className={cn("space-y-4 rounded-2xl border border-primary/15 bg-white/60 p-4 sm:p-5", className)}>
      <legend className="font-meta text-sm font-semibold text-slate-800">{label}</legend>

      <div className="space-y-3">
        <p className="font-meta text-xs font-semibold uppercase tracking-wide text-primary">Hafta içi</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            name="weekdayStart"
            label="Başlangıç"
            required
            placeholder="Saat"
            options={TIME_SLOT_OPTIONS}
            value={value.weekday.start}
            onChange={(e) =>
              onChange({
                ...value,
                weekday: { ...value.weekday, start: e.target.value },
              })
            }
          />
          <SelectField
            name="weekdayEnd"
            label="Bitiş"
            required
            placeholder="Saat"
            options={TIME_SLOT_OPTIONS}
            value={value.weekday.end}
            onChange={(e) =>
              onChange({
                ...value,
                weekday: { ...value.weekday, end: e.target.value },
              })
            }
          />
        </div>
      </div>

      <div className="space-y-3 border-t border-primary/10 pt-4">
        <p className="font-meta text-xs font-semibold uppercase tracking-wide text-primary">Hafta sonu</p>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <input
            type="checkbox"
            className="mt-1 size-4 shrink-0 rounded border-primary/30 text-primary focus:ring-primary/30"
            checked={value.weekend.closed}
            onChange={(e) =>
              onChange({
                ...value,
                weekend: { ...value.weekend, closed: e.target.checked },
              })
            }
          />
          <span className="font-sans text-sm text-slate-700">
            <span className="font-meta font-semibold text-slate-900">Hafta sonu kapalı</span>
            <span className="mt-0.5 block text-slate-500">
              İşaretlerseniz cumartesi–pazar için ayrı saat girilmez.
            </span>
          </span>
        </label>

        {!value.weekend.closed ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              name="weekendStart"
              label="Başlangıç"
              required
              placeholder="Saat"
              options={TIME_SLOT_OPTIONS}
              value={value.weekend.start}
              onChange={(e) =>
                onChange({
                  ...value,
                  weekend: { ...value.weekend, start: e.target.value },
                })
              }
            />
            <SelectField
              name="weekendEnd"
              label="Bitiş"
              required
              placeholder="Saat"
              options={TIME_SLOT_OPTIONS}
              value={value.weekend.end}
              onChange={(e) =>
                onChange({
                  ...value,
                  weekend: { ...value.weekend, end: e.target.value },
                })
              }
            />
          </div>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="font-meta text-xs font-medium text-accent">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
