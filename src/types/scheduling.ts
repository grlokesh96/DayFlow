import type { CalendarEvent } from "./calendar";
import type {
  DaySectionId,
  DayTask,
  ScheduleChangeSource,
  TaskCarryoverInfo,
  TaskPriority,
  TaskScheduleMarker,
  TaskSchedulingType,
} from "./task";

export interface ScheduleTaskChange {
  taskId: string;
  title: string;
  fromDate: string;
  fromStart: string;
  fromEnd: string;
  toDate: string;
  toStart: string;
  toEnd: string;
  reason: string;
}

/** Restorable subset of a task — never a second task record. */
export interface TaskScheduleState {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  estimatedMinutes: number | null;
  status: DayTask["status"];
  completedAt: string | null;
  carryover: TaskCarryoverInfo | null;
  lastScheduleChange: TaskScheduleMarker | null;
}

export interface ScheduleChangeBatch {
  id: string;
  source: ScheduleChangeSource;
  reason: string;
  changedAt: string;
  dateKey: string;
  changes: ScheduleTaskChange[];
  /** Affected task states immediately before the change was applied. */
  snapshot: TaskScheduleState[];
  /** Set when this batch has later been restored. */
  restoredAt?: string | null;
}

export interface TaskMoveRequest {
  taskId: string;
  /** Destination local date key. */
  dateKey: string;
  /** Destination 24-hour start. Duration is preserved unless endTime is set. */
  startTime: string;
  endTime?: string;
  source: Extract<
    ScheduleChangeSource,
    "manual-drag" | "manual-reschedule" | "restore"
  >;
  reason?: string;
  /** Explicit user action: fixed commitments may be moved manually, never reflowed. */
  confirmedFixedMove?: boolean;
}

export interface TaskMoveProposal {
  taskId: string;
  source: TaskMoveRequest["source"];
  sourceDateKey: string;
  targetDateKey: string;
  originalTasks: DayTask[];
  proposedTasks: DayTask[];
  changes: ScheduleTaskChange[];
  affectedTaskIds: string[];
  unscheduled: UnscheduledTaskPlan[];
  conflicts: SchedulingConflict[];
  canApply: boolean;
  summary: string;
}

export interface DelayRequest {
  dateKey: string;
  delayMinutes: number;
  /** Current-time anchor, or the start of a selected activity. */
  anchorTaskId?: string | null;
  nowMinutes?: number | null;
}

export interface DelayAdjustmentResult {
  dateKey: string;
  delayMinutes: number;
  anchorTaskId: string | null;
  anchorMinutes: number;
  originalTasks: DayTask[];
  proposedTasks: DayTask[];
  affected: ScheduleTaskChange[];
  unchanged: DayTask[];
  unscheduled: UnscheduledTaskPlan[];
  conflicts: SchedulingConflict[];
  blocks: ScheduleBlock[];
  freeSlots: TimeInterval[];
  summary: string;
}

export interface CarryoverPreviewItem {
  taskId: string;
  title: string;
  sourceDate: string;
  targetDate: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  priority: TaskPriority;
  deadline: string | null;
  /** True when moving would miss the deadline (the deadline is never changed). */
  deadlineWarning: string | null;
  /** False when no valid slot exists on the target date. */
  canCarry: boolean;
  reason: string;
}

export interface CarryoverPreview {
  sourceDate: string;
  targetDate: string;
  items: CarryoverPreviewItem[];
  proposedTasks: DayTask[];
  canApply: boolean;
}

export interface CarryoverOptions {
  taskIds: string[];
  sourceDate: string;
  targetDate: string;
  reason: string;
  /** Permit carrying past a deadline; the deadline itself is never changed. */
  acknowledgeDeadline?: boolean;
}

/** A wall-clock interval in minutes from local midnight: [start, end). */
export interface TimeInterval {
  start: number;
  end: number;
}

export type SchedulingPeriodId = "morning" | "afternoon" | "evening";

export interface SchedulingPeriod {
  enabled: boolean;
  start: string;
  end: string;
}

export interface LunchPreference {
  enabled: boolean;
  start: string;
  end: string;
}

/**
 * User-controlled constraints for the offline scheduling engine.
 * Every value is local-only and persisted through the storage utility.
 */
