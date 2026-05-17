import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50";

const variants = {
  accent:
    "bg-accent text-white shadow-md shadow-accent/25 hover:brightness-105 focus-visible:outline-accent",
  primary:
    "bg-primary text-white shadow-md shadow-primary/20 hover:bg-primary/90 focus-visible:outline-primary",
  outline:
    "border-2 border-primary bg-transparent text-primary hover:bg-primary/5 focus-visible:outline-primary",
  ghost:
    "bg-transparent text-primary hover:bg-primary/5 focus-visible:outline-primary",
} as const;

const sizes = {
  md: "min-h-11 px-5 text-sm sm:text-base",
  lg: "min-h-12 px-7 text-base sm:text-lg",
} as const;

export type ButtonProps = Omit<ComponentProps<"button">, "className"> & {
  className?: string;
  href?: string;
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
};

export function Button({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const classes = cn(base, variants[variant], sizes[size], className);

  if (href) {
    return (
      <Link href={href} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
}
