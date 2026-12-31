import type { DayTask } from "../../types/task";
import type {
  Goal,
  GoalMilestone,
  GoalProgressBreakdown,
} from "../../types/goals";
import { isValidDateKey } from "../task-utils";

export function linkedTasksForGoal(tasks: DayTask[], goalId: string): DayTask[] {
  return tasks.filter(
    (task) => task.goalId === goalId && task.status !== "cancelled",
  );
}

function milestoneProgress(milestones: GoalMilestone[]): number {
  if (milestones.length === 0) return 0;
  const completed = milestones.filter(
    (milestone) => milestone.status === "completed",
  ).length;
  return Math.round((completed / milestones.length) * 100);
}

/**
 * Single source of truth for a goal's displayed percentage.
 *
 * - manual: the user's value.
 * - milestones: completed milestones / total milestones.
 * - tasks: completed linked tasks / total linked tasks.
 *
 * A milestone/task mode with no source data falls back to the manual value
 * rather than reporting a misleading 0%.
 */
export function computeGoalProgress(
  goal: Goal,
  tasks: DayTask[],
): GoalProgressBreakdown {
  const linked = linkedTasksForGoal(tasks, goal.id);
  const completedTasks = linked.filter(
    (task) => task.status === "completed",
  ).length;
  const completedMilestones = goal.milestones.filter(
    (milestone) => milestone.status === "completed",
  ).length;

  let progress = goal.progress;
  let hasSourceData = true;

  if (goal.progressMode === "milestones") {
    if (goal.milestones.length > 0) {
      progress = milestoneProgress(goal.milestones);
    } else {
      hasSourceData = false;
    }
  } else if (goal.progressMode === "tasks") {
    if (linked.length > 0) {
      progress = Math.round((completedTasks / linked.length) * 100);
    } else {
      hasSourceData = false;
    }
  }

  if (!hasSourceData) progress = goal.progress;
  if (goal.status === "completed") progress = 100;

  return {
    progress: Math.min(100, Math.max(0, Math.round(progress))),
    mode: goal.progressMode,
    completedMilestones,
    totalMilestones: goal.milestones.length,
    completedTasks,
    totalTasks: linked.length,
    hasSourceData,
  };
}

export function isGoalOverdue(
  goal: Goal,
  todayKey: string,
): boolean {
  if (
    goal.status === "completed" ||
    goal.status === "cancelled" ||
    !goal.targetDate ||
    !isValidDateKey(goal.targetDate)
  ) {
    return false;
  }
  return goal.targetDate < todayKey;
}

export function isGoalActive(goal: Goal): boolean {
  return goal.status === "not-started" || goal.status === "in-progress";
}

export function isGoalCompletedOnTime(goal: Goal): boolean {
  if (goal.status !== "completed") return false;
  if (!goal.targetDate || !goal.completedAt) return false;
  const completedDate = goal.completedAt.slice(0, 10);
  return completedDate <= goal.targetDate;
}

/** Reorder milestones with an index clamp; returns a new array. */
export function moveMilestone(
  milestones: GoalMilestone[],
  milestoneId: string,
  direction: -1 | 1,
): GoalMilestone[] {
  const sorted = [...milestones].sort((a, b) => a.order - b.order);
  const index = sorted.findIndex((milestone) => milestone.id === milestoneId);
  const target = index + direction;
  if (index === -1 || target < 0 || target >= sorted.length) return sorted;
  const [item] = sorted.splice(index, 1);
  sorted.splice(target, 0, item);
  return sorted.map((milestone, order) => ({ ...milestone, order }));
}

/** Completed milestone count without recomputing progress twice. */
export function milestoneCompletion(
  milestones: GoalMilestone[],
): { completed: number; total: number } {
  return {
    completed: milestones.filter(
      (milestone) => milestone.status === "completed",
    ).length,
    total: milestones.length,
  };
}