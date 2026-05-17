"use client";

import { cn } from "@/lib/cn";

export type BinaryChoiceFieldProps = {
  label: string;
  name: string;
  value: boolean | null;
  onChange: (value: boolean) => void;
  yesLabel?: string;
  noLabel?: string;
  error?: string;
  className?: string;
  required?: boolean;
};

export function BinaryChoiceField({
  label,
  name,
  value,
  onChange,
  yesLabel = "Evet",
  noLabel = "Hayır",
  error,
  className,
  required,
}: BinaryChoiceFieldProps) {
  return (
    <fieldset className={cn("space-y-2", className)}>
      <legend className="block font-meta text-sm font-semibold text-slate-800">
        {label}
        {required ? (
          <span className="ml-0.5 font-normal text-accent" aria-hidden>
            *
          </span>
        ) : null}
      </legend>
      <div className="flex flex-wrap gap-3">
        <label
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 font-meta text-sm font-semibold transition",
            value === true
              ? "border-primary bg-primary text-white shadow-md shadow-primary/20"
              : "border-primary/15 bg-white text-slate-700 hover:border-primary/30",
          )}
        >
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={value === true}
            onChange={() => onChange(true)}
          />
          {yesLabel}
        </label>
        <label
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 font-meta text-sm font-semibold transition",
            value === false
              ? "border-primary bg-primary text-white shadow-md shadow-primary/20"
              : "border-primary/15 bg-white text-slate-700 hover:border-primary/30",
          )}
        >
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={value === false}
            onChange={() => onChange(false)}
          />
          {noLabel}
        </label>
      </div>
      {error ? (
        <p role="alert" className="font-meta text-xs font-medium text-accent">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
