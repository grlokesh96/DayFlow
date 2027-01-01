"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import {
  collapseVariants,
  fadeVariants,
  motionTransition,
  MOTION_DISTANCE,
  staggerContainerVariants,
  staggerItemVariants,
} from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Reusable Phase 10 motion primitives. Each animates once on mount or on
 * its own open/closed state change — never on unrelated re-renders — and
 * every one degrades to instant opacity (or nothing) under reduced motion.
 * Functionality never depends on animation completing.
 */

/** Page/section entrance: soft rise on mount. */
export function PageEnter({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: MOTION_DISTANCE.sm }}
      animate={{ opacity: 1, y: 0 }}
      transition={motionTransition("normal", reduceMotion)}
    >
      {children}
    </motion.div>
  );
}

/** Simple opacity entrance for a single block. */
export function FadeIn({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={fadeVariants}
      initial="hidden"
      animate="show"
      transition={motionTransition("normal", reduceMotion)}
    >
      {children}
    </motion.div>
  );
}

/** Staggered one-shot entrance for static lists/grids. Pair with StaggerItem. */
export function Stagger({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={staggerContainerVariants}
      initial="hidden"
      animate="show"
      transition={motionTransition("normal", reduceMotion)}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={reduceMotion ? fadeVariants : staggerItemVariants}
    >
      {children}
    </motion.div>
  );
}

/** Expand/collapse region. Reduced motion cross-fades instead of resizing. */
export function Collapse({
  open,
  id,
  children,
  className,
}: {
  open: boolean;
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.div
          id={id}
          className={cn("overflow-hidden", className)}
          variants={reduceMotion ? fadeVariants : collapseVariants}
          initial="hidden"
          animate="show"
          exit="exit"
          transition={motionTransition("normal", reduceMotion)}
        >
          {children}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
