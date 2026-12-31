export type TaskPriority = "high" | "medium" | "low";

export type TaskCategoryId =
  | "work"
  | "personal"
  | "health"
  | "learning"
  | "family"
  | "focus"
  | "other";

/** A scheduled activity on a specific day — the timeline's unit of data. */
export interface DayTask {
  id: string;
  title: string;
  /** Local calendar date, `yyyy-mm-dd`. */
  date: string;
  /** 24-hour `HH:mm`, within the timeline window (05:00–23:00). */
  startTime: string;
  endTime: string;
  category: TaskCategoryId;
  priority: TaskPriority;
  completed: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type NewTaskInput = Omit<DayTask, "id" | "createdAt" | "updatedAt">;

export type DaySectionId = "morning" | "afternoon" | "evening" | "night";
