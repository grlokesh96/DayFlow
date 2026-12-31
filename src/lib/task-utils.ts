import { TASK_CATEGORIES, TASK_PRIORITIES } from "@/config/tasks";
import type {
  DaySectionId,
  DayTask,
  TaskCategoryId,
  TaskPriority,
} from "@/types/task";

/** Timeline window: 5:00 AM – 11:00 PM. */
export const TIMELINE_START_MINUTES = 5 * 60;
export const TIMELINE_END_MINUTES = 23 * 60;

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidDateKey(value: string): boolean {
  if (!DATE_KEY_RE.test(value)) return false;
  const parsed = parseDateKey(value);
  return (
    parsed.getFullYear() === Number(value.slice(0, 4)) &&
    parsed.getMonth() === Number(value.slice(5, 7)) - 1 &&
    parsed.getDate() === Number(value.slice(8, 10))
  );
}

/** Local `yyyy-mm-dd` for a Date (never UTC-shifted by toISOString). */
export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parse a date key as local noon so DST never shifts the calendar day. */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0);
}

export function addDaysToKey(key: string, days: number): string {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + days);
  return formatDateKey(date);
}

export function formatDateKeyLong(key: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(parseDateKey(key));
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** `HH:mm` (24h) → `9:30 AM`. Accepts minutes too. */
export function formatTime(value: string | number): string {
  const minutes = typeof value === "number" ? value : timeToMinutes(value);
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const suffix = h24 < 12 ? "AM" : "PM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatDurationMinutes(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** e.g. 450 → "7.5 hrs", 60 → "1 hr", 45 → "45 min". */
export function formatHours(minutes: number): string {
  if (minutes < 60) return `${Math.max(0, Math.round(minutes))} min`;
  const hours = Math.round((minutes / 60) * 10) / 10;
  const label = hours === 1 ? "hr" : "hrs";
  return `${Number.isInteger(hours) ? hours.toFixed(0) : hours.toFixed(1)} ${label}`;
}

export function durationOf(task: DayTask): number {
  return Math.max(0, timeToMinutes(task.endTime) - timeToMinutes(task.startTime));
}

export function sortTasks(tasks: DayTask[]): DayTask[] {
  return [...tasks].sort((a, b) => {
    const byStart = timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    if (byStart !== 0) return byStart;
    return timeToMinutes(a.endTime) - timeToMinutes(b.endTime);
  });
}

export function tasksForDate(tasks: DayTask[], dateKey: string): DayTask[] {
  return sortTasks(tasks.filter((task) => task.date === dateKey));
}

export function sectionIdForTask(task: DayTask): DaySectionId {
  const start = timeToMinutes(task.startTime);
  if (start < 12 * 60) return "morning";
  if (start < 17 * 60) return "afternoon";
  if (start < 21 * 60) return "evening";
  return "night";
}

/** Validate untrusted stored data; anything malformed is dropped/defaulted. */
export function sanitizeTasks(raw: unknown): DayTask[] {
  if (!Array.isArray(raw)) return [];
  const validCategories = new Set(TASK_CATEGORIES.map((c) => c.id));
  const validPriorities = new Set(TASK_PRIORITIES.map((p) => p.id));
  const seen = new Set<string>();
  const result: DayTask[] = [];

  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const t = entry as Record<string, unknown>;
    const id = typeof t.id === "string" ? t.id : "";
    const title = typeof t.title === "string" ? t.title.trim() : "";
    const date = typeof t.date === "string" ? t.date : "";
    const startTime = typeof t.startTime === "string" ? t.startTime : "";
    const endTime = typeof t.endTime === "string" ? t.endTime : "";
    if (!id || seen.has(id) || !title) continue;
    if (!isValidDateKey(date)) continue;
    if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime)) continue;
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) continue;
    seen.add(id);
    result.push({
      id,
      title,
      date,
      startTime,
      endTime,
      category: validCategories.has(t.category as TaskCategoryId)
        ? (t.category as TaskCategoryId)
        : "other",
      priority: validPriorities.has(t.priority as TaskPriority)
        ? (t.priority as TaskPriority)
        : "medium",
      completed: t.completed === true,
      notes: typeof t.notes === "string" ? t.notes : "",
      createdAt: typeof t.createdAt === "string" ? t.createdAt : "",
      updatedAt: typeof t.updatedAt === "string" ? t.updatedAt : "",
    });
  }
  return result;
}

interface Interval {
  start: number;
  end: number;
}

function mergeIntervals(intervals: Interval[]): Interval[] {
  const sorted = [...intervals]
    .filter((i) => i.end > i.start)
    .sort((a, b) => a.start - b.start);
  const merged: Interval[] = [];
  for (const interval of sorted) {
    const last = merged[merged.length - 1];
    if (last && interval.start <= last.end) {
      last.end = Math.max(last.end, interval.end);
    } else {
      merged.push({ ...interval });
    }
  }
  return merged;
}

function unionMinutes(intervals: Interval[]): number {
  return mergeIntervals(intervals).reduce((sum, i) => sum + (i.end - i.start), 0);
}

export interface DayStats {
  total: number;
  completed: number;
  pending: number;
  overdue: number;
  completionPercent: number;
  /** Union of scheduled intervals (overlaps counted once). */
  scheduledMinutes: number;
  completedMinutes: number;
  availableMinutes: number;
  focusTasks: number;
  focusMinutes: number;
  completedFocusMinutes: number;
  averageFocusMinutes: number;
}

