import type {
  CarryoverOptions,
  CarryoverPreview,
  CarryoverPreviewItem,
  SchedulingPreferences,
  TimeInterval,
} from "../../types/scheduling";
import type { DayTask } from "../../types/task";
import type { CalendarEvent } from "../../types/calendar";
import {
  addDaysToKey,
  formatDurationMinutes,
  formatTime,
  isOpenTask,
  isValidDateKey,
  schedulingDurationOf,
  timeToMinutes,
} from "../task-utils";
import { calculateAvailability } from "./availability";
import { evaluateDeadline } from "./deadline";
import {
  activeTasksForDate,
  busyIntervalsForDate,
  findEarliestSlot,
  lunchFor,
} from "./slots";
import { minutesToTime } from "./time";

export function nextCalendarDay(dateKey: string): string {
  return addDaysToKey(dateKey, 1);
}

export function nextWeekDay(dateKey: string): string {
  return addDaysToKey(dateKey, 7);
}

function overlaps(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

/**
 * Find incomplete work that should be offered for carryover.
 * Explicit ids (from a running-late proposal) always take precedence.
 */
export function evaluateCarryoverCandidates(
  tasks: DayTask[],
  sourceDate: string,
  nowMinutes: number | null,
  explicitTaskIds?: string[],
): DayTask[] {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  if (explicitTaskIds && explicitTaskIds.length > 0) {
    return [...new Set(explicitTaskIds)]
      .map((id) => byId.get(id))
      .filter(
        (task): task is DayTask =>
          task !== undefined &&
          task.date === sourceDate &&
          isOpenTask(task),
      );
  }

  return tasks
    .filter((task) => {
      if (!isOpenTask(task)) return false;
      // The bulk dialog is anchored to one source day; older overdue work
      // remains available through the per-task reschedule controls.
      if (task.date < sourceDate) return false;
      if (task.date > sourceDate) return false;
      if (nowMinutes === null) return false;
      // The day has moved past this incomplete activity.
      return timeToMinutes(task.endTime) <= nowMinutes;
    })
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        timeToMinutes(a.startTime) - timeToMinutes(b.startTime) ||
        a.id.localeCompare(b.id),
    );
}

function deadlineWarningFor(
  task: DayTask,
  targetDate: string,
  startTime: string,
  endTime: string,
  preferences: SchedulingPreferences,
): string | null {
  if (!task.deadline) return null;
  const deadline = evaluateDeadline(
    { ...task, date: targetDate },
    targetDate,
    preferences,
  );
  if (deadline.isPast || targetDate > task.deadline) {
    return `Deadline ${task.deadline} would be missed by moving this to ${targetDate}. The deadline itself is not changed.`;
  }
  if (
    deadline.isSameDay &&
    deadline.boundaryMinutes !== null &&
    timeToMinutes(endTime) > deadline.boundaryMinutes
  ) {
    return `This would finish at ${formatTime(endTime)}, after the ${task.deadlineTime ?? "end-of-day"} deadline on ${targetDate}.`;
  }
  if (startTime && endTime) return null;
  return null;
}

function slotForTarget(
  targetTasks: DayTask[],
  task: DayTask,
  targetDate: string,
  preferences: SchedulingPreferences,
  calendarEvents: CalendarEvent[],
): { start: number; end: number } | null {
  const duration = schedulingDurationOf(task);
  const availability = calculateAvailability(
    targetTasks,
    targetDate,
    preferences,
    null,
    calendarEvents,
  );
  if (!availability.isWorkingDay && !preferences.allowOutsideAvailability) {
    return null;
  }
  if (availability.windows.length === 0 && !preferences.allowOutsideAvailability) {
    return null;
  }

  const windows = preferences.allowOutsideAvailability
    ? [{ start: 5 * 60, end: 23 * 60 }]
    : availability.windows;
  const busy = busyIntervalsForDate(targetTasks, targetDate);
  const originalStart = timeToMinutes(task.startTime);

  const atOriginal = findEarliestSlot({
    windows,
    busy,
    durationMinutes: duration,
    earliestStart: originalStart,
    bufferMinutes: preferences.bufferMinutes,
  });
  if (atOriginal && atOriginal.start === originalStart) {
    return atOriginal;
  }

  // Keep the task inside the target day; if the same time is unavailable,
  // choose the earliest valid slot instead of overwriting another activity.
  return findEarliestSlot({
    windows,
    busy,
    durationMinutes: duration,
    earliestStart: timeToMinutes(preferences.dayStart),
    bufferMinutes: preferences.bufferMinutes,
  });
}

/**
 * Build a preview for carrying tasks to another day. Tasks are allocated in
 * order against the destination day so a bulk carryover cannot double-book.
 */
