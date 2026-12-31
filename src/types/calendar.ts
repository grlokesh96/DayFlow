export type CalendarView = "day" | "week" | "month";

export type CalendarRecurrenceFrequency =
  | "daily"
  | "weekly"
  | "monthly"
  | "yearly";

/** 0 = Sunday … 6 = Saturday. */
export type CalendarWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface CalendarRecurrenceRule {
  frequency: CalendarRecurrenceFrequency;
  /** Every N days/weeks/months/years. */
  interval: number;
  /** Local yyyy-mm-dd; defaults to the event start date. */
  startsOn?: string | null;
  /** Inclusive local yyyy-mm-dd end date. */
  until?: string | null;
  /** Stop after N generated occurrences (including the first). */
  count?: number | null;
  /** Weekly recurrence: selected weekdays. Empty = weekday of startsOn. */
  byWeekday?: CalendarWeekday[];
  /** Monthly recurrence: day-of-month (1–31); defaults to startsOn's day. */
  byMonthDay?: number | null;
  /** Monthly/yearly: "first Monday", "last Friday" style rules. */
  bySetPosition?: number | null;
  bySetWeekday?: CalendarWeekday | null;
  /** Yearly recurrence month (0–11); defaults to startsOn's month. */
  byMonth?: number | null;
}

export type CalendarEventColor =
  | "accent"
  | "sky"
  | "butter"
  | "lilac"
  | "clay"
  | "rose"
  | "neutral";

export interface CalendarEventReminder {
  id: string;
  enabled: boolean;
  offsetMinutes: number;
  customTime?: string | null;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  category: string;
  /** Local yyyy-mm-dd. */
  startDate: string;
  /** Local HH:mm. For all-day events this is "00:00". */
  startTime: string;
  endDate: string;
  endTime: string;
  location: string;
  color: CalendarEventColor;
  allDay: boolean;
  recurrence: CalendarRecurrenceRule | null;
  /** Occurrence dates (yyyy-mm-dd) removed from a series. */
  exceptions: string[];
  /** Per-occurrence edits, keyed by original occurrence date. */
  overrides: Record<string, CalendarOccurrenceOverride>;
  reminders: CalendarEventReminder[];
  notes: string;
  /** UID from an imported iCalendar file, used for duplicate prevention. */
  icalUid?: string | null;
  /** RECURRENCE-ID for a detached imported occurrence. */
  recurrenceId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type NewCalendarEventInput = Omit<
  CalendarEvent,
  "id" | "createdAt" | "updatedAt" | "exceptions" | "overrides"
> & {
  exceptions?: string[];
  overrides?: Record<string, CalendarOccurrenceOverride>;
};

export interface CalendarOccurrenceOverride {
  title?: string;
  description?: string;
  category?: string;
  startDate?: string;
  startTime?: string;
  endDate?: string;
  endTime?: string;
  location?: string;
  color?: CalendarEventColor;
  allDay?: boolean;
  reminders?: CalendarEventReminder[];
  notes?: string;
}

/** A concrete occurrence produced from an event/series for a date range. */
export interface CalendarOccurrence {
  id: string;
  eventId: string;
  /** Original occurrence date before any override. */
  occurrenceDate: string;
  title: string;
  description: string;
  category: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  location: string;
  color: CalendarEventColor;
  allDay: boolean;
  isRecurring: boolean;
  isDetached: boolean;
  notes: string;
  reminders: CalendarEventReminder[];
}

export interface CalendarCategoryDefinition {
  id: string;
  label: string;
  color: CalendarEventColor;
  custom: boolean;
}

export interface CalendarDaySummary {
  dateKey: string;
  eventCount: number;
  taskCount: number;
  completedTaskCount: number;
  pendingTaskCount: number;
  overdueTaskCount: number;
  deadlineCount: number;
  hasRecurringEvents: boolean;
}

export type CalendarConflictType =
  | "task-event-overlap"
  | "event-event-overlap"
  | "fixed-appointment-conflict"
  | "outside-availability"
  | "invalid-event";

export interface CalendarConflict {
  id: string;
  type: CalendarConflictType;
  severity: "error" | "warning";
  title: string;
  message: string;
  suggestion?: string;
  timeRange: string;
  eventIds: string[];
  taskIds: string[];
  suggestedSlots: { date: string; start: string; end: string }[];
}

export interface CalendarEventInputForConflict {
  id: string;
  title: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  allDay: boolean;
  isFixed?: boolean;
}

export type MonthlyGoalStatus = "not-started" | "in-progress" | "completed";

export interface MonthlyGoal {
  id: string;
  /** yyyy-mm (local month). */
  month: string;
  title: string;
  description: string;
  category: string;
  targetDate: string | null;
  progress: number;
  status: MonthlyGoalStatus;
  /** Optional full Goal record in the Phase 8 goals module. */
  goalId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MonthlyReview {
  /** yyyy-mm — one review per month. */
  month: string;
  reflection: string;
  accomplishments: string;
  notes: string;
  updatedAt: string;
}

export interface MonthlySummary {
  month: string;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  completionPercent: number;
  eventCount: number;
  deadlineCount: number;
  focusMinutes: number;
  focusSessions: number;
}

export interface CalendarFilters {
  showTasks: boolean;
  showEvents: boolean;
  completedTasks: boolean;
  pendingTasks: boolean;
  overdueTasks: boolean;
  deadlines: boolean;
  recurringEvents: boolean;
  /** Empty means all categories. */
  categories: string[];
}

export interface CalendarUiState {
  view: CalendarView;
  /** Last selected local yyyy-mm-dd. */
  selectedDate: string;
  filters: CalendarFilters;
}

export interface IcsImportCandidate {
  /** Stable local candidate id. */
  id: string;
  uid: string | null;
  title: string;
  description: string;
  location: string;
  category: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  allDay: boolean;
  recurrence: CalendarRecurrenceRule | null;
  exceptions: string[];
  color: CalendarEventColor;
  notes: string;
  reminders: CalendarEventReminder[];
  /** True when an existing event shares UID or the same content/time. */
  duplicate: boolean;
  duplicateOfId: string | null;
  /** Warnings for partially invalid imported values. */
  warnings: string[];
  selected: boolean;
}

export interface IcsImportResult {
  candidates: IcsImportCandidate[];
  warnings: string[];
  fileName: string;
}

export interface IcsExportOptions {
  mode: "all" | "range" | "selected";
  startDate?: string;
  endDate?: string;
  eventIds?: string[];
}