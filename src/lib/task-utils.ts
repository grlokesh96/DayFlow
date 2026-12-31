import { TASK_PRIORITIES, TASK_STATUSES } from "@/config/tasks";
import type {
  DaySectionId,
  DayTask,
  ScheduleChangeSource,
  TaskCarryoverInfo,
  TaskPriority,
  TaskReminder,
  TaskScheduleMarker,
  TaskStatus,
} from "@/types/task";

export function isCompletedTask(task: DayTask): boolean {
  return task.status === "completed";
}

/** Work still to do: not started or actively in progress. */
export function isOpenTask(task: DayTask): boolean {
  return task.status === "not-started" || task.status === "in-progress";
}

/** Backwards-compatible accessor for the old boolean flag. */
export function isTaskDone(task: DayTask): boolean {
  return isCompletedTask(task);
}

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

/**
 * Duration the scheduling engine should protect. Flexible tasks may have
 * placeholder timeline times, so their explicit estimate wins; otherwise
 * the scheduled start/end interval is the source of truth.
 */
export function schedulingDurationOf(task: DayTask): number {
  const estimate = task.estimatedMinutes;
  if (
    typeof estimate === "number" &&
    Number.isFinite(estimate) &&
    estimate > 0
  ) {
    return Math.min(24 * 60, Math.round(estimate));
  }
  return durationOf(task);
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

const SCHEDULE_CHANGE_SOURCES = new Set<ScheduleChangeSource>([
  "manual-drag",
  "manual-reschedule",
  "running-late",
  "carryover",
  "restore",
]);

function sanitizeCarryover(raw: unknown): TaskCarryoverInfo | null {
  if (typeof raw !== "object" || raw === null) return null;
  const value = raw as Record<string, unknown>;
  const originalDate =
    typeof value.originalDate === "string" && isValidDateKey(value.originalDate)
      ? value.originalDate
      : null;
  const lastCarriedFromDate =
    typeof value.lastCarriedFromDate === "string" &&
    isValidDateKey(value.lastCarriedFromDate)
      ? value.lastCarriedFromDate
      : null;
  if (!originalDate || !lastCarriedFromDate) return null;
  return {
    originalDate,
    lastCarriedFromDate,
    carriedAt:
      typeof value.carriedAt === "string" ? value.carriedAt : "",
    reason:
      typeof value.reason === "string"
        ? value.reason.slice(0, 300)
        : "Carried over",
    count:
      typeof value.count === "number" &&
      Number.isFinite(value.count) &&
      value.count > 0
        ? Math.min(365, Math.round(value.count))
        : 1,
  };
}

function sanitizeTaskReminders(raw: unknown): TaskReminder[] | null {
  if (!Array.isArray(raw)) return null;
  const seen = new Set<string>();
  const reminders: TaskReminder[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const value = entry as Record<string, unknown>;
    const id =
      typeof value.id === "string" && value.id ? value.id : "";
    if (!id || seen.has(id)) continue;
    const offset =
      typeof value.offsetMinutes === "number" &&
      Number.isFinite(value.offsetMinutes) &&
      value.offsetMinutes >= 0 &&
      value.offsetMinutes <= 7 * 24 * 60
        ? Math.round(value.offsetMinutes)
        : 0;
    const customTime =
      typeof value.customTime === "string" &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(value.customTime)
        ? value.customTime
        : null;
    seen.add(id);
    reminders.push({
      id,
      enabled: value.enabled !== false,
      offsetMinutes: offset,
      customTime,
    });
  }
  return reminders;
}

function sanitizeScheduleMarker(raw: unknown): TaskScheduleMarker | null {
  if (typeof raw !== "object" || raw === null) return null;
  const value = raw as Record<string, unknown>;
  if (
    typeof value.source !== "string" ||
    !SCHEDULE_CHANGE_SOURCES.has(value.source as ScheduleChangeSource)
  ) {
    return null;
  }
  return {
    source: value.source as ScheduleChangeSource,
    at: typeof value.at === "string" ? value.at : "",
    reason:
      typeof value.reason === "string"
        ? value.reason.slice(0, 300)
        : "Schedule updated",
    delayMinutes:
      typeof value.delayMinutes === "number" &&
      Number.isFinite(value.delayMinutes) &&
      value.delayMinutes > 0
        ? Math.min(24 * 60, Math.round(value.delayMinutes))
        : undefined,
  };
}

/** True when an open task's explicit deadline has passed. */
export function isDeadlineOverdue(
  task: DayTask,
  todayKey: string,
): boolean {
  return (
    isOpenTask(task) &&
    task.deadline !== null &&
    task.deadline < todayKey
  );
}

/**
 * Validate untrusted stored data; anything malformed is dropped/defaulted.
 * Migrates Phase 2 records: `completed: boolean` becomes `status`, and the
 * old `notes` text becomes the task `description`.
 */
export function sanitizeTasks(raw: unknown): DayTask[] {
  if (!Array.isArray(raw)) return [];
  const validPriorities = new Set<string>(TASK_PRIORITIES.map((p) => p.id));
  const validStatuses = new Set<string>(TASK_STATUSES.map((s) => s.id));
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

    const status: TaskStatus = validStatuses.has(t.status as string)
      ? (t.status as TaskStatus)
      : t.completed === true
        ? "completed"
        : "not-started";

    const hasDescription = typeof t.description === "string";
    const description = hasDescription
      ? (t.description as string)
      : typeof t.notes === "string"
        ? (t.notes as string)
        : "";
    const notes =
      hasDescription && typeof t.notes === "string" ? (t.notes as string) : "";

    let deadline: string | null = null;
    if (typeof t.deadline === "string") {
      if (isValidDateKey(t.deadline)) deadline = t.deadline;
      else if (isValidDateKey(t.deadline.slice(0, 10))) deadline = t.deadline.slice(0, 10);
    }

    let deadlineTime: string | null = null;
    if (typeof t.deadlineTime === "string" && TIME_RE.test(t.deadlineTime)) {
      deadlineTime = t.deadlineTime;
    }

    const goalId =
      typeof t.goalId === "string" && t.goalId.trim()
        ? t.goalId.slice(0, 128)
        : null;
    const habitId =
      typeof t.habitId === "string" && t.habitId.trim()
        ? t.habitId.slice(0, 128)
        : null;
    const assigneeMemberId =
      typeof t.assigneeMemberId === "string" && t.assigneeMemberId.trim()
        ? t.assigneeMemberId.slice(0, 128)
        : null;
    const householdCategory =
      typeof t.householdCategory === "string" && t.householdCategory.trim()
        ? t.householdCategory.slice(0, 64)
        : null;
    const householdRecurrence =
      t.householdRecurrence === "daily" || t.householdRecurrence === "weekly" || t.householdRecurrence === "monthly" || t.householdRecurrence === "yearly"
        ? t.householdRecurrence
        : null;

    const schedulingType =
      t.schedulingType === "fixed" || t.schedulingType === "flexible"
        ? t.schedulingType
        : undefined;
    const preferredTime =
      t.preferredTime === "morning" ||
      t.preferredTime === "afternoon" ||
      t.preferredTime === "evening" ||
      t.preferredTime === "night"
        ? t.preferredTime
        : null;
    const estimatedMinutes =
      typeof t.estimatedMinutes === "number" &&
      Number.isFinite(t.estimatedMinutes) &&
      t.estimatedMinutes > 0 &&
      t.estimatedMinutes <= 24 * 60
        ? Math.round(t.estimatedMinutes)
        : null;

    const carryover = sanitizeCarryover(t.carryover);
    const lastScheduleChange = sanitizeScheduleMarker(t.lastScheduleChange);
    const reminders = sanitizeTaskReminders(t.reminders);
    const remindersUpdatedAt =
      typeof t.remindersUpdatedAt === "string"
        ? t.remindersUpdatedAt
        : null;

    result.push({
      id,
      title,
      description,
      date,
      startTime,
      endTime,
      category:
        typeof t.category === "string" && t.category.trim()
          ? t.category.slice(0, 64)
          : "other",
      priority: validPriorities.has(t.priority as string)
        ? (t.priority as TaskPriority)
        : "medium",
      status,
      deadline,
      deadlineTime,
      goalId,
      habitId,
      assigneeMemberId,
      householdCategory,
      householdRecurrence,
      estimatedMinutes,
      schedulingType,
      preferredTime,
      notes,
      reminders,
      remindersUpdatedAt,
      carryover,
      lastScheduleChange,
      completedAt:
        status === "completed"
          ? typeof t.completedAt === "string"
            ? t.completedAt
            : typeof t.updatedAt === "string"
              ? t.updatedAt
              : ""
          : null,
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
  /** Non-cancelled tasks. */
  total: number;
  completed: number;
  pending: number;
  overdue: number;
  cancelled: number;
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
  const activeTasks = dayTasks.filter((t) => t.status !== "cancelled");
  const intervals = activeTasks.map((t) => ({
    start: Math.max(TIMELINE_START_MINUTES, timeToMinutes(t.startTime)),
    end: Math.min(TIMELINE_END_MINUTES, timeToMinutes(t.endTime)),
  }));
  const scheduledMinutes = unionMinutes(intervals);
  const windowMinutes = TIMELINE_END_MINUTES - TIMELINE_START_MINUTES;
  const completedTasks = activeTasks.filter((t) => t.status === "completed");
  const focusTasksList = activeTasks.filter((t) => t.category === "focus");

  const isOverdue = (t: DayTask) => {
    if (!isOpenTask(t)) return false;
    if (isDeadlineOverdue(t, todayKey)) return true;
    if (dateKey < todayKey) return true;
    if (dateKey === todayKey && nowMinutes !== null) {
      return timeToMinutes(t.endTime) <= nowMinutes;
    }
    return false;
  };

  const focusMinutes = focusTasksList.reduce((s, t) => s + durationOf(t), 0);

  return {
    total: activeTasks.length,
    completed: completedTasks.length,
    pending: activeTasks.length - completedTasks.length,
    overdue: activeTasks.filter(isOverdue).length,
    cancelled: dayTasks.length - activeTasks.length,
    completionPercent:
      activeTasks.length === 0
        ? 0
        : Math.round((completedTasks.length / activeTasks.length) * 100),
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
      .filter((t) => t.status === "completed")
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
  const open = sortTasks(dayTasks.filter((t) => isOpenTask(t)));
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
    dayTasks.filter((t) => t.status !== "cancelled").map((t) => ({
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
