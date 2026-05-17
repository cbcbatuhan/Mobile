import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type SectionProps = ComponentProps<"section"> & {
  id?: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  align?: "left" | "center";
};

export function Section({
  id,
  eyebrow,
  title,
  description,
  align = "left",
  className,
  children,
  ...props
}: SectionProps) {
  const hasHeader = Boolean(eyebrow || title || description);

  return (
    <section
      id={id}
      className={cn("scroll-mt-24 py-16 md:py-24", className)}
      {...props}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {hasHeader ? (
          <div
            className={cn(
              "mb-10 max-w-3xl md:mb-14",
              align === "center" && "mx-auto text-center",
            )}
          >
            {eyebrow ? (
              <p className="font-meta text-xs font-semibold uppercase tracking-[0.2em] text-primary sm:text-sm">
                {eyebrow}
              </p>
            ) : null}
            {title ? (
              <h2 className="mt-2 font-meta text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl">
                {title}
              </h2>
            ) : null}
            {description ? (
              <p className="mt-4 font-sans text-base leading-relaxed text-slate-600 sm:text-lg">
                {description}
              </p>
            ) : null}
          </div>
        ) : null}
        {children}
      </div>
    </section>
  );
}
