import { addDaysToKey, formatDateKey, parseDateKey, timeToMinutes } from "../task-utils";
import type { CalendarEvent, CalendarOccurrence } from "../../types/calendar";

export function startOfWeek(dateKey: string, weekStartsOn: 0 | 1 = 1): string {
  const date = parseDateKey(dateKey);
  const day = date.getDay();
  const diff = (day - weekStartsOn + 7) % 7;
  date.setDate(date.getDate() - diff);
  return formatDateKey(date);
}

export function weekDates(dateKey: string, weekStartsOn: 0 | 1 = 1): string[] {
  const start = startOfWeek(dateKey, weekStartsOn);
  return Array.from({ length: 7 }, (_, index) => addDaysToKey(start, index));
}

export function monthKeyOf(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function firstOfMonth(month: string): string {
  return `${month}-01`;
}

export function lastOfMonth(month: string): string {
  const [year, monthIndex] = month.split("-").map(Number);
  const date = new Date(year ?? 2000, monthIndex ?? 1, 0, 12);
  return formatDateKey(date);
}

export function addMonths(month: string, count: number): string {
  const [year, monthIndex] = month.split("-").map(Number);
  const date = new Date(year ?? 2000, (monthIndex ?? 1) - 1 + count, 1, 12);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** Six-week month grid, Monday first, including adjacent-month days. */
export function monthGridDates(month: string, weekStartsOn: 0 | 1 = 1): string[] {
  const first = firstOfMonth(month);
  const start = startOfWeek(first, weekStartsOn);
  return Array.from({ length: 42 }, (_, index) => addDaysToKey(start, index));
}

export function datesInRange(start: string, end: string): string[] {
  if (end < start) return [];
  const dates: string[] = [];
  let cursor = start;
  // Bounded to avoid pathological loops from corrupt data.
  for (let i = 0; i < 370 && cursor <= end; i += 1) {
    dates.push(cursor);
    cursor = addDaysToKey(cursor, 1);
  }
  return dates;
}

export function eventSpansDate(
  event: Pick<CalendarEvent, "startDate" | "endDate">,
  dateKey: string,
): boolean {
  return event.startDate <= dateKey && event.endDate >= dateKey;
}

export function occurrenceSpansDate(
  occurrence: Pick<CalendarOccurrence, "startDate" | "endDate">,
  dateKey: string,
): boolean {
  return occurrence.startDate <= dateKey && occurrence.endDate >= dateKey;
}

/** Minutes into the local day, clamped. All-day events become 0–24h. */
export function occurrenceMinutesOnDate(
  occurrence: Pick<
    CalendarOccurrence,
    "startDate" | "startTime" | "endDate" | "endTime" | "allDay"
  >,
  dateKey: string,
): { start: number; end: number } {
  if (occurrence.allDay) return { start: 0, end: 24 * 60 };
  const start =
    occurrence.startDate === dateKey
      ? timeToMinutes(occurrence.startTime)
      : 0;
  const end =
    occurrence.endDate === dateKey
      ? timeToMinutes(occurrence.endTime)
      : 24 * 60;
  return { start, end: Math.max(start + 1, end) };
}

export function overlapMinutes(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

export function formatMonthLabel(month: string): string {
  const [year, monthIndex] = month.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(new Date(year ?? 2000, (monthIndex ?? 1) - 1, 1, 12));
}

export function formatShortDate(dateKey: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(parseDateKey(dateKey));
}

export function isSameMonth(dateKey: string, month: string): boolean {
  return dateKey.slice(0, 7) === month;
}

export function clampDateKey(dateKey: string, min: string, max: string): string {
  if (dateKey < min) return min;
  if (dateKey > max) return max;
  return dateKey;
}

export { addDaysToKey, formatDateKey, parseDateKey };