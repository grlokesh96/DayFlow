import { GOAL_COLORS } from "../../config/goals";
import type {
  Goal,
  GoalMilestone,
  GoalProgressMode,
  GoalStatus,
  GoalType,
  MilestoneStatus,
} from "../../types/goals";
import type { TaskPriority } from "../../types/task";
import type { CalendarEventColor } from "../../types/calendar";
import { isValidDateKey } from "../task-utils";
import { sanitizeReminders } from "../reminders/sanitize";

const VALID_STATUSES = new Set<GoalStatus>([
  "not-started",
  "in-progress",
  "paused",
  "completed",
  "cancelled",
]);
const VALID_TYPES = new Set<GoalType>([
  "daily",
  "weekly",
  "monthly",
  "quarterly",
  "yearly",
  "long-term",
]);
const VALID_PRIORITIES = new Set<TaskPriority>(["high", "medium", "low"]);
const VALID_MILESTONE_STATUSES = new Set<MilestoneStatus>([
  "not-started",
  "in-progress",
  "completed",
]);

function clampProgress(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : fallback;
}

function sanitizeMilestone(raw: unknown, index: number): GoalMilestone | null {
  if (typeof raw !== "object" || raw === null) return null;
  const value = raw as Record<string, unknown>;
  const id = typeof value.id === "string" ? value.id : "";
  const title = typeof value.title === "string" ? value.title.trim() : "";
  if (!id || !title) return null;
  const status = VALID_MILESTONE_STATUSES.has(value.status as MilestoneStatus)
    ? (value.status as MilestoneStatus)
    : "not-started";
  return {
    id,
    title: title.slice(0, 160),
    description:
      typeof value.description === "string"
        ? value.description.slice(0, 1000)
        : "",
    targetDate:
      typeof value.targetDate === "string" && isValidDateKey(value.targetDate)
        ? value.targetDate
        : null,
    status,
    completedAt:
      status === "completed" && typeof value.completedAt === "string"
        ? value.completedAt
        : null,
    progress: clampProgress(value.progress),
    order:
      typeof value.order === "number" && Number.isFinite(value.order)
        ? Math.max(0, Math.round(value.order))
        : index,
    reminders: sanitizeReminders(value.reminders),
  };
}

export function sanitizeGoals(raw: unknown): Goal[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const goals: Goal[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const value = entry as Record<string, unknown>;
    const id = typeof value.id === "string" ? value.id : "";
    const title = typeof value.title === "string" ? value.title.trim() : "";
    if (!id || seen.has(id) || !title) continue;
    seen.add(id);
    const status = VALID_STATUSES.has(value.status as GoalStatus)
      ? (value.status as GoalStatus)
      : "not-started";
    const progressMode: GoalProgressMode =
      value.progressMode === "milestones" || value.progressMode === "tasks"
        ? value.progressMode
        : "manual";
    const milestones = Array.isArray(value.milestones)
      ? value.milestones
          .map((milestone, index) => sanitizeMilestone(milestone, index))
          .filter((milestone): milestone is GoalMilestone => milestone !== null)
          .sort((a, b) => a.order - b.order)
      : [];
    goals.push({
      id,
      title: title.slice(0, 160),
      description:
        typeof value.description === "string"
          ? value.description.slice(0, 2000)
          : "",
      category:
        typeof value.category === "string" && value.category.trim()
          ? value.category.slice(0, 64)
          : "other",
      type: VALID_TYPES.has(value.type as GoalType)
        ? (value.type as GoalType)
        : "long-term",
      priority: VALID_PRIORITIES.has(value.priority as TaskPriority)
        ? (value.priority as TaskPriority)
        : "medium",
      startDate:
        typeof value.startDate === "string" && isValidDateKey(value.startDate)
          ? value.startDate
          : "",
      targetDate:
        typeof value.targetDate === "string" && isValidDateKey(value.targetDate)
          ? value.targetDate
          : null,
      progress: clampProgress(value.progress),
      progressMode,
      status,
      notes:
        typeof value.notes === "string" ? value.notes.slice(0, 4000) : "",
      color: GOAL_COLORS.includes(value.color as CalendarEventColor)
        ? (value.color as CalendarEventColor)
        : "accent",
      milestones,
      reminders: sanitizeReminders(value.reminders),
      createdAt: typeof value.createdAt === "string" ? value.createdAt : "",
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
      completedAt:
        status === "completed" && typeof value.completedAt === "string"
          ? value.completedAt
          : null,
    });
  }
  return goals;
}

export { clampProgress };