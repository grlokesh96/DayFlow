import type { SchedulingPreferences } from "../../types/scheduling";
import type { DayTask } from "../../types/task";
import { addDaysToKey, isValidDateKey, parseDateKey } from "../task-utils";
import { timeToMinutes } from "./time";

export type DeadlineUrgency =
  | "past"
  | "today"
  | "tomorrow"
  | "soon"
  | "later"
  | "none";

export interface DeadlineEvaluation {
  hasDeadline: boolean;
  urgency: DeadlineUrgency;
  /** Lower values are scheduled earlier. */
  rank: number;
  daysUntil: number | null;
  isPast: boolean;
  isSameDay: boolean;
  isApproaching: boolean;
  /** Latest end time allowed on the planning day, if constrained. */
  boundaryMinutes: number | null;
  label: string;
}

function daysBetween(fromKey: string, toKey: string): number {
  const from = parseDateKey(fromKey).getTime();
  const to = parseDateKey(toKey).getTime();
  return Math.round((to - from) / 86_400_000);
}

export function evaluateDeadline(
  task: DayTask,
  dateKey: string,
  preferences: SchedulingPreferences,
): DeadlineEvaluation {
  if (!task.deadline || !isValidDateKey(task.deadline)) {
    return {
      hasDeadline: false,
      urgency: "none",
      rank: 4,
      daysUntil: null,
      isPast: false,
      isSameDay: false,
      isApproaching: false,
      boundaryMinutes: null,
      label: "No deadline",
    };
  }

  const daysUntil = daysBetween(dateKey, task.deadline);
  const isPast = daysUntil < 0;
  const isSameDay = daysUntil === 0;
  const isTomorrow = daysUntil === 1;
  const isApproaching =
    !isPast && daysUntil <= Math.max(1, preferences.deadlineWarningDays);

  let urgency: DeadlineUrgency = "later";
  let rank = 5;
  if (isPast) {
    urgency = "past";
    rank = 0;
  } else if (isSameDay) {
    urgency = "today";
    rank = 1;
  } else if (isTomorrow) {
    urgency = "tomorrow";
    rank = 2;
  } else if (isApproaching) {
    urgency = "soon";
    rank = 3;
  }

  let boundaryMinutes: number | null = null;
  if (isSameDay) {
    boundaryMinutes =
      task.deadlineTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(task.deadlineTime)
        ? timeToMinutes(task.deadlineTime)
        : timeToMinutes(preferences.dayEnd);
  }

  const label = isPast
    ? `Deadline was ${task.deadline}`
    : isSameDay
      ? task.deadlineTime
        ? `Due today by ${task.deadlineTime}`
        : "Due today"
      : isTomorrow
        ? "Due tomorrow"
        : `Due in ${daysUntil} days`;

  return {
    hasDeadline: true,
    urgency,
    rank,
    daysUntil,
    isPast,
    isSameDay,
    isApproaching,
    boundaryMinutes,
    label,
  };
}

export function nextDayKey(dateKey: string, days = 1): string {
  return addDaysToKey(dateKey, days);
}

export function formatDeadlineDate(dateKey: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(parseDateKey(dateKey));
}