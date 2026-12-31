import type { TaskReminder } from "./task";

export type ReminderSoundId = "chime" | "bell" | "pulse";

export type OverdueReminderPolicy = "off" | "once" | "daily";

/** What happens to earlier reminders after a task's schedule changes. */
export type RescheduledReminderPolicy = "recalculate" | "at-time-only";

export interface QuietHours {
  enabled: boolean;
  /** Local 24-hour times. The window may cross midnight. */
  start: string;
  end: string;
}

export interface NotificationPreferences {
  remindersEnabled: boolean;
  inAppReminders: boolean;
  browserNotifications: boolean;
  soundEnabled: boolean;
  soundId: ReminderSoundId;
  /** 0–1. */
  volume: number;
  defaultReminderOffset: number;
  quietHours: QuietHours;
  overdueReminders: OverdueReminderPolicy;
  rescheduledReminders: RescheduledReminderPolicy;
}

export interface ReminderMoment {
  /** Stable deduplication key for this task, reminder and scheduled time. */
  key: string;
  /** Source of the reminder. Defaults to "task". */
  kind?: "task" | "event" | "goal" | "habit" | "health" | "money" | "family" | "books" | "journal";
  taskId: string;
  taskTitle: string;
  reminderId: string;
  /** Local timestamp (ms) at which the reminder should be delivered. */
  at: number;
  offsetMinutes: number;
  customTime: string | null;
  taskDate: string;
  taskStartTime: string;
  taskEndTime: string;
  priority: import("./task").TaskPriority;
  category: string;
  isOverdue: boolean;
}

export interface DeliveredReminder {
  key: string;
  deliveredAt: string;
  /** A user dismissal hides the in-app card until it is naturally cleared. */
  dismissed?: boolean;
}

export interface ActiveInAppReminder extends ReminderMoment {
  deliveredAt: string;
  browserShown: boolean;
}

export interface ReminderDeliveryResult {
  due: ReminderMoment[];
  upcoming: ReminderMoment[];
}

export interface TaskReminderDraft {
  reminders: TaskReminder[];
  remindersUpdatedAt: string | null;
}