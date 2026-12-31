import type {
  CalendarEvent,
  CalendarOccurrence,
  CalendarRecurrenceRule,
  CalendarWeekday,
} from "../../types/calendar";
import { addDaysToKey, formatDateKey, parseDateKey } from "../task-utils";
import { datesInRange } from "./dates";

function parseKey(key: string): Date {
  return parseDateKey(key);
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0, 12).getDate();
}

function toKey(date: Date): string {
  return formatDateKey(date);
}

function safeDate(
  year: number,
  monthIndex: number,
  day: number,
): string | null {
  if (day < 1 || day > daysInMonth(year, monthIndex)) return null;
  return toKey(new Date(year, monthIndex, day, 12));
}

function weekdayOf(key: string): CalendarWeekday {
  return parseKey(key).getDay() as CalendarWeekday;
}

function nthWeekdayOfMonth(
  year: number,
  monthIndex: number,
  weekday: CalendarWeekday,
  position: number,
): string | null {
  if (position === 0) return null;
  const total = daysInMonth(year, monthIndex);
  if (position > 0) {
    const first = new Date(year, monthIndex, 1, 12).getDay();
    const day = 1 + ((weekday - first + 7) % 7) + (position - 1) * 7;
    if (day > total) return null;
    return safeDate(year, monthIndex, day);
  }
  const last = new Date(year, monthIndex, total, 12).getDay();
  const day = total - ((last - weekday + 7) % 7) + (position + 1) * 7;
  if (day < 1) return null;
  return safeDate(year, monthIndex, day);
}

/**
 * Generate the base occurrence dates for a rule, bounded by the requested
 * visible range. Iteration is capped to avoid pathological rules; no
 * occurrence records are stored.
 */
export function recurrenceDates(
  rule: CalendarRecurrenceRule,
  rangeStart: string,
  rangeEnd: string,
): string[] {
  const interval = Math.max(1, Math.round(rule.interval || 1));
  const start = rule.startsOn ?? rangeStart;
  const hardEnd = rule.until && rule.until < rangeEnd ? rule.until : rangeEnd;
  if (start > hardEnd) return [];

  const results: string[] = [];
  const limit = rule.count && rule.count > 0 ? rule.count : Number.POSITIVE_INFINITY;
  let count = 0;
  const push = (key: string) => {
    if (key < start || key > hardEnd) return;
    results.push(key);
    count += 1;
  };

  if (rule.frequency === "daily") {
    let cursor = start;
    for (let i = 0; i < 5000 && cursor <= hardEnd && count < limit; i += 1) {
      push(cursor);
      cursor = addDaysToKey(cursor, interval);
    }
  } else if (rule.frequency === "weekly") {
    const weekdays =
      rule.byWeekday && rule.byWeekday.length > 0
        ? [...new Set(rule.byWeekday)].sort((a, b) => a - b)
        : [weekdayOf(start)];
    const anchor = parseKey(start);
    const anchorDow = anchor.getDay();
    // Monday-first anchor for weekly stepping.
    const anchorMonday = new Date(anchor);
    anchorMonday.setDate(anchor.getDate() - ((anchorDow + 6) % 7));
    const anchorKey = toKey(anchorMonday);
    let weekCursor = startOfWeekKey(anchorKey);
    for (let week = 0; week < 700 && count < limit; week += 1) {
      const weekStart = weekCursor;
      for (const weekday of weekdays) {
        // Convert Sunday=0 weekday to Monday-first offset.
        const offset = (weekday + 6) % 7;
        const candidate = addDaysToKey(weekStart, offset);
        if (candidate > hardEnd) break;
        push(candidate);
        if (count >= limit) break;
      }
      if (addDaysToKey(weekCursor, 7) > hardEnd && weekCursor > start) break;
      weekCursor = addDaysToKey(weekCursor, 7 * interval);
      if (weekCursor < start && week > 2000) break;
    }
  } else if (rule.frequency === "monthly") {
    let year = parseKey(start).getFullYear();
    let month = parseKey(start).getMonth();
    const targetMonthDay = rule.byMonthDay ?? parseKey(start).getDate();
    for (let i = 0; i < 600 && count < limit; i += 1) {
      let candidate: string | null = null;
      if (
        rule.bySetPosition !== null &&
        rule.bySetPosition !== undefined &&
        rule.bySetWeekday !== null &&
        rule.bySetWeekday !== undefined
      ) {
        candidate = nthWeekdayOfMonth(
          year,
          month,
          rule.bySetWeekday,
          rule.bySetPosition,
        );
      } else {
        candidate = safeDate(year, month, targetMonthDay);
      }
      if (candidate && candidate >= start) {
        if (candidate > hardEnd) break;
        push(candidate);
      } else if (candidate === null && new Date(year, month, 1, 12) > parseKey(hardEnd)) {
        break;
      }
      const next = new Date(year, month + interval, 1, 12);
      year = next.getFullYear();
      month = next.getMonth();
      if (new Date(year, month, 1, 12) > parseKey(hardEnd)) break;
    }
  } else if (rule.frequency === "yearly") {
    const month = rule.byMonth ?? parseKey(start).getMonth();
    const day = rule.byMonthDay ?? parseKey(start).getDate();
    let year = parseKey(start).getFullYear();
    for (let i = 0; i < 200 && count < limit; i += 1) {
      let candidate: string | null = null;
      if (
        rule.bySetPosition !== null &&
        rule.bySetPosition !== undefined &&
        rule.bySetWeekday !== null &&
        rule.bySetWeekday !== undefined
      ) {
        candidate = nthWeekdayOfMonth(
          year,
          month,
          rule.bySetWeekday,
          rule.bySetPosition,
        );
      } else {
        candidate = safeDate(year, month, day);
      }
      if (candidate && candidate >= start) {
        if (candidate > hardEnd) break;
        push(candidate);
      }
      year += interval;
      if (new Date(year, month, 1, 12) > parseKey(hardEnd)) break;
    }
  }

  return [...new Set(results)].sort();
}

