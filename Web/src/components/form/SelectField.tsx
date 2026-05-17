"use client";

import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export type SelectOption = { value: string; label: string };

export type SelectFieldProps = Omit<ComponentProps<"select">, "className"> & {
  label: string;
  hint?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
};

export function SelectField({
  id,
  label,
  hint,
  error,
  options,
  placeholder,
  className,
  ...selectProps
}: SelectFieldProps) {
  const inputId = id ?? selectProps.name;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={inputId}
        className="block font-meta text-sm font-semibold text-slate-800"
      >
        {label}
        {selectProps.required ? (
          <span className="ml-0.5 font-normal text-accent" aria-hidden>
            *
          </span>
        ) : null}
      </label>
      <div className="relative">
        <select
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={
            [hint ? `${inputId}-hint` : null, error ? `${inputId}-error` : null]
              .filter(Boolean)
              .join(" ") || undefined
          }
          className={cn(
            "w-full appearance-none rounded-xl border bg-white px-4 py-3 pr-10 font-sans text-sm text-slate-900 shadow-sm outline-none transition",
            error
              ? "border-accent/70 ring-2 ring-accent/15 focus:border-accent focus:ring-accent/20"
              : "border-primary/15 focus:border-primary focus:ring-2 focus:ring-primary/15",
          )}
          {...selectProps}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <span
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
          aria-hidden
        >
          ▾
        </span>
      </div>
      {hint && !error ? (
        <p id={`${inputId}-hint`} className="font-sans text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={`${inputId}-error`}
          role="alert"
          className="font-meta text-xs font-medium text-accent"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
