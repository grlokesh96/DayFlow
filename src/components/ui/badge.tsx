import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type BadgeTone =
  | "neutral"
  | "accent"
  | "sky"
  | "butter"
  | "lilac"
  | "clay"
  | "rose"
  | "danger";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-surface-muted text-foreground-muted border-border",
  accent: "bg-accent-soft text-accent border-accent/25",
  sky: "bg-sky-soft text-sky border-sky/25",
  butter: "bg-butter-soft text-butter border-butter/25",
  lilac: "bg-lilac-soft text-lilac border-lilac/25",
  clay: "bg-clay-soft text-clay border-clay/25",
  rose: "bg-rose-soft text-rose border-rose/25",
  danger: "bg-danger-soft text-danger border-danger/25",
};

export function Badge({
  tone = "neutral",
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs leading-5 font-medium tracking-[0.01em] whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0",
        toneClasses[tone],
        className,
      )}
      {...props}
    />
  );
}