function startOfWeekKey(dateKey: string): string {
  const date = parseKey(dateKey);
  const day = date.getDay();
  date.setDate(date.getDate() - ((day + 6) % 7));
  return toKey(date);
}

function expandOccurrence(
  event: CalendarEvent,
  occurrenceDate: string,
): CalendarOccurrence | null {
  if (event.exceptions.includes(occurrenceDate)) return null;
  const override = event.overrides[occurrenceDate];
  const startDate = override?.startDate ?? occurrenceDate;
  // Preserve multi-day duration even when an override moves only the start.
  const originalStart = parseKey(event.startDate);
  const originalEnd = parseKey(event.endDate);
  const durationDays = Math.round(
    (originalEnd.getTime() - originalStart.getTime()) / 86_400_000,
  );
  const endDate =
    override?.endDate ??
    (override?.startDate
      ? addDaysToKey(override.startDate, Math.max(0, durationDays))
      : addDaysToKey(occurrenceDate, Math.max(0, durationDays)));

  return {
    id: `${event.id}::${occurrenceDate}`,
    eventId: event.id,
    occurrenceDate,
    title: override?.title ?? event.title,
    description: override?.description ?? event.description,
    category: override?.category ?? event.category,
    startDate,
    startTime: override?.startTime ?? event.startTime,
    endDate,
    endTime: override?.endTime ?? event.endTime,
    location: override?.location ?? event.location,
    color: override?.color ?? event.color,
    allDay: override?.allDay ?? event.allDay,
    isRecurring: event.recurrence !== null,
    isDetached: override !== undefined,
    notes: override?.notes ?? event.notes,
    reminders: override?.reminders ?? event.reminders,
  };
}

/**
 * Expand one event into occurrences overlapping [rangeStart, rangeEnd].
 * Multi-day events are returned once per series occurrence, not once per day.
 */
