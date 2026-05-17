import Link from "next/link";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";

/** Özet kartları için paletten açık ton varyantları */
const TONE_STYLES = [
  "bg-gradient-to-br from-primary/[0.28] via-primary/[0.08] to-muted border-primary/28 shadow-lg shadow-primary/25",
  "bg-gradient-to-br from-muted via-primary/[0.12] to-primary/[0.18] border-primary/24 shadow-lg shadow-primary/22",
  "bg-gradient-to-br from-accent/[0.26] via-white to-primary/[0.14] border-accent/30 shadow-lg shadow-accent/20",
  "bg-gradient-to-br from-primary/[0.16] via-accent/[0.14] to-primary/[0.22] border-primary/26 shadow-lg shadow-primary/22",
] as const;

type SummaryStatCardProps = {
  title: string;
  eyebrow?: string;
  href?: string;
  /** `href` yerine tıklamada (ör. Free upsell) kullanılır; birlikte vermeyin. */
  onPress?: () => void;
  /** 0–3 arası; grid içinde kartları renklendirmek için */
  tone?: 0 | 1 | 2 | 3;
  children: ReactNode;
  className?: string;
  /** Özet paneli: sabit kart yüksekliği + içerik kaydırma. */
  compact?: boolean;
  /** Kart gövdesi altında ekstra aksiyon (ör. “Tümünü gör”). */
  footer?: ReactNode;
};

export function SummaryStatCard({
  title,
  eyebrow,
  href,
  onPress,
  tone = 0,
  children,
  className,
  compact = false,
  footer,
}: SummaryStatCardProps) {
  const toneClass = TONE_STYLES[tone % 4];
  /** Footer kendi `Link` içerdiğinde dış sarmalayıcı `Link` olamaz (iç içe yasak). */
  const wrapWithHrefLink = Boolean(href) && !footer;
  const interactive = Boolean(wrapWithHrefLink || onPress);
  const body = (
    <Card
      className={cn(
        "p-5 transition hover:border-primary/40 hover:shadow-xl sm:p-6",
        compact ? "flex h-[260px] flex-col" : "h-full",
        toneClass,
        interactive && "cursor-pointer",
        className,
      )}
    >
      {eyebrow ? (
        <p className="font-meta text-xs font-semibold uppercase tracking-wide text-primary">
          {eyebrow}
        </p>
      ) : null}
      <p className={cn("font-meta text-sm font-semibold text-slate-800", eyebrow ? "mt-2" : "mt-0")}>{title}</p>
      <div
        className={cn(
          "mt-2 font-sans text-sm text-slate-600",
          compact && "min-h-0 flex-1 overflow-y-auto overflow-x-hidden pr-0.5 [-webkit-overflow-scrolling:touch]",
        )}
      >
        {children}
      </div>
      {footer ? <div className="mt-3 shrink-0 border-t border-slate-200/60 pt-2">{footer}</div> : null}
      {wrapWithHrefLink ? <p className="mt-3 font-meta text-xs font-semibold text-primary">Detaya git →</p> : null}
      {onPress && !href && !footer ? (
        <p className="mt-3 font-meta text-xs font-semibold text-primary">Premium ile aç →</p>
      ) : null}
    </Card>
  );

  if (onPress) {
    return (
      <button type="button" className="block h-full w-full text-left focus-visible:outline-none" onClick={onPress}>
        {body}
      </button>
    );
  }

  if (wrapWithHrefLink && href) {
    return (
      <Link href={href} className="block h-full focus-visible:outline-none">
        {body}
      </Link>
    );
  }

  return body;
}
