import type { NewTaskInput } from "../../types/task";
import type { SchedulingPreferences } from "../../types/scheduling";
import { parseNaturalLanguage } from "../nlp-parser";
import { minutesToTime, timeToMinutes } from "./time";

export interface ActivityBatchResult {
  drafts: NewTaskInput[];
  /** Deterministic ids matching the drafts' positions, for engine marking. */
  draftIds: string[];
  warnings: string[];
}

function splitActivities(input: string): string[] {
  return input
    .split(/\n+|;/)
    .flatMap((line) => line.split(/(?<=[a-z0-9)])\.\s+(?=[A-Z])/))
    .map((line) => line.replace(/\s+/g, " ").trim().replace(/[.]$/, ""))
    .filter((line) => line.length > 1);
}

/**
 * Turn the Plan My Day quick-entry text into draft tasks.
 *
 * The Phase 3 NLP parser does the extraction; this adapter only adds the
 * scheduling metadata the engine needs. Nothing is persisted here — the
 * review dialog decides what to save when the user applies a schedule.
 */
export function parseActivityBatch(
  input: string,
  options: {
    dateKey: string;
    todayKey: string;
    preferences: SchedulingPreferences;
  },
): ActivityBatchResult {
  const { dateKey, todayKey, preferences } = options;
  const segments = splitActivities(input);
  const drafts: NewTaskInput[] = [];
  const draftIds: string[] = [];
  const warnings: string[] = [];

  segments.forEach((segment, index) => {
    const parsed = parseNaturalLanguage(segment, { todayKey });
    const label = parsed.title ?? segment;

    if (parsed.date && parsed.date !== dateKey) {
      warnings.push(
        `“${label}” is dated ${parsed.date}, so it was not added to the ${dateKey} plan.`,
      );
      return;
    }

    const fallbackDuration =
      parsed.durationMinutes ??
      (parsed.startTime && parsed.endTime
        ? timeToMinutes(parsed.endTime) - timeToMinutes(parsed.startTime)
        : preferences.preferredTaskDuration);
    const duration = Math.max(5, Math.round(fallbackDuration));

    const hasExplicitTime = parsed.startTime !== null;
    const startMinutes = hasExplicitTime
      ? timeToMinutes(parsed.startTime as string)
      : timeToMinutes(preferences.dayStart);
    let endMinutes = parsed.endTime
      ? timeToMinutes(parsed.endTime)
      : startMinutes + duration;
    if (endMinutes <= startMinutes) endMinutes = startMinutes + duration;
    // Keep the placeholder inside the 24-hour clock; the explicit estimate
    // preserves the true duration for flexible tasks.
    endMinutes = Math.min(endMinutes, 24 * 60 - 1);

    const id = `draft-${dateKey}-${index}`;
    const draft: NewTaskInput = {
      title: (parsed.title ?? segment).slice(0, 80),
      description: "",
      date: dateKey,
      startTime: minutesToTime(startMinutes),
      endTime: minutesToTime(Math.max(startMinutes + 1, endMinutes)),
      category: parsed.category ?? "other",
      priority: parsed.priority ?? "medium",
      status: "not-started",
      deadline: parsed.deadline,
      deadlineTime: parsed.deadlineTime,
      notes: "",
      completedAt: null,
      estimatedMinutes: hasExplicitTime ? null : duration,
      schedulingType: hasExplicitTime ? "fixed" : "flexible",
      preferredTime: parsed.timePreference,
    };
    drafts.push(draft);
    draftIds.push(id);

    for (const warning of parsed.warnings) {
      warnings.push(`“${label}”: ${warning}`);
    }
  });

  return { drafts, draftIds, warnings };
}

/** Attach deterministic ids so the scheduler can distinguish drafts. */
export function materializeDrafts(
  result: ActivityBatchResult,
): { tasks: import("../../types/task").DayTask[]; ids: string[] } {
  const stamp = new Date().toISOString();
  const tasks = result.drafts.map((draft, index) => ({
    ...draft,
    id: result.draftIds[index],
    createdAt: stamp,
    updatedAt: stamp,
  }));
  return { tasks, ids: result.draftIds };
}

export function draftDuration(draft: NewTaskInput): number {
  if (draft.estimatedMinutes && draft.estimatedMinutes > 0) {
    return draft.estimatedMinutes;
  }
  return Math.max(0, timeToMinutes(draft.endTime) - timeToMinutes(draft.startTime));
}