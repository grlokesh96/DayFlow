import { expandEvents as expandCalendarEvents } from "../calendar/recurrence";
import type { DayTask, TaskReminder } from "../../types/task";
import type {
  NotificationPreferences,
  ReminderMoment,
} from "../../types/reminders";

const DEFAULT_GRACE_MS = 2 * 60 * 1000;

function parseDateKey(dateKey: string): [number, number, number] {
  const [year, month, day] = dateKey.split("-").map(Number);
  return [year ?? 2000, (month ?? 1) - 1, day ?? 1];
}

export function taskStartDate(task: DayTask): Date {
  const [year, month, day] = parseDateKey(task.date);
  const [hours, minutes] = task.startTime.split(":").map(Number);
  return new Date(year, month, day, hours ?? 0, minutes ?? 0, 0, 0);
}

export function taskEndDate(task: DayTask): Date {
  const [year, month, day] = parseDateKey(task.date);
  const [hours, minutes] = task.endTime.split(":").map(Number);
  return new Date(year, month, day, hours ?? 0, minutes ?? 0, 0, 0);
}

function customDate(task: DayTask, customTime: string): Date | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(customTime)) return null;
  const [year, month, day] = parseDateKey(task.date);
  const [hours, minutes] = customTime.split(":").map(Number);
  return new Date(year, month, day, hours ?? 0, minutes ?? 0, 0, 0);
}

export function reminderDate(
  task: DayTask,
  reminder: TaskReminder,
): Date {
  if (reminder.customTime) {
    const custom = customDate(task, reminder.customTime);
    if (custom) return custom;
  }
  return new Date(
    taskStartDate(task).getTime() -
      Math.max(0, reminder.offsetMinutes) * 60_000,
  );
}

export function reminderKey(
  taskId: string,
  at: number,
  isOverdue: boolean,
  overdueDay?: string,
): string {
  if (isOverdue) {
    return `overdue|${taskId}|${overdueDay ?? "once"}`;
  }
  return `reminder|${taskId}|${at}`;
}

function taskHasEnabledReminder(task: DayTask): boolean {
  return (task.reminders ?? []).some((reminder) => reminder.enabled);
}

function effectiveReminders(
  task: DayTask,
  preferences: NotificationPreferences,
): TaskReminder[] {
  const reminders = (task.reminders ?? []).filter(
    (reminder) => reminder.enabled,
  );
  if (
    preferences.rescheduledReminders === "at-time-only" &&
    task.lastScheduleChange &&
    task.remindersUpdatedAt &&
    new Date(task.lastScheduleChange.at).getTime() >
      new Date(task.remindersUpdatedAt).getTime()
  ) {
    return reminders.map((reminder) => ({
      ...reminder,
      offsetMinutes: 0,
      customTime: null,
    }));
  }
  return reminders;
}

export function isInQuietHours(
  date: Date,
  preferences: NotificationPreferences,
): boolean {
  if (!preferences.quietHours.enabled) return false;
  const [startHour, startMinute] = preferences.quietHours.start
    .split(":")
    .map(Number);
  const [endHour, endMinute] = preferences.quietHours.end
    .split(":")
    .map(Number);
  const current = date.getHours() * 60 + date.getMinutes();
  const start = (startHour ?? 0) * 60 + (startMinute ?? 0);
  const end = (endHour ?? 0) * 60 + (endMinute ?? 0);
  if (start === end) return false;
  if (start < end) return current >= start && current < end;
  return current >= start || current < end;
}

export function computeTaskReminderMoments(
  task: DayTask,
  preferences: NotificationPreferences,
): ReminderMoment[] {
  if (
    task.status === "completed" ||
    task.status === "cancelled" ||
    !taskHasEnabledReminder(task)
  ) {
    return [];
  }

  const reminders = effectiveReminders(task, preferences);
  const moments = new Map<string, ReminderMoment>();
  for (const reminder of reminders) {
    const atDate = reminderDate(task, reminder);
    const at = atDate.getTime();
    const key = reminderKey(task.id, at, false);
    if (moments.has(key)) continue;
    moments.set(key, {
      key,
      taskId: task.id,
      taskTitle: task.title,
      reminderId: reminder.id,
      at,
      offsetMinutes:
        reminder.offsetMinutes === 0 && !reminder.customTime
          ? 0
          : reminder.customTime
            ? -1
            : reminder.offsetMinutes,
      customTime: reminder.customTime ?? null,
      taskDate: task.date,
      taskStartTime: task.startTime,
      taskEndTime: task.endTime,
      priority: task.priority,
      category: task.category,
      isOverdue: false,
    });
  }
  return [...moments.values()];
}

