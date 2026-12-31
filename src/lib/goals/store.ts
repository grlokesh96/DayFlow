"use client";

import { createCollectionStore } from "../local-store";
import { storage, STORAGE_KEYS } from "../storage";
import { sanitizeGoals } from "./sanitize";
import type { Goal, GoalMilestone } from "../../types/goals";

export const goalsStore = createCollectionStore<Goal>(
  STORAGE_KEYS.goals,
  sanitizeGoals,
  (goal) => goal.id,
);

export function useGoals(): Goal[] {
  return goalsStore.useItems();
}

export function getGoalsSnapshot(): Goal[] {
  return goalsStore.getItems();
}

export function saveGoal(goal: Goal): void {
  const exists = goalsStore.getItems().some((item) => item.id === goal.id);
  if (exists) goalsStore.updateItem(goal.id, goal);
  else goalsStore.addItem(goal);
}

export function deleteGoal(id: string): void {
  goalsStore.removeItem(id);
}

export function setGoalStatus(
  id: string,
  status: Goal["status"],
  updatedAt = new Date().toISOString(),
): void {
  goalsStore.updateItem(id, {
    status,
    completedAt: status === "completed" ? updatedAt : null,
    updatedAt,
  });
}

export function setGoalProgress(
  id: string,
  progress: number,
  updatedAt = new Date().toISOString(),
): void {
  goalsStore.updateItem(id, {
    progress: Math.min(100, Math.max(0, Math.round(progress))),
    progressMode: "manual",
    updatedAt,
  });
}

export function updateGoalMilestones(
  id: string,
  milestones: GoalMilestone[],
  updatedAt = new Date().toISOString(),
): void {
  goalsStore.updateItem(id, {
    milestones: milestones.map((milestone, index) => ({
      ...milestone,
      order: index,
    })),
    updatedAt,
  });
}

export function toggleMilestone(
  goalId: string,
  milestoneId: string,
  completed: boolean,
): void {
  const goal = goalsStore.getItems().find((item) => item.id === goalId);
  if (!goal) return;
  const stamp = new Date().toISOString();
  updateGoalMilestones(
    goalId,
    goal.milestones.map((milestone) =>
      milestone.id === milestoneId
        ? {
            ...milestone,
            status: completed ? "completed" : "not-started",
            completedAt: completed ? stamp : null,
            progress: completed ? 100 : 0,
          }
        : milestone,
    ),
    stamp,
  );
}

/** Persist the whole goal collection (used by the goals form). */
export function writeGoals(goals: Goal[]): void {
  goalsStore.setItems(goals);
}

/** Exposed for tests/utilities that need the raw storage key. */
export const GOALS_STORAGE_KEY = STORAGE_KEYS.goals;

export function readGoals(): Goal[] {
  return sanitizeGoals(storage.get<unknown>(STORAGE_KEYS.goals, []));
}