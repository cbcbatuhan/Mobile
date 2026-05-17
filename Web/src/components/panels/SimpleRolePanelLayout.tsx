"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { BrandName } from "@/components/ui/BrandName";
import { LogoIcon } from "@/components/ui/LogoIcon";

type SimpleRolePanelLayoutProps = {
  roleLabel: string;
  /** Üst şerit sağında (ör. rol değiştir) */
  headerActions?: ReactNode;
  /** Başlık ile içerik arasında (ör. panel alt menüsü) */
  secondaryNav?: ReactNode;
  children: ReactNode;
};

export function SimpleRolePanelLayout({ roleLabel, headerActions, secondaryNav, children }: SimpleRolePanelLayoutProps) {
  return (
    <div className="relative min-h-screen w-full min-w-0 max-w-full overflow-x-hidden bg-muted/40">
      <div
        className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-primary/10 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-accent/10 blur-3xl"
        aria-hidden
      />

      <header className="relative z-10 border-b border-primary/10 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex w-full min-w-0 max-w-5xl flex-col gap-2 px-4 py-3 sm:gap-3 sm:px-6 lg:px-8">
          <div className="flex w-full min-w-0 items-start justify-between gap-3 sm:items-center">
            <Link href="/" className="flex min-w-0 items-center gap-2 text-primary">
              <LogoIcon />
              <BrandName className="min-w-0 text-xl font-semibold tracking-tight sm:text-2xl" />
            </Link>
            <div className="shrink-0 text-right">
              <p className="font-meta text-xs font-semibold uppercase tracking-wide text-primary">
                Panel
              </p>
              <p className="font-meta text-sm font-bold text-slate-900">{roleLabel}</p>
            </div>
          </div>
          {headerActions ? <div className="min-w-0">{headerActions}</div> : null}
        </div>
      </header>

      {secondaryNav ? (
        <div className="relative z-10 border-b border-primary/10 bg-white/90 backdrop-blur-md">
          <div className="mx-auto w-full min-w-0 max-w-5xl px-4 py-3 sm:px-6 lg:px-8">{secondaryNav}</div>
        </div>
      ) : null}

      <main className="relative z-10 mx-auto w-full min-w-0 max-w-5xl overflow-x-hidden px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {children}
      </main>
    </div>
  );
}
