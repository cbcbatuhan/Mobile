import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";

type EmptyStateProps = {
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <Card
      className={cn(
        "border-dashed border-accent/35 bg-gradient-to-br from-accent/[0.22] via-muted to-primary/[0.18] py-12 text-center shadow-lg shadow-primary/20",
        className,
      )}
    >
      <div className="mx-auto max-w-md">
        <p className="font-meta text-lg font-bold text-slate-900">{title}</p>
        <p className="mt-2 font-sans text-sm leading-relaxed text-slate-600 sm:text-base">
          {description}
        </p>
        {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
      </div>
    </Card>
  );
}
