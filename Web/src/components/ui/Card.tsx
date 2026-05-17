import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export type CardProps = ComponentProps<"div">;

export function Card({ className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-primary/22 bg-gradient-to-br from-white via-primary/[0.14] to-accent/[0.16] p-6 shadow-md shadow-primary/20 sm:p-8",
        className,
      )}
      {...props}
    />
  );
}
