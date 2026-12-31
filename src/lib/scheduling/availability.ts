import type {
  AvailabilitySnapshot,
  SchedulingPreferences,
  TimeInterval,
} from "../../types/scheduling";
import type { DayTask } from "../../types/task";
import type { CalendarEvent } from "../../types/calendar";
import { timeToMinutes } from "../task-utils";
import { occurrencesOnDate } from "../calendar/recurrence";
import { occurrenceMinutesOnDate } from "../calendar/dates";
import { isWorkingDay } from "./preferences";
import {
  TIMELINE_WINDOW_END,
  TIMELINE_WINDOW_START,
  interval,
  mergeIntervals,
  roundUpTo,
  subtractFromWindows,
  totalMinutes,
} from "./time";

const MIN_VISIBLE_GAP = 5;

export function lunchInterval(
  preferences: SchedulingPreferences,
): TimeInterval | null {
  if (!preferences.lunch.enabled) return null;
  const start = timeToMinutes(preferences.lunch.start);
  const end = timeToMinutes(preferences.lunch.end);
  return interval(start, end);
}

/**
 * Hard availability for automatic planning.
 *
 * Daily hours are intersected with enabled morning/afternoon/evening
 * periods; lunch is removed. Preferred working hours are intentionally
 * not applied here — they are a soft scoring preference in the allocator.
 */
export function buildAvailabilityWindows(
  preferences: SchedulingPreferences,
  dateKey: string,
  nowMinutes?: number | null,
): TimeInterval[] {
  if (!isWorkingDay(dateKey, preferences)) return [];

  const dayStart = timeToMinutes(preferences.dayStart);
  const dayEnd = timeToMinutes(preferences.dayEnd);
  const bounds = { start: dayStart, end: dayEnd };

  let windows: TimeInterval[] = [];
  if (preferences.allowOutsideAvailability) {
    windows = [{ start: TIMELINE_WINDOW_START, end: TIMELINE_WINDOW_END }];
  } else {
    for (const period of Object.values(preferences.periods)) {
      if (!period.enabled) continue;
      const start = Math.max(dayStart, timeToMinutes(period.start));
      const end = Math.min(dayEnd, timeToMinutes(period.end));
      const value = interval(start, end);
      if (value) windows.push(value);
    }
  }

  windows = mergeIntervals(windows)
    .map((window) => ({
      start: Math.max(TIMELINE_WINDOW_START, window.start),
      end: Math.min(TIMELINE_WINDOW_END, window.end),
    }))
    .filter((window) => window.end > window.start);

  const lunch = lunchInterval(preferences);
  if (lunch) windows = subtractFromWindows(windows, [lunch]);

  if (nowMinutes !== null && nowMinutes !== undefined) {
    const earliest = roundUpTo(clampNow(nowMinutes, bounds), 5);
    windows = subtractFromWindows(windows, [
      { start: TIMELINE_WINDOW_START, end: earliest },
    ]);
  }

  return windows;
}

function clampNow(nowMinutes: number, bounds: TimeInterval): number {
  return Math.min(bounds.end, Math.max(bounds.start, nowMinutes));
}

/** Current free/committed picture for the dashboard (before re-planning). */
export function calculateAvailability(
  tasks: DayTask[],
  dateKey: string,
  preferences: SchedulingPreferences,
  nowMinutes?: number | null,
  calendarEvents: CalendarEvent[] = [],
): AvailabilitySnapshot {
  const windows = buildAvailabilityWindows(preferences, dateKey, nowMinutes);
  const committed = mergeIntervals(
    tasks
      .filter((task) => task.date === dateKey && task.status !== "cancelled")
      .map((task) => ({
        start: Math.max(
          TIMELINE_WINDOW_START,
          timeToMinutes(task.startTime),
        ),
        end: Math.min(TIMELINE_WINDOW_END, timeToMinutes(task.endTime)),
      }))
      .filter((item) => item.end > item.start),
  );
  // Fixed calendar appointments are hard commitments too.
  const eventIntervals: TimeInterval[] = [];
  if (calendarEvents.length > 0) {
    for (const occurrence of occurrencesOnDate(calendarEvents, dateKey)) {
      const minutes = occurrenceMinutesOnDate(occurrence, dateKey);
      eventIntervals.push({ start: minutes.start, end: minutes.end });
    }
  }
  const allCommitted = mergeIntervals([...committed, ...eventIntervals]);
  const freeSlots = subtractFromWindows(windows, allCommitted).filter(
    (slot) => slot.end - slot.start >= MIN_VISIBLE_GAP,
  );

  return {
    dateKey,
    windows,
    freeSlots,
    committed: allCommitted,
    lunch: lunchInterval(preferences),
    totalAvailableMinutes: totalMinutes(windows),
    totalFreeMinutes: totalMinutes(freeSlots),
    isWorkingDay: isWorkingDay(dateKey, preferences),
  };
}

/** Remove proposed blocks from availability, keeping meaningful free gaps. */
export function remainingFreeSlots(
  windows: TimeInterval[],
  blocks: TimeInterval[],
  minFreeGap: number,
): TimeInterval[] {
  return subtractFromWindows(windows, mergeIntervals(blocks)).filter(
    (slot) => slot.end - slot.start >= Math.max(MIN_VISIBLE_GAP, minFreeGap),
  );
}

