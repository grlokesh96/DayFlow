import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SectionHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="font-display text-xl leading-snug font-semibold tracking-tight text-balance text-foreground">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-foreground-muted">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
