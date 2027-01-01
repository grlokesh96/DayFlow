import { cn } from "@/lib/utils";
import type { BadgeTone } from "./badge";

const barTone: Record<BadgeTone, string> = {
  neutral: "bg-foreground-muted",
  accent: "bg-accent",
  sky: "bg-sky",
  butter: "bg-butter",
  lilac: "bg-lilac",
  clay: "bg-clay",
  rose: "bg-rose",
  danger: "bg-danger",
};

export function Progress({
  value,
  label,
  tone = "accent",
  className,
  showValue = false,
}: {
  value: number;
  label: string;
  tone?: BadgeTone;
  className?: string;
  showValue?: boolean;
}) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-medium text-foreground-muted">{label}</span>
        {showValue ? <span className="font-medium tabular-nums text-foreground">{Math.round(clamped)}%</span> : null}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-surface-muted"
      >
        <div
          className={cn("h-full rounded-full transition-[width] duration-300 ease-standard", barTone[tone])}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
