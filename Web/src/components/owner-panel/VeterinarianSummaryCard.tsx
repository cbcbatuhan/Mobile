"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { Veterinarian } from "@/types/owner-panel";
import { cn } from "@/lib/cn";
import { VeterinarianCardLogo } from "@/components/owner-panel/veterinarian-owner-card-parts";

type VeterinarianSummaryCardProps = {
  vet: Veterinarian;
  linked: boolean;
  pendingRequest?: boolean;
  onRequestConnection: () => void;
  onUnlink?: () => void;
  onCancelRequest?: () => void;
  onOpenProfile: () => void;
  className?: string;
};

function MiniChip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-0.5 font-meta text-[10px] font-bold uppercase tracking-wide",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function VeterinarianSummaryCard({
  vet,
  linked,
  pendingRequest,
  onRequestConnection,
  onUnlink,
  onCancelRequest,
  onOpenProfile,
  className,
}: VeterinarianSummaryCardProps) {
  return (
    <Card
      className={cn(
        "relative flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200/70 bg-gradient-to-b from-white to-slate-50/90 p-0 shadow-md shadow-slate-900/[0.05] transition hover:border-primary/20 hover:shadow-lg sm:p-0",
        className,
      )}
    >
      <div className="h-0.5 w-full bg-gradient-to-r from-primary/70 to-accent/80" aria-hidden />

      <div className="flex flex-1 flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-5 sm:p-6">
        <VeterinarianCardLogo vet={vet} size="sm" className="shrink-0" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-meta text-[10px] font-bold uppercase tracking-[0.14em] text-primary/90">Veteriner</p>
            {linked ? <MiniChip className="bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200/70">Bağlı</MiniChip> : null}
            {pendingRequest && !linked ? (
              <MiniChip className="bg-amber-50 text-amber-950 ring-1 ring-amber-200/80">Bekliyor</MiniChip>
            ) : null}
          </div>
          <p className="font-meta text-lg font-bold leading-snug tracking-tight text-slate-900 sm:text-xl">{vet.name}</p>
          <p className="font-sans text-sm font-medium text-slate-600">{vet.clinicName || "—"}</p>
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-slate-100/90 bg-slate-50/60 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
        {linked ? (
          <Button type="button" variant="outline" size="md" onClick={onUnlink} className="w-full sm:w-auto">
            Bağlantıyı kaldır
          </Button>
        ) : pendingRequest ? (
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
            <span className="inline-flex w-fit items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 font-meta text-xs font-semibold text-amber-900">
              Onay bekleniyor
            </span>
            {onCancelRequest ? (
              <Button type="button" variant="ghost" size="md" onClick={onCancelRequest} className="w-full sm:ml-auto sm:w-auto">
                İsteği iptal et
              </Button>
            ) : null}
          </div>
        ) : (
          <Button type="button" variant="primary" size="md" onClick={onRequestConnection} className="w-full sm:w-auto">
            Bağlantı isteği
          </Button>
        )}
        <Button
          type="button"
          variant="accent"
          size="md"
          onClick={onOpenProfile}
          className="w-full font-meta sm:ml-auto sm:w-auto sm:min-w-[9rem]"
        >
          Profili gör
        </Button>
      </div>
    </Card>
  );
}
