"use client";

import { useCallback, useMemo } from "react";
import { useLocalStorage } from "./use-local-storage";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  sanitizeNotificationPreferences,
} from "@/lib/reminders/preferences";
import { STORAGE_KEYS } from "@/lib/storage";
import type { NotificationPreferences } from "@/types/reminders";

export function useNotificationPreferences(): [
  NotificationPreferences,
  (
    value:
      | NotificationPreferences
      | ((previous: NotificationPreferences) => NotificationPreferences),
  ) => void,
  () => void,
] {
  const [stored, setStored] = useLocalStorage<NotificationPreferences>(
    STORAGE_KEYS.notificationPreferences,
    DEFAULT_NOTIFICATION_PREFERENCES,
  );
  const preferences = useMemo(
    () => sanitizeNotificationPreferences(stored),
    [stored],
  );

  const setPreferences = useCallback(
    (
      value:
        | NotificationPreferences
        | ((previous: NotificationPreferences) => NotificationPreferences),
    ) => {
      setStored((previous) => {
        const base = sanitizeNotificationPreferences(previous);
        const next = typeof value === "function" ? value(base) : value;
        return sanitizeNotificationPreferences(next);
      });
    },
    [setStored],
  );

  const reset = useCallback(() => {
    setStored(DEFAULT_NOTIFICATION_PREFERENCES);
  }, [setStored]);

  return [preferences, setPreferences, reset];
}