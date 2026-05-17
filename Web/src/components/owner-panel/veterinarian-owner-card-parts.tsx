"use client";

import { useState } from "react";
import type { Veterinarian, VeterinarianReviewSnippet } from "@/types/owner-panel";
import { cn } from "@/lib/cn";
import { formatDateTr } from "@/lib/format-tr";

function initialsFromName(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean);
  if (p.length === 0) return "?";
  if (p.length === 1) return (p[0][0] ?? "?").toUpperCase();
  return `${p[0][0] ?? ""}${p[1][0] ?? ""}`.toUpperCase() || "?";
}

export function VeterinarianCardLogo({
  vet,
  size = "lg",
  className,
}: {
  vet: Veterinarian;
  size?: "lg" | "sm";
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const url = vet.clinicLogoUrl?.trim() || "";
  const showImg = Boolean(url) && !broken;
  const dim = size === "lg" ? "size-[5.5rem] sm:size-28" : "size-14 sm:size-16";
  const label = (vet.clinicName || vet.name || "Klinik").trim();
  return (
    <div
      className={cn(
        "shrink-0 overflow-hidden rounded-3xl border border-white/80 bg-gradient-to-br from-slate-100 via-white to-primary/[0.14] shadow-md shadow-slate-900/10 ring-2 ring-slate-200/60 ring-offset-2 ring-offset-white",
        dim,
        className,
      )}
    >
      {showImg ? (
        <img
          src={url}
          alt={`${label} görseli`}
          className="size-full object-cover"
          onError={() => setBroken(true)}
        />
      ) : (
        <div className="flex size-full items-center justify-center bg-gradient-to-br from-primary/[0.08] to-accent/[0.12] font-meta text-lg font-bold text-primary sm:text-xl">
          {initialsFromName(vet.name || vet.clinicName || "K")}
        </div>
      )}
    </div>
  );
}

export function VeterinarianRatingRow({
  ratingAvg = 0,
  reviewCount = 0,
  compact,
}: {
  ratingAvg?: number;
  reviewCount?: number;
  compact?: boolean;
}) {
  const hasReviews = reviewCount > 0;
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", compact && "text-sm")}>
      <span className="text-lg leading-none text-amber-500" aria-hidden>
        ★
      </span>
      {hasReviews ? (
        <span className="font-sans text-sm font-semibold text-slate-800">
          {ratingAvg.toFixed(1)}
          <span className="font-normal text-slate-500"> / 5 · {reviewCount} değerlendirme</span>
        </span>
      ) : (
        <span className="font-sans text-xs text-slate-500">Henüz değerlendirme yok</span>
      )}
    </div>
  );
}

export function VeterinarianServiceBadges({ labels }: { labels?: string[] }) {
  if (!labels?.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {labels.map((label) => (
        <span
          key={label}
          className="rounded-full border border-primary/20 bg-primary/[0.08] px-2.5 py-0.5 font-meta text-[11px] font-semibold text-primary"
        >
          {label}
        </span>
      ))}
    </div>
  );
}

export function VeterinarianEmergencyBadge({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 font-meta text-[11px] font-bold uppercase tracking-wide",
        active ? "bg-rose-100 text-rose-900 ring-1 ring-rose-200" : "bg-slate-100 text-slate-600 ring-1 ring-slate-200/80",
      )}
    >
      Acil: {active ? "Evet" : "Hayır"}
    </span>
  );
}

function reviewDateLabel(iso: string): string {
  const d = (iso ?? "").trim();
  if (!d) return "—";
  const day = d.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return formatDateTr(day);
  try {
    const t = Date.parse(d);
    if (!Number.isNaN(t)) return formatDateTr(new Date(t).toISOString().slice(0, 10));
  } catch {
    /* ignore */
  }
  return d.slice(0, 16);
}

/** Son gelen yayınlanmış yorumlar (en fazla 3); bilgilendirici kart. */
export function VeterinarianRecentReviewsPanel({ reviews }: { reviews?: VeterinarianReviewSnippet[] }) {
  const list = (reviews ?? []).slice(0, 3);
  if (list.length === 0) {
    return (
      <aside
        className="rounded-2xl border border-dashed border-slate-200/90 bg-slate-50/70 px-4 py-3"
        aria-label="Son yorumlar"
      >
        <p className="font-meta text-xs font-bold uppercase tracking-wide text-slate-600">Son yorumlar</p>
        <p className="mt-1.5 font-sans text-sm leading-relaxed text-slate-600">
          Bu klinik için henüz yayınlanmış bir değerlendirme yok. Randevu veya ziyaret sonrası deneyiminizi paylaşarak diğer
          hayvan sahiplerine yardımcı olabilirsiniz.
        </p>
      </aside>
    );
  }
  return (
    <aside
      className="rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-50/95 to-white px-4 py-3 shadow-sm ring-1 ring-slate-100/80"
      aria-label="Son yorumlar"
    >
      <p className="font-meta text-xs font-bold uppercase tracking-wide text-slate-700">Son yorumlar</p>
      <p className="mt-0.5 font-sans text-xs leading-relaxed text-slate-500">
        Yayınlanmış değerlendirmelerden en yeniler (en fazla 3). Tüm yorumlar için profili açın.
      </p>
      <ul className="mt-3 space-y-2.5">
        {list.map((rev, idx) => (
          <li
            key={`${rev.date}-${idx}`}
            className="rounded-xl border border-slate-100 bg-white px-3 py-2.5 shadow-sm shadow-slate-100/80"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-meta text-xs font-semibold text-slate-800">{rev.author}</span>
              <span className="font-sans text-[11px] text-slate-500">{reviewDateLabel(rev.date)}</span>
            </div>
            <p className="mt-0.5 text-xs text-amber-600" aria-hidden>
              {"★".repeat(rev.stars)}
              <span className="sr-only">{rev.stars} / 5</span>
            </p>
            {rev.text ? (
              <p className="mt-1 line-clamp-3 font-sans text-sm leading-relaxed text-slate-700">{rev.text}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </aside>
  );
}
