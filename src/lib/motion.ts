import type { Transition, Variants } from "framer-motion";

/**
 * Phase 10 motion system — single source for durations, easing, distances,
 * springs, transition presets and shared variants (framer-motion 15).
 * CSS mirrors live in globals.css (--ease-standard, --duration-*,
 * --distance-*); keep the two in sync. All motion is transform/opacity
 * (plus height only for Collapse, where content height is the point),
 * runs once on mount/state change, and collapses to an instant opacity
 * change when the user prefers reduced motion.
 */

export const EASE_STANDARD: [number, number, number, number] = [0.25, 1, 0.5, 1];

export const MOTION_DURATION = {
  fast: 0.15,
  normal: 0.2,
  slow: 0.3,
  entrance: 0.45,
  progress: 0.6,
} as const;
export type MotionDurationKey = keyof typeof MOTION_DURATION;

export const MOTION_DISTANCE = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
} as const;
export type MotionDistanceKey = keyof typeof MOTION_DISTANCE;

/** Reserved for direct-manipulation feedback (press); enter/exit stays tween. */
export const MOTION_SPRING = {
  press: { type: "spring", stiffness: 500, damping: 35, mass: 0.6 },
} as const satisfies Record<string, Transition>;

/**
 * Shared transition preset. Reduced motion => instant (no delayed actions).
 * Accepts framer-motion's `boolean | null` from useReducedMotion directly.
 */
export function motionTransition(
  preset: MotionDurationKey = "normal",
  reducedMotion: boolean | null | undefined = false,
): Transition {
  return {
    duration: reducedMotion ? 0 : MOTION_DURATION[preset],
    ease: EASE_STANDARD,
  };
}

/** Opacity-only fallback used when reduced motion is preferred. */
export const fadeVariants: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1 },
  exit: { opacity: 0 },
};

/** Fade + rise entrance. `y` is a MOTION_DISTANCE key. */
export function riseVariants(y: MotionDistanceKey = "sm"): Variants {
  return {
    hidden: { opacity: 0, y: MOTION_DISTANCE[y] },
    show: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: MOTION_DISTANCE[y] / 2 },
  };
}

/** Small scale+fade for popovers, menus and list items. */
export const popVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: -MOTION_DISTANCE.xs },
  show: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.97, y: -MOTION_DISTANCE.xs },
};

/** Dialog panel: rise from the bottom edge with a hint of scale. */
export const modalPanelVariants: Variants = {
  hidden: { opacity: 0, y: MOTION_DISTANCE.lg, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: MOTION_DISTANCE.md, scale: 0.98 },
};

/** Toast / notification card entrance from below. */
export const toastVariants: Variants = riseVariants("md");

/** Off-canvas drawer (percent-based so it tracks the rendered width). */
export const drawerVariants: Variants = {
  hidden: { x: "-100%" },
  show: { x: 0 },
  exit: { x: "-100%" },
};

/** Expand/collapse container; height animation is the interaction itself. */
export const collapseVariants: Variants = {
  hidden: { height: 0, opacity: 0 },
  show: { height: "auto", opacity: 1 },
  exit: { height: 0, opacity: 0 },
};

/** One-shot staggered entrance for static lists/grids (mount only). */
export const staggerContainerVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.02 } },
};

export const staggerItemVariants: Variants = riseVariants("sm");

/** Pick full variants normally, opacity-only when reduced motion is on. */
export function motionVariants(
  reducedMotion: boolean | null | undefined,
  full: Variants,
): Variants {
  return reducedMotion ? fadeVariants : full;
}
