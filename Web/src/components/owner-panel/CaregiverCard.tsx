"use client";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { Caregiver } from "@/types/owner-panel";
import { cn } from "@/lib/cn";

const AVAIL: Record<Caregiver["availability"], string> = {
  musait: "Müsait",
  sinirli: "Sınırlı",
  musait_degil: "Müsait değil",
};

type CaregiverCardProps = {
  caregiver: Caregiver;
  favorited: boolean;
  /** Favori listesinde veya kartta favori vurgusu */
  highlightFavorite?: boolean;
  /** Sunucu isteği sürerken buton kilitlenir */
  favoriteBusy?: boolean;
  onToggleFavorite: () => void;
  /** Profil ayrıntı (modal) */
  onViewProfile: () => void;
  /** Premium: mesajlar sayfasına yönlendirme öncesi bağlantı kurulumu */
  onMessage?: () => void;
  messageBusy?: boolean;
  className?: string;
};

function bioPreview(text: string, max = 140): string {
  const t = text.trim();
  if (!t) return "";
  if (t.length <= max) return t;
  return `${t.slice(0, max).trim()}…`;
}

export function CaregiverCard({
  caregiver,
  favorited,
  highlightFavorite,
  favoriteBusy,
  onToggleFavorite,
  onViewProfile,
  onMessage,
  messageBusy,
  className,
}: CaregiverCardProps) {
  const initials = caregiver.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "?";

  return (
    <Card
      className={cn(
        "flex h-full flex-col border-primary/24 bg-gradient-to-br from-primary/[0.20] via-white to-muted p-5 shadow-lg shadow-primary/22 sm:p-6",
        highlightFavorite && "ring-2 ring-amber-400/50",
        className,
      )}
    >
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onViewProfile}
          className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-primary/15 bg-primary/10 text-center font-meta text-lg font-bold text-primary shadow-inner"
          aria-label={`${caregiver.name} profilini aç`}
        >
          {caregiver.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={caregiver.avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="leading-[4rem]">{initials}</span>
          )}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onViewProfile}
              className="text-left font-meta text-lg font-bold text-slate-900 underline-offset-2 hover:underline"
            >
              {caregiver.name}
            </button>
            {favorited ? (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 font-meta text-[10px] font-semibold uppercase tracking-wide text-amber-900">
                Favori
              </span>
            ) : null}
          </div>
          <p className="mt-1 font-sans text-sm text-slate-600">
            {caregiver.city} · {caregiver.district}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 font-meta font-semibold text-primary">
              ★ {caregiver.rating.toFixed(1)}
              {caregiver.reviewCount > 0 ? (
                <span className="font-normal text-slate-600"> ({caregiver.reviewCount})</span>
              ) : null}
            </span>
            {caregiver.experienceYears > 0 ? (
              <span className="rounded-full bg-white/80 px-2 py-0.5 font-meta text-[11px] font-semibold text-slate-700">
                {caregiver.experienceYears} yıl deneyim
              </span>
            ) : null}
            {caregiver.priceFromLabel ? (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-meta text-[11px] font-semibold text-emerald-900">
                {caregiver.priceFromLabel}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <p className="mt-3 font-sans text-sm font-semibold leading-snug text-slate-800">{caregiver.headline}</p>

      {caregiver.serviceLabels.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Hizmet türleri">
          {caregiver.serviceLabels.slice(0, 6).map((label) => (
            <li
              key={label}
              className="rounded-full border border-primary/15 bg-white/90 px-2 py-0.5 font-meta text-[10px] font-semibold uppercase tracking-wide text-primary"
            >
              {label}
            </li>
          ))}
          {caregiver.serviceLabels.length > 6 ? (
            <li className="rounded-full bg-muted px-2 py-0.5 font-meta text-[10px] text-slate-600">
              +{caregiver.serviceLabels.length - 6}
            </li>
          ) : null}
        </ul>
      ) : null}

      <p className="mt-3 font-meta text-xs font-semibold text-slate-500">
        Müsaitlik: <span className="text-slate-800">{AVAIL[caregiver.availability]}</span>
        {caregiver.availabilityNote ? (
          <span className="mt-0.5 block font-sans font-normal leading-relaxed text-slate-600">
            {caregiver.availabilityNote}
          </span>
        ) : null}
      </p>

      {caregiver.serviceAreas ? (
        <p className="mt-1 font-sans text-xs text-slate-500">
          <span className="font-meta font-semibold text-slate-600">Bölge: </span>
          {caregiver.serviceAreas}
        </p>
      ) : null}

      {bioPreview(caregiver.bio) ? (
        <p className="mt-2 font-sans text-sm leading-relaxed text-slate-700">{bioPreview(caregiver.bio)}</p>
      ) : null}

      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        <Button
          type="button"
          variant={favorited ? "primary" : "outline"}
          size="md"
          onClick={onToggleFavorite}
          disabled={favoriteBusy}
          aria-busy={favoriteBusy || undefined}
          aria-pressed={favorited}
        >
          {favoriteBusy ? "Kaydediliyor…" : favorited ? "Favorilerde" : "Favoriye ekle"}
        </Button>
        <Button type="button" variant="ghost" size="md" onClick={onViewProfile} className="text-slate-800">
          Profil
        </Button>
        {onMessage ? (
          <Button
            type="button"
            variant="accent"
            size="md"
            onClick={onMessage}
            disabled={messageBusy}
            aria-busy={messageBusy || undefined}
          >
            {messageBusy ? "Açılıyor…" : "Mesaj gönder"}
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