function overdueMoment(
  task: DayTask,
  key: string,
): ReminderMoment {
  return {
    key,
    taskId: task.id,
    taskTitle: task.title,
    reminderId: "overdue",
    at: taskEndDate(task).getTime(),
    offsetMinutes: 0,
    customTime: null,
    taskDate: task.date,
    taskStartTime: task.startTime,
    taskEndTime: task.endTime,
    priority: task.priority,
    category: task.category,
    isOverdue: true,
  };
}

/**
 * Due reminders at `now`. Normal reminders only fire within a short grace
 * window, so old expired tasks do not surprise the user after a refresh.
 * Overdue reminders require an explicit setting and are only considered for
 * tasks that already have reminder configuration.
 */
export function collectDueReminders(
  tasks: DayTask[],
  now: Date,
  preferences: NotificationPreferences,
  deliveredKeys: ReadonlySet<string>,
  graceMs: number = DEFAULT_GRACE_MS,
): ReminderMoment[] {
  if (!preferences.remindersEnabled) return [];
  const nowMs = now.getTime();
  const due: ReminderMoment[] = [];
  const seen = new Set<string>();
  const tasksWithStandardDue = new Set<string>();

  for (const task of tasks) {
    if (task.status === "completed" || task.status === "cancelled") continue;
    if (!taskHasEnabledReminder(task)) continue;

    const moments = computeTaskReminderMoments(task, preferences);
    for (const moment of moments) {
      if (seen.has(moment.key) || deliveredKeys.has(moment.key)) continue;
      if (isInQuietHours(new Date(moment.at), preferences)) continue;
      if (moment.at <= nowMs && nowMs - moment.at <= graceMs) {
        seen.add(moment.key);
        tasksWithStandardDue.add(task.id);
        due.push(moment);
      }
    }

    if (preferences.overdueReminders === "off") continue;
    if (tasksWithStandardDue.has(task.id)) continue;
    const end = taskEndDate(task);
    if (nowMs < end.getTime()) continue;
    if (isInQuietHours(now, preferences)) continue;
    if (preferences.overdueReminders === "once") {
      const key = reminderKey(task.id, 0, true, task.date);
      if (!deliveredKeys.has(key) && !seen.has(key)) {
        seen.add(key);
        due.push(overdueMoment(task, key));
      }
    } else {
      const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const key = reminderKey(task.id, 0, true, day);
      if (!deliveredKeys.has(key) && !seen.has(key)) {
        seen.add(key);
        due.push(overdueMoment(task, key));
      }
    }
  }

  return due.sort((a, b) => a.at - b.at || a.taskId.localeCompare(b.taskId));
}

export function getUpcomingReminders(
  tasks: DayTask[],
  now: Date,
  preferences: NotificationPreferences,
  limit = 5,
  horizonHours = 48,
): ReminderMoment[] {
  if (!preferences.remindersEnabled) return [];
  const nowMs = now.getTime();
  const horizon = nowMs + horizonHours * 60 * 60 * 1000;
  const moments = new Map<string, ReminderMoment>();
  for (const task of tasks) {
    if (task.status === "completed" || task.status === "cancelled") continue;
    for (const moment of computeTaskReminderMoments(task, preferences)) {
      if (moment.at >= nowMs && moment.at <= horizon) {
        moments.set(moment.key, moment);
      }
    }
  }
  return [...moments.values()]
    .sort((a, b) => a.at - b.at || a.taskTitle.localeCompare(b.taskTitle))
    .slice(0, limit);
}

export function reminderTimeLabel(moment: ReminderMoment): string {
  const date = new Date(moment.at);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const hours = date.getHours();
  const suffix = hours < 12 ? "AM" : "PM";
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  const clock = `${h12}:${String(date.getMinutes()).padStart(2, "0")} ${suffix}`;
  return sameDay ? clock : `${moment.taskDate} · ${clock}`;
}

export function activeReminderCount(task: DayTask): number {
  return (task.reminders ?? []).filter((reminder) => reminder.enabled).length;
}

