"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { Veterinarian } from "@/types/owner-panel";
import { cn } from "@/lib/cn";
import { VeterinarianCardLogo } from "@/components/owner-panel/veterinarian-owner-card-parts";

export type VeterinarianDirectoryCardProps = {
  vet: Veterinarian;
  favorited: boolean;
  /** Favori API çağrısı sürerken */
  favoriteBusy?: boolean;
  linked: boolean;
  pendingInvite: boolean;
  onToggleFavorite: () => void;
  onSendConnectionRequest: () => void;
  onCancelConnectionRequest: () => void;
  onRemoveConnection: () => void;
  /** Premium: detay sayfasına; Free: upsell tetiklenir (üst bileşen). */
  onOpenProfile: () => void;
  className?: string;
};

function StatusChip({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 font-meta text-[11px] font-semibold tracking-wide",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function VeterinarianDirectoryCard({
  vet,
  favorited,
  favoriteBusy,
  linked,
  pendingInvite,
  onToggleFavorite,
  onSendConnectionRequest,
  onCancelConnectionRequest,
  onRemoveConnection,
  onOpenProfile,
  className,
}: VeterinarianDirectoryCardProps) {
  return (
    <Card
      className={cn(
        /* Card varsayılan p-6; accent şeridi ve alt bar kenara oturmalı */
        "relative flex h-full min-h-0 flex-col overflow-hidden rounded-3xl border border-slate-200/70 bg-gradient-to-b from-white via-white to-slate-50/90 p-0 shadow-lg shadow-slate-900/[0.06] transition duration-200 sm:p-0",
        "hover:border-primary/25 hover:shadow-xl hover:shadow-primary/[0.08]",
        favorited && "border-amber-300/80 shadow-md shadow-amber-200/35",
        linked && !favorited && "border-primary/35 shadow-md shadow-primary/[0.1]",
        className,
      )}
    >
      <div
        className="h-1 w-full shrink-0 bg-gradient-to-r from-primary/80 via-primary to-accent/90"
        aria-hidden
      />

      <div className="flex flex-row items-start gap-4 p-5 sm:gap-5 sm:p-6">
        <VeterinarianCardLogo vet={vet} size="lg" className="shrink-0" />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="font-meta text-[11px] font-bold uppercase tracking-[0.12em] text-primary/85">
              Onaylı veteriner
            </p>
            <h3 className="mt-1.5 font-meta text-lg font-bold leading-snug tracking-tight text-slate-900 sm:text-xl">
              {vet.name}
            </h3>
            <p className="mt-1 font-sans text-sm font-medium leading-relaxed text-slate-600 sm:text-[15px]">
              {vet.clinicName || "—"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {linked ? (
              <StatusChip className="bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200/80">Bağlısınız</StatusChip>
            ) : null}
            {pendingInvite && !linked ? (
              <StatusChip className="bg-amber-50 text-amber-950 ring-1 ring-amber-200/90">İstek beklemede</StatusChip>
            ) : null}
            {favorited ? (
              <StatusChip className="bg-amber-50/90 text-amber-900 ring-1 ring-amber-300/50">★ Favoriniz</StatusChip>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-auto border-t border-slate-100/90 bg-slate-50/70 px-4 py-4 sm:px-5">
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onToggleFavorite}
              disabled={favoriteBusy}
              aria-busy={favoriteBusy || undefined}
              aria-pressed={favorited}
              className={cn(
                "inline-flex min-h-11 w-full items-center justify-center rounded-full border px-3 py-2 font-meta text-xs font-semibold transition",
                favorited
                  ? "border-amber-300/80 bg-amber-50 text-amber-950 hover:bg-amber-100"
                  : "border-slate-200 bg-white text-slate-600 hover:border-primary/30 hover:bg-white hover:text-primary",
                favoriteBusy && "cursor-wait opacity-80",
              )}
            >
              {favoriteBusy ? "Kaydediliyor…" : favorited ? "★ Favoriden çıkar" : "☆ Favoriye ekle"}
            </button>
            {linked ? (
              <Button type="button" variant="outline" size="md" onClick={onRemoveConnection} className="w-full">
                Bağlantıyı kaldır
              </Button>
            ) : pendingInvite ? (
              <Button type="button" variant="ghost" size="md" onClick={onCancelConnectionRequest} className="w-full">
                İsteği iptal et
              </Button>
            ) : (
              <Button type="button" variant="primary" size="md" onClick={onSendConnectionRequest} className="w-full">
                Bağlantı isteği
              </Button>
            )}
          </div>
          <Button type="button" variant="accent" size="md" onClick={onOpenProfile} className="w-full font-meta">
            Profili gör
          </Button>
        </div>
      </div>
    </Card>
  );
}
