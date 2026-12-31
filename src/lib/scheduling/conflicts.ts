import type {
  AvailabilitySnapshot,
  SchedulingConflict,
  SchedulingPreferences,
  TimeInterval,
} from "../../types/scheduling";
import type { DayTask } from "../../types/task";
import { formatDurationMinutes, timeToMinutes } from "../task-utils";
import { evaluateDeadline, formatDeadlineDate } from "./deadline";
import {
  intervalsOverlap,
  isWithin,
  totalMinutes,
} from "./time";

export function detectFixedConflicts(
  fixedTasks: DayTask[],
  dateKey: string,
  preferences: SchedulingPreferences,
  availability: AvailabilitySnapshot,
): SchedulingConflict[] {
  const conflicts: SchedulingConflict[] = [];

  // Pairwise fixed overlaps. The engine never moves these, so it reports them.
  for (let i = 0; i < fixedTasks.length; i += 1) {
    const a = fixedTasks[i];
    const aStart = timeToMinutes(a.startTime);
    const aEnd = timeToMinutes(a.endTime);
    for (let j = i + 1; j < fixedTasks.length; j += 1) {
      const b = fixedTasks[j];
      const bStart = timeToMinutes(b.startTime);
      const bEnd = timeToMinutes(b.endTime);
      if (!intervalsOverlap(aStart, aEnd, bStart, bEnd)) continue;
      conflicts.push({
        id: `fixed-overlap:${a.id}:${b.id}`,
        type: "fixed-overlap",
        severity: "error",
        title: "Fixed activities overlap",
        message: `“${a.title}” (${a.startTime}–${a.endTime}) overlaps “${b.title}” (${b.startTime}–${b.endTime}).`,
        suggestion:
          "Choose which activity should move or shorten it. DayFlow never changes fixed times on its own.",
        taskIds: [a.id, b.id],
      });
    }
  }

  for (const task of fixedTasks) {
    const start = timeToMinutes(task.startTime);
    const end = timeToMinutes(task.endTime);
    const taskInterval = { start, end };

    if (end <= start) {
      conflicts.push({
        id: `invalid-task:${task.id}`,
        type: "invalid-task",
        severity: "error",
        title: "Invalid activity time",
        message: `“${task.title}” ends before it starts.`,
        suggestion: "Edit the activity and choose a valid start and end time.",
        taskIds: [task.id],
      });
      continue;
    }

    const deadline = evaluateDeadline(task, dateKey, preferences);
    if (deadline.hasDeadline && deadline.isPast) {
      conflicts.push({
        id: `deadline-passed:${task.id}`,
        type: "deadline-passed",
        severity: "error",
        title: "Fixed activity is past its deadline",
        message: `“${task.title}” is scheduled on ${dateKey}, after its deadline of ${task.deadline}.`,
        suggestion:
          "Move the activity to an earlier day or update the deadline. DayFlow will not change it automatically.",
        taskIds: [task.id],
      });
    }

    if (
      deadline.isSameDay &&
      deadline.boundaryMinutes !== null &&
      end > deadline.boundaryMinutes
    ) {
      conflicts.push({
        id: `fixed-deadline-time:${task.id}`,
        type: "deadline-conflict",
        severity: "error",
        title: "Fixed activity finishes after its deadline",
        message: `“${task.title}” ends at ${task.endTime}, after its ${task.deadlineTime ?? "end-of-day"} deadline.`,
        suggestion:
          "Move the activity earlier or update its deadline. DayFlow will not change a fixed time on its own.",
        taskIds: [task.id],
      });
    }

    const insideAvailability = availability.windows.some((window) =>
      isWithin(taskInterval, window),
    );
    if (!insideAvailability && availability.isWorkingDay) {
      const overlapsLunch =
        availability.lunch !== null &&
        intervalsOverlap(
          start,
          end,
          availability.lunch.start,
          availability.lunch.end,
        );
      if (overlapsLunch) {
        conflicts.push({
          id: `lunch-overlap:${task.id}`,
          type: "lunch-overlap",
          severity: "warning",
          title: "Activity overlaps lunch",
          message: `“${task.title}” overlaps your ${formatDurationMinutes(availability.lunch!.end - availability.lunch!.start)} lunch break.`,
          suggestion:
            "Keep it if the overlap is intentional, or adjust the activity or lunch settings.",
          taskIds: [task.id],
        });
      } else {
        conflicts.push({
          id: `outside-availability:${task.id}`,
          type: "outside-availability",
          severity: "warning",
          title: "Fixed activity outside your availability",
          message: `“${task.title}” (${task.startTime}–${task.endTime}) is outside your configured working hours.`,
          suggestion:
            "It will stay at its requested time. Update your availability or edit the activity if this was unintended.",
          taskIds: [task.id],
        });
      }
    }
  }

  return conflicts;
}

export function capacityConflict(
  requiredMinutes: number,
  availableMinutes: number,
): SchedulingConflict | null {
  if (requiredMinutes <= availableMinutes) return null;
  return {
    id: "insufficient-capacity",
    type: "insufficient-capacity",
    severity: "warning",
    title: "More work than availability",
    message: `Your open activities need ${formatDurationMinutes(requiredMinutes)}, but only ${formatDurationMinutes(availableMinutes)} is available on this day.`,
    suggestion:
      "DayFlow will schedule what fits and keep the rest pending. Move work to another day or reduce durations.",
    taskIds: [],
  };
}

export function deadlineConflictFor(
  task: DayTask,
  availableBeforeDeadline: number,
  requiredMinutes: number,
): SchedulingConflict {
  const deadlineLabel = task.deadline
    ? formatDeadlineDate(task.deadline)
    : "its deadline";
  const timeLabel = task.deadlineTime ? ` by ${task.deadlineTime}` : "";
  return {
    id: `deadline-conflict:${task.id}`,
    type: "deadline-conflict",
    severity: "error",
    title: "Not enough time before the deadline",
    message: `“${task.title}” requires ${formatDurationMinutes(requiredMinutes)}, but only ${formatDurationMinutes(Math.max(0, availableBeforeDeadline))} is available before ${deadlineLabel}${timeLabel}.`,
    suggestion:
      "Schedule it earlier, split it into smaller sessions, or move the deadline — DayFlow will not schedule past a deadline.",
    taskIds: [task.id],
  };
}

export function availableMinutesLabel(minutes: number): string {
  return formatDurationMinutes(Math.max(0, minutes));
}

export function sumIntervals(intervals: TimeInterval[]): number {
  return totalMinutes(intervals);
}