import type {
  SchedulingPeriodId,
  SchedulingPreferences,
} from "../../types/scheduling";
import { STORAGE_KEYS } from "../storage";
import { timeToMinutes } from "./time";

const PERIOD_IDS: SchedulingPeriodId[] = ["morning", "afternoon", "evening"];
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export const DEFAULT_SCHEDULING_PREFERENCES: SchedulingPreferences = {
  dayStart: "09:00",
  dayEnd: "18:00",
  preferredWorkStart: "09:00",
  preferredWorkEnd: "17:00",
  workingDays: [1, 2, 3, 4, 5],
  periods: {
    morning: { enabled: true, start: "09:00", end: "12:00" },
    afternoon: { enabled: true, start: "13:00", end: "17:00" },
    evening: { enabled: true, start: "17:00", end: "21:00" },
  },
  lunch: { enabled: true, start: "13:00", end: "14:00" },
  preferredTaskDuration: 45,
  minFreeGap: 15,
  minimumUninterruptedDuration: 25,
  autoBreaks: true,
  breakDuration: 10,
  longBreakDuration: 20,
  longBreakAfter: 180,
  bufferMinutes: 5,
  focusPeriods: ["morning", "afternoon"],
  maxConsecutiveWork: 90,
  maxDailyWorkload: 480,
  highPriorityFirst: true,
  deadlineSensitive: true,
  deadlineWarningDays: 2,
  allowOutsideAvailability: false,
  defaultSchedulingType: "flexible",
  snapInterval: 15,
};

function validTime(value: unknown, fallback: string): string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
    ? value
    : fallback;
}

function boundedNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  const numeric =
    typeof value === "number" && Number.isFinite(value)
      ? Math.round(value)
      : fallback;
  return Math.min(max, Math.max(min, numeric));
}

function sanitizePeriod(
  value: unknown,
  fallback: SchedulingPreferences["periods"][SchedulingPeriodId],
): SchedulingPreferences["periods"][SchedulingPeriodId] {
  const source =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};
  const start = validTime(source.start, fallback.start);
  const end = validTime(source.end, fallback.end);
  return {
    enabled:
      typeof source.enabled === "boolean" ? source.enabled : fallback.enabled,
    start,
    end: timeToMinutes(end) > timeToMinutes(start) ? end : fallback.end,
  };
}

/**
 * Normalize untrusted stored preferences. The engine always receives a
 * complete, valid configuration so missing fields never change behavior.
 */
