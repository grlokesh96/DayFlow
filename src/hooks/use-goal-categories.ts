"use client";

import { useCallback } from "react";
import { useLocalStorage } from "./use-local-storage";
import {
  DEFAULT_GOAL_CATEGORIES,
  newGoalCategoryId,
  sanitizeGoalCategories,
} from "@/config/goals";
import { STORAGE_KEYS } from "@/lib/storage";
import type {
  GoalCategoryDefinition,
} from "@/types/goals";
import type { CalendarEventColor } from "@/types/calendar";

export function useGoalCategories(): [
  GoalCategoryDefinition[],
  {
    addCategory: (
      label: string,
      color: CalendarEventColor,
    ) => GoalCategoryDefinition;
    removeCategory: (id: string) => void;
  },
] {
  const [stored, setStored] = useLocalStorage<GoalCategoryDefinition[]>(
    STORAGE_KEYS.goalCategories,
    DEFAULT_GOAL_CATEGORIES,
  );
  const categories = sanitizeGoalCategories(stored);

  const addCategory = useCallback(
    (label: string, color: CalendarEventColor) => {
      const category: GoalCategoryDefinition = {
        id: newGoalCategoryId(),
        label: label.trim().slice(0, 60) || "Custom",
        color,
        custom: true,
      };
      setStored((previous) => [
        ...sanitizeGoalCategories(previous),
        category,
      ]);
      return category;
    },
    [setStored],
  );

  const removeCategory = useCallback(
    (id: string) => {
      setStored((previous) =>
        sanitizeGoalCategories(previous).filter(
          (category) => !category.custom || category.id !== id,
        ),
      );
    },
    [setStored],
  );

  return [categories, { addCategory, removeCategory }];
}