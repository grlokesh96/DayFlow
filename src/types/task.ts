export type TaskPriority = "high" | "medium" | "low";

/**
 * Fixed activities keep their exact start/end. Flexible activities are
 * candidates for the intelligent scheduler and may be moved by Plan My Day.
 */
export type TaskSchedulingType = "fixed" | "flexible";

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
