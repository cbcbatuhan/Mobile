"use client";

import { cn } from "@/lib/cn";

export type ToggleRowProps = {
  title: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  className?: string;
};

export function ToggleRow({ title, description, checked, onChange, className }: ToggleRowProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-primary/20 bg-gradient-to-r from-white to-muted p-4 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div>
        <p className="font-meta text-sm font-semibold text-slate-900">{title}</p>
        <p className="mt-1 font-sans text-sm text-slate-600">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-9 w-[4.25rem] shrink-0 items-center rounded-full border-2 px-1 transition",
          checked ? "border-primary bg-primary" : "border-primary/20 bg-muted",
        )}
      >
        <span
          className={cn(
            "inline-block h-6 w-6 rounded-full bg-white shadow transition-transform",
            checked ? "translate-x-7" : "translate-x-0",
          )}
        />
      </button>
    </div>
  );
}
