import type { DayTask } from "../../types/task";
import type { CalendarEvent } from "../../types/calendar";
import type { SchedulingPreferences } from "../../types/scheduling";
import type { Habit } from "../../types/goals";
import { DEFAULT_CATEGORIES } from "../../config/tasks";
import { addTask } from "../../hooks/use-tasks";
import { calculateAvailability } from "../scheduling/availability";
import { timeToMinutes, minutesToTime } from "../task-utils";

export interface HabitSlot {
  start: string;
  end: string;
  durationMinutes: number;
}

export function habitActivityDuration(habit: Habit): number {
  if (habit.schedule) {
    return Math.max(
      5,
      timeToMinutes(habit.schedule.endTime) -
        timeToMinutes(habit.schedule.startTime),
    );
  }
  if (habit.trackingType === "duration") {
    return Math.max(5, Math.round(habit.targetValue));
  }
  if (habit.trackingType === "boolean") return 15;
  return 30;
}

export function findHabitTask(
  tasks: DayTask[],
  habitId: string,
  date: string,
): DayTask | null {
  return (
    tasks.find(
      (task) =>
        task.habitId === habitId &&
        task.date === date &&
        task.status !== "cancelled",
    ) ?? null
  );
}

/**
 * Suggest a free slot for a habit activity without creating anything.
 * Existing tasks and calendar appointments are respected.
 */
export function suggestHabitSlot(
  habit: Habit,
  date: string,
  tasks: DayTask[],
  events: CalendarEvent[],
  preferences: SchedulingPreferences,
): HabitSlot | null {
  const duration = habitActivityDuration(habit);
  const availability = calculateAvailability(
    tasks,
    date,
    preferences,
    null,
    events,
  );
  const preferredStart = habit.schedule
    ? timeToMinutes(habit.schedule.startTime)
    : habit.preferredTime
      ? timeToMinutes(habit.preferredTime)
      : timeToMinutes(preferences.dayStart);

  const fitting = availability.freeSlots.filter(
    (slot) => slot.end - slot.start >= duration,
  );
  let chosenStart: number | null = null;
  for (const slot of fitting) {
    const candidate = Math.max(slot.start, preferredStart);
    if (candidate + duration <= slot.end) {
      chosenStart = candidate;
      break;
    }
  }
  if (chosenStart === null && fitting.length > 0) {
    chosenStart = fitting[0].start;
  }
  if (chosenStart === null) return null;
  const start = chosenStart;
  return {
    start: minutesToTime(start),
    end: minutesToTime(start + duration),
    durationMinutes: duration,
  };
}

/**
 * Create a planner task for a habit on a date. Returns null when the habit
 * already has a linked activity that day (duplicate prevention).
 */
export function createHabitTask(
  habit: Habit,
  date: string,
  tasks: DayTask[],
  slot: HabitSlot,
): DayTask | null {
  if (findHabitTask(tasks, habit.id, date)) return null;
  const category = DEFAULT_CATEGORIES.some(
    (category) => category.id === habit.category,
  )
    ? habit.category
    : "other";
  return addTask({
    title: habit.name,
    description: habit.description || `Scheduled habit · ${habit.name}`,
    date,
    startTime: slot.start,
    endTime: slot.end,
    category,
    priority: "medium",
    status: "not-started",
    deadline: null,
    deadlineTime: null,
    estimatedMinutes: slot.durationMinutes,
    schedulingType: "fixed",
    preferredTime: null,
    notes: `Habit activity · ${habit.name}`,
    reminders: [],
    remindersUpdatedAt: null,
    carryover: null,
    lastScheduleChange: null,
    goalId: habit.goalId,
    habitId: habit.id,
    completedAt: null,
  });
}