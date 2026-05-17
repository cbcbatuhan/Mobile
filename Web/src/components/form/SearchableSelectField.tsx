"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export type SearchableSelectOption = { value: string; label: string };

export type SearchableSelectFieldProps = {
  label: string;
  hint?: string;
  error?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  /** Arama kutusu boşken gösterilecek kısa metin */
  searchPlaceholder?: string;
  options: SearchableSelectOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
  /** Liste boş veya eşleşme yokken */
  emptyMessage?: string;
};

function normalizeTr(s: string): string {
  return s.trim().toLocaleLowerCase("tr-TR");
}

export function SearchableSelectField({
  label,
  hint,
  error,
  name,
  required,
  disabled,
  placeholder = "Seçin…",
  searchPlaceholder = "Ara…",
  options,
  value,
  onChange,
  className,
  emptyMessage = "Sonuç bulunamadı.",
}: SearchableSelectFieldProps) {
  const reactId = useId();
  const baseId = name ?? `searchable-select-${reactId}`;
  const listboxId = `${baseId}-listbox`;
  const filterInputId = `${baseId}-filter`;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedLabel = useMemo(() => {
    if (!value) return "";
    return options.find((o) => o.value === value)?.label ?? value;
  }, [options, value]);

  const filtered = useMemo(() => {
    const q = normalizeTr(query);
    if (!q) return options;
    return options.filter((o) => normalizeTr(o.label).includes(q));
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => searchInputRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onDocMouseDown(ev: MouseEvent) {
      const el = rootRef.current;
      if (!el || el.contains(ev.target as Node)) return;
      setOpen(false);
      setQuery("");
    }
    function onKey(ev: KeyboardEvent) {
      if (ev.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function handleSelect(next: string) {
    onChange(next);
    setOpen(false);
    setQuery("");
  }

  return (
    <div ref={rootRef} className={cn("relative space-y-1.5", className)}>
      <label htmlFor={baseId} className="block font-meta text-sm font-semibold text-slate-800">
        {label}
        {required ? (
          <span className="ml-0.5 font-normal text-accent" aria-hidden>
            *
          </span>
        ) : null}
      </label>

      <div className="relative">
        <button
          type="button"
          id={baseId}
          name={name}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-describedby={
            [hint ? `${baseId}-hint` : null, error ? `${baseId}-error` : null]
              .filter(Boolean)
              .join(" ") || undefined
          }
          disabled={disabled}
          onClick={() => {
            if (disabled) return;
            setOpen((o) => !o);
          }}
          className={cn(
            "flex w-full items-center justify-between gap-2 rounded-xl border bg-white px-4 py-3 text-left font-sans text-sm shadow-sm outline-none transition",
            disabled && "cursor-not-allowed opacity-60",
            error
              ? "border-accent/70 ring-2 ring-accent/15 focus-visible:border-accent focus-visible:ring-accent/20"
              : "border-primary/15 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15",
          )}
        >
          <span className={cn("min-w-0 flex-1 truncate", !value && "text-slate-400")}>
            {value ? selectedLabel : placeholder}
          </span>
          <span className="shrink-0 text-slate-500" aria-hidden>
            ▾
          </span>
        </button>

        {open ? (
          <div
            id={listboxId}
            role="listbox"
            className="absolute z-50 mt-1 w-full overflow-hidden rounded-xl border border-primary/20 bg-white shadow-lg shadow-primary/10 ring-1 ring-black/5"
          >
            <div className="border-b border-slate-100 p-2">
              <input
                ref={searchInputRef}
                id={filterInputId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={`${label} listesinde ara`}
                className="w-full rounded-lg border border-primary/15 bg-muted/40 px-3 py-2 font-sans text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/15"
                autoComplete="off"
                aria-autocomplete="list"
              />
            </div>
            <ul
              className="max-h-60 overflow-y-auto py-1"
              aria-label={`${label} seçenekleri`}
            >
              {filtered.length === 0 ? (
                <li className="px-4 py-3 font-sans text-sm text-slate-500">{emptyMessage}</li>
              ) : (
                filtered.map((opt) => {
                  const active = opt.value === value;
                  return (
                    <li key={opt.value} role="presentation">
                      <button
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={cn(
                          "flex w-full px-4 py-2.5 text-left font-sans text-sm transition",
                          active ? "bg-primary/10 font-medium text-primary" : "text-slate-800 hover:bg-muted/80",
                        )}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSelect(opt.value)}
                      >
                        {opt.label}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        ) : null}
      </div>

      {hint && !error ? (
        <p id={`${baseId}-hint`} className="font-sans text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${baseId}-error`} role="alert" className="font-meta text-xs font-medium text-accent">
          {error}
        </p>
      ) : null}
    </div>
  );
}
