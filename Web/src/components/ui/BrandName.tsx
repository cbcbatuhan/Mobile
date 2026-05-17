import { cn } from "@/lib/cn";

/** Yalnızca “AnimaBuddy” marka yazısı — Bubblebody (şu an Fredoka) fontu. */
export function BrandName({ className }: { className?: string }) {
  return <span className={cn("font-brand", className)}>AnimaBuddy</span>;
}
