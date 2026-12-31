import type {
  GoalsHabitsPreferences,
  Habit,
  HabitAnalytics,
  HabitEntry,
} from "../../types/goals";
import { addDaysToKey, formatDateKey, parseDateKey } from "../task-utils";
import { computeHabitStats, isHabitScheduledOn } from "./schedule";

function weekdayLabel(dateKey: string): string {
  return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(
    parseDateKey(dateKey),
  );
}

export function computeHabitAnalytics(
  habits: Habit[],
  entries: HabitEntry[],
  todayKey: string,
  preferences: GoalsHabitsPreferences,
): HabitAnalytics {
  const active = habits.filter((habit) => habit.status === "active");
  const stats = active.map((habit) =>
    computeHabitStats(habit, entries, todayKey, preferences),
  );
  const scheduledToday = stats.filter((stat) => stat.scheduledToday).length;
  const completedToday = stats.filter((stat) => stat.completedToday).length;

  const lastSevenDays: HabitAnalytics["lastSevenDays"] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dateKey = addDaysToKey(todayKey, -offset);
    let scheduled = 0;
    let completed = 0;
    for (const habit of active) {
      if (!isHabitScheduledOn(habit, dateKey)) continue;
      scheduled += 1;
      const statEntry = entries.find(
        (entry) => entry.habitId === habit.id && entry.date === dateKey,
      );
      if (
        statEntry &&
        !statEntry.skipped &&
        (statEntry.completed ||
          (habit.trackingType !== "boolean" &&
            statEntry.value >= habit.targetValue))
      ) {
        completed += 1;
      }
    }
    lastSevenDays.push({
      dateKey,
      label: weekdayLabel(dateKey),
      scheduled,
      completed,
    });
  }

  const weeklyConsistency =
    stats.length === 0
      ? 0
      : Math.round(
          stats.reduce((sum, stat) => sum + stat.weeklyConsistency, 0) /
            stats.length,
        );
  const monthlyConsistency =
    stats.length === 0
      ? 0
      : Math.round(
          stats.reduce((sum, stat) => sum + stat.monthlyConsistency, 0) /
            stats.length,
        );

  const ranked = active
    .map((habit) => ({
      habitId: habit.id,
      name: habit.name,
      percent:
        stats.find((stat) => stat.habitId === habit.id)?.completionPercent ?? 0,
    }))
    .sort((a, b) => b.percent - a.percent || a.name.localeCompare(b.name));

  return {
    totalHabits: habits.length,
    activeHabits: active.length,
    completedToday,
    scheduledToday,
    todayCompletionPercent:
      scheduledToday === 0
        ? 0
        : Math.round((completedToday / scheduledToday) * 100),
    weeklyConsistency,
    monthlyConsistency,
    bestHabits: ranked.slice(0, 3),
    needsAttention: ranked
      .filter((item) => item.percent < 50)
      .slice(-3)
      .reverse(),
    lastSevenDays,
  };
}

export function habitHeatmap(
  habit: Habit,
  entries: HabitEntry[],
  month: string,
  todayKey: string,
): {
  date: string;
  state: "completed" | "partial" | "missed" | "skipped" | "not-scheduled";
  value: number;
}[] {
  const [year, monthIndex] = month.split("-").map(Number);
  const days = new Date(year ?? 2000, monthIndex ?? 1, 0, 12).getDate();
  const result: ReturnType<typeof habitHeatmap> = [];
  for (let day = 1; day <= days; day += 1) {
    const date = `${month}-${String(day).padStart(2, "0")}`;
    const entry = entries.find(
      (item) => item.habitId === habit.id && item.date === date,
    );
    const scheduled = isHabitScheduledOn(habit, date);
    let state: "completed" | "partial" | "missed" | "skipped" | "not-scheduled" =
      "not-scheduled";
    if (entry?.skipped) state = "skipped";
    else if (entry && (entry.completed || (habit.trackingType !== "boolean" && entry.value >= habit.targetValue))) {
      state = "completed";
    } else if (entry && entry.value > 0) {
      state = "partial";
    } else if (scheduled && date <= todayKey) {
      state = "missed";
    } else if (!scheduled) {
      state = "not-scheduled";
    }
    result.push({ date, state, value: entry?.value ?? 0 });
  }
  return result;
}

export function formatDateKeyForAnalytics(date: Date): string {
  return formatDateKey(date);
}