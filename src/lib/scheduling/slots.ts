import type {
  SchedulingPreferences,
  TimeInterval,
} from "../../types/scheduling";
import type { DayTask } from "../../types/task";
import { timeToMinutes } from "../task-utils";
import {
  buildAvailabilityWindows,
  lunchInterval,
} from "./availability";
import {
  durationOf,
  interval,
  mergeIntervals,
  subtractFromWindows,
} from "./time";

export function activeTasksForDate(
  tasks: DayTask[],
  dateKey: string,
): DayTask[] {
  return tasks.filter(
    (task) => task.date === dateKey && task.status !== "cancelled",
  );
}

export function busyIntervalsForDate(
  tasks: DayTask[],
  dateKey: string,
  excludeTaskIds: ReadonlySet<string> = new Set(),
): TimeInterval[] {
  return mergeIntervals(
    activeTasksForDate(tasks, dateKey)
      .filter((task) => !excludeTaskIds.has(task.id))
      .map((task) => ({
        start: timeToMinutes(task.startTime),
        end: timeToMinutes(task.endTime),
      }))
      .filter((item) => item.end > item.start),
  );
}

export function expandBusy(
  intervals: TimeInterval[],
  bufferMinutes: number,
): TimeInterval[] {
  if (bufferMinutes <= 0) return mergeIntervals(intervals);
  return mergeIntervals(
    intervals.map((item) => ({
      start: item.start - bufferMinutes,
      end: item.end + bufferMinutes,
    })),
  );
}

export function findEarliestSlot(input: {
  windows: TimeInterval[];
  busy: TimeInterval[];
  durationMinutes: number;
  earliestStart: number;
  latestEnd?: number;
  bufferMinutes?: number;
}): TimeInterval | null {
  const { windows, durationMinutes, earliestStart } = input;
  if (durationMinutes <= 0) return null;
  const busy = expandBusy(input.busy, input.bufferMinutes ?? 0);
  const latestEnd = input.latestEnd ?? Number.POSITIVE_INFINITY;

  for (const window of windows) {
    const free = subtractFromWindows([window], busy);
    for (const slot of free) {
      const start = Math.max(slot.start, earliestStart);
      const end = start + durationMinutes;
      if (end <= slot.end && end <= latestEnd) {
        return { start, end };
      }
    }
  }
  return null;
}

export function placementWindows(
  dateKey: string,
  preferences: SchedulingPreferences,
  nowMinutes?: number | null,
): TimeInterval[] {
  return buildAvailabilityWindows(preferences, dateKey, nowMinutes);
}

export function lunchFor(preferences: SchedulingPreferences): TimeInterval | null {
  return lunchInterval(preferences);
}

export function intervalWithinAny(
  value: TimeInterval,
  windows: TimeInterval[],
): boolean {
  return windows.some(
    (window) => value.start >= window.start && value.end <= window.end,
  );
}

export function durationBetween(start: number, end: number): number {
  return Math.max(0, end - start);
}

export function intervalFromTimes(
  startTime: string,
  endTime: string,
): TimeInterval | null {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  return interval(start, end);
}

export function totalBusyMinutes(intervals: TimeInterval[]): number {
  return mergeIntervals(intervals).reduce(
    (sum, item) => sum + durationOf(item),
    0,
  );
}

export function activeInterval(value: TimeInterval): boolean {
  return value.end > value.start;
}

export type { TimeInterval };