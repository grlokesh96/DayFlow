import { STORAGE_KEYS } from "../storage";
import type {
  NotificationPreferences,
  OverdueReminderPolicy,
  ReminderSoundId,
  RescheduledReminderPolicy,
} from "../../types/reminders";

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  remindersEnabled: true,
  inAppReminders: true,
  browserNotifications: false,
  soundEnabled: false,
  soundId: "chime",
  volume: 0.6,
  defaultReminderOffset: 10,
  quietHours: { enabled: false, start: "22:00", end: "07:00" },
  overdueReminders: "off",
  rescheduledReminders: "recalculate",
};

const VALID_SOUNDS: ReminderSoundId[] = ["chime", "bell", "pulse"];
const VALID_OVERDUE: OverdueReminderPolicy[] = ["off", "once", "daily"];
const VALID_RESCHEDULE: RescheduledReminderPolicy[] = [
  "recalculate",
  "at-time-only",
];

function time(value: unknown, fallback: string): string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
    ? value
    : fallback;
}

function number(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

export function sanitizeNotificationPreferences(
  raw: unknown,
): NotificationPreferences {
  const source =
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {};
  const defaults = DEFAULT_NOTIFICATION_PREFERENCES;
  const quiet =
    typeof source.quietHours === "object" && source.quietHours !== null
      ? (source.quietHours as Record<string, unknown>)
      : {};

  return {
    remindersEnabled:
      typeof source.remindersEnabled === "boolean"
        ? source.remindersEnabled
        : defaults.remindersEnabled,
    inAppReminders:
      typeof source.inAppReminders === "boolean"
        ? source.inAppReminders
        : defaults.inAppReminders,
    browserNotifications:
      typeof source.browserNotifications === "boolean"
        ? source.browserNotifications
        : defaults.browserNotifications,
    soundEnabled:
      typeof source.soundEnabled === "boolean"
        ? source.soundEnabled
        : defaults.soundEnabled,
    soundId: VALID_SOUNDS.includes(source.soundId as ReminderSoundId)
      ? (source.soundId as ReminderSoundId)
      : defaults.soundId,
    volume: number(source.volume, defaults.volume, 0, 1),
    defaultReminderOffset: number(
      source.defaultReminderOffset,
      defaults.defaultReminderOffset,
      0,
      24 * 60,
    ),
    quietHours: {
      enabled:
        typeof quiet.enabled === "boolean"
          ? quiet.enabled
          : defaults.quietHours.enabled,
      start: time(quiet.start, defaults.quietHours.start),
      end: time(quiet.end, defaults.quietHours.end),
    },
    overdueReminders: VALID_OVERDUE.includes(
      source.overdueReminders as OverdueReminderPolicy,
    )
      ? (source.overdueReminders as OverdueReminderPolicy)
      : defaults.overdueReminders,
    rescheduledReminders: VALID_RESCHEDULE.includes(
      source.rescheduledReminders as RescheduledReminderPolicy,
    )
      ? (source.rescheduledReminders as RescheduledReminderPolicy)
      : defaults.rescheduledReminders,
  };
}

export function loadNotificationPreferences(): NotificationPreferences {
  if (typeof window === "undefined") {
    return DEFAULT_NOTIFICATION_PREFERENCES;
  }
  try {
    const raw = window.localStorage.getItem(
      STORAGE_KEYS.notificationPreferences,
    );
    return sanitizeNotificationPreferences(raw ? JSON.parse(raw) : null);
  } catch {
    return DEFAULT_NOTIFICATION_PREFERENCES;
  }
}

export const REMINDER_OFFSET_OPTIONS: {
  value: number;
  label: string;
}[] = [
  { value: 0, label: "At scheduled time" },
  { value: 5, label: "5 minutes before" },
  { value: 10, label: "10 minutes before" },
  { value: 15, label: "15 minutes before" },
  { value: 30, label: "30 minutes before" },
  { value: 60, label: "1 hour before" },
];

export function reminderOffsetLabel(offset: number): string {
  const preset = REMINDER_OFFSET_OPTIONS.find(
    (option) => option.value === offset,
  );
  if (preset) return preset.label;
  if (offset < 60) return `${offset} minutes before`;
  const hours = Math.floor(offset / 60);
  const minutes = offset % 60;
  return `${hours}h${minutes ? ` ${minutes}m` : ""} before`;
}