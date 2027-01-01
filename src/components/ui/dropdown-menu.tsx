"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface DropdownMenuItem {
  label: string;
  icon?: ReactNode;
  href?: string;
  onSelect?: () => void;
  danger?: boolean;
}

export function DropdownMenu({
  trigger,
  items,
  align = "end",
  label,
  className,
}: {
  /** Render prop receiving the props to spread onto the trigger element. */
  trigger: (props: {
    onClick: () => void;
    "aria-expanded": boolean;
    "aria-haspopup": "menu";
  }) => ReactNode;
  items: DropdownMenuItem[];
  align?: "start" | "end";
  label: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current
          ?.querySelector<HTMLElement>("button, a")
          ?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div ref={rootRef} className={cn("relative inline-flex", className)}>
      <div ref={triggerRef} className="inline-flex">
        {trigger({
          onClick: () => setOpen((value) => !value),
          "aria-expanded": open,
          "aria-haspopup": "menu",
        })}
      </div>
      <AnimatePresence>
        {open ? (
          <motion.ul
            role="menu"
            aria-label={label}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: reduceMotion ? 0 : 0.16, ease: "easeOut" }}
            className={cn(
              "absolute top-full z-50 mt-2 min-w-52 origin-top overflow-hidden rounded-lg border border-border bg-surface p-1.5 shadow-lifted",
              align === "end" ? "right-0 origin-top-right" : "left-0 origin-top-left",
            )}
          >
            {items.map((item) => {
              const itemClassName = cn(
                "flex min-h-9 w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm transition-colors duration-150 ease-standard focus-visible:bg-surface-hover focus-visible:outline-none",
                item.danger
                  ? "text-danger hover:bg-danger-soft focus-visible:bg-danger-soft"
                  : "text-foreground hover:bg-surface-hover active:bg-surface-muted",
                "[&_svg]:size-4 [&_svg]:shrink-0",
              );
              const content = (
                <>
                  {item.icon}
                  <span>{item.label}</span>
                </>
              );
              return (
                <li key={item.label} role="none">
                  {item.href ? (
                    <Link
                      href={item.href}
                      role="menuitem"
                      className={itemClassName}
                      onClick={() => {
                        item.onSelect?.();
                        close();
                      }}
                    >
                      {content}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      className={itemClassName}
                      onClick={() => {
                        item.onSelect?.();
                        close();
                      }}
                    >
                      {content}
                    </button>
                  )}
                </li>
              );
            })}
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