export function previewCarryover(
  tasks: DayTask[],
  options: CarryoverOptions,
  preferences: SchedulingPreferences,
  calendarEvents: CalendarEvent[] = [],
): CarryoverPreview {
  const targetDate = options.targetDate;
  const validTarget = isValidDateKey(targetDate);
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const targetTasks = tasks.filter(
    (task) => task.date === targetDate && task.status !== "cancelled",
  );
  const items: CarryoverPreviewItem[] = [];
  const proposedById = new Map<string, DayTask>();

  for (const id of [...new Set(options.taskIds)]) {
    const task = byId.get(id);
    if (!task || !isOpenTask(task)) continue;
    if (task.date !== options.sourceDate) continue; // duplicate/stale safeguard

    const duration = schedulingDurationOf(task);
    const slot = validTarget
      ? slotForTarget(targetTasks, task, targetDate, preferences, calendarEvents)
      : null;
    const deadlineWarning = slot
      ? deadlineWarningFor(
          task,
          targetDate,
          minutesToTime(slot.start),
          minutesToTime(slot.end),
          preferences,
        )
      : task.deadline
        ? `This task has a deadline of ${task.deadline}; choose a date and time that respects it.`
        : null;

    const item: CarryoverPreviewItem = {
      taskId: task.id,
      title: task.title,
      sourceDate: task.date,
      targetDate,
      startTime: slot ? minutesToTime(slot.start) : task.startTime,
      endTime: slot ? minutesToTime(slot.end) : task.endTime,
      durationMinutes: duration,
      priority: task.priority,
      deadline: task.deadline,
      deadlineWarning,
      canCarry: slot !== null,
      reason:
        slot === null
          ? validTarget
            ? `No ${formatDurationMinutes(duration)} opening is available on ${targetDate}.`
            : "Choose a valid destination date."
          : deadlineWarning
            ? "The task fits, but the deadline needs your explicit decision."
            : "Fits without overlapping existing activities.",
    };
    items.push(item);

    if (slot) {
      const carried: DayTask = {
        ...task,
        date: targetDate,
        startTime: minutesToTime(slot.start),
        endTime: minutesToTime(slot.end),
        estimatedMinutes: duration,
      };
      targetTasks.push(carried);
      proposedById.set(task.id, carried);
    }
  }

  const proposedTasks = tasks.map(
    (task) => proposedById.get(task.id) ?? task,
  );
  const deadlineWarnings = items.filter(
    (item) => item.deadlineWarning !== null,
  );
  const canApply =
    validTarget &&
    targetDate !== options.sourceDate &&
    items.length > 0 &&
    items.every((item) => item.canCarry) &&
    (options.acknowledgeDeadline === true || deadlineWarnings.length === 0);

  return {
    sourceDate: options.sourceDate,
    targetDate,
    items,
    proposedTasks,
    canApply,
  };
}

/**
 * Apply an approved carryover preview to existing task records.
 * No new records are created, so a repeated action cannot duplicate a task.
 */
export function executeCarryover(
  tasks: DayTask[],
  preview: CarryoverPreview,
  options: CarryoverOptions,
  appliedAt = new Date().toISOString(),
): { tasks: DayTask[]; changedTaskIds: string[] } {
  const previewById = new Map(
    preview.items
      .filter((item) => item.canCarry)
      .map((item) => [item.taskId, item]),
  );
  const changedTaskIds: string[] = [];

  const next = tasks.map((task) => {
    const item = previewById.get(task.id);
    if (!item) return task;
    // Idempotency: only move a task that is still on the source date.
    if (task.date !== options.sourceDate || !isOpenTask(task)) return task;
    if (item.targetDate !== options.targetDate) return task;

    const previous = task.carryover;
    const originalDate = previous?.originalDate ?? options.sourceDate;
    const count = (previous?.count ?? 0) + 1;
    changedTaskIds.push(task.id);
    return {
      ...task,
      date: item.targetDate,
      startTime: item.startTime,
      endTime: item.endTime,
      estimatedMinutes: item.durationMinutes,
      carryover: {
        originalDate,
        lastCarriedFromDate: options.sourceDate,
        carriedAt: appliedAt,
        reason: options.reason,
        count,
      },
      lastScheduleChange: {
        source: "carryover" as const,
        at: appliedAt,
        reason: options.reason,
      },
      updatedAt: appliedAt,
    };
  });

  return { tasks: next, changedTaskIds };
}

export function carryoverDeadlineCount(preview: CarryoverPreview): number {
  return preview.items.filter((item) => item.deadlineWarning !== null).length;
}

export function carriedTaskLabel(
  task: DayTask,
): { label: string; tone: "clay" | "lilac" | "sky" | "neutral" } | null {
  if (task.carryover && task.carryover.count > 0) {
    return {
      label:
        task.carryover.count > 1
          ? `Carried over ×${task.carryover.count}`
          : "Carried over",
      tone: "clay",
    };
  }
  return null;
}

export function carryoverWindowLabel(
  item: CarryoverPreviewItem,
): string {
  return `${formatTime(item.startTime)}–${formatTime(item.endTime)} · ${formatDurationMinutes(item.durationMinutes)}`;
}

export function carryoverBusyIntervals(
  tasks: DayTask[],
  dateKey: string,
): TimeInterval[] {
  return activeTasksForDate(tasks, dateKey).map((task) => ({
    start: timeToMinutes(task.startTime),
    end: timeToMinutes(task.endTime),
  }));
}

export function lunchOverlapsCarryover(
  item: CarryoverPreviewItem,
  preferences: SchedulingPreferences,
): boolean {
  const lunch = lunchFor(preferences);
  if (!lunch || preferences.allowOutsideAvailability) return false;
  return overlaps(
    timeToMinutes(item.startTime),
    timeToMinutes(item.endTime),
    lunch.start,
    lunch.end,
  );
}

export { overlaps as carryoverOverlaps };