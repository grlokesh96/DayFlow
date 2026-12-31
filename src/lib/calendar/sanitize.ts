import type {
  CalendarEvent,
  CalendarEventColor,
  CalendarEventReminder,
  CalendarOccurrenceOverride,
  CalendarRecurrenceRule,
  CalendarWeekday,
} from "../../types/calendar";
import { isValidDateKey } from "../task-utils";
import { CALENDAR_COLORS } from "./config";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const VALID_FREQUENCIES = new Set(["daily", "weekly", "monthly", "yearly"]);
const VALID_COLORS = new Set<CalendarEventColor>(
  CALENDAR_COLORS.map((color) => color.id),
);

function sanitizeReminders(raw: unknown): CalendarEventReminder[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const reminders: CalendarEventReminder[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const value = entry as Record<string, unknown>;
    const id = typeof value.id === "string" ? value.id : "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    reminders.push({
      id,
      enabled: value.enabled !== false,
      offsetMinutes:
        typeof value.offsetMinutes === "number" &&
        Number.isFinite(value.offsetMinutes) &&
        value.offsetMinutes >= 0 &&
        value.offsetMinutes <= 10080
          ? Math.round(value.offsetMinutes)
          : 10,
      customTime:
        typeof value.customTime === "string" && TIME_RE.test(value.customTime)
          ? value.customTime
          : null,
    });
  }
  return reminders;
}

function sanitizeRecurrence(raw: unknown): CalendarRecurrenceRule | null {
  if (typeof raw !== "object" || raw === null) return null;
  const value = raw as Record<string, unknown>;
  if (!VALID_FREQUENCIES.has(value.frequency as string)) return null;
  const weekdays = Array.isArray(value.byWeekday)
    ? [
        ...new Set(
          value.byWeekday.filter(
            (day): day is CalendarWeekday =>
              typeof day === "number" &&
              Number.isInteger(day) &&
              day >= 0 &&
              day <= 6,
          ),
        ),
      ]
    : [];
  return {
    frequency: value.frequency as CalendarRecurrenceRule["frequency"],
    interval:
      typeof value.interval === "number" &&
      Number.isFinite(value.interval) &&
      value.interval > 0
        ? Math.min(365, Math.round(value.interval))
        : 1,
    startsOn:
      typeof value.startsOn === "string" && isValidDateKey(value.startsOn)
        ? value.startsOn
        : null,
    until:
      typeof value.until === "string" && isValidDateKey(value.until)
        ? value.until
        : null,
    count:
      typeof value.count === "number" &&
      Number.isFinite(value.count) &&
      value.count > 0
        ? Math.min(1000, Math.round(value.count))
        : null,
    byWeekday: weekdays,
    byMonthDay:
      typeof value.byMonthDay === "number" &&
      Number.isInteger(value.byMonthDay) &&
      value.byMonthDay >= 1 &&
      value.byMonthDay <= 31
        ? value.byMonthDay
        : null,
    bySetPosition:
      typeof value.bySetPosition === "number" &&
      Number.isInteger(value.bySetPosition) &&
      value.bySetPosition >= -5 &&
      value.bySetPosition <= 5 &&
      value.bySetPosition !== 0
        ? value.bySetPosition
        : null,
    bySetWeekday:
      typeof value.bySetWeekday === "number" &&
      Number.isInteger(value.bySetWeekday) &&
      value.bySetWeekday >= 0 &&
      value.bySetWeekday <= 6
        ? (value.bySetWeekday as CalendarWeekday)
        : null,
    byMonth:
      typeof value.byMonth === "number" &&
      Number.isInteger(value.byMonth) &&
      value.byMonth >= 0 &&
      value.byMonth <= 11
        ? value.byMonth
        : null,
  };
}

