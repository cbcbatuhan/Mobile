import Image from "next/image";
import { cn } from "@/lib/cn";

/** Logo klasöründeki favicon / küçük marka — “AnimaBuddy” metninin yanında. */
export function LogoIcon({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-2xl bg-primary/10 ring-1 ring-primary/15",
        className,
      )}
    >
      <Image
        src="/brand/favicon.png"
        alt=""
        width={28}
        height={28}
        className="object-contain"
      />
    </span>
  );
}
