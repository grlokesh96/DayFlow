"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, X } from "lucide-react";
import { useEffect } from "react";
import { motionTransition, motionVariants, toastVariants } from "@/lib/motion";

/** Small transient confirmation message (bottom center, auto-dismiss). */
export function SuccessToast({
  message,
  onClose,
}: {
  message: string | null;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onClose, 2600);
    return () => window.clearTimeout(timer);
  }, [message, onClose]);

  return (
    <AnimatePresence>
      {message ? (
        <motion.div
          role="status"
          variants={motionVariants(reduceMotion, toastVariants)}
          initial="hidden"
          animate="show"
          exit="exit"
          transition={motionTransition("normal", reduceMotion)}
          className="fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4 lg:bottom-6"
        >
          <div className="flex max-w-md items-center gap-2.5 rounded-lg border border-border bg-surface-raised py-2.5 pr-2.5 pl-4 shadow-lifted">
            <CheckCircle2 className="size-4.5 shrink-0 text-accent" aria-hidden />
            <p className="text-sm font-medium text-foreground">{message}</p>
            <button
              type="button"
              onClick={onClose}
              aria-label="Dismiss message"
              className="flex size-6 items-center justify-center rounded-full text-foreground-muted transition-colors hover:bg-surface-muted"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
