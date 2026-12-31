import type {
  MonthlyGoal,
  MonthlyGoalStatus,
  MonthlyReview,
  MonthlySummary,
} from "../../types/calendar";
import { isValidDateKey } from "../task-utils";
import type { DayTask } from "../../types/task";
import type { FocusSession } from "../../types/focus";
import { readFocusSessions } from "../focus/storage";
import { storage, STORAGE_KEYS } from "../storage";
import { monthKeyOf } from "./dates";
import { occurrencesOnDate } from "./recurrence";
import type { CalendarEvent } from "../../types/calendar";

function sanitizeMonth(value: unknown): string | null {
  return typeof value === "string" && /^\d{4}-\d{2}$/.test(value)
    ? value
    : null;
}

export function sanitizeMonthlyGoals(raw: unknown): MonthlyGoal[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const goals: MonthlyGoal[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const value = entry as Record<string, unknown>;
    const id = typeof value.id === "string" ? value.id : "";
    const title = typeof value.title === "string" ? value.title.trim() : "";
    const month = sanitizeMonth(value.month);
    if (!id || !title || !month || seen.has(id)) continue;
    seen.add(id);
    const status: MonthlyGoalStatus =
      value.status === "in-progress" || value.status === "completed"
        ? value.status
        : "not-started";
    goals.push({
      id,
      month,
      title: title.slice(0, 160),
      description:
        typeof value.description === "string"
          ? value.description.slice(0, 1000)
          : "",
      category:
        typeof value.category === "string" && value.category.trim()
          ? value.category.slice(0, 64)
          : "personal",
      targetDate:
        typeof value.targetDate === "string" && isValidDateKey(value.targetDate)
          ? value.targetDate
          : null,
      progress:
        typeof value.progress === "number" && Number.isFinite(value.progress)
          ? Math.min(100, Math.max(0, Math.round(value.progress)))
          : status === "completed"
            ? 100
            : 0,
      status,
      goalId:
        typeof value.goalId === "string" && value.goalId
          ? value.goalId
          : null,
      createdAt: typeof value.createdAt === "string" ? value.createdAt : "",
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
    });
  }
  return goals;
}

export function sanitizeMonthlyReviews(raw: unknown): MonthlyReview[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const reviews: MonthlyReview[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const value = entry as Record<string, unknown>;
    const month = sanitizeMonth(value.month);
    if (!month || seen.has(month)) continue;
    seen.add(month);
    reviews.push({
      month,
      reflection:
        typeof value.reflection === "string"
          ? value.reflection.slice(0, 4000)
          : "",
      accomplishments:
        typeof value.accomplishments === "string"
          ? value.accomplishments.slice(0, 4000)
          : "",
      notes:
        typeof value.notes === "string" ? value.notes.slice(0, 4000) : "",
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
    });
  }
  return reviews;
}

export function readMonthlyGoals(): MonthlyGoal[] {
  return sanitizeMonthlyGoals(
    storage.get<unknown>(STORAGE_KEYS.monthlyGoals, []),
  );
}

export function writeMonthlyGoals(goals: MonthlyGoal[]): void {
  storage.set(STORAGE_KEYS.monthlyGoals, sanitizeMonthlyGoals(goals));
}

export function readMonthlyReviews(): MonthlyReview[] {
  return sanitizeMonthlyReviews(
    storage.get<unknown>(STORAGE_KEYS.monthlyReviews, []),
  );
}

export function writeMonthlyReviews(reviews: MonthlyReview[]): void {
  storage.set(STORAGE_KEYS.monthlyReviews, sanitizeMonthlyReviews(reviews));
}

export function newMonthlyGoalId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `month-goal-${crypto.randomUUID()}`;
  }
  return `month-goal-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function computeMonthlySummary(
  month: string,
  tasks: DayTask[],
  events: CalendarEvent[],
  todayKey: string,
  sessions: FocusSession[] = readFocusSessions(),
): MonthlySummary {
  const monthTasks = tasks.filter(
    (task) => task.date.slice(0, 7) === month && task.status !== "cancelled",
  );
  const completed = monthTasks.filter((task) => task.status === "completed");
  const pending = monthTasks.filter(
    (task) => task.status === "not-started" || task.status === "in-progress",
  );
  const overdue = pending.filter(
    (task) =>
      task.date < todayKey ||
      (task.deadline !== null && task.deadline < todayKey),
  );
  const monthEvents = new Set<string>();
  const [year, monthIndex] = month.split("-").map(Number);
  const lastDay = new Date(year ?? 2000, monthIndex ?? 1, 0, 12).getDate();
  for (let day = 1; day <= lastDay; day += 1) {
    const dateKey = `${month}-${String(day).padStart(2, "0")}`;
    for (const occurrence of occurrencesOnDate(events, dateKey)) {
      monthEvents.add(occurrence.id);
    }
  }
  const focusSessions = sessions.filter(
    (session) =>
      session.startedAt.slice(0, 7) === month &&
      (session.phase === "focus" || session.phase === "custom-focus"),
  );

  return {
    month,
    totalTasks: monthTasks.length,
    completedTasks: completed.length,
    pendingTasks: pending.length,
    overdueTasks: overdue.length,
    completionPercent:
      monthTasks.length === 0
        ? 0
        : Math.round((completed.length / monthTasks.length) * 100),
    eventCount: monthEvents.size,
    deadlineCount: monthTasks.filter(
      (task) => task.deadline && task.deadline.slice(0, 7) === month,
    ).length,
    focusMinutes: Math.round(
      focusSessions.reduce((sum, session) => sum + session.actualMinutes, 0),
    ),
    focusSessions: focusSessions.filter(
      (session) => session.status === "completed",
    ).length,
  };
}

export function goalsForMonth(goals: MonthlyGoal[], month: string): MonthlyGoal[] {
  return goals.filter((goal) => goal.month === month);
}

export function reviewForMonth(
  reviews: MonthlyReview[],
  month: string,
): MonthlyReview | null {
  return reviews.find((review) => review.month === month) ?? null;
}

export function monthOfTask(task: DayTask): string {
  return monthKeyOf(task.date);
}

export function goalProgressFromTasks(
  goal: MonthlyGoal,
  tasks: DayTask[],
): number {
  const related = tasks.filter(
    (task) =>
      task.date.slice(0, 7) === goal.month &&
      (task.category === goal.category || goal.category === "personal") &&
      task.status !== "cancelled",
  );
  if (related.length === 0) return goal.progress;
  const completed = related.filter((task) => task.status === "completed").length;
  return Math.round((completed / related.length) * 100);
}

export function monthlyReviewTemplate(
  summary: MonthlySummary,
): string {
  return [
    `${summary.totalTasks} tasks planned · ${summary.completedTasks} completed · ${summary.pendingTasks} pending.`,
    `${summary.eventCount} calendar events · ${summary.deadlineCount} deadlines · ${summary.focusMinutes} focus minutes.`,
  ].join("\n");
}