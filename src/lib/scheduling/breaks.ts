import type {
  ScheduleBlock,
  SchedulingPreferences,
} from "../../types/scheduling";
import { minutesToTime } from "./time";

export interface BreakDecision {
  durationMinutes: number;
  kind: "short" | "long";
  reason: string;
}

/**
 * Choose a break once focused work reaches the configured limit.
 * A long break is preferred after `longBreakAfter` focused minutes.
 */
export function breakForContinuousWork(
  continuousMinutes: number,
  preferences: SchedulingPreferences,
): BreakDecision {
  const long = continuousMinutes >= preferences.longBreakAfter;
  const requested = long
    ? preferences.longBreakDuration
    : preferences.breakDuration;
  return {
    durationMinutes: Math.max(0, requested),
    kind: long ? "long" : "short",
    reason: long
      ? `Long break after ${Math.round(continuousMinutes)} minutes of focused work.`
      : `Short break after ${Math.round(continuousMinutes)} minutes of focused work.`,
  };
}

/** A meaningful gap already acts as rest, so no extra break is needed. */
export function isNaturalRest(
  gapMinutes: number,
  preferences: SchedulingPreferences,
): boolean {
  return gapMinutes >= Math.max(preferences.breakDuration, preferences.minFreeGap);
}

export function makeBreakBlock(
  dateKey: string,
  start: number,
  durationMinutes: number,
  decision: BreakDecision,
): ScheduleBlock {
  const end = start + durationMinutes;
  return {
    id: `break:${dateKey}:${start}`,
    kind: "break",
    title: decision.kind === "long" ? "Long break" : "Short break",
    start,
    end,
    startTime: minutesToTime(start),
    endTime: minutesToTime(end),
    reason: decision.reason,
  };
}

export function makeLunchBlock(
  dateKey: string,
  start: number,
  end: number,
): ScheduleBlock {
  return {
    id: `lunch:${dateKey}:${start}`,
    kind: "lunch",
    title: "Lunch break",
    start,
    end,
    startTime: minutesToTime(start),
    endTime: minutesToTime(end),
    reason: "Protected by your scheduling preferences.",
  };
}