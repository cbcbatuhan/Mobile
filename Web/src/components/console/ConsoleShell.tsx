"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { CONSOLE_NAV } from "@/lib/console/nav";
import { consoleRolesCanAccess } from "@/lib/console/rbac";
import type { ConsoleSessionUser } from "@/types/console";
import { ConsoleNavIcon } from "@/components/console/ConsoleNavIcon";

type Props = {
  session: ConsoleSessionUser;
  children: ReactNode;
};

export function ConsoleShell({ session, children }: Props) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const visibleNav = CONSOLE_NAV.filter((item) => consoleRolesCanAccess(session.roles, item.feature));

  return (
    <div className="flex min-h-[100dvh] bg-slate-950 text-slate-100">
      {mobileOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          aria-label="Menüyü kapat"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 max-w-[85vw] flex-col border-r border-slate-800/80 bg-slate-900/95 backdrop-blur transition-transform lg:sticky lg:top-0 lg:z-0 lg:h-[100dvh] lg:max-w-none lg:translate-x-0 lg:bg-slate-900/60",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        <div className="flex items-center gap-2 border-b border-slate-800/80 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/20 text-sm font-semibold text-indigo-200 ring-1 ring-indigo-400/30">
            AB
          </div>
          <div className="min-w-0">
            <p className="truncate font-meta text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
              AnimaBuddy
            </p>
            <p className="truncate font-meta text-sm font-semibold text-white">Yönetim Konsolu</p>
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-4" aria-label="Konsol menüsü">
          {visibleNav.map((item) => {
            const active = pathname === item.href || (item.href !== "/console" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 font-meta text-sm transition",
                  active
                    ? "bg-indigo-500/15 text-white ring-1 ring-indigo-400/35"
                    : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100",
                )}
              >
                <ConsoleNavIcon name={item.icon} className={active ? "text-indigo-200" : "text-slate-500"} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-800/80 p-4 text-xs text-slate-500">
          Oturum: <span className="text-slate-300">{session.email}</span>
          <div className="mt-1 font-mono text-[10px] text-slate-600">
            Roller: {session.roles.join(", ") || "—"}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-950/90 px-4 py-3 backdrop-blur lg:px-8">
          <div className="min-w-0 lg:hidden">
            <p className="font-meta text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Konsol</p>
            <p className="truncate text-sm font-semibold text-white">AnimaBuddy</p>
          </div>
          <div className="hidden min-w-0 lg:block" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="rounded-lg border border-slate-700/80 px-3 py-2 font-meta text-xs font-medium text-slate-200 lg:hidden"
              onClick={() => setMobileOpen(true)}
            >
              Menü
            </button>
            <a
              href="/api/console/auth/logout"
              className="rounded-lg border border-slate-700/80 px-3 py-2 font-meta text-xs font-medium text-slate-200 hover:border-rose-500/50 hover:text-rose-100"
            >
              Çıkış
            </a>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
