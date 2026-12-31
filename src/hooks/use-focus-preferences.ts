"use client";

import { useCallback, useMemo } from "react";
import { useLocalStorage } from "./use-local-storage";
import {
  DEFAULT_FOCUS_PREFERENCES,
  sanitizeFocusPreferences,
} from "@/lib/focus/preferences";
import { STORAGE_KEYS } from "@/lib/storage";
import type { FocusPreferences } from "@/types/focus";

export function useFocusPreferences(): [
  FocusPreferences,
  (
    value:
      | FocusPreferences
      | ((previous: FocusPreferences) => FocusPreferences),
  ) => void,
  () => void,
] {
  const [stored, setStored] = useLocalStorage<FocusPreferences>(
    STORAGE_KEYS.focusPreferences,
    DEFAULT_FOCUS_PREFERENCES,
  );
  const preferences = useMemo(
    () => sanitizeFocusPreferences(stored),
    [stored],
  );
  const setPreferences = useCallback(
    (
      value:
        | FocusPreferences
        | ((previous: FocusPreferences) => FocusPreferences),
    ) => {
      setStored((previous) => {
        const base = sanitizeFocusPreferences(previous);
        const next = typeof value === "function" ? value(base) : value;
        return sanitizeFocusPreferences(next);
      });
    },
    [setStored],
  );
  const reset = useCallback(() => {
    setStored(DEFAULT_FOCUS_PREFERENCES);
  }, [setStored]);
  return [preferences, setPreferences, reset];
}