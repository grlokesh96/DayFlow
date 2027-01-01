import Link from "next/link";
import { cn } from "@/lib/utils";

/** Layered-paper mark: stacked sheets with a rising sun. Original artwork. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={cn("size-9 shrink-0", className)}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="6" y="9" width="24" height="24" rx="5" fill="var(--sky-soft)" transform="rotate(-8 18 21)" />
      <rect x="10" y="6" width="24" height="24" rx="5" fill="var(--accent-soft)" transform="rotate(6 22 18)" />
      <rect x="8" y="8" width="24" height="24" rx="5" fill="var(--surface-raised)" stroke="var(--border-strong)" />
      <circle cx="20" cy="19" r="4.5" fill="var(--butter-soft)" stroke="var(--butter)" strokeWidth="1.5" />
      <path d="M13 27c2.4-2.8 4.6-4.2 7-4.2s4.6 1.4 7 4.2" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function Brand({
  collapsed = false,
  onNavigate,
  className,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
  className?: string;
}) {
  return (
    <Link
      href="/"
      onClick={onNavigate}
      aria-label="DayFlow — Today"
      className={cn(
        "flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-foreground transition-colors duration-150 ease-standard hover:bg-surface-hover",
        collapsed && "justify-center px-0",
        className,
      )}
    >
      <BrandMark />
      {!collapsed ? (
        <span className="flex min-w-0 flex-col leading-none">
          <span className="font-display text-[19px] font-semibold tracking-tight">DayFlow</span>
          <span className="text-[11px] text-foreground-muted">Plan your day</span>
        </span>
      ) : null}
    </Link>
  );
}
