import { getCategory, priorityById, statusById } from "@/config/tasks";
import {
  formatDateKeyLong,
  isCompletedTask,
  isDeadlineOverdue,
  isOpenTask,
  sortTasks,
  timeToMinutes,
} from "@/lib/task-utils";
import type {
  CategoryDefinition,
  DayTask,
  TaskPriority,
  TaskStatus,
} from "@/types/task";

export type TaskPreset =
  | "all"
  | "today"
  | "upcoming"
  | "overdue"
  | "completed"
  | "high-priority";

export type TaskSort = "scheduled" | "priority" | "deadline" | "created" | "alphabetical";
export type TaskGroup = "none" | "category" | "date" | "status";
export type TaskView = "list" | "grid" | "compact";

export interface TaskFilterState {
  query: string;
  preset: TaskPreset;
  priority: TaskPriority | "all";
  category: string | "all";
  status: TaskStatus | "all";
  specificDate: string | null;
}

export interface TaskFilterContext {
  todayKey: string;
  nowMinutes: number | null;
  categoryLabel: (categoryId: string) => string;
}

export function isOverdueTask(
  task: DayTask,
  todayKey: string,
  nowMinutes: number | null,
): boolean {
  if (!isOpenTask(task)) return false;
  if (isDeadlineOverdue(task, todayKey)) return true;
  if (task.date < todayKey) return true;
  return (
    task.date === todayKey &&
    nowMinutes !== null &&
    timeToMinutes(task.endTime) <= nowMinutes
  );
}

export function matchesPreset(
  task: DayTask,
  preset: TaskPreset,
  ctx: TaskFilterContext,
): boolean {
  switch (preset) {
    case "all":
      return true;
    case "today":
      return task.date === ctx.todayKey;
    case "upcoming":
      return task.date >= ctx.todayKey && isOpenTask(task);
    case "overdue":
      return isOverdueTask(task, ctx.todayKey, ctx.nowMinutes);
    case "completed":
      return isCompletedTask(task);
    case "high-priority":
      return task.priority === "high" && isOpenTask(task);
  }
}

export function applyTaskFilters(
  tasks: DayTask[],
  filters: TaskFilterState,
  ctx: TaskFilterContext,
): DayTask[] {
  const query = filters.query.trim().toLowerCase();
  return tasks.filter((task) => {
    if (!matchesPreset(task, filters.preset, ctx)) return false;
    if (filters.specificDate && task.date !== filters.specificDate) return false;
    if (filters.priority !== "all" && task.priority !== filters.priority) return false;
    if (filters.category !== "all" && task.category !== filters.category) return false;
    if (filters.status !== "all" && task.status !== filters.status) return false;
    if (query) {
      const haystack = [
        task.title,
        task.description,
        task.notes,
        ctx.categoryLabel(task.category),
        statusById(task.status).label,
      ]
        .join(" ")
        .toLowerCase();
      if (!query.split(/\s+/).every((word) => haystack.includes(word))) return false;
    }
    return true;
  });
}

export function sortTasksBy(tasks: DayTask[], sort: TaskSort): DayTask[] {
  const byScheduled = (a: DayTask, b: DayTask) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  };
  switch (sort) {
    case "scheduled":
      return sortTasks(tasks);
    case "priority":
      return [...tasks].sort((a, b) => {
        const rank = priorityById(a.priority).rank - priorityById(b.priority).rank;
        return rank !== 0 ? rank : byScheduled(a, b);
      });
    case "deadline":
      return [...tasks].sort((a, b) => {
        if (a.deadline && b.deadline) {
          if (a.deadline !== b.deadline) return a.deadline < b.deadline ? -1 : 1;
        } else if (a.deadline) return -1;
        else if (b.deadline) return 1;
        return byScheduled(a, b);
      });
    case "created":
      return [...tasks].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || byScheduled(a, b));
    case "alphabetical":
      return [...tasks].sort(
        (a, b) => a.title.localeCompare(b.title) || byScheduled(a, b),
      );
  }
}

export interface TaskGroupResult {
  key: string;
  label: string;
  tasks: DayTask[];
}

export function groupTasks(
  tasks: DayTask[],
  group: TaskGroup,
  categories: CategoryDefinition[],
): TaskGroupResult[] {
  if (group === "none") {
    return tasks.length ? [{ key: "all", label: "", tasks }] : [];
  }
  const keyFor = (task: DayTask): string =>
    group === "category" ? task.category : group === "date" ? task.date : task.status;

  const order = new Map<string, number>();
  if (group === "category") {
    categories.forEach((c, i) => order.set(c.id, i));
  } else if (group === "status") {
    (["not-started", "in-progress", "completed", "cancelled"] as TaskStatus[]).forEach(
      (s, i) => order.set(s, i),
    );
  }

  const buckets = new Map<string, DayTask[]>();
  for (const task of tasks) {
    const key = keyFor(task);
    const bucket = buckets.get(key) ?? [];
    bucket.push(task);
    buckets.set(key, bucket);
  }

  return [...buckets.entries()]
    .sort(([a], [b]) => {
      if (group === "date") return a < b ? -1 : 1;
      return (order.get(a) ?? 999) - (order.get(b) ?? 999);
    })
    .map(([key, groupedTasks]) => ({
      key,
      label:
        group === "category"
          ? getCategory(categories, key).label
          : group === "date"
            ? formatDateKeyLong(key)
            : statusById(key as TaskStatus).label,
      tasks: groupedTasks,
    }));
}

export function presetCounts(
  tasks: DayTask[],
  ctx: TaskFilterContext,
): Record<TaskPreset, number> {
  const presets: TaskPreset[] = [
    "all",
    "today",
    "upcoming",
    "overdue",
    "completed",
    "high-priority",
  ];
  const counts = {} as Record<TaskPreset, number>;
  for (const preset of presets) {
    counts[preset] = tasks.filter((t) => matchesPreset(t, preset, ctx)).length;
  }
  return counts;
}

export const NEXT_PRIORITY: Record<TaskPriority, TaskPriority> = {
  high: "medium",
  medium: "low",
  low: "high",
};
