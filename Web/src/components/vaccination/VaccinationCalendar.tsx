"use client";

import { useMemo } from "react";
import { cn } from "@/lib/cn";
import { parseIsoDate, toIsoDateInLocal } from "@/lib/vaccination-dates";
import type { VaccinationStatus } from "@/types/vaccination";

export type CalendarDayMarker = {
  status: VaccinationStatus;
  kind: "application" | "next";
};

type VaccinationCalendarProps = {
  /** Ayın ilk günü (yerel) */
  anchorMonth: Date;
  onAnchorMonthChange: (next: Date) => void;
  /** yyyy-MM-dd → işaretler */
  markersByDate: Record<string, CalendarDayMarker[]>;
  selectedDate: string | null;
  onSelectDate: (iso: string | null) => void;
  className?: string;
};

const WEEKDAYS = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"] as const;

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function daysInMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

/** Pazartesi = 0 … Pazar = 6 */
function mondayBasedWeekdayIndex(d: Date) {
  const js = d.getDay();
  return js === 0 ? 6 : js - 1;
}

const toneDot: Record<VaccinationStatus, string> = {
  yapildi: "bg-emerald-500",
  yaklasiyor: "bg-amber-500",
  gecikti: "bg-rose-500",
  onay_bekleniyor: "bg-slate-400",
  bugun: "bg-sky-500 ring-1 ring-sky-200",
};

export function VaccinationCalendar({
  anchorMonth,
  onAnchorMonthChange,
  markersByDate,
  selectedDate,
  onSelectDate,
  className,
}: VaccinationCalendarProps) {
  const { title, cells } = useMemo(() => {
    const first = startOfMonth(anchorMonth);
    const lead = mondayBasedWeekdayIndex(first);
    const dim = daysInMonth(anchorMonth);
    const totalCells = Math.ceil((lead + dim) / 7) * 7;
    const list: { iso: string | null; inMonth: boolean }[] = [];
    for (let i = 0; i < totalCells; i += 1) {
      const dayNum = i - lead + 1;
      if (dayNum < 1 || dayNum > dim) {
        list.push({ iso: null, inMonth: false });
      } else {
        const cell = new Date(anchorMonth.getFullYear(), anchorMonth.getMonth(), dayNum);
        list.push({ iso: toIsoDateInLocal(cell), inMonth: true });
      }
    }
    const titleFmt = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" }).format(
      anchorMonth,
    );
    return { title: titleFmt, cells: list };
  }, [anchorMonth]);

  function prevMonth() {
    const d = startOfMonth(anchorMonth);
    d.setMonth(d.getMonth() - 1);
    onAnchorMonthChange(d);
  }

  function nextMonth() {
    const d = startOfMonth(anchorMonth);
    d.setMonth(d.getMonth() + 1);
    onAnchorMonthChange(d);
  }

  const todayIso = toIsoDateInLocal(new Date());

  return (
    <div
      className={cn(
        "rounded-[1.35rem] border border-amber-100/90 bg-gradient-to-br from-white via-amber-50/40 to-primary/[0.12] p-4 shadow-lg shadow-amber-900/5 sm:p-5",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={prevMonth}
          className="rounded-full border border-amber-200/80 bg-white px-3 py-1.5 font-meta text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-amber-50"
          aria-label="Önceki ay"
        >
          ‹
        </button>
        <p className="font-meta text-base font-bold capitalize text-slate-900 sm:text-lg">
          {title}
        </p>
        <button
          type="button"
          onClick={nextMonth}
          className="rounded-full border border-amber-200/80 bg-white px-3 py-1.5 font-meta text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-amber-50"
          aria-label="Sonraki ay"
        >
          ›
        </button>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1 text-center font-meta text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((cell, idx) => {
          if (!cell.iso) {
            return <div key={`empty-${idx}`} className="aspect-square rounded-xl bg-white/30" />;
          }
          const marks = markersByDate[cell.iso] ?? [];
          const isSelected = selectedDate === cell.iso;
          const isToday = cell.iso === todayIso;
          return (
            <button
              key={cell.iso}
              type="button"
              onClick={() => onSelectDate(isSelected ? null : cell.iso)}
              className={cn(
                "flex aspect-square flex-col items-center justify-center rounded-xl border text-sm font-semibold transition",
                cell.inMonth ? "text-slate-800" : "text-slate-400",
                isSelected
                  ? "border-primary bg-primary text-white shadow-md shadow-primary/25"
                  : "border-transparent bg-white/70 hover:border-amber-200 hover:bg-white",
                isToday && !isSelected && "ring-2 ring-amber-300/80",
              )}
            >
              <span>{parseIsoDate(cell.iso).getDate()}</span>
              {marks.length ? (
                <span className="mt-1 flex gap-0.5" aria-hidden>
                  {marks.slice(0, 3).map((m, i) => (
                    <span key={i} className={cn("h-1.5 w-1.5 rounded-full", toneDot[m.status])} />
                  ))}
                </span>
              ) : (
                <span className="mt-1 h-1.5" aria-hidden />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap gap-3 border-t border-amber-100/80 pt-3 font-sans text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Uygulandı / rahat
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-sky-500 ring-1 ring-sky-200" /> Bugün
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-500" /> Yaklaşan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-500" /> Geciken
        </span>
      </div>
    </div>
  );
}
