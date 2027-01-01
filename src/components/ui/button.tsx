import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-accent-foreground shadow-paper hover:brightness-105 active:brightness-95 disabled:bg-surface-muted disabled:text-foreground-muted disabled:shadow-none",
  secondary:
    "bg-surface text-foreground border border-border shadow-paper hover:bg-surface-hover hover:border-border-strong active:bg-surface-muted disabled:text-foreground-muted disabled:shadow-none",
  ghost:
    "text-foreground hover:bg-surface-hover active:bg-surface-muted disabled:text-foreground-muted",
  danger:
    "bg-danger text-surface-raised shadow-paper hover:brightness-110 active:brightness-95 disabled:bg-surface-muted disabled:text-foreground-muted disabled:shadow-none",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-11 px-5 text-sm gap-2",
  icon: "h-10 w-10 p-0",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "secondary", size = "md", className, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex select-none items-center justify-center whitespace-nowrap rounded-lg font-medium transition-[background-color,border-color,box-shadow,filter,color,transform] duration-150 ease-standard active:scale-[0.98] motion-reduce:transform-none aria-busy:opacity-70",
        "disabled:pointer-events-none disabled:opacity-60",
        "[&_svg]:size-4 [&_svg]:shrink-0",
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = "Button";
