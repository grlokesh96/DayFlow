"use client";

import { useCallback, useMemo } from "react";
import { useLocalStorage } from "./use-local-storage";
import {
  DEFAULT_SCHEDULING_PREFERENCES,
  sanitizeSchedulingPreferences,
} from "@/lib/scheduling/preferences";
import { STORAGE_KEYS } from "@/lib/storage";
import type { SchedulingPreferences } from "@/types/scheduling";

/**
 * Local-first scheduling preferences. Reads are sanitized so partially
 * written or older values never break the engine; every write persists
 * through the shared storage utility.
 */
export function useSchedulingPreferences(): [
  SchedulingPreferences,
  (value: SchedulingPreferences | ((prev: SchedulingPreferences) => SchedulingPreferences)) => void,
  () => void,
] {
  const [stored, setStored] = useLocalStorage<SchedulingPreferences>(
    STORAGE_KEYS.schedulingPreferences,
    DEFAULT_SCHEDULING_PREFERENCES,
  );

  const preferences = useMemo(
    () => sanitizeSchedulingPreferences(stored),
    [stored],
  );

  const setPreferences = useCallback(
    (
      value:
        | SchedulingPreferences
        | ((prev: SchedulingPreferences) => SchedulingPreferences),
    ) => {
      setStored((previous) => {
        const base = sanitizeSchedulingPreferences(previous);
        const next = typeof value === "function" ? value(base) : value;
        return sanitizeSchedulingPreferences(next);
      });
    },
    [setStored],
  );

  const resetPreferences = useCallback(() => {
    setStored(DEFAULT_SCHEDULING_PREFERENCES);
  }, [setStored]);

  return [preferences, setPreferences, resetPreferences];
}