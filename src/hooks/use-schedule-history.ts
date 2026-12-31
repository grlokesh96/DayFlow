"use client";

import { useMemo } from "react";
import { useLocalStorage } from "./use-local-storage";
import { sanitizeScheduleHistory } from "@/lib/scheduling/history";
import { STORAGE_KEYS } from "@/lib/storage";
import type { ScheduleChangeBatch } from "@/types/scheduling";

/** Persisted, locally stored schedule-change history (most recent first). */
export function useScheduleHistory(): [
  ScheduleChangeBatch[],
  (value: ScheduleChangeBatch[]) => void,
] {
  const [stored, setStored] = useLocalStorage<ScheduleChangeBatch[]>(
    STORAGE_KEYS.scheduleHistory,
    [],
  );
  const history = useMemo(
    () => sanitizeScheduleHistory(stored),
    [stored],
  );
  return [history, setStored];
}

export function scheduleSourceLabel(
  source: ScheduleChangeBatch["source"],
): string {
  switch (source) {
    case "manual-drag":
      return "Drag & drop";
    case "manual-reschedule":
      return "Manual reschedule";
    case "running-late":
      return "Running late";
    case "carryover":
      return "Carryover";
    case "restore":
      return "Restored";
    default:
      return "Schedule change";
  }
}