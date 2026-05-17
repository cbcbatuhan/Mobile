import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { ConsoleNavItem } from "@/types/console";

const paths: Record<ConsoleNavItem["icon"], ReactNode> = {
  home: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"
    />
  ),
  users: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m10 0a4 4 0 0 0 0-8m0 8a4 4 0 0 0 0 8"
    />
  ),
  paw: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 11c-1.5 0-3 .5-3 2.2 0 1.2 1 2.3 3 2.3s3-1 3-2.3C15 11.5 13.5 11 12 11m-5.5 4.5a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0M21.9 15.5a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0M6.5 7.2a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0M21.9 7.2a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0"
    />
  ),
  stethoscope: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M6 4h3l1 3v4a3 3 0 0 1-6 0V7l1-3m6 8h2a2 2 0 0 1 2 2v1M9 18h6"
    />
  ),
  shield: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 3 5 6v5c0 5 3.5 9 7 10 3.5-1 7-5 7-10V6z"
    />
  ),
  chat: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M8 10h.01M12 10h.01M16 10h.01M4 18l2-4h12l2 4M4 6h16v8H4z"
    />
  ),
  flag: (
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zm0 12v-9" />
  ),
  chart: (
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 19V5m0 14h16M8 17V9m4 8V7m4 10v-6" />
  ),
  cog: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7m7.2-2.5.9 2.1 2.3.3-1.7 1.7.4 2.3-2.1-.9-2.1.9-2.3-.3 1.7-1.7-.4-2.3 2.1.9z"
    />
  ),
  bell: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0a3 3 0 1 1-6 0z"
    />
  ),
  lifebuoy: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 22a10 10 0 1 0-10-10 10 10 0 0 0 10 10m0-4a6 6 0 1 0-6-6 6 6 0 0 0 6 6m0-10v4m0 6v4M4.9 4.9l2.8 2.8m9.4 9.4 2.8 2.8M4.9 19.1l2.8-2.8m9.4-9.4 2.8-2.8"
    />
  ),
  link: (
    <path strokeLinecap="round" strokeLinejoin="round" d="M10 13a5 5 0 0 0 7 0l1-1a5 5 0 0 0-7.1-7.1L9 6m4 5a5 5 0 0 0-7 0L5 12a5 5 0 0 0 7.1 7.1L15 18" />
  ),
  award: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M8 21 12 17l4 4M12 17V3m0 0 2.5 2.5L19 6l-2 6-5-2m-5 2L5 12l4.5-.5L12 3"
    />
  ),
  book: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"
    />
  ),
  download: (
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0 0 4-4m-4 4-4-4M4 21h16" />
  ),
};

export function ConsoleNavIcon({
  name,
  className,
}: {
  name: ConsoleNavItem["icon"];
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      className={cn("h-5 w-5 shrink-0", className)}
      aria-hidden
    >
      {paths[name]}
    </svg>
  );
}
