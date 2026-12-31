import type { CalendarEventColor } from "./calendar";
import type { TaskPriority, TaskReminder } from "./task";

export type GoalStatus =
  | "not-started"
  | "in-progress"
  | "paused"
  | "completed"
  | "cancelled";

export type GoalType =
  | "daily"
  | "weekly"
  | "monthly"
  | "quarterly"
  | "yearly"
  | "long-term";

/** How the displayed goal percentage is derived. */
export type GoalProgressMode = "manual" | "milestones" | "tasks";

export type MilestoneStatus = "not-started" | "in-progress" | "completed";

export interface GoalMilestone {
  id: string;
  title: string;
  description: string;
  targetDate: string | null;
  status: MilestoneStatus;
  completedAt: string | null;
  /** 0–100, used when the milestone itself is partially complete. */
  progress: number;
  /** Stable ordering within the goal. */
  order: number;
  reminders: TaskReminder[];
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  category: string;
  type: GoalType;
  priority: TaskPriority;
  startDate: string;
  targetDate: string | null;
  /** Manual progress (0–100); also the fallback when a mode has no data. */
  progress: number;
  progressMode: GoalProgressMode;
  status: GoalStatus;
  notes: string;
  color: CalendarEventColor;
  milestones: GoalMilestone[];
  reminders: TaskReminder[];
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface GoalCategoryDefinition {
  id: string;
  label: string;
  color: CalendarEventColor;
  custom: boolean;
}

export type GoalViewFilter =
  | "all"
  | "active"
  | "completed"
  | "paused"
  | "overdue";

export interface GoalProgressBreakdown {
  /** The single displayed percentage. */
  progress: number;
  mode: GoalProgressMode;
  completedMilestones: number;
  totalMilestones: number;
  completedTasks: number;
  totalTasks: number;
  /** True when the chosen mode had data, false when manual fallback is used. */
  hasSourceData: boolean;
}

export type HabitTrackingType = "boolean" | "numeric" | "duration" | "count";

export type HabitFrequencyKind =
  | "daily"
  | "weekdays"
  | "weekly-target"
  | "month-days"
  | "monthly-target";

export interface HabitFrequency {
  kind: HabitFrequencyKind;
  /** 0=Sunday … 6=Saturday. Used by `weekdays`. */
  weekdays: number[];
  /** Times per week for `weekly-target`. */
  weeklyTarget: number;
  /** Days of month for `month-days`. */
  monthDays: number[];
  /** Times per month for `monthly-target`. */
  monthlyTarget: number;
}

export type HabitStatus = "active" | "paused" | "archived";

export interface HabitSchedule {
  /** Local HH:mm. */
  startTime: string;
  endTime: string;
}

export interface Habit {
  id: string;
  name: string;
  description: string;
  category: string;
  /** Key into the habit icon set. */
  icon: string;
  color: CalendarEventColor;
  trackingType: HabitTrackingType;
  /** Daily target: count, minutes, or a numeric amount (1 for boolean). */
  targetValue: number;
  unit: string;
  frequency: HabitFrequency;
  /** Preferred local HH:mm for reminders and planner suggestions. */
  preferredTime: string | null;
  startDate: string;
  endDate: string | null;
  reminders: TaskReminder[];
  /** Optional goal this habit supports. */
  goalId: string | null;
  /** Optional preferred planner block. */
  schedule: HabitSchedule | null;
  status: HabitStatus;
  createdAt: string;
  updatedAt: string;
}

export interface HabitEntry {
  /** Deterministic per habit/date: `habit-entry:<habitId>:<date>`. */
  id: string;
  habitId: string;
  date: string;
  /** Recorded value in the habit's unit. */
  value: number;
  completed: boolean;
  skipped: boolean;
  note: string;
  updatedAt: string;
}

export type SkippedDayRule = "preserve" | "break" | "count";

export interface GoalsHabitsPreferences {
  /** What a skipped scheduled day does to a streak. */
  skippedDayRule: SkippedDayRule;
  /** 0 = Sunday, 1 = Monday. */
  weekStartsOn: 0 | 1;
  showCompletedHabits: boolean;
}

export type StreakUnit = "days" | "weeks" | "months";

export interface HabitStats {
  habitId: string;
  currentStreak: number;
  longestStreak: number;
  streakUnit: StreakUnit;
  totalCompletedDays: number;
  /** 0–100 over scheduled days up to today. */
  completionPercent: number;
  /** 0–100 over the last 7 days' scheduled opportunities. */
  weeklyConsistency: number;
  /** 0–100 over scheduled days in the current month. */
  monthlyConsistency: number;
  scheduledToday: boolean;
  completedToday: boolean;
  skippedToday: boolean;
  valueToday: number;
}

export interface HabitDayState {
  date: string;
  scheduled: boolean;
  completed: boolean;
  partial: boolean;
  skipped: boolean;
  value: number;
  entry: HabitEntry | null;
}

export interface GoalCategoryProgress {
  category: string;
  label: string;
  totalGoals: number;
  completedGoals: number;
  averageProgress: number;
}

export interface GoalAnalytics {
  totalGoals: number;
  activeGoals: number;
  completedGoals: number;
  pausedGoals: number;
  overdueGoals: number;
  overallProgress: number;
  milestonesCompleted: number;
  milestonesTotal: number;
  goalsCompletedOnTime: number;
  delayedGoals: number;
  linkedTasksCompleted: number;
  linkedTasksTotal: number;
  byCategory: GoalCategoryProgress[];
  /** Last 6 months: average goal progress (using current state). */
  monthlyTrend: { month: string; label: string; progress: number }[];
}

export interface HabitAnalytics {
  totalHabits: number;
  activeHabits: number;
  completedToday: number;
  scheduledToday: number;
  todayCompletionPercent: number;
  weeklyConsistency: number;
  monthlyConsistency: number;
  bestHabits: { habitId: string; name: string; percent: number }[];
  needsAttention: { habitId: string; name: string; percent: number }[];
  /** Last 7 days scheduled/completed counts. */
  lastSevenDays: {
    dateKey: string;
    label: string;
    scheduled: number;
    completed: number;
  }[];
}

export interface GoalReminderMoment {
  key: string;
  kind: "goal" | "habit";
  targetId: string;
  title: string;
  at: number;
  dateKey: string;
  timeLabel: string;
  subtitle: string;
}