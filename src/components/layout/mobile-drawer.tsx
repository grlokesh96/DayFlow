"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { HardDrive, X } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Brand } from "./brand";
import { NavList } from "./nav-list";

export function MobileDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <motion.button
            type="button"
            aria-label="Close navigation"
            onClick={onClose}
            className="absolute inset-0 cursor-default bg-foreground/45"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { x: -300 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { x: -300 }}
            transition={{ duration: reduceMotion ? 0 : 0.22, ease: "easeOut" }}
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-border-subtle bg-surface shadow-lifted"
          >
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <Brand onNavigate={onClose} />
              <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close navigation">
                <X aria-hidden />
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
              <NavList onNavigate={onClose} />
            </div>
            <p className="flex items-start gap-2 border-t border-border p-4 text-xs leading-relaxed text-foreground-muted">
              <HardDrive className="mt-0.5 size-4 shrink-0" aria-hidden />
              Saved on this device. No account needed.
            </p>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
