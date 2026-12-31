import type { TimeInterval } from "../../types/scheduling";

export const MINUTES_PER_DAY = 24 * 60;
export const TIMELINE_WINDOW_START = 5 * 60;
export const TIMELINE_WINDOW_END = 23 * 60;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function timeToMinutes(value: string): number {
  if (!isValidTime(value)) return 0;
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
}

export function minutesToTime(value: number): string {
  const bounded = clamp(Math.round(value), 0, MINUTES_PER_DAY - 1);
  const hours = Math.floor(bounded / 60);
  const minutes = bounded % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function interval(
  start: number,
  end: number,
): TimeInterval | null {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return null;
  }
  return { start, end };
}

/** Half-open interval overlap: touching endpoints do not conflict. */
export function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

export function durationOf(intervalValue: TimeInterval): number {
  return Math.max(0, intervalValue.end - intervalValue.start);
}

export function totalMinutes(intervals: TimeInterval[]): number {
  return intervals.reduce((sum, item) => sum + durationOf(item), 0);
}

export function mergeIntervals(intervals: TimeInterval[]): TimeInterval[] {
  const sorted = intervals
    .filter((item) => item.end > item.start)
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: TimeInterval[] = [];
  for (const item of sorted) {
    const last = merged[merged.length - 1];
    if (last && item.start <= last.end) {
      last.end = Math.max(last.end, item.end);
    } else {
      merged.push({ ...item });
    }
  }
  return merged;
}

export function intersectIntervals(
  a: TimeInterval,
  b: TimeInterval,
): TimeInterval | null {
  return interval(Math.max(a.start, b.start), Math.min(a.end, b.end));
}

/** Subtract blocked intervals from a base interval, preserving order. */
export function subtractIntervals(
  base: TimeInterval,
  blocked: TimeInterval[],
): TimeInterval[] {
  const result: TimeInterval[] = [];
  let cursor = base.start;
  for (const item of mergeIntervals(blocked)) {
    if (item.end <= cursor || item.start >= base.end) continue;
    if (item.start > cursor) {
      result.push({ start: cursor, end: Math.min(item.start, base.end) });
    }
    cursor = Math.max(cursor, item.end);
    if (cursor >= base.end) break;
  }
  if (cursor < base.end) result.push({ start: cursor, end: base.end });
  return result.filter((item) => item.end > item.start);
}

export function subtractFromWindows(
  windows: TimeInterval[],
  blocked: TimeInterval[],
): TimeInterval[] {
  return windows.flatMap((window) => subtractIntervals(window, blocked));
}

export function expandInterval(
  value: TimeInterval,
  before: number,
  after: number,
  bounds?: TimeInterval,
): TimeInterval {
  const start = value.start - Math.max(0, before);
  const end = value.end + Math.max(0, after);
  if (!bounds) return { start, end };
  return {
    start: Math.max(bounds.start, start),
    end: Math.min(bounds.end, end),
  };
}

export function roundUpTo(value: number, step: number): number {
  if (step <= 1) return Math.ceil(value);
  return Math.ceil(value / step) * step;
}

export function isWithin(value: TimeInterval, container: TimeInterval): boolean {
  return value.start >= container.start && value.end <= container.end;
}

export function formatInterval(value: TimeInterval): string {
  return `${minutesToTime(value.start)}–${minutesToTime(value.end)}`;
}