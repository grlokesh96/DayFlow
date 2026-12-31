export type TaskPriority = "high" | "medium" | "low";

/**
 * Fixed activities keep their exact start/end. Flexible activities are
 * candidates for the intelligent scheduler and may be moved by Plan My Day.
 */
export type TaskSchedulingType = "fixed" | "flexible";

/** Significant schedule changes that can be surfaced on task cards. */
export type ScheduleChangeSource =
  | "manual-drag"
  | "manual-reschedule"
  | "running-late"
  | "carryover"
  | "restore";

export interface TaskCarryoverInfo {
  /** First date this task was scheduled before any carryover. */
  originalDate: string;
  /** The date it was most recently carried away from. */
  lastCarriedFromDate: string;
  /** Most recent carryover timestamp. */
  carriedAt: string;
  /** Why the task moved, in plain language. */
  reason: string;
  /** Number of times this same task record has been carried over. */
  count: number;
}

export interface TaskScheduleMarker {
  source: ScheduleChangeSource;
  at: string;
  reason: string;
  /** Delay reported by the user, when the marker came from I'm Running Late. */
  delayMinutes?: number;
}

/**
 * A reminder configured on a task.
 *
 * `offsetMinutes` is relative to the task start (0 = at the scheduled time).
 * `customTime` is an optional absolute local `HH:mm` on the task date and
 * takes precedence over the offset. Multiple reminders per task are allowed.
 */
export interface TaskReminder {
  id: string;
  enabled: boolean;
  offsetMinutes: number;
  customTime?: string | null;
}

export type TaskStatus = "not-started" | "in-progress" | "completed" | "cancelled";

/** Category ids are stable strings; custom categories store their own id. */
export type TaskCategoryId = string;

/** A scheduled activity on a specific day — the timeline's unit of data. */
export interface DayTask {
  id: string;
  title: string;
  /** Short summary of the task. */
  description: string;
  /** Local calendar date, `yyyy-mm-dd`. */
  date: string;
  /** 24-hour `HH:mm`, within the timeline window (05:00–23:00). */
  startTime: string;
  endTime: string;
  category: TaskCategoryId;
  priority: TaskPriority;
  status: TaskStatus;
  /** Completion deadline as a local date key, or null when unset. */
  deadline: string | null;
  /** Optional local `HH:mm` deadline time on the deadline date. */
  deadlineTime?: string | null;
  /** Optional linked goal (Phase 8). Tasks remain independent records. */
  goalId?: string | null;
  /** Optional link to the habit that generated this planner activity (Phase 8). */
  habitId?: string | null;
  /** Phase 11: family member responsible for this household task, if any. */
  assigneeMemberId?: string | null;
  /** Phase 11: household responsibility category id, if any. */
  householdCategory?: string | null;
  /** Phase 11: recurrence for household tasks ("daily"|"weekly"|"monthly"|"yearly"), if any. */
  householdRecurrence?: string | null;
  /**
   * Preferred duration for flexible work. The scheduler keeps the full
   * duration even when the task's placeholder times are arbitrary.
   */
  estimatedMinutes?: number | null;
  /**
   * Scheduling behavior for Plan My Day. Missing on Phase 1–3 records, which
   * the engine treats as fixed so existing timelines are never moved silently.
   */
  schedulingType?: TaskSchedulingType;
  /** Preferred part of the day for flexible scheduling, when set. */
  preferredTime?: DaySectionId | null;
  /** Additional details that don't belong in the description. */
  notes: string;
  /** Reminder configuration; absent on pre-Phase 6 records. */
  reminders?: TaskReminder[] | null;
  /** When reminder configuration last changed (used for reschedule policy). */
  remindersUpdatedAt?: string | null;
  /** Carryover lineage; null/absent for tasks that have never moved this way. */
  carryover?: TaskCarryoverInfo | null;
  /** Latest schedule adjustment applied to this task (Phase 5). */
  lastScheduleChange?: TaskScheduleMarker | null;
  /** ISO timestamp when status became completed, otherwise null. */
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type NewTaskInput = Omit<DayTask, "id" | "createdAt" | "updatedAt">;

export type DaySectionId = "morning" | "afternoon" | "evening" | "night";

/** A user-selectable task category. `custom` categories may be deleted. */
export interface CategoryDefinition {
  id: string;
  label: string;
  /** Design-token tone that drives the category color everywhere. */
  tone: import("@/components/ui/badge").BadgeTone;
  /** Key into CATEGORY_ICONS. */
  icon: string;
  custom: boolean;
}