export function computeDayStats(
  dayTasks: DayTask[],
  dateKey: string,
  todayKey: string,
  nowMinutes: number | null,
): DayStats {
  const intervals = dayTasks.map((t) => ({
    start: Math.max(TIMELINE_START_MINUTES, timeToMinutes(t.startTime)),
    end: Math.min(TIMELINE_END_MINUTES, timeToMinutes(t.endTime)),
  }));
  const scheduledMinutes = unionMinutes(intervals);
  const windowMinutes = TIMELINE_END_MINUTES - TIMELINE_START_MINUTES;
  const completedTasks = dayTasks.filter((t) => t.completed);
  const focusTasksList = dayTasks.filter((t) => t.category === "focus");

  const isOverdue = (t: DayTask) => {
    if (t.completed) return false;
    if (dateKey < todayKey) return true;
    if (dateKey === todayKey && nowMinutes !== null) {
      return timeToMinutes(t.endTime) <= nowMinutes;
    }
    return false;
  };

  const focusMinutes = focusTasksList.reduce((s, t) => s + durationOf(t), 0);

  return {
    total: dayTasks.length,
    completed: completedTasks.length,
    pending: dayTasks.length - completedTasks.length,
    overdue: dayTasks.filter(isOverdue).length,
    completionPercent:
      dayTasks.length === 0
        ? 0
        : Math.round((completedTasks.length / dayTasks.length) * 100),
    scheduledMinutes,
    completedMinutes: unionMinutes(
      completedTasks.map((t) => ({
        start: Math.max(TIMELINE_START_MINUTES, timeToMinutes(t.startTime)),
        end: Math.min(TIMELINE_END_MINUTES, timeToMinutes(t.endTime)),
      })),
    ),
    availableMinutes: Math.max(0, windowMinutes - scheduledMinutes),
    focusTasks: focusTasksList.length,
    focusMinutes,
    completedFocusMinutes: focusTasksList
      .filter((t) => t.completed)
      .reduce((s, t) => s + durationOf(t), 0),
    averageFocusMinutes:
      focusTasksList.length === 0
        ? 0
        : Math.round(focusMinutes / focusTasksList.length),
  };
}

export interface NextActivity {
  task: DayTask;
  state: "current" | "upcoming" | "future-day";
  /** Minutes until it starts (upcoming) or ends (current). */
  minutesUntil: number;
}

export function getNextActivity(
  dayTasks: DayTask[],
  dateKey: string,
  todayKey: string,
  nowMinutes: number | null,
): NextActivity | null {
  if (dateKey < todayKey) return null;
  const open = sortTasks(dayTasks.filter((t) => !t.completed));
  if (dateKey > todayKey) {
    const first = open[0];
    if (!first) return null;
    return { task: first, state: "future-day", minutesUntil: timeToMinutes(first.startTime) };
  }
  if (nowMinutes === null) {
    const first = open[0];
    return first
      ? { task: first, state: "upcoming", minutesUntil: timeToMinutes(first.startTime) }
      : null;
  }
  for (const task of open) {
    const start = timeToMinutes(task.startTime);
    const end = timeToMinutes(task.endTime);
    if (end <= nowMinutes) continue;
    if (start <= nowMinutes) {
      return { task, state: "current", minutesUntil: end - nowMinutes };
    }
    return { task, state: "upcoming", minutesUntil: start - nowMinutes };
  }
  return null;
}

/** Unscheduled spans inside the timeline window, for free-time blocks. */
export function freeGaps(dayTasks: DayTask[]): Interval[] {
  const merged = mergeIntervals(
    dayTasks.map((t) => ({
      start: Math.max(TIMELINE_START_MINUTES, timeToMinutes(t.startTime)),
      end: Math.min(TIMELINE_END_MINUTES, timeToMinutes(t.endTime)),
    })),
  );
  const gaps: Interval[] = [];
  let cursor = TIMELINE_START_MINUTES;
  for (const interval of merged) {
    if (interval.start > cursor) gaps.push({ start: cursor, end: interval.start });
    cursor = Math.max(cursor, interval.end);
  }
  if (cursor < TIMELINE_END_MINUTES) {
    gaps.push({ start: cursor, end: TIMELINE_END_MINUTES });
  }
  return gaps.filter((g) => g.end - g.start >= 15);
}

export interface TimelineLane {
  lane: number;
  laneCount: number;
}

/** Greedy lane assignment per overlapping cluster (CSS columns in the UI). */
export function computeTimelineLanes(tasks: DayTask[]): Map<string, TimelineLane> {
  const sorted = sortTasks(tasks);
  const result = new Map<string, TimelineLane>();
  let cluster: DayTask[] = [];
  let clusterEnd = -Infinity;

  const flush = () => {
    if (cluster.length === 0) return;
    const laneEnds: number[] = [];
    const placements = new Map<string, number>();
    for (const task of cluster) {
      const start = timeToMinutes(task.startTime);
      let lane = laneEnds.findIndex((end) => end <= start);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(timeToMinutes(task.endTime));
      } else {
        laneEnds[lane] = timeToMinutes(task.endTime);
      }
      placements.set(task.id, lane);
    }
    for (const task of cluster) {
      result.set(task.id, {
        lane: placements.get(task.id) ?? 0,
        laneCount: laneEnds.length,
      });
    }
    cluster = [];
    clusterEnd = -Infinity;
  };

  for (const task of sorted) {
    const start = timeToMinutes(task.startTime);
    if (start >= clusterEnd) flush();
    cluster.push(task);
    clusterEnd = Math.max(clusterEnd, timeToMinutes(task.endTime));
  }
  flush();
  return result;
}

export function newTaskId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