function sanitizeOverrides(
  raw: unknown,
): Record<string, CalendarOccurrenceOverride> {
  if (typeof raw !== "object" || raw === null) return {};
  const result: Record<string, CalendarOccurrenceOverride> = {};
  for (const [date, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isValidDateKey(date) || typeof value !== "object" || value === null) {
      continue;
    }
    const source = value as Record<string, unknown>;
    const override: CalendarOccurrenceOverride = {};
    if (typeof source.title === "string") override.title = source.title.slice(0, 160);
    if (typeof source.description === "string") override.description = source.description.slice(0, 1000);
    if (typeof source.category === "string") override.category = source.category.slice(0, 64);
    if (typeof source.startDate === "string" && isValidDateKey(source.startDate)) override.startDate = source.startDate;
    if (typeof source.endDate === "string" && isValidDateKey(source.endDate)) override.endDate = source.endDate;
    if (typeof source.startTime === "string" && TIME_RE.test(source.startTime)) override.startTime = source.startTime;
    if (typeof source.endTime === "string" && TIME_RE.test(source.endTime)) override.endTime = source.endTime;
    if (typeof source.location === "string") override.location = source.location.slice(0, 240);
    if (VALID_COLORS.has(source.color as CalendarEventColor)) override.color = source.color as CalendarEventColor;
    if (typeof source.allDay === "boolean") override.allDay = source.allDay;
    if (typeof source.notes === "string") override.notes = source.notes.slice(0, 2000);
    if (Array.isArray(source.reminders)) override.reminders = sanitizeReminders(source.reminders);
    result[date] = override;
  }
  return result;
}

export function sanitizeCalendarEvents(raw: unknown): CalendarEvent[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const events: CalendarEvent[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const value = entry as Record<string, unknown>;
    const id = typeof value.id === "string" ? value.id : "";
    const title = typeof value.title === "string" ? value.title.trim() : "";
    const startDate =
      typeof value.startDate === "string" && isValidDateKey(value.startDate)
        ? value.startDate
        : "";
    const endDate =
      typeof value.endDate === "string" && isValidDateKey(value.endDate)
        ? value.endDate
        : startDate;
    if (!id || seen.has(id) || !title || !startDate) continue;
    const startTime =
      typeof value.startTime === "string" && TIME_RE.test(value.startTime)
        ? value.startTime
        : "09:00";
    const endTime =
      typeof value.endTime === "string" && TIME_RE.test(value.endTime)
        ? value.endTime
        : "10:00";
    const allDay = value.allDay === true;
    if (!allDay && endDate === startDate && endTime <= startTime) continue;
    seen.add(id);
    events.push({
      id,
      title: title.slice(0, 160),
      description:
        typeof value.description === "string"
          ? value.description.slice(0, 1000)
          : "",
      category:
        typeof value.category === "string" && value.category.trim()
          ? value.category.slice(0, 64)
          : "other",
      startDate,
      startTime: allDay ? "00:00" : startTime,
      endDate: endDate < startDate ? startDate : endDate,
      endTime: allDay ? "23:59" : endTime,
      location:
        typeof value.location === "string" ? value.location.slice(0, 240) : "",
      color: VALID_COLORS.has(value.color as CalendarEventColor)
        ? (value.color as CalendarEventColor)
        : "neutral",
      allDay,
      recurrence: sanitizeRecurrence(value.recurrence),
      exceptions: Array.isArray(value.exceptions)
        ? [
            ...new Set(
              value.exceptions.filter(
                (date): date is string =>
                  typeof date === "string" && isValidDateKey(date),
              ),
            ),
          ]
        : [],
      overrides: sanitizeOverrides(value.overrides),
      reminders: sanitizeReminders(value.reminders),
      notes: typeof value.notes === "string" ? value.notes.slice(0, 2000) : "",
      icalUid:
        typeof value.icalUid === "string" ? value.icalUid.slice(0, 500) : null,
      recurrenceId:
        typeof value.recurrenceId === "string"
          ? value.recurrenceId.slice(0, 80)
          : null,
      createdAt: typeof value.createdAt === "string" ? value.createdAt : "",
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
    });
  }
  return events;
}

export function newCalendarEventId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `event-${crypto.randomUUID()}`;
  }
  return `event-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Normalize start/end values before saving. Returns null for invalid input. */
export function normalizeEventTimes(input: {
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  allDay: boolean;
}): { startDate: string; startTime: string; endDate: string; endTime: string } | null {
  if (!isValidDateKey(input.startDate) || !isValidDateKey(input.endDate)) {
    return null;
  }
  const endDate = input.endDate < input.startDate ? input.startDate : input.endDate;
  if (input.allDay) {
    return {
      startDate: input.startDate,
      startTime: "00:00",
      endDate,
      endTime: "23:59",
    };
  }
  if (!TIME_RE.test(input.startTime) || !TIME_RE.test(input.endTime)) {
    return null;
  }
  if (endDate === input.startDate && input.endTime <= input.startTime) {
    return null;
  }
  return {
    startDate: input.startDate,
    startTime: input.startTime,
    endDate,
    endTime: input.endTime,
  };
}

export { sanitizeRecurrence, sanitizeReminders };