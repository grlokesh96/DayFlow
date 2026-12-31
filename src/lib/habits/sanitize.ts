import { GOAL_COLORS, habitEntryId } from "../../config/goals";
import type {
  GoalsHabitsPreferences,
  Habit,
  HabitEntry,
  HabitFrequency,
  HabitFrequencyKind,
  HabitStatus,
  HabitTrackingType,
  SkippedDayRule,
} from "../../types/goals";
import type { CalendarEventColor } from "../../types/calendar";
import { isValidDateKey } from "../task-utils";
import { sanitizeReminders } from "../reminders/sanitize";

const VALID_TRACKING = new Set<HabitTrackingType>([
  "boolean",
  "numeric",
  "duration",
  "count",
]);
const VALID_FREQUENCIES = new Set<HabitFrequencyKind>([
  "daily",
  "weekdays",
  "weekly-target",
  "month-days",
  "monthly-target",
]);
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function sanitizeFrequency(raw: unknown): HabitFrequency {
  const source =
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {};
  const kind = VALID_FREQUENCIES.has(source.kind as HabitFrequencyKind)
    ? (source.kind as HabitFrequencyKind)
    : "daily";
  const weekdays = Array.isArray(source.weekdays)
    ? [
        ...new Set(
          source.weekdays.filter(
            (day): day is number =>
              typeof day === "number" &&
              Number.isInteger(day) &&
              day >= 0 &&
              day <= 6,
          ),
        ),
      ]
    : [];
  const monthDays = Array.isArray(source.monthDays)
    ? [
        ...new Set(
          source.monthDays.filter(
            (day): day is number =>
              typeof day === "number" &&
              Number.isInteger(day) &&
              day >= 1 &&
              day <= 31,
          ),
        ),
      ]
    : [];
  return {
    kind,
    weekdays: weekdays.length > 0 ? weekdays : [1, 2, 3, 4, 5],
    weeklyTarget:
      typeof source.weeklyTarget === "number" &&
      Number.isFinite(source.weeklyTarget)
        ? Math.min(7, Math.max(1, Math.round(source.weeklyTarget)))
        : 3,
    monthDays: monthDays.length > 0 ? monthDays : [1],
    monthlyTarget:
      typeof source.monthlyTarget === "number" &&
      Number.isFinite(source.monthlyTarget)
        ? Math.min(31, Math.max(1, Math.round(source.monthlyTarget)))
        : 4,
  };
}

function sanitizeSchedule(raw: unknown): Habit["schedule"] {
  if (typeof raw !== "object" || raw === null) return null;
  const value = raw as Record<string, unknown>;
  if (
    typeof value.startTime !== "string" ||
    !TIME_RE.test(value.startTime) ||
    typeof value.endTime !== "string" ||
    !TIME_RE.test(value.endTime) ||
    value.endTime <= value.startTime
  ) {
    return null;
  }
  return { startTime: value.startTime, endTime: value.endTime };
}

export function sanitizeHabits(raw: unknown): Habit[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const habits: Habit[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const value = entry as Record<string, unknown>;
    const id = typeof value.id === "string" ? value.id : "";
    const name = typeof value.name === "string" ? value.name.trim() : "";
    if (!id || seen.has(id) || !name) continue;
    seen.add(id);
    const trackingType = VALID_TRACKING.has(value.trackingType as HabitTrackingType)
      ? (value.trackingType as HabitTrackingType)
      : "boolean";
    const status: HabitStatus =
      value.status === "paused" || value.status === "archived"
        ? value.status
        : "active";
    const startDate =
      typeof value.startDate === "string" && isValidDateKey(value.startDate)
        ? value.startDate
        : "";
    const targetValue =
      typeof value.targetValue === "number" &&
      Number.isFinite(value.targetValue) &&
      value.targetValue > 0
        ? Math.min(100000, Math.round(value.targetValue * 100) / 100)
        : trackingType === "boolean"
          ? 1
          : 1;
    habits.push({
      id,
      name: name.slice(0, 120),
      description:
        typeof value.description === "string"
          ? value.description.slice(0, 1000)
          : "",
      category:
        typeof value.category === "string" && value.category.trim()
          ? value.category.slice(0, 64)
          : "other",
      icon: typeof value.icon === "string" ? value.icon.slice(0, 32) : "sparkles",
      color: GOAL_COLORS.includes(value.color as CalendarEventColor)
        ? (value.color as CalendarEventColor)
        : "accent",
      trackingType,
      targetValue,
      unit:
        typeof value.unit === "string" && value.unit.trim()
          ? value.unit.trim().slice(0, 24)
          : trackingType === "duration"
            ? "minutes"
            : trackingType === "boolean"
              ? ""
              : "times",
      frequency: sanitizeFrequency(value.frequency),
      preferredTime:
        typeof value.preferredTime === "string" &&
        TIME_RE.test(value.preferredTime)
          ? value.preferredTime
          : null,
      startDate,
      endDate:
        typeof value.endDate === "string" && isValidDateKey(value.endDate)
          ? value.endDate
          : null,
      reminders: sanitizeReminders(value.reminders),
      goalId:
        typeof value.goalId === "string" && value.goalId
          ? value.goalId
          : null,
      schedule: sanitizeSchedule(value.schedule),
      status,
      createdAt: typeof value.createdAt === "string" ? value.createdAt : "",
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
    });
  }
  return habits;
}

export function sanitizeHabitEntries(raw: unknown): HabitEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const entries: HabitEntry[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const value = entry as Record<string, unknown>;
    const habitId = typeof value.habitId === "string" ? value.habitId : "";
    const date =
      typeof value.date === "string" && isValidDateKey(value.date)
        ? value.date
        : "";
    if (!habitId || !date) continue;
    const id =
      typeof value.id === "string" && value.id
        ? value.id
        : habitEntryId(habitId, date);
    // One record per habit/date; the last write wins.
    if (seen.has(id)) continue;
    seen.add(id);
    entries.push({
      id,
      habitId,
      date,
      value:
        typeof value.value === "number" &&
        Number.isFinite(value.value) &&
        value.value >= 0
          ? Math.min(1_000_000, Math.round(value.value * 100) / 100)
          : 0,
      completed: value.completed === true,
      skipped: value.skipped === true,
      note:
        typeof value.note === "string" ? value.note.slice(0, 1000) : "",
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
    });
  }
  return entries;
}

export function sanitizeGoalsHabitsPreferences(
  raw: unknown,
): GoalsHabitsPreferences {
  const source =
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {};
  const rule: SkippedDayRule =
    source.skippedDayRule === "break" || source.skippedDayRule === "count"
      ? source.skippedDayRule
      : "preserve";
  return {
    skippedDayRule: rule,
    weekStartsOn: source.weekStartsOn === 0 ? 0 : 1,
    showCompletedHabits:
      typeof source.showCompletedHabits === "boolean"
        ? source.showCompletedHabits
        : true,
  };
}

export const DEFAULT_GOALS_HABITS_PREFERENCES: GoalsHabitsPreferences = {
  skippedDayRule: "preserve",
  weekStartsOn: 1,
  showCompletedHabits: true,
};