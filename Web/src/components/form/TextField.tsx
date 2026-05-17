"use client";

import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export type TextFieldProps = Omit<ComponentProps<"input">, "className"> & {
  label: string;
  hint?: string;
  error?: string;
  inputClassName?: string;
  className?: string;
};

export function TextField({
  id,
  label,
  hint,
  error,
  className,
  inputClassName,
  ...inputProps
}: TextFieldProps) {
  const inputId = id ?? inputProps.name;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={inputId}
        className="block font-meta text-sm font-semibold text-slate-800"
      >
        {label}
        {inputProps.required ? (
          <span className="ml-0.5 font-normal text-accent" aria-hidden>
            *
          </span>
        ) : null}
      </label>
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={
          [hint ? `${inputId}-hint` : null, error ? `${inputId}-error` : null]
            .filter(Boolean)
            .join(" ") || undefined
        }
        className={cn(
          "w-full rounded-xl border bg-white px-4 py-3 font-sans text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400",
          error
            ? "border-accent/70 ring-2 ring-accent/15 focus:border-accent focus:ring-accent/20"
            : "border-primary/15 focus:border-primary focus:ring-2 focus:ring-primary/15",
          inputClassName,
        )}
        {...inputProps}
      />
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
