"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { fadeVariants, modalPanelVariants, motionTransition, motionVariants } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { Button } from "./button";

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = panel.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      // Return focus to the trigger so keyboard users resume where they left.
      if (
        previouslyFocused &&
        previouslyFocused !== document.body &&
        previouslyFocused.isConnected
      ) {
        previouslyFocused.focus?.();
      }
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
          variants={fadeVariants}
          initial="hidden"
          animate="show"
          exit="exit"
          transition={motionTransition("fast", reduceMotion)}
        >
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="absolute inset-0 cursor-default bg-foreground/45 backdrop-blur-[2px]"
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            variants={motionVariants(reduceMotion, modalPanelVariants)}
            initial="hidden"
            animate="show"
            exit="exit"
            transition={motionTransition("normal", reduceMotion)}
            className={cn(
              "relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-xl border border-border bg-surface-raised shadow-lifted sm:rounded-xl",
              className,
            )}
          >
            <div className="flex items-start justify-between gap-4 p-5 pb-3 sm:p-6 sm:pb-3">
              <div className="min-w-0">
                <h2 id={titleId} className="font-display text-xl leading-snug font-semibold tracking-tight text-foreground">
                  {title}
                </h2>
                {description ? (
                  <p id={descriptionId} className="mt-1 text-sm leading-relaxed text-foreground-muted">
                    {description}
                  </p>
                ) : null}
              </div>
              <Button
                ref={closeRef}
                variant="ghost"
                size="icon"
                onClick={onClose}
                aria-label="Close dialog"
                className="-mt-1 -mr-1 shrink-0"
              >
                <X aria-hidden />
              </Button>
            </div>
            {children ? (
              <div className="overflow-y-auto px-5 pb-2 sm:px-6">{children}</div>
            ) : null}
            {footer ? (
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle bg-surface-muted/40 px-5 py-4 sm:px-6">
                {footer}
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
