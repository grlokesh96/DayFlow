import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Tooltip({
  label,
  side = "right",
  className,
  children,
}: {
  label: string;
  side?: "right" | "top" | "bottom";
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <span className={cn("group/tooltip relative inline-flex", className)}>
      <span aria-describedby={id} className="inline-flex">
        {children}
      </span>
      <span
        id={id}
        role="tooltip"
        className={cn(
          "pointer-events-none absolute z-40 rounded-md bg-foreground px-2.5 py-1 text-xs font-medium whitespace-nowrap text-background opacity-0 shadow-lifted transition-opacity duration-150 ease-standard",
          "group-hover/tooltip:opacity-100 group-focus-within/tooltip:opacity-100",
          side === "right" && "top-1/2 left-full ml-2 -translate-y-1/2",
          side === "top" && "bottom-full left-1/2 mb-2 -translate-x-1/2",
          side === "bottom" && "top-full left-1/2 mt-2 -translate-x-1/2",
        )}
      >
        {label}
      </span>
    </span>
  );
}