export function sanitizeSchedulingPreferences(
  raw: unknown,
): SchedulingPreferences {
  const source =
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {};
  const defaults = DEFAULT_SCHEDULING_PREFERENCES;

  const dayStart = validTime(source.dayStart, defaults.dayStart);
  let dayEnd = validTime(source.dayEnd, defaults.dayEnd);
  if (timeToMinutes(dayEnd) <= timeToMinutes(dayStart)) dayEnd = defaults.dayEnd;

  const workingDays = Array.isArray(source.workingDays)
    ? [
        ...new Set(
          source.workingDays.filter(
            (day): day is number =>
              typeof day === "number" && Number.isInteger(day) && day >= 0 && day <= 6,
          ),
        ),
      ].sort((a, b) => a - b)
    : defaults.workingDays;

  const focusPeriods = Array.isArray(source.focusPeriods)
    ? [
        ...new Set(
          source.focusPeriods.filter((period): period is SchedulingPeriodId =>
            PERIOD_IDS.includes(period as SchedulingPeriodId),
          ),
        ),
      ]
    : defaults.focusPeriods;

  const lunchSource =
    typeof source.lunch === "object" && source.lunch !== null
      ? (source.lunch as Record<string, unknown>)
      : {};
  const lunchStart = validTime(lunchSource.start, defaults.lunch.start);
  const lunchEnd = validTime(lunchSource.end, defaults.lunch.end);

  return {
    dayStart,
    dayEnd,
    preferredWorkStart: validTime(
      source.preferredWorkStart,
      defaults.preferredWorkStart,
    ),
    preferredWorkEnd: validTime(
      source.preferredWorkEnd,
      defaults.preferredWorkEnd,
    ),
    workingDays,
    periods: {
      morning: sanitizePeriod(source.periods && (source.periods as Record<string, unknown>).morning, defaults.periods.morning),
      afternoon: sanitizePeriod(source.periods && (source.periods as Record<string, unknown>).afternoon, defaults.periods.afternoon),
      evening: sanitizePeriod(source.periods && (source.periods as Record<string, unknown>).evening, defaults.periods.evening),
    },
    lunch: {
      enabled:
        typeof lunchSource.enabled === "boolean"
          ? lunchSource.enabled
          : defaults.lunch.enabled,
      start: lunchStart,
      end:
        timeToMinutes(lunchEnd) > timeToMinutes(lunchStart)
          ? lunchEnd
          : defaults.lunch.end,
    },
    preferredTaskDuration: boundedNumber(
      source.preferredTaskDuration,
      defaults.preferredTaskDuration,
      5,
      480,
    ),
    minFreeGap: boundedNumber(source.minFreeGap, defaults.minFreeGap, 0, 240),
    minimumUninterruptedDuration: boundedNumber(
      source.minimumUninterruptedDuration,
      defaults.minimumUninterruptedDuration,
      5,
      240,
    ),
    autoBreaks:
      typeof source.autoBreaks === "boolean"
        ? source.autoBreaks
        : defaults.autoBreaks,
    breakDuration: boundedNumber(source.breakDuration, defaults.breakDuration, 0, 120),
    longBreakDuration: boundedNumber(
      source.longBreakDuration,
      defaults.longBreakDuration,
      0,
      180,
    ),
    longBreakAfter: boundedNumber(
      source.longBreakAfter,
      defaults.longBreakAfter,
      30,
      720,
    ),
    bufferMinutes: boundedNumber(
      source.bufferMinutes,
      defaults.bufferMinutes,
      0,
      120,
    ),
    focusPeriods,
    maxConsecutiveWork: boundedNumber(
      source.maxConsecutiveWork,
      defaults.maxConsecutiveWork,
      15,
      720,
    ),
    maxDailyWorkload: boundedNumber(
      source.maxDailyWorkload,
      defaults.maxDailyWorkload,
      30,
      1440,
    ),
    highPriorityFirst:
      typeof source.highPriorityFirst === "boolean"
        ? source.highPriorityFirst
        : defaults.highPriorityFirst,
    deadlineSensitive:
      typeof source.deadlineSensitive === "boolean"
        ? source.deadlineSensitive
        : defaults.deadlineSensitive,
    deadlineWarningDays: boundedNumber(
      source.deadlineWarningDays,
      defaults.deadlineWarningDays,
      0,
      30,
    ),
    allowOutsideAvailability:
      typeof source.allowOutsideAvailability === "boolean"
        ? source.allowOutsideAvailability
        : defaults.allowOutsideAvailability,
    defaultSchedulingType:
      source.defaultSchedulingType === "fixed" ||
      source.defaultSchedulingType === "flexible"
        ? source.defaultSchedulingType
        : defaults.defaultSchedulingType,
    snapInterval:
      source.snapInterval === 15 || source.snapInterval === 30
        ? source.snapInterval
        : defaults.snapInterval,
  };
}

export function loadSchedulingPreferences(): SchedulingPreferences {
  if (typeof window === "undefined") {
    return DEFAULT_SCHEDULING_PREFERENCES;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.schedulingPreferences);
    return sanitizeSchedulingPreferences(raw ? JSON.parse(raw) : null);
  } catch {
    return DEFAULT_SCHEDULING_PREFERENCES;
  }
}

/** 0 = Sunday … 6 = Saturday, from a local `yyyy-mm-dd` key. */
export function weekdayOf(dateKey: string): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year ?? 2000, (month ?? 1) - 1, day ?? 1, 12).getDay();
}

export function isWorkingDay(
  dateKey: string,
  preferences: SchedulingPreferences,
): boolean {
  return preferences.workingDays.includes(weekdayOf(dateKey));
}

export function nextWorkingDay(
  dateKey: string,
  preferences: SchedulingPreferences,
): string | null {
  const [year, month, day] = dateKey.split("-").map(Number);
  const cursor = new Date(year ?? 2000, (month ?? 1) - 1, day ?? 1, 12);
  for (let offset = 1; offset <= 14; offset += 1) {
    cursor.setDate(cursor.getDate() + 1);
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
    if (preferences.workingDays.includes(cursor.getDay())) return key;
  }
  return null;
}

export function periodLabel(period: SchedulingPeriodId): string {
  return period.charAt(0).toUpperCase() + period.slice(1);
}

export { ALL_DAYS };