export interface SchedulingPreferences {
  /** Daily availability window. */
  dayStart: string;
  dayEnd: string;
  /** Soft preference used to score slots; availability is still the hard limit. */
  preferredWorkStart: string;
  preferredWorkEnd: string;
  /** 0 = Sunday … 6 = Saturday. */
  workingDays: number[];
  periods: Record<SchedulingPeriodId, SchedulingPeriod>;
  lunch: LunchPreference;
  /** Fallback duration for flexible activities that have no duration yet. */
  preferredTaskDuration: number;
  /** Gaps shorter than this are treated as unusable slivers. */
  minFreeGap: number;
  /** Minimum uninterrupted block the user is willing to work in. */
  minimumUninterruptedDuration: number;
  autoBreaks: boolean;
  breakDuration: number;
  longBreakDuration: number;
  /** Focused minutes after which a long break is preferred. */
  longBreakAfter: number;
  /** Breathing room inserted between automatically placed activities. */
  bufferMinutes: number;
  /** Periods that suit deep/focus work. */
  focusPeriods: SchedulingPeriodId[];
  maxConsecutiveWork: number;
  maxDailyWorkload: number;
  highPriorityFirst: boolean;
  deadlineSensitive: boolean;
  /** A deadline within this many days receives an urgency boost. */
  deadlineWarningDays: number;
  /** Explicit escape hatch: schedule outside configured availability. */
  allowOutsideAvailability: boolean;
  defaultSchedulingType: TaskSchedulingType;
  /** Drag-and-drop snap increment (Phase 5). */
  snapInterval: 15 | 30;
}

export interface SchedulingInput {
  /** Local `yyyy-mm-dd` day being planned. */
  dateKey: string;
  /** All known tasks; the engine filters to `dateKey` itself. */
  tasks: DayTask[];
  preferences: SchedulingPreferences;
  /** Minutes from local midnight. Used to avoid planning in the past today. */
  nowMinutes?: number | null;
  /** Ids of not-yet-persisted tasks parsed from the Plan My Day quick entry. */
  draftTaskIds?: string[];
  /** Fixed calendar appointments that must be respected during planning. */
  calendarEvents?: CalendarEvent[];
}

export type ScheduleBlockKind =
  | "fixed-task"
  | "flexible-task"
  | "break"
  | "lunch"
  | "free";

export interface ScheduleBlock {
  id: string;
  kind: ScheduleBlockKind;
  title: string;
  start: number;
  end: number;
  startTime: string;
  endTime: string;
  taskId?: string;
  category?: string;
  priority?: TaskPriority;
  schedulingType?: TaskSchedulingType;
  isDraft?: boolean;
  /** Human-readable explanation of why the block is here. */
  reason: string;
}

export interface ScheduledTaskPlan {
  taskId: string;
  title: string;
  start: number;
  end: number;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  category: string;
  priority: TaskPriority;
  schedulingType: TaskSchedulingType;
  isDraft: boolean;
  changed: boolean;
  reason: string;
  preferredTime: DaySectionId | null;
}

export type UnscheduledReason =
  | "past-deadline"
  | "deadline-capacity"
  | "no-availability"
  | "insufficient-gap"
  | "non-working-day"
  | "invalid-duration"
  | "daily-workload"
  | "outside-availability";

export interface UnscheduledTaskPlan {
  taskId: string;
  title: string;
  requiredMinutes: number;
  priority: TaskPriority;
  deadline: string | null;
  schedulingType: TaskSchedulingType;
  isDraft: boolean;
  reasonCode: UnscheduledReason;
  /** Plain-language explanation shown to the user. */
  reason: string;
  /** A concrete next step; the engine never performs it automatically. */
  suggestion: string;
  /** Next configured working day, when one can be suggested. */
  suggestedDate: string | null;
}

export type SchedulingConflictType =
  | "fixed-overlap"
  | "outside-availability"
  | "lunch-overlap"
  | "deadline-passed"
  | "deadline-conflict"
  | "insufficient-capacity"
  | "task-too-long"
  | "non-working-day"
  | "invalid-task"
  | "max-workload";

export interface SchedulingConflict {
  id: string;
  type: SchedulingConflictType;
  severity: "error" | "warning";
  title: string;
  message: string;
  suggestion?: string;
  taskIds: string[];
}

export interface ScheduleStats {
  totalTasksConsidered: number;
  scheduledTaskCount: number;
  unscheduledTaskCount: number;
  fixedTaskCount: number;
  flexibleTaskCount: number;
  totalAllocatedMinutes: number;
  availableMinutes: number;
  remainingFreeMinutes: number;
  fixedMinutes: number;
  flexibleMinutes: number;
  breakMinutes: number;
  conflictCount: number;
  utilizationPercent: number;
}

export interface AvailabilitySnapshot {
  dateKey: string;
  /** Usable windows after daily hours, periods, lunch and (for today) now. */
  windows: TimeInterval[];
  /** Windows minus all non-cancelled existing activities. */
  freeSlots: TimeInterval[];
  committed: TimeInterval[];
  lunch: TimeInterval | null;
  totalAvailableMinutes: number;
  totalFreeMinutes: number;
  isWorkingDay: boolean;
}

export interface SchedulingResult {
  dateKey: string;
  blocks: ScheduleBlock[];
  scheduled: ScheduledTaskPlan[];
  unscheduled: UnscheduledTaskPlan[];
  conflicts: SchedulingConflict[];
  /** Free time remaining after the proposed schedule. */
  freeSlots: TimeInterval[];
  availability: AvailabilitySnapshot;
  stats: ScheduleStats;
  warnings: string[];
}
export type { ScheduleChangeSource } from "./task";
