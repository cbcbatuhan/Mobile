import Link from "next/link";
import type { ReactNode } from "react";
import { BrandName } from "@/components/ui/BrandName";
import { LogoIcon } from "@/components/ui/LogoIcon";
import { cn } from "@/lib/cn";

type AuthShellProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
};

export function AuthShell({ title, subtitle, children, className }: AuthShellProps) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div
        className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-primary/15 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-accent/15 blur-3xl"
        aria-hidden
      />

      <header className="relative z-10 border-b border-primary/10 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2 text-primary">
            <LogoIcon />
            <BrandName className="text-xl font-semibold tracking-tight sm:text-2xl" />
          </Link>
          <Link
            href="/"
            className="font-meta text-sm font-semibold text-slate-600 transition hover:text-primary"
          >
            Ana sayfa
          </Link>
        </div>
      </header>

      <main
        className={cn(
          "relative z-10 mx-auto flex w-full max-w-lg flex-col px-4 py-10 sm:px-6 lg:px-8 lg:py-14",
          "lg:max-w-xl",
          className,
        )}
      >
        <div className="mb-8 text-center">
          <p className="font-meta text-xs font-semibold uppercase tracking-[0.22em] text-primary">
            AnimaBuddy
          </p>
          <h1 className="mt-3 font-meta text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-3 font-sans text-base leading-relaxed text-slate-600">
              {subtitle}
            </p>
          ) : null}
        </div>
        {children}
      </main>
    </div>
  );
}
