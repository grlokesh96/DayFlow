import type {
  GoalsHabitsPreferences,
  Habit,
  HabitDayState,
  HabitEntry,
  HabitStats,
} from "../../types/goals";
import {
  addDaysToKey,
  formatDateKey,
  parseDateKey,
} from "../task-utils";

function daysBetween(start: string, end: string): number {
  return Math.round(
    (parseDateKey(end).getTime() - parseDateKey(start).getTime()) / 86_400_000,
  );
}

export function weekStartFor(
  dateKey: string,
  weekStartsOn: 0 | 1,
): string {
  const date = parseDateKey(dateKey);
  const day = date.getDay();
  const diff = (day - weekStartsOn + 7) % 7;
  date.setDate(date.getDate() - diff);
  return formatDateKey(date);
}

export function monthOf(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function isHabitWithinDates(habit: Habit, dateKey: string): boolean {
  if (habit.startDate && dateKey < habit.startDate) return false;
  if (habit.endDate && dateKey > habit.endDate) return false;
  return true;
}

/**
 * Whether a habit is scheduled/available on a date. Weekly/monthly target
 * frequencies are opportunities on every active day; their targets are
 * evaluated at the week/month level in the streak engine.
 */
export function isHabitScheduledOn(habit: Habit, dateKey: string): boolean {
  if (habit.status !== "active") return false;
  if (!isHabitWithinDates(habit, dateKey)) return false;
  const date = parseDateKey(dateKey);
  const dow = date.getDay();
  const dom = date.getDate();
  switch (habit.frequency.kind) {
    case "daily":
      return true;
    case "weekdays":
      return habit.frequency.weekdays.includes(dow);
    case "month-days":
      return habit.frequency.monthDays.includes(dom);
    case "weekly-target":
    case "monthly-target":
      return true;
    default:
      return false;
  }
}

export function habitTargetLabel(habit: Habit): string {
  if (habit.trackingType === "boolean") return "Done";
  const value = Number.isInteger(habit.targetValue)
    ? String(habit.targetValue)
    : String(Math.round(habit.targetValue * 10) / 10);
  return `${value} ${habit.unit}`.trim();
}

export function entryFor(
  entries: HabitEntry[],
  habitId: string,
  dateKey: string,
): HabitEntry | null {
  return (
    entries.find(
      (entry) => entry.habitId === habitId && entry.date === dateKey,
    ) ?? null
  );
}

export function isEntryCompleted(
  habit: Habit,
  entry: HabitEntry | null,
): boolean {
  if (!entry) return false;
  if (entry.skipped) return false;
  if (habit.trackingType === "boolean") return entry.completed;
  return entry.completed || entry.value >= habit.targetValue;
}

export function habitDayState(
  habit: Habit,
  dateKey: string,
  entries: HabitEntry[],
): HabitDayState {
  const entry = entryFor(entries, habit.id, dateKey);
  const scheduled = isHabitScheduledOn(habit, dateKey);
  const completed = isEntryCompleted(habit, entry);
  const skipped = entry?.skipped === true;
  return {
    date: dateKey,
    scheduled,
    completed,
    partial:
      scheduled &&
      !completed &&
      !skipped &&
      entry !== null &&
      entry.value > 0,
    skipped,
    value: entry?.value ?? 0,
    entry,
  };
}

function eachDate(start: string, end: string): string[] {
  const dates: string[] = [];
  if (end < start) return dates;
  let cursor = start;
  for (let i = 0; i < 4000 && cursor <= end; i += 1) {
    dates.push(cursor);
    cursor = addDaysToKey(cursor, 1);
  }
  return dates;
}

function isSkippedSuccess(
  entry: HabitEntry | null,
  rule: GoalsHabitsPreferences["skippedDayRule"],
): "success" | "failure" | "neutral" {
  if (!entry?.skipped) return "neutral";
  if (rule === "break") return "failure";
  if (rule === "count") return "success";
  return "neutral";
}

function countCompletionsByDate(
  entries: HabitEntry[],
  habit: Habit,
  start: string,
  end: string,
): Map<string, HabitEntry> {
  const map = new Map<string, HabitEntry>();
  for (const entry of entries) {
    if (entry.habitId !== habit.id) continue;
    if (entry.date < start || entry.date > end) continue;
    map.set(entry.date, entry);
  }
  return map;
}

function dailyLikeStreak(
  habit: Habit,
  entries: HabitEntry[],
  todayKey: string,
  preferences: GoalsHabitsPreferences,
  longest: boolean,
): number {
  const start = habit.startDate || todayKey;
  const end = habit.endDate && habit.endDate < todayKey ? habit.endDate : todayKey;
  const dates = eachDate(start, end);
  if (dates.length === 0) return 0;
  const byDate = countCompletionsByDate(entries, habit, start, end);
  const rule = preferences.skippedDayRule;

  const stateFor = (date: string): "success" | "failure" | "neutral" => {
    const entry = byDate.get(date) ?? null;
    if (entry?.skipped) return isSkippedSuccess(entry, rule);
    if (isEntryCompleted(habit, entry)) return "success";
    return "failure";
  };

  let streak = 0;
  if (longest) {
    for (const date of dates) {
      if (!isHabitScheduledOn(habit, date)) continue;
      const state = stateFor(date);
      if (state === "success") streak += 1;
      else if (state === "failure") streak = 0;
      // neutral (skipped under preserve) neither adds nor resets.
    }
    return streak;
  }

  // Today's incomplete scheduled habit does not break the streak until the
  // day is over; start counting from yesterday in that case.
  let cursor = todayKey;
  if (isHabitScheduledOn(habit, cursor)) {
    const entry = byDate.get(cursor) ?? null;
    const state = entry?.skipped
      ? isSkippedSuccess(entry, rule)
      : isEntryCompleted(habit, entry)
        ? "success"
        : "failure";
    if (state !== "success") cursor = addDaysToKey(cursor, -1);
  }

  while (cursor >= start) {
    if (isHabitScheduledOn(habit, cursor)) {
      const entry = byDate.get(cursor) ?? null;
      const state = entry?.skipped
        ? isSkippedSuccess(entry, rule)
        : isEntryCompleted(habit, entry)
          ? "success"
          : "failure";
      if (state === "success") streak += 1;
      else if (state === "failure") break;
    }
    cursor = addDaysToKey(cursor, -1);
  }
  return streak;
}

function bucketStreak(
  habit: Habit,
  entries: HabitEntry[],
  todayKey: string,
  preferences: GoalsHabitsPreferences,
  unit: "weeks" | "months",
): { current: number; longest: number; completionPercent: number } {
  const start = habit.startDate || todayKey;
  const target =
    unit === "weeks"
      ? Math.max(1, habit.frequency.weeklyTarget)
      : Math.max(1, habit.frequency.monthlyTarget);
  const byDate = countCompletionsByDate(
    entries,
    habit,
    start,
    todayKey,
  );

  const buckets = new Map<
    string,
    { completed: number; skipped: number; key: string; startDate: string }
  >();
  for (const date of eachDate(start, todayKey)) {
    if (!isHabitWithinDates(habit, date)) continue;
    const key =
      unit === "weeks"
        ? weekStartFor(date, preferences.weekStartsOn)
        : monthOf(date);
    const bucket = buckets.get(key) ?? {
      completed: 0,
      skipped: 0,
      key,
      startDate: date,
    };
    const entry = byDate.get(date) ?? null;
    if (entry?.skipped) bucket.skipped += 1;
    else if (isEntryCompleted(habit, entry)) bucket.completed += 1;
    buckets.set(key, bucket);
  }

  const sorted = [...buckets.values()].sort((a, b) =>
    a.startDate.localeCompare(b.startDate),
  );
  const successful = (bucket: {
    completed: number;
    skipped: number;
  }): boolean => {
    if (bucket.completed >= target) return true;
    if (preferences.skippedDayRule === "count" && bucket.completed + bucket.skipped >= target) {
      return true;
    }
    return false;
  };

  let longest = 0;
  let running = 0;
  for (const bucket of sorted) {
    if (successful(bucket)) {
      running += 1;
      longest = Math.max(longest, running);
    } else {
      running = 0;
    }
  }

  let current = 0;
  const currentKey =
    unit === "weeks"
      ? weekStartFor(todayKey, preferences.weekStartsOn)
      : monthOf(todayKey);
  const currentIndex = sorted.findIndex((bucket) => bucket.key === currentKey);
  let index = currentIndex;
  if (index >= 0 && !successful(sorted[index])) index -= 1;
  for (; index >= 0; index -= 1) {
    if (successful(sorted[index])) current += 1;
    else break;
  }

  const successfulBuckets = sorted.filter(successful).length;
  const completionPercent =
    sorted.length === 0
      ? 0
      : Math.round((successfulBuckets / sorted.length) * 100);

  return { current, longest, completionPercent };
}

export function computeHabitStats(
  habit: Habit,
  entries: HabitEntry[],
  todayKey: string,
  preferences: GoalsHabitsPreferences,
): HabitStats {
  const start = habit.startDate || todayKey;
  const end = habit.endDate && habit.endDate < todayKey ? habit.endDate : todayKey;
  const scheduledDates = eachDate(start, end).filter((date) =>
    isHabitScheduledOn(habit, date),
  );
  const completedDates = new Set(
    entries
      .filter(
        (entry) =>
          entry.habitId === habit.id &&
          isEntryCompleted(habit, entry),
      )
      .map((entry) => entry.date),
  );
  const todayState = habitDayState(habit, todayKey, entries);

  let currentStreak = 0;
  let longestStreak = 0;
  let completionPercent = 0;
  let streakUnit: HabitStats["streakUnit"] = "days";

  if (
    habit.frequency.kind === "weekly-target" ||
    habit.frequency.kind === "monthly-target"
  ) {
    streakUnit = habit.frequency.kind === "weekly-target" ? "weeks" : "months";
    const bucket = bucketStreak(
      habit,
      entries,
      todayKey,
      preferences,
      streakUnit,
    );
    currentStreak = bucket.current;
    longestStreak = bucket.longest;
    completionPercent = bucket.completionPercent;
  } else {
    currentStreak = dailyLikeStreak(
      habit,
      entries,
      todayKey,
      preferences,
      false,
    );
    longestStreak = dailyLikeStreak(
      habit,
      entries,
      todayKey,
      preferences,
      true,
    );
    const completedScheduled = scheduledDates.filter((date) =>
      completedDates.has(date),
    ).length;
    completionPercent =
      scheduledDates.length === 0
        ? 0
        : Math.round((completedScheduled / scheduledDates.length) * 100);
  }

  const last7 = eachDate(addDaysToKey(todayKey, -6), todayKey);
  const last7Scheduled = last7.filter((date) =>
    isHabitScheduledOn(habit, date),
  );
  const weeklyConsistency =
    last7Scheduled.length === 0
      ? 0
      : Math.round(
          (last7Scheduled.filter((date) => completedDates.has(date)).length /
            last7Scheduled.length) *
            100,
        );

  const monthStart = `${todayKey.slice(0, 7)}-01`;
  const monthDates = eachDate(monthStart, todayKey).filter(
    (date) => isHabitScheduledOn(habit, date),
  );
  const monthlyConsistency =
    monthDates.length === 0
      ? 0
      : Math.round(
          (monthDates.filter((date) => completedDates.has(date)).length /
            monthDates.length) *
            100,
        );

  return {
    habitId: habit.id,
    currentStreak,
    longestStreak,
    streakUnit,
    totalCompletedDays: completedDates.size,
    completionPercent: Math.min(100, Math.max(0, completionPercent)),
    weeklyConsistency: Math.min(100, Math.max(0, weeklyConsistency)),
    monthlyConsistency: Math.min(100, Math.max(0, monthlyConsistency)),
    scheduledToday: todayState.scheduled,
    completedToday: todayState.completed,
    skippedToday: todayState.skipped,
    valueToday: todayState.value,
  };
}

export function habitHistoryForMonth(
  habit: Habit,
  entries: HabitEntry[],
  month: string,
  todayKey: string,
): HabitDayState[] {
  const [year, monthIndex] = month.split("-").map(Number);
  const days = new Date(year ?? 2000, monthIndex ?? 1, 0, 12).getDate();
  const states: HabitDayState[] = [];
  for (let day = 1; day <= days; day += 1) {
    const dateKey = `${month}-${String(day).padStart(2, "0")}`;
    if (dateKey > todayKey && !isHabitWithinDates(habit, dateKey)) continue;
    states.push(habitDayState(habit, dateKey, entries));
  }
  return states;
}

export function habitFrequencyLabel(
  habit: Habit,
  weekStartsOn: 0 | 1 = 1,
): string {
  const names = [
    "Sun",
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
    "Sat",
  ];
  switch (habit.frequency.kind) {
    case "daily":
      return "Every day";
    case "weekdays": {
      const days = [...habit.frequency.weekdays].sort(
        (a, b) => ((a - weekStartsOn + 7) % 7) - ((b - weekStartsOn + 7) % 7),
      );
      return days.length === 7
        ? "Every day"
        : `Weekly on ${days.map((day) => names[day]).join(", ")}`;
    }
    case "weekly-target":
      return `${habit.frequency.weeklyTarget}× per week`;
    case "month-days":
      return `Monthly on day ${habit.frequency.monthDays.join(", ")}`;
    case "monthly-target":
      return `${habit.frequency.monthlyTarget}× per month`;
    default:
      return "Custom";
  }
}

export { daysBetween, eachDate };