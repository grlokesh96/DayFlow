import type {
  ScheduleBlock,
  SchedulingConflict,
  SchedulingPreferences,
  DelayAdjustmentResult,
  DelayRequest,
  TimeInterval,
  UnscheduledTaskPlan,
} from "../../types/scheduling";
import type { DayTask as TaskRecord } from "../../types/task";
import type { CalendarEvent } from "../../types/calendar";
import { occurrencesOnDate } from "../calendar/recurrence";
import { occurrenceMinutesOnDate } from "../calendar/dates";
import {
  formatDurationMinutes,
  formatTime,
  isOpenTask,
  schedulingDurationOf,
  timeToMinutes,
} from "../task-utils";
import { buildAvailabilityWindows } from "./availability";
import { breakForContinuousWork, makeBreakBlock } from "./breaks";
import { diffTaskSchedules } from "./change-utils";
import { evaluateDeadline } from "./deadline";
import {
  activeTasksForDate,
  findEarliestSlot,
} from "./slots";
import { minutesToTime, subtractFromWindows, totalMinutes } from "./time";

function isFlexible(task: TaskRecord): boolean {
  return (
    task.status !== "completed" &&
    (task.schedulingType ?? "fixed") === "flexible"
  );
}

function overlaps(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

function unscheduledFor(
  task: TaskRecord,
  reasonCode: UnscheduledTaskPlan["reasonCode"],
  reason: string,
  suggestion: string,
): UnscheduledTaskPlan {
  return {
    taskId: task.id,
    title: task.title,
    requiredMinutes: schedulingDurationOf(task),
    priority: task.priority,
    deadline: task.deadline,
    schedulingType: task.schedulingType ?? "flexible",
    isDraft: false,
    reasonCode,
    reason,
    suggestion,
    suggestedDate: null,
  };
}

/**
 * Calculate a running-late proposal without mutating any task.
 *
 * Affected flexible work keeps its original order. Each task targets its old
 * start plus the reported delay, then moves only as far as needed to avoid
 * fixed commitments, already-placed work, lunch, buffers and breaks. Not every
 * task is blindly shifted by the same amount.
 */
export function proposeRunningLateAdjustment(
  tasks: TaskRecord[],
  request: DelayRequest,
  preferences: SchedulingPreferences,
  calendarEvents: CalendarEvent[] = [],
): DelayAdjustmentResult {
  const dateKey = request.dateKey;
  const delayMinutes = Math.max(0, Math.round(request.delayMinutes));
  const active = activeTasksForDate(tasks, dateKey);
  const anchorTask = request.anchorTaskId
    ? active.find((task) => task.id === request.anchorTaskId)
    : null;
  const anchorMinutes = anchorTask
    ? timeToMinutes(anchorTask.startTime)
    : Math.max(0, request.nowMinutes ?? 0);

  const candidates = active
    .filter((task) => {
      if (!isOpenTask(task) || !isFlexible(task)) return false;
      if (anchorTask) {
        return timeToMinutes(task.startTime) >= anchorMinutes;
      }
      // With a current-time anchor, work already in progress stays put.
      return timeToMinutes(task.startTime) >= anchorMinutes;
    })
    .sort(
      (a, b) =>
        timeToMinutes(a.startTime) - timeToMinutes(b.startTime) ||
        timeToMinutes(a.endTime) - timeToMinutes(b.endTime) ||
        a.id.localeCompare(b.id),
    );

  const candidateIds = new Set(candidates.map((task) => task.id));
  const unchangedCandidates = new Set<string>();
  const windows = buildAvailabilityWindows(preferences, dateKey, null);
  const dayEnd = timeToMinutes(preferences.dayEnd);
  const latestEnd = preferences.allowOutsideAvailability
    ? 23 * 60
    : dayEnd;

  // Work that is not a candidate stays exactly where it is.
  const reserved = active.filter((task) => !candidateIds.has(task.id));
  const busy: TimeInterval[] = reserved.map((task) => ({
    start: timeToMinutes(task.startTime),
    end: timeToMinutes(task.endTime),
  }));
  for (const occurrence of occurrencesOnDate(calendarEvents, dateKey)) {
    const minutes = occurrenceMinutesOnDate(occurrence, dateKey);
    busy.push({ start: minutes.start, end: minutes.end });
  }
  const placed: TimeInterval[] = [];
  const breakBlocks: ScheduleBlock[] = [];
  const proposedById = new Map<string, TaskRecord>();
  const unscheduled: UnscheduledTaskPlan[] = [];
  const conflicts: SchedulingConflict[] = [];

  const nextBreak = (
    candidateStart: number,
    duration: number,
  ): { earliest: number; breakMinutes: number; breakStart: number } | null => {
    if (!preferences.autoBreaks) return null;
    const intervals = [...busy, ...placed]
      .filter((item) => item.end <= candidateStart)
      .sort((a, b) => a.start - b.start || a.end - b.end);
    const previous = intervals[intervals.length - 1];
    if (!previous) return null;
    const gap = candidateStart - previous.end;
    if (gap >= Math.max(preferences.breakDuration, preferences.minFreeGap)) {
      return null;
    }

    // Measure contiguous work leading into this candidate.
    let continuous = previous.end - previous.start;
    let cursorStart = previous.start;
    for (let index = intervals.length - 2; index >= 0; index -= 1) {
      const earlier = intervals[index];
      if (cursorStart - earlier.end >= preferences.breakDuration) break;
      if (earlier.end > cursorStart) continue;
      continuous += earlier.end - earlier.start;
      cursorStart = earlier.start;
    }
    if (continuous + duration <= preferences.maxConsecutiveWork) return null;
    const decision = breakForContinuousWork(continuous, preferences);
    if (decision.durationMinutes <= 0) return null;
    return {
      earliest: previous.end + decision.durationMinutes + preferences.bufferMinutes,
      breakMinutes: decision.durationMinutes,
      breakStart: previous.end,
    };
  };

  for (const task of candidates) {
    const duration = schedulingDurationOf(task);
    const originalStart = timeToMinutes(task.startTime);
    const desired = Math.max(anchorMinutes, originalStart + delayMinutes);
    const deadline = evaluateDeadline(task, dateKey, preferences);

    if (duration <= 0) {
      unscheduled.push(
        unscheduledFor(
          task,
          "invalid-duration",
          `“${task.title}” has no usable duration.`,
          "Edit the activity and give it a duration before rescheduling.",
        ),
      );
      continue;
    }
    if (deadline.isPast) {
      unscheduled.push(
        unscheduledFor(
          task,
          "past-deadline",
          `“${task.title}” was due ${task.deadline}, before this adjustment.`,
          "Update the deadline explicitly or keep the task overdue; it will not be moved silently.",
        ),
      );
      busy.push({ start: originalStart, end: timeToMinutes(task.endTime) });
      continue;
    }

    let earliest = desired;
    let breakInfo: ReturnType<typeof nextBreak> = null;
    let slot = findEarliestSlot({
      windows,
      busy: [...busy, ...placed],
      durationMinutes: duration,
      earliestStart: earliest,
      latestEnd:
        deadline.boundaryMinutes !== null
          ? Math.min(latestEnd, deadline.boundaryMinutes)
          : latestEnd,
      bufferMinutes: preferences.bufferMinutes,
    });

    if (slot) {
      breakInfo = nextBreak(slot.start, duration);
      if (breakInfo) {
        earliest = Math.max(earliest, breakInfo.earliest);
        slot = findEarliestSlot({
          windows,
          busy: [...busy, ...placed],
          durationMinutes: duration,
          earliestStart: earliest,
          latestEnd:
            deadline.boundaryMinutes !== null
              ? Math.min(latestEnd, deadline.boundaryMinutes)
              : latestEnd,
          bufferMinutes: preferences.bufferMinutes,
        });
      }
    }

    if (!slot) {
      const remaining = windows.reduce((sum, window) => {
        const free = subtractFromWindows([window], [...busy, ...placed]);
        return sum + totalMinutes(free);
      }, 0);
      const isDeadline = deadline.hasDeadline && !deadline.isPast;
      unscheduled.push(
        unscheduledFor(
          task,
          isDeadline ? "deadline-capacity" : remaining > 0 ? "insufficient-gap" : "no-availability",
          isDeadline
            ? `“${task.title}” needs ${formatDurationMinutes(duration)}, but it cannot fit before its deadline after the ${delayMinutes}-minute delay.`
            : `“${task.title}” needs ${formatDurationMinutes(duration)}, but only ${formatDurationMinutes(remaining)} remains available after the delay.`,
          "Carry it to another day, choose a different date, or shorten another flexible activity. The deadline is not changed automatically.",
        ),
      );
      // Leave the unscheduled task's original interval reserved so later
      // proposals do not create a new overlap with it.
      busy.push({ start: originalStart, end: timeToMinutes(task.endTime) });
      continue;
    }

    if (breakInfo && breakInfo.breakMinutes > 0) {
      breakBlocks.push(
        makeBreakBlock(dateKey, breakInfo.breakStart, breakInfo.breakMinutes, {
          durationMinutes: breakInfo.breakMinutes,
          kind:
            breakInfo.breakMinutes >= preferences.longBreakDuration
              ? "long"
              : "short",
          reason: "Inserted while adjusting for the reported delay.",
        }),
      );
    }

    placed.push(slot);
    const proposed: TaskRecord = {
      ...task,
      startTime: minutesToTime(slot.start),
      endTime: minutesToTime(slot.end),
      estimatedMinutes: duration,
    };
    proposedById.set(task.id, proposed);
    if (
      proposed.startTime === task.startTime &&
      proposed.endTime === task.endTime
    ) {
      unchangedCandidates.add(task.id);
    }
  }

  const proposedTasks = tasks.map(
    (task) => proposedById.get(task.id) ?? task,
  );
  const originalById = new Map(tasks.map((task) => [task.id, task]));
  const affected = diffTaskSchedules(
    tasks,
    proposedTasks,
    (task) => {
      const before = originalById.get(task.id);
      if (!before) return "Adjusted for the reported delay.";
      return `Delayed by ${delayMinutes} minutes from ${formatTime(before.startTime)} to ${formatTime(task.startTime)}.`;
    },
  );
  const unchanged = active.filter(
    (task) =>
      !candidateIds.has(task.id) ||
      (unchangedCandidates.has(task.id) &&
        !affected.some((change) => change.taskId === task.id)),
  );

  for (const item of unscheduled) {
    if (!item.deadline) continue;
    conflicts.push({
      id: `delay-deadline:${item.taskId}`,
      type: "deadline-conflict",
      severity: "error",
      title: "Deadline at risk",
      message: item.reason,
      suggestion:
        "Choose another day or adjust the deadline explicitly. DayFlow will not change it for you.",
      taskIds: [item.taskId],
    });
  }

  // Verify the proposed schedule has no new task-on-task overlaps.
  const proposedActive = activeTasksForDate(proposedTasks, dateKey);
  for (let i = 0; i < proposedActive.length; i += 1) {
    for (let j = i + 1; j < proposedActive.length; j += 1) {
      const a = proposedActive[i];
      const b = proposedActive[j];
      if (
        overlaps(
          timeToMinutes(a.startTime),
          timeToMinutes(a.endTime),
          timeToMinutes(b.startTime),
          timeToMinutes(b.endTime),
        )
      ) {
        conflicts.push({
          id: `delay-overlap:${a.id}:${b.id}`,
          type: "fixed-overlap",
          severity: "error",
          title: "Remaining overlap",
          message: `“${a.title}” and “${b.title}” still overlap in the proposal.`,
          suggestion:
            "Carry one of the activities to another day or choose a smaller delay.",
          taskIds: [a.id, b.id],
        });
      }
    }
  }

  const blocks: ScheduleBlock[] = [
    ...proposedActive
      .filter((task) => task.status !== "cancelled")
      .map((task) => ({
        id: `delay:${task.id}`,
        kind:
          (task.schedulingType ?? "fixed") === "flexible"
            ? ("flexible-task" as const)
            : ("fixed-task" as const),
        title: task.title,
        start: timeToMinutes(task.startTime),
        end: timeToMinutes(task.endTime),
        startTime: task.startTime,
        endTime: task.endTime,
        taskId: task.id,
        category: task.category,
        priority: task.priority,
        schedulingType: task.schedulingType,
        reason:
          proposedById.has(task.id)
            ? "Adjusted for the reported delay."
            : "Unchanged by the delay.",
      })),
    ...breakBlocks,
  ].sort((a, b) => a.start - b.start || a.title.localeCompare(b.title));

  const freeSlots = subtractFromWindows(
    windows,
    proposedActive.map((task) => ({
      start: timeToMinutes(task.startTime),
      end: timeToMinutes(task.endTime),
    })),
  ).filter((slot) => slot.end - slot.start >= preferences.minFreeGap);

  const shifted = affected.length;
  const summary =
    shifted === 0 && unscheduled.length === 0
      ? "No flexible activities need to move for this delay."
      : `${shifted} ${shifted === 1 ? "activity" : "activities"} adjusted for a ${delayMinutes}-minute delay${
          unscheduled.length > 0
            ? `; ${unscheduled.length} no longer ${unscheduled.length === 1 ? "fits" : "fit"}.`
            : "."
        }`;

  return {
    dateKey,
    delayMinutes,
    anchorTaskId: anchorTask?.id ?? null,
    anchorMinutes,
    originalTasks: active,
    proposedTasks,
    affected,
    unchanged,
    unscheduled,
    conflicts,
    blocks,
    freeSlots,
    summary,
  };
}

export function delayAnchorOptions(
  tasks: TaskRecord[],
  dateKey: string,
): TaskRecord[] {
  return activeTasksForDate(tasks, dateKey).filter(
    (task) => isOpenTask(task) && timeToMinutes(task.endTime) > 0,
  );
}

export function delayOverlapCount(
  tasks: TaskRecord[],
  dateKey: string,
): number {
  const active = activeTasksForDate(tasks, dateKey);
  let count = 0;
  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      if (
        overlaps(
          timeToMinutes(active[i].startTime),
          timeToMinutes(active[i].endTime),
          timeToMinutes(active[j].startTime),
          timeToMinutes(active[j].endTime),
        )
      ) {
        count += 1;
      }
    }
  }
  return count;
}

export { isFlexible as isFlexibleForDelay };