import { ChevronDown } from "lucide-react";
import { forwardRef, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <span className="relative block w-full">
    <select
      ref={ref}
      className={cn(
        "h-10 w-full appearance-none truncate rounded-lg border border-border bg-surface pr-9 pl-4 text-sm text-foreground shadow-paper transition-[border-color,box-shadow] duration-150 ease-standard",
        "hover:border-border-strong focus:border-ring focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        "disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-foreground-muted disabled:opacity-70",
        className,
      )}
      {...props}
    >
      {children}
    </select>
    <ChevronDown
      className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-foreground-muted"
      aria-hidden
    />
  </span>
));
Select.displayName = "Select";
