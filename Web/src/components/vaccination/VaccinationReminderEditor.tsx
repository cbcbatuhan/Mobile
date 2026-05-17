"use client";

import { SelectField } from "@/components/form/SelectField";
import { TextField } from "@/components/form/TextField";
import { cn } from "@/lib/cn";
import type { VaccinationReminderPrefs, VaccineReminderUnit } from "@/types/vaccination";

type VaccinationReminderEditorProps = {
  value: VaccinationReminderPrefs;
  onChange: (next: VaccinationReminderPrefs) => void;
  disabled?: boolean;
  className?: string;
};

const UNIT_OPTIONS: { value: VaccineReminderUnit; label: string }[] = [
  { value: "days", label: "gün önce" },
  { value: "hours", label: "saat önce" },
];

export function VaccinationReminderEditor({
  value,
  onChange,
  disabled,
  className,
}: VaccinationReminderEditorProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-amber-200/70 bg-gradient-to-br from-amber-50/90 via-white to-white p-4 sm:p-5",
        className,
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-meta text-sm font-bold text-slate-900">Hatırlatma</p>
          <p className="mt-1 font-sans text-xs leading-relaxed text-slate-600">
            Bildirimleri dilediğiniz zaman kapatabilir; tetiklenme zamanını basitçe
            seçebilirsiniz.
          </p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 rounded-full border border-amber-200/80 bg-white px-4 py-2 font-meta text-sm font-semibold text-slate-800 shadow-sm">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-amber-300 text-primary focus:ring-primary"
            checked={value.enabled}
            disabled={disabled}
            onChange={(e) => onChange({ ...value, enabled: e.target.checked })}
          />
          Açık
        </label>
      </div>

      <div
        className={cn(
          "mt-4 grid gap-4 sm:grid-cols-2",
          !value.enabled && "pointer-events-none opacity-45",
        )}
      >
        <TextField
          label="Ne kadar önce?"
          name="reminderAmount"
          type="number"
          inputMode="numeric"
          min={1}
          max={value.unit === "hours" ? 168 : 90}
          disabled={disabled}
          value={String(value.value)}
          onChange={(e) => {
            const n = Math.max(1, Number(e.target.value) || 1);
            onChange({ ...value, value: n });
          }}
        />
        <SelectField
          label="Birim"
          name="reminderUnit"
          options={UNIT_OPTIONS}
          value={value.unit}
          disabled={disabled}
          onChange={(e) => onChange({ ...value, unit: e.target.value as VaccineReminderUnit })}
        />
      </div>
    </div>
  );
}
