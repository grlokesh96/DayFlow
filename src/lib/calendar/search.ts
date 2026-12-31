import type { DayTask } from "../../types/task";
import type { CalendarEvent } from "../../types/calendar";
import { expandEvents } from "./recurrence";
import { formatDateKeyLong } from "../task-utils";

export interface CalendarSearchResult {
  id: string;
  kind: "event" | "task";
  title: string;
  dateKey: string;
  startTime: string;
  endTime: string;
  subtitle: string;
  eventId?: string;
  taskId?: string;
}

function includes(haystack: string, query: string): boolean {
  return haystack.toLowerCase().includes(query);
}

export function searchCalendar(
  query: string,
  events: CalendarEvent[],
  tasks: DayTask[],
  rangeStart: string,
  rangeEnd: string,
  categoryLabels: Record<string, string>,
): CalendarSearchResult[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const results: CalendarSearchResult[] = [];
  const occurrences = expandEvents(events, rangeStart, rangeEnd);
  const eventById = new Map(events.map((event) => [event.id, event]));

  for (const occurrence of occurrences) {
    const event = eventById.get(occurrence.eventId);
    if (!event) continue;
    const categoryLabel = categoryLabels[occurrence.category] ?? occurrence.category;
    const haystack = [
      occurrence.title,
      occurrence.description,
      occurrence.location,
      categoryLabel,
      occurrence.notes,
    ]
      .join(" ")
      .toLowerCase();
    if (!includes(haystack, q)) continue;
    results.push({
      id: occurrence.id,
      kind: "event",
      title: occurrence.title,
      dateKey: occurrence.startDate,
      startTime: occurrence.startTime,
      endTime: occurrence.endTime,
      subtitle: `${categoryLabel}${occurrence.location ? ` · ${occurrence.location}` : ""}`,
      eventId: event.id,
    });
  }

  for (const task of tasks) {
    if (task.status === "cancelled") continue;
    if (task.date < rangeStart || task.date > rangeEnd) continue;
    const categoryLabel = categoryLabels[task.category] ?? task.category;
    const haystack = [
      task.title,
      task.description,
      task.notes,
      categoryLabel,
    ]
      .join(" ")
      .toLowerCase();
    if (!includes(haystack, q)) continue;
    results.push({
      id: task.id,
      kind: "task",
      title: task.title,
      dateKey: task.date,
      startTime: task.startTime,
      endTime: task.endTime,
      subtitle: `${categoryLabel} · ${task.priority} priority · ${task.status}`,
      taskId: task.id,
    });
  }

  return results
    .sort(
      (a, b) =>
        a.dateKey.localeCompare(b.dateKey) ||
        a.startTime.localeCompare(b.startTime) ||
        a.title.localeCompare(b.title),
    )
    .slice(0, 80);
}

export function groupSearchByDate(
  results: CalendarSearchResult[],
): { dateKey: string; label: string; results: CalendarSearchResult[] }[] {
  const groups = new Map<string, CalendarSearchResult[]>();
  for (const result of results) {
    const existing = groups.get(result.dateKey) ?? [];
    existing.push(result);
    groups.set(result.dateKey, existing);
  }
  return [...groups.entries()].map(([dateKey, items]) => ({
    dateKey,
    label: formatDateKeyLong(dateKey),
    results: items,
  }));
}

/** Reusable filters for month/day event and task collections. */
export function matchesCalendarFilters(
  item: {
    kind: "task" | "event";
    category: string;
    status?: DayTask["status"];
    isRecurring?: boolean;
    hasDeadline?: boolean;
  },
  filters: import("../../types/calendar").CalendarFilters,
): boolean {
  if (item.kind === "event") {
    if (!filters.showEvents) return false;
    if (item.isRecurring && !filters.recurringEvents) return false;
  } else {
    if (!filters.showTasks) return false;
    if (item.status === "completed" && !filters.completedTasks) return false;
    if (
      (item.status === "not-started" || item.status === "in-progress") &&
      !filters.pendingTasks
    ) {
      return false;
    }
    if (!filters.deadlines && item.hasDeadline) return false;
  }
  if (filters.categories.length > 0 && !filters.categories.includes(item.category)) {
    return false;
  }
  return true;
}

export function taskIsOverdue(
  task: DayTask,
  todayKey: string,
  nowMinutes: number | null,
): boolean {
  if (task.status !== "not-started" && task.status !== "in-progress") {
    return false;
  }
  if (task.deadline && task.deadline < todayKey) return true;
  if (task.date < todayKey) return true;
  return (
    task.date === todayKey &&
    nowMinutes !== null &&
    Number(task.endTime.replace(":", "")) <= Number(
      `${String(Math.floor(nowMinutes / 60)).padStart(2, "0")}${String(nowMinutes % 60).padStart(2, "0")}`,
    )
  );
}

export { includes as searchIncludes };