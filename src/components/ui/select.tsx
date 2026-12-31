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
        "h-10 w-full appearance-none rounded-full border border-border bg-surface pr-9 pl-4 text-sm text-foreground shadow-paper transition-colors",
        "hover:border-border-strong focus:border-ring focus:outline-none",
        "disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-foreground-muted",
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