export function expandEvent(
  event: CalendarEvent,
  rangeStart: string,
  rangeEnd: string,
): CalendarOccurrence[] {
  if (!event.recurrence) {
    if (event.endDate < rangeStart || event.startDate > rangeEnd) return [];
    const occurrence = expandOccurrence(event, event.startDate);
    return occurrence ? [occurrence] : [];
  }

  const rule: CalendarRecurrenceRule = {
    ...event.recurrence,
    startsOn: event.recurrence.startsOn ?? event.startDate,
  };
  const durationDays = Math.max(
    0,
    Math.round(
      (parseKey(event.endDate).getTime() - parseKey(event.startDate).getTime()) /
        86_400_000,
    ),
  );
  const lookupStart = addDaysToKey(rangeStart, -durationDays);
  const dates = recurrenceDates(rule, lookupStart, rangeEnd);
  const occurrences: CalendarOccurrence[] = [];
  for (const date of dates) {
    const occurrence = expandOccurrence(event, date);
    if (!occurrence) continue;
    if (
      occurrence.endDate < rangeStart ||
      occurrence.startDate > rangeEnd
    ) {
      continue;
    }
    occurrences.push(occurrence);
  }
  return occurrences;
}

export function expandEvents(
  events: CalendarEvent[],
  rangeStart: string,
  rangeEnd: string,
): CalendarOccurrence[] {
  return events
    .flatMap((event) => expandEvent(event, rangeStart, rangeEnd))
    .sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) ||
        a.startTime.localeCompare(b.startTime) ||
        a.title.localeCompare(b.title) ||
        a.id.localeCompare(b.id),
    );
}

export function occurrencesOnDate(
  events: CalendarEvent[],
  dateKey: string,
): CalendarOccurrence[] {
  return expandEvents(events, dateKey, dateKey).filter(
    (occurrence) =>
      occurrence.startDate <= dateKey && occurrence.endDate >= dateKey,
  );
}

/** True when a specific occurrence can still be edited independently. */
export function isSeriesEvent(event: CalendarEvent): boolean {
  return event.recurrence !== null;
}

export function describeRecurrence(rule: CalendarRecurrenceRule | null): string {
  if (!rule) return "Does not repeat";
  const interval = Math.max(1, rule.interval);
  if (rule.frequency === "daily") {
    return interval === 1 ? "Every day" : `Every ${interval} days`;
  }
  if (rule.frequency === "weekly") {
    const days = rule.byWeekday?.length
      ? rule.byWeekday
          .map((day) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][day])
          .join(", ")
      : null;
    const base = interval === 1 ? "Weekly" : `Every ${interval} weeks`;
    return days ? `${base} on ${days}` : base;
  }
  if (rule.frequency === "monthly") {
    if (rule.bySetPosition && rule.bySetWeekday !== null && rule.bySetWeekday !== undefined) {
      const position =
        rule.bySetPosition === -1
          ? "last"
          : ["", "first", "second", "third", "fourth"][rule.bySetPosition] ?? "monthly";
      const weekday = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][rule.bySetWeekday];
      return `${position} ${weekday} of the month`;
    }
    return interval === 1
      ? `Monthly on day ${rule.byMonthDay ?? ""}`
      : `Every ${interval} months on day ${rule.byMonthDay ?? ""}`;
  }
  return interval === 1 ? "Yearly" : `Every ${interval} years`;
}

/** Used by import/duplicate tooling and calendar summaries. */
export function occurrenceDurationDays(
  event: Pick<CalendarEvent, "startDate" | "endDate">,
): number {
  return Math.max(
    0,
    Math.round(
      (parseKey(event.endDate).getTime() - parseKey(event.startDate).getTime()) /
        86_400_000,
    ),
  );
}

export function datesForEventInRange(
  event: CalendarEvent,
  rangeStart: string,
  rangeEnd: string,
): string[] {
  return expandEvent(event, rangeStart, rangeEnd).flatMap((occurrence) =>
    datesInRange(
      occurrence.startDate < rangeStart ? rangeStart : occurrence.startDate,
      occurrence.endDate > rangeEnd ? rangeEnd : occurrence.endDate,
    ),
  );
}

export { parseKey as parseCalendarDateKey };