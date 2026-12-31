import type { DayTask } from "../../types/task";
import type {
  Goal,
  GoalAnalytics,
  GoalCategoryDefinition,
} from "../../types/goals";
import { addDaysToKey, parseDateKey } from "../task-utils";
import { getGoalCategory } from "../../config/goals";
import {
  computeGoalProgress,
  isGoalCompletedOnTime,
  isGoalOverdue,
} from "./progress";

function monthLabel(month: string): string {
  const [year, monthIndex] = month.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { month: "short" }).format(
    new Date(year ?? 2000, (monthIndex ?? 1) - 1, 1, 12),
  );
}

export function computeGoalAnalytics(
  goals: Goal[],
  tasks: DayTask[],
  categories: GoalCategoryDefinition[],
  todayKey: string,
): GoalAnalytics {
  const nonCancelled = goals.filter((goal) => goal.status !== "cancelled");
  const completed = nonCancelled.filter((goal) => goal.status === "completed");
  const active = nonCancelled.filter(
    (goal) =>
      goal.status === "not-started" || goal.status === "in-progress",
  );
  const paused = nonCancelled.filter((goal) => goal.status === "paused");
  const overdue = nonCancelled.filter((goal) => isGoalOverdue(goal, todayKey));

  const progressValues = nonCancelled.map(
    (goal) => computeGoalProgress(goal, tasks).progress,
  );
  const overallProgress =
    progressValues.length === 0
      ? 0
      : Math.round(
          progressValues.reduce((sum, value) => sum + value, 0) /
            progressValues.length,
        );

  let milestonesCompleted = 0;
  let milestonesTotal = 0;
  let linkedTasksCompleted = 0;
  let linkedTasksTotal = 0;
  for (const goal of nonCancelled) {
    const breakdown = computeGoalProgress(goal, tasks);
    milestonesCompleted += breakdown.completedMilestones;
    milestonesTotal += breakdown.totalMilestones;
    linkedTasksCompleted += breakdown.completedTasks;
    linkedTasksTotal += breakdown.totalTasks;
  }

  const categoryIds = [
    ...new Set(nonCancelled.map((goal) => goal.category)),
  ];
  const byCategory = categoryIds
    .map((categoryId) => {
      const category = getGoalCategory(categories, categoryId);
      const categoryGoals = nonCancelled.filter(
        (goal) => goal.category === categoryId,
      );
      const values = categoryGoals.map(
        (goal) => computeGoalProgress(goal, tasks).progress,
      );
      return {
        category: categoryId,
        label: category.label,
        totalGoals: categoryGoals.length,
        completedGoals: categoryGoals.filter(
          (goal) => goal.status === "completed",
        ).length,
        averageProgress:
          values.length === 0
            ? 0
            : Math.round(
                values.reduce((sum, value) => sum + value, 0) / values.length,
              ),
      };
    })
    .sort((a, b) => b.averageProgress - a.averageProgress);

  const monthlyTrend: GoalAnalytics["monthlyTrend"] = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = parseDateKey(todayKey);
    date.setDate(1);
    date.setMonth(date.getMonth() - offset);
    const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const monthGoals = nonCancelled.filter(
      (goal) => goal.targetDate?.slice(0, 7) === month,
    );
    const values = monthGoals.map(
      (goal) => computeGoalProgress(goal, tasks).progress,
    );
    monthlyTrend.push({
      month,
      label: monthLabel(month),
      progress:
        values.length === 0
          ? 0
          : Math.round(
              values.reduce((sum, value) => sum + value, 0) / values.length,
            ),
    });
  }

  return {
    totalGoals: nonCancelled.length,
    activeGoals: active.length,
    completedGoals: completed.length,
    pausedGoals: paused.length,
    overdueGoals: overdue.length,
    overallProgress,
    milestonesCompleted,
    milestonesTotal,
    goalsCompletedOnTime: nonCancelled.filter(isGoalCompletedOnTime).length,
    delayedGoals: overdue.length,
    linkedTasksCompleted,
    linkedTasksTotal,
    byCategory,
    monthlyTrend,
  };
}

export function goalDeadlineLabel(
  goal: Goal,
  todayKey: string,
): { label: string; tone: "danger" | "clay" | "butter" | "neutral" } | null {
  if (!goal.targetDate) return null;
  if (goal.status === "completed") return null;
  if (goal.targetDate < todayKey) {
    return { label: `Overdue · ${goal.targetDate}`, tone: "danger" };
  }
  const days = Math.round(
    (parseDateKey(goal.targetDate).getTime() -
      parseDateKey(todayKey).getTime()) /
      86_400_000,
  );
  if (days <= 3) {
    return { label: `Due in ${days} day${days === 1 ? "" : "s"}`, tone: "clay" };
  }
  if (days <= 14) {
    return { label: `Due ${goal.targetDate}`, tone: "butter" };
  }
  return { label: `Target ${goal.targetDate}`, tone: "neutral" };
}

export function upcomingMilestones(
  goals: Goal[],
  todayKey: string,
  limit = 5,
): { goal: Goal; milestone: Goal["milestones"][number]; daysUntil: number }[] {
  const items: {
    goal: Goal;
    milestone: Goal["milestones"][number];
    daysUntil: number;
  }[] = [];
  for (const goal of goals) {
    if (goal.status === "completed" || goal.status === "cancelled") continue;
    for (const milestone of goal.milestones) {
      if (!milestone.targetDate || milestone.status === "completed") continue;
      if (milestone.targetDate < todayKey) continue;
      items.push({
        goal,
        milestone,
        daysUntil: Math.round(
          (parseDateKey(milestone.targetDate).getTime() -
            parseDateKey(todayKey).getTime()) /
            86_400_000,
        ),
      });
    }
  }
  return items
    .sort(
      (a, b) =>
        a.milestone.targetDate!.localeCompare(b.milestone.targetDate!) ||
        a.milestone.title.localeCompare(b.milestone.title),
    )
    .slice(0, limit);
}

export function recentlyCompletedGoals(
  goals: Goal[],
  limit = 5,
): Goal[] {
  return goals
    .filter((goal) => goal.status === "completed" && goal.completedAt)
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""))
    .slice(0, limit);
}

export function goalsNeedingAttention(
  goals: Goal[],
  todayKey: string,
): Goal[] {
  return goals
    .filter(
      (goal) =>
        isGoalOverdue(goal, todayKey) ||
        (goal.status === "in-progress" &&
          goal.targetDate !== null &&
          goal.targetDate <= addDaysToKey(todayKey, 3)),
    )
    .sort((a, b) => (a.targetDate ?? "").localeCompare(b.targetDate ?? ""));
}

export function dayKeyOffset(todayKey: string, offset: number): string {
  return addDaysToKey(todayKey, offset);
}