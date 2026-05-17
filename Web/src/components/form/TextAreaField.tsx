"use client";

import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export type TextAreaFieldProps = Omit<ComponentProps<"textarea">, "className"> & {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
};

export function TextAreaField({
  id,
  label,
  hint,
  error,
  className,
  ...areaProps
}: TextAreaFieldProps) {
  const inputId = id ?? areaProps.name;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={inputId}
        className="block font-meta text-sm font-semibold text-slate-800"
      >
        {label}
        {areaProps.required ? (
          <span className="ml-0.5 font-normal text-accent" aria-hidden>
            *
          </span>
        ) : null}
      </label>
      <textarea
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={
          [hint ? `${inputId}-hint` : null, error ? `${inputId}-error` : null]
            .filter(Boolean)
            .join(" ") || undefined
        }
        className={cn(
          "min-h-[120px] w-full resize-y rounded-xl border bg-white px-4 py-3 font-sans text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400",
          error
            ? "border-accent/70 ring-2 ring-accent/15 focus:border-accent focus:ring-accent/20"
            : "border-primary/15 focus:border-primary focus:ring-2 focus:ring-primary/15",
        )}
        {...areaProps}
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
