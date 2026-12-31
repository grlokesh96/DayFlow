import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { NAV_ITEMS } from "@/config/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import type { NavAccent } from "@/types/navigation";

const chipClasses: Record<NavAccent, string> = {
  accent: "bg-accent-soft text-accent",
  sky: "bg-sky-soft text-sky",
  butter: "bg-butter-soft text-butter",
  lilac: "bg-lilac-soft text-lilac",
  clay: "bg-clay-soft text-clay",
  rose: "bg-rose-soft text-rose",
};

/**
 * Honest placeholder for sections whose tools arrive in later phases.
 * The route, navigation and layout are real; the feature is not faked.
 */
export function SectionPlaceholder({ itemId }: { itemId: string }) {
  const item = NAV_ITEMS.find((navItem) => navItem.id === itemId);
  if (!item) return null;
  const Icon = item.icon;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-start gap-4">
        <span
          className={cn(
            "flex size-12 items-center justify-center rounded-full shadow-paper",
            chipClasses[item.accent],
          )}
        >
          <Icon className="size-6" aria-hidden />
        </span>
        <div>
          <h1 className="font-display text-3xl font-semibold text-foreground">{item.label}</h1>
          <p className="mt-2 max-w-xl leading-relaxed text-foreground-muted">
            {item.description}. This section is laid out in the Phase 1
            foundation; its tools arrive in a later phase.
          </p>
        </div>
        <Badge tone="neutral">Planned</Badge>
      </div>

      <Card>
        <CardContent className="pt-6">
          <EmptyState
            icon={Icon}
            title={`${item.label} is not built yet`}
            description="Nothing is saved here yet. When this module is built it will store your notes on this device, with no account required."
            action={
              <Link
                href="/"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-medium text-foreground shadow-paper transition-colors hover:bg-surface-muted/60 [&_svg]:size-4"
              >
                <ArrowLeft aria-hidden />
                Back to Today
              </Link>
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}