export function to24Hour(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export { DEFAULT_GRACE_MS };
/**
 * Calendar-event reminder moments. These use the same preference model as
 * task reminders but keep events and tasks as separate data.
 */
export function computeEventReminderMoments(
  events: import("../../types/calendar").CalendarEvent[],
  preferences: NotificationPreferences,
): ReminderMoment[] {
  if (!preferences.remindersEnabled) return [];
  const moments: ReminderMoment[] = [];
  const seen = new Set<string>();
  const now = new Date();
  const horizonStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const horizonEndDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 8,
    12,
  );
  const horizonEnd = `${horizonEndDate.getFullYear()}-${String(horizonEndDate.getMonth() + 1).padStart(2, "0")}-${String(horizonEndDate.getDate()).padStart(2, "0")}`;
  const occurrences = expandCalendarEvents(events, horizonStart, horizonEnd);
  for (const event of occurrences) {
    const reminders = event.reminders ?? [];
    for (const reminder of reminders) {
      if (!reminder.enabled) continue;
      const [year, month, day] = event.startDate.split("-").map(Number);
      const [hour, minute] = event.startTime.split(":").map(Number);
      const start = new Date(
        year ?? 2000,
        (month ?? 1) - 1,
        day ?? 1,
        hour ?? 0,
        minute ?? 0,
        0,
        0,
      );
      let atDate: Date;
      if (reminder.customTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(reminder.customTime)) {
        const [customHour, customMinute] = reminder.customTime.split(":").map(Number);
        atDate = new Date(year ?? 2000, (month ?? 1) - 1, day ?? 1, customHour ?? 0, customMinute ?? 0, 0, 0);
      } else {
        atDate = new Date(
          start.getTime() - Math.max(0, reminder.offsetMinutes) * 60_000,
        );
      }
      if (event.allDay) {
        atDate = new Date(
          year ?? 2000,
          (month ?? 1) - 1,
          day ?? 1,
          9,
          0,
          0,
          0,
        );
        if (reminder.offsetMinutes > 0) {
          atDate = new Date(
            atDate.getTime() - Math.max(0, reminder.offsetMinutes - 540) * 60_000,
          );
        }
      }
      const key = `event|${event.eventId}|${event.occurrenceDate}|${atDate.getTime()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      moments.push({
        key,
        kind: "event",
        taskId: event.eventId,
        taskTitle: event.title,
        reminderId: reminder.id,
        at: atDate.getTime(),
        offsetMinutes: reminder.offsetMinutes,
        customTime: reminder.customTime ?? null,
        taskDate: event.startDate,
        taskStartTime: event.allDay ? "00:00" : event.startTime,
        taskEndTime: event.allDay ? "23:59" : event.endTime,
        priority: "medium",
        category: event.category,
        isOverdue: false,
      });
    }
  }
  return moments;
}


export function collectDueEventReminders(
  events: import("../../types/calendar").CalendarEvent[],
  now: Date,
  preferences: NotificationPreferences,
  deliveredKeys: ReadonlySet<string>,
  graceMs: number = DEFAULT_GRACE_MS,
): ReminderMoment[] {
  if (!preferences.remindersEnabled) return [];
  const nowMs = now.getTime();
  const due: ReminderMoment[] = [];
  for (const moment of computeEventReminderMoments(events, preferences)) {
    if (deliveredKeys.has(moment.key)) continue;
    if (isInQuietHours(new Date(moment.at), preferences)) continue;
    if (moment.at <= nowMs && nowMs - moment.at <= graceMs) {
      due.push(moment);
    }
  }
  return due;
}

export function getUpcomingEventReminders(
  events: import("../../types/calendar").CalendarEvent[],
  now: Date,
  preferences: NotificationPreferences,
  limit = 5,
  horizonHours = 72,
): ReminderMoment[] {
  if (!preferences.remindersEnabled) return [];
  const nowMs = now.getTime();
  const horizon = nowMs + horizonHours * 60 * 60 * 1000;
  return computeEventReminderMoments(events, preferences)
    .filter((moment) => moment.at >= nowMs && moment.at <= horizon)
    .sort((a, b) => a.at - b.at || a.taskTitle.localeCompare(b.taskTitle))
    .slice(0, limit);
}
