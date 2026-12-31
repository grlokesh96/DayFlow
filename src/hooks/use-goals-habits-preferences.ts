"use client";

import { useCallback, useMemo } from "react";
import { useLocalStorage } from "./use-local-storage";
import {
  DEFAULT_GOALS_HABITS_PREFERENCES,
  sanitizeGoalsHabitsPreferences,
} from "@/lib/habits/sanitize";
import { STORAGE_KEYS } from "@/lib/storage";
import type { GoalsHabitsPreferences } from "@/types/goals";

export function useGoalsHabitsPreferences(): [
  GoalsHabitsPreferences,
  (
    value:
      | GoalsHabitsPreferences
      | ((previous: GoalsHabitsPreferences) => GoalsHabitsPreferences),
  ) => void,
] {
  const [stored, setStored] = useLocalStorage<GoalsHabitsPreferences>(
    STORAGE_KEYS.goalsHabitsPreferences,
    DEFAULT_GOALS_HABITS_PREFERENCES,
  );
  const preferences = useMemo(
    () => sanitizeGoalsHabitsPreferences(stored),
    [stored],
  );
  const setPreferences = useCallback(
    (
      value:
        | GoalsHabitsPreferences
        | ((previous: GoalsHabitsPreferences) => GoalsHabitsPreferences),
    ) => {
      setStored((previous) => {
        const base = sanitizeGoalsHabitsPreferences(previous);
        return sanitizeGoalsHabitsPreferences(
          typeof value === "function" ? value(base) : value,
        );
      });
    },
    [setStored],
  );
  return [preferences, setPreferences];
}