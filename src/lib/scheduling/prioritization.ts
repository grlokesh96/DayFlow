import type {
  DaySectionId,
  DayTask,
} from "../../types/task";
import type {
  SchedulingPeriodId,
  SchedulingPreferences,
} from "../../types/scheduling";
import { schedulingDurationOf } from "../task-utils";
import { evaluateDeadline, type DeadlineEvaluation } from "./deadline";

const PRIORITY_RANK: Record<string, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export interface RankedTask {
  task: DayTask;
  durationMinutes: number;
  deadline: DeadlineEvaluation;
  preferredPeriods: SchedulingPeriodId[];
  preferredTime: DaySectionId | null;
  /** Human-readable explanation of the ranking decision. */
  reason: string;
}

export function sectionToPeriod(
  section: DaySectionId | null | undefined,
): SchedulingPeriodId | null {
  if (section === "morning") return "morning";
  if (section === "afternoon") return "afternoon";
  if (section === "evening" || section === "night") return "evening";
  return null;
}

function preferredPeriodsFor(
  task: DayTask,
  preferences: SchedulingPreferences,
): SchedulingPeriodId[] {
  const explicit = sectionToPeriod(task.preferredTime);
  if (explicit) return [explicit];
  if (task.category === "focus") return [...preferences.focusPeriods];
  return [];
}

function compareRanked(
  a: RankedTask,
  b: RankedTask,
  preferences: SchedulingPreferences,
): number {
  // Deadline-sensitive mode puts urgency first; otherwise priority leads.
  if (preferences.deadlineSensitive && a.deadline.rank !== b.deadline.rank) {
    return a.deadline.rank - b.deadline.rank;
  }
  if (preferences.highPriorityFirst) {
    const priorityDelta =
      (PRIORITY_RANK[a.task.priority] ?? 1) - (PRIORITY_RANK[b.task.priority] ?? 1);
    if (priorityDelta !== 0) return priorityDelta;
  }
  if (a.deadline.rank !== b.deadline.rank) {
    return a.deadline.rank - b.deadline.rank;
  }
  if (!preferences.highPriorityFirst) {
    const priorityDelta =
      (PRIORITY_RANK[a.task.priority] ?? 1) - (PRIORITY_RANK[b.task.priority] ?? 1);
    if (priorityDelta !== 0) return priorityDelta;
  }
  // Longer tasks first reduces fragmentation and protects meaningful work.
  if (a.durationMinutes !== b.durationMinutes) {
    return b.durationMinutes - a.durationMinutes;
  }
  const titleDelta = a.task.title.localeCompare(b.task.title);
  if (titleDelta !== 0) return titleDelta;
  return a.task.id.localeCompare(b.task.id);
}

export function rankFlexibleTasks(
  tasks: DayTask[],
  dateKey: string,
  preferences: SchedulingPreferences,
): RankedTask[] {
  return tasks
    .map((task) => {
      const deadline = evaluateDeadline(task, dateKey, preferences);
      const durationMinutes = schedulingDurationOf(task);
      const preferredPeriods = preferredPeriodsFor(task, preferences);
      const preferredTime = task.preferredTime ?? null;
      const reasons: string[] = [];
      if (deadline.hasDeadline) reasons.push(deadline.label.toLowerCase());
      reasons.push(`${task.priority} priority`);
      if (preferredPeriods.length > 0) {
        reasons.push(`prefers ${preferredPeriods.join("/")}`);
      }
      reasons.push(`${durationMinutes} min`);
      return {
        task,
        durationMinutes,
        deadline,
        preferredPeriods,
        preferredTime,
        reason: reasons.join(" · "),
      };
    })
    .sort((a, b) => compareRanked(a, b, preferences));
}

/** Stable human-readable ordering for the review UI. */
export function sortByStart<T extends { start: number; title: string }>(
  items: T[],
): T[] {
  return [...items].sort(
    (a, b) => a.start - b.start || a.title.localeCompare(b.title),
  );
}