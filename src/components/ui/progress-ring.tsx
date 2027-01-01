"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { motionTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { BadgeTone } from "./badge";

const strokeColors: Record<BadgeTone, string> = {
  neutral: "var(--foreground-muted)",
  accent: "var(--accent)",
  sky: "var(--sky)",
  butter: "var(--butter)",
  lilac: "var(--lilac)",
  clay: "var(--clay)",
  rose: "var(--rose)",
  danger: "var(--danger)",
};

/** Circular SVG progress indicator with an animated stroke. */
export function ProgressRing({
  value,
  label,
  tone = "accent",
  size = 72,
  strokeWidth = 7,
  className,
  children,
}: {
  value: number;
  label: string;
  tone?: BadgeTone;
  size?: number;
  strokeWidth?: number;
  className?: string;
  children?: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const clamped = Math.min(100, Math.max(0, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-muted)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColors[tone]}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: offset }}
          transition={motionTransition("progress", reduceMotion)}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}
