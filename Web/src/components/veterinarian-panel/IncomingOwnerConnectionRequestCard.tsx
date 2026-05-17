"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { OwnerToVetConnectionRequest } from "@/types/vet-connections";

type IncomingOwnerConnectionRequestCardProps = {
  request: OwnerToVetConnectionRequest;
  formatWhen: (iso: string) => string;
  onAccept: () => Promise<void>;
  onReject: () => Promise<void>;
};

function initialsFromName(first: string, last: string, fallback: string): string {
  const a = first.trim()[0] ?? "";
  const b = last.trim()[0] ?? "";
  const pair = `${a}${b}`.toUpperCase();
  if (pair) return pair;
  const f = fallback.trim();
  if (f.length >= 2) return f.slice(0, 2).toUpperCase();
  return f.slice(0, 1).toUpperCase() || "?";
}

export function IncomingOwnerConnectionRequestCard({
  request: r,
  formatWhen,
  onAccept,
  onReject,
}: IncomingOwnerConnectionRequestCardProps) {
  const p = r.ownerProfile;
  const [imgBroken, setImgBroken] = useState(false);
  const [busy, setBusy] = useState<null | "accept" | "reject">(null);

  const locationLine = [p.city, p.district].filter((x) => x.trim()).join(" · ");
  const showAbout = p.about.trim().length > 0;

  async function run(which: "accept" | "reject") {
    setBusy(which);
    try {
      if (which === "accept") await onAccept();
      else await onReject();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-xl border border-amber-200/90 bg-amber-50/40 p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 gap-4">
          <div className="shrink-0">
            {p.avatarUrl && !imgBroken ? (
              <img
                src={p.avatarUrl}
                alt=""
                className="h-16 w-16 rounded-2xl border border-white/80 object-cover shadow-sm"
                onError={() => setImgBroken(true)}
              />
            ) : (
              <div
                className={cn(
                  "flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/20",
                  "bg-gradient-to-br from-primary/25 to-accent/20 font-meta text-lg font-bold text-primary",
                )}
                aria-hidden
              >
                {initialsFromName(p.firstName, p.lastName, p.displayName)}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <p className="font-meta text-xs font-semibold uppercase text-slate-500">Hayvan sahibi</p>
              <p className="font-meta text-lg font-bold text-slate-900">{p.displayName || "İsim belirtilmemiş"}</p>
              <p className="font-mono text-xs text-slate-600">
                AnimaBuddy ID: <span className="font-semibold">{r.ownerAnimaBuddyId || "—"}</span>
              </p>
            </div>
            <dl className="grid gap-1.5 font-sans text-sm text-slate-700 sm:grid-cols-1">
              <div>
                <dt className="font-meta text-[11px] font-bold uppercase text-slate-500">E-posta</dt>
                <dd className="break-all">
                  {p.email.trim() ? (
                    <a href={`mailto:${p.email}`} className="text-primary underline-offset-2 hover:underline">
                      {p.email}
                    </a>
                  ) : (
                    <span className="text-slate-500">Eklenmemiş</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-meta text-[11px] font-bold uppercase text-slate-500">Telefon</dt>
                <dd>
                  {p.phone.trim() ? (
                    <a href={`tel:${p.phone.replace(/\s/g, "")}`} className="text-primary underline-offset-2 hover:underline">
                      {p.phone}
                    </a>
                  ) : (
                    <span className="text-slate-500">Eklenmemiş</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-meta text-[11px] font-bold uppercase text-slate-500">Konum</dt>
                <dd>
                  {locationLine ? (
                    <span>{locationLine}</span>
                  ) : (
                    <span className="text-slate-500">İl / ilçe eklenmemiş</span>
                  )}
                </dd>
              </div>
              {showAbout ? (
                <div>
                  <dt className="font-meta text-[11px] font-bold uppercase text-slate-500">Hakkımda</dt>
                  <dd className="line-clamp-4 whitespace-pre-wrap text-slate-700">{p.about}</dd>
                </div>
              ) : (
                <div>
                  <dt className="font-meta text-[11px] font-bold uppercase text-slate-500">Hakkımda</dt>
                  <dd className="text-slate-500">Henüz yazılmamış</dd>
                </div>
              )}
            </dl>
            {r.message ? (
              <p className="rounded-lg border border-amber-200/60 bg-white/70 px-3 py-2 font-sans text-sm text-slate-800">
                <span className="font-semibold text-slate-900">İstek notu: </span>
                {r.message}
              </p>
            ) : null}
            <p className="font-sans text-xs text-slate-500">İstek tarihi: {formatWhen(r.createdAt)}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col sm:items-stretch">
          <Button
            type="button"
            size="md"
            variant="primary"
            disabled={busy !== null}
            onClick={() => void run("accept")}
          >
            {busy === "accept" ? "Kaydediliyor…" : "Kabul et"}
          </Button>
          <Button type="button" size="md" variant="ghost" disabled={busy !== null} onClick={() => void run("reject")}>
            {busy === "reject" ? "Kaydediliyor…" : "Reddet"}
          </Button>
        </div>
      </div>
    </div>
  );
}
