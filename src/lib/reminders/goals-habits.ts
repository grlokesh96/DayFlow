import type {
  Goal,
  Habit,
  HabitEntry,
} from "../../types/goals";
import type { TaskReminder } from "../../types/task";
import type {
  NotificationPreferences,
  ReminderMoment,
} from "../../types/reminders";
import { addDaysToKey } from "../task-utils";
import { isHabitScheduledOn } from "../habits/schedule";
import { isInQuietHours } from "./engine";

const DEFAULT_TIME = "09:00";
const HORIZON_DAYS = 8;

function atFor(
  dateKey: string,
  time: string,
  reminder: TaskReminder,
): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const base = new Date(
    year ?? 2000,
    (month ?? 1) - 1,
    day ?? 1,
    hour ?? 9,
    minute ?? 0,
    0,
    0,
  );
  if (reminder.customTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(reminder.customTime)) {
    const [customHour, customMinute] = reminder.customTime.split(":").map(Number);
    return new Date(
      year ?? 2000,
      (month ?? 1) - 1,
      day ?? 1,
      customHour ?? 0,
      customMinute ?? 0,
      0,
      0,
    ).getTime();
  }
  return base.getTime() - Math.max(0, reminder.offsetMinutes) * 60_000;
}

function goalReminderMoments(
  goals: Goal[],
  horizonStart: string,
  horizonEnd: string,
): ReminderMoment[] {
  const moments: ReminderMoment[] = [];
  const seen = new Set<string>();

  const push = (
    key: string,
    kind: "goal" | "habit",
    targetId: string,
    title: string,
    at: number,
    dateKey: string,
    timeLabel: string,
  ) => {
    if (seen.has(key)) return;
    seen.add(key);
    moments.push({
      key,
      kind,
      taskId: targetId,
      taskTitle: title,
      reminderId: key,
      at,
      offsetMinutes: 0,
      customTime: null,
      taskDate: dateKey,
      taskStartTime: timeLabel,
      taskEndTime: timeLabel,
      priority: "medium",
      category: "goal",
      isOverdue: false,
    });
  };

  for (const goal of goals) {
    if (
      goal.status === "completed" ||
      goal.status === "cancelled" ||
      goal.status === "paused"
    ) {
      continue;
    }
    if (goal.targetDate && goal.targetDate >= horizonStart && goal.targetDate <= horizonEnd) {
      for (const reminder of goal.reminders ?? []) {
        if (!reminder.enabled) continue;
        const at = atFor(goal.targetDate, DEFAULT_TIME, reminder);
        push(
          `goal|${goal.id}|${goal.targetDate}|${at}`,
          "goal",
          goal.id,
          `Goal deadline: ${goal.title}`,
          at,
          goal.targetDate,
          DEFAULT_TIME,
        );
      }
    }
    for (const milestone of goal.milestones) {
      if (
        milestone.status === "completed" ||
        !milestone.targetDate ||
        milestone.targetDate < horizonStart ||
        milestone.targetDate > horizonEnd
      ) {
        continue;
      }
      for (const reminder of milestone.reminders ?? []) {
        if (!reminder.enabled) continue;
        const at = atFor(milestone.targetDate, DEFAULT_TIME, reminder);
        push(
          `milestone|${milestone.id}|${milestone.targetDate}|${at}`,
          "goal",
          goal.id,
          `Milestone: ${milestone.title}`,
          at,
          milestone.targetDate,
          DEFAULT_TIME,
        );
      }
    }
  }
  return moments;
}

function habitReminderMoments(
  habits: Habit[],
  entries: HabitEntry[],
  todayKey: string,
): ReminderMoment[] {
  const moments: ReminderMoment[] = [];
  const seen = new Set<string>();
  const end = addDaysToKey(todayKey, HORIZON_DAYS - 1);

  for (const habit of habits) {
    if (habit.status !== "active") continue;
    for (let offset = 0; offset < HORIZON_DAYS; offset += 1) {
      const dateKey = addDaysToKey(todayKey, offset);
      if (dateKey > end) break;
      if (!isHabitScheduledOn(habit, dateKey)) continue;
      const entry = entries.find(
        (item) => item.habitId === habit.id && item.date === dateKey,
      );
      if (entry?.completed || entry?.skipped) continue;
      const time =
        habit.preferredTime ?? habit.schedule?.startTime ?? DEFAULT_TIME;
      for (const reminder of habit.reminders ?? []) {
        if (!reminder.enabled) continue;
        const at = atFor(dateKey, time, reminder);
        const key = `habit|${habit.id}|${dateKey}|${at}`;
        if (seen.has(key)) continue;
        seen.add(key);
        moments.push({
          key,
          kind: "habit",
          taskId: habit.id,
          taskTitle: habit.name,
          reminderId: key,
          at,
          offsetMinutes: reminder.offsetMinutes,
          customTime: reminder.customTime ?? null,
          taskDate: dateKey,
          taskStartTime: time,
          taskEndTime: time,
          priority: "medium",
          category: habit.category,
          isOverdue: false,
        });
      }
    }
  }
  return moments;
}

export function computeGoalHabitReminderMoments(
  goals: Goal[],
  habits: Habit[],
  entries: HabitEntry[],
  todayKey: string,
): ReminderMoment[] {
  const horizonEnd = addDaysToKey(todayKey, HORIZON_DAYS - 1);
  return [
    ...goalReminderMoments(goals, todayKey, horizonEnd),
    ...habitReminderMoments(habits, entries, todayKey),
  ];
}

export function collectDueGoalHabitReminders(
  goals: Goal[],
  habits: Habit[],
  entries: HabitEntry[],
  now: Date,
  preferences: NotificationPreferences,
  deliveredKeys: ReadonlySet<string>,
  todayKey: string,
  graceMs = 2 * 60 * 1000,
): ReminderMoment[] {
  if (!preferences.remindersEnabled) return [];
  const nowMs = now.getTime();
  return computeGoalHabitReminderMoments(
    goals,
    habits,
    entries,
    todayKey,
  ).filter(
    (moment) =>
      !deliveredKeys.has(moment.key) &&
      moment.at <= nowMs &&
      nowMs - moment.at <= graceMs &&
      !isInQuietHours(new Date(moment.at), preferences),
  );
}

export function getUpcomingGoalHabitReminders(
  goals: Goal[],
  habits: Habit[],
  entries: HabitEntry[],
  now: Date,
  preferences: NotificationPreferences,
  todayKey: string,
  limit = 5,
  horizonHours = 72,
): ReminderMoment[] {
  if (!preferences.remindersEnabled) return [];
  const nowMs = now.getTime();
  const horizon = nowMs + horizonHours * 60 * 60 * 1000;
  return computeGoalHabitReminderMoments(
    goals,
    habits,
    entries,
    todayKey,
  )
    .filter((moment) => moment.at >= nowMs && moment.at <= horizon)
    .sort((a, b) => a.at - b.at || a.taskTitle.localeCompare(b.taskTitle))
    .slice(0, limit);
}