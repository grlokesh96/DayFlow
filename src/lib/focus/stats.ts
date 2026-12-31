import type {
  FocusDayStat,
  FocusSession,
  FocusStats,
} from "../../types/focus";
import { formatDateKey, parseDateKey } from "../task-utils";

function isFocusSession(session: FocusSession): boolean {
  return session.phase === "focus" || session.phase === "custom-focus";
}

function dayLabel(dateKey: string, short = false): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: short ? "short" : "long",
    month: short ? undefined : "short",
    day: short ? undefined : "numeric",
  }).format(parseDateKey(dateKey));
}

export function computeFocusStats(
  sessions: FocusSession[],
  now = new Date(),
): FocusStats {
  const todayKey = formatDateKey(now);
  const days: FocusDayStat[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    date.setDate(date.getDate() - offset);
    const key = formatDateKey(date);
    days.push({ dateKey: key, label: dayLabel(key, true), minutes: 0, sessions: 0 });
  }
  const dayByKey = new Map(days.map((day) => [day.dateKey, day]));

  let todayMinutes = 0;
  let todayCompletedSessions = 0;
  let weekMinutes = 0;
  let completedFocusCount = 0;
  let completedFocusMinutes = 0;
  let mostProductiveDay: FocusDayStat | null = null;

  for (const session of sessions) {
    if (!isFocusSession(session)) continue;
    const endDate = new Date(session.endedAt);
    if (!Number.isFinite(endDate.getTime())) continue;
    const key = formatDateKey(endDate);
    const day = dayByKey.get(key);
    if (day) {
      day.minutes += session.actualMinutes;
      if (session.status === "completed") day.sessions += 1;
      weekMinutes += session.actualMinutes;
      if (day.minutes > (mostProductiveDay?.minutes ?? 0)) {
        mostProductiveDay = { ...day };
      }
    }
    if (key === todayKey) {
      todayMinutes += session.actualMinutes;
      if (session.status === "completed") todayCompletedSessions += 1;
    }
    if (session.status === "completed") {
      completedFocusCount += 1;
      completedFocusMinutes += session.actualMinutes;
    }
  }

  return {
    todayMinutes: Math.round(todayMinutes),
    todayCompletedSessions,
    weekMinutes: Math.round(weekMinutes),
    averageSessionMinutes:
      completedFocusCount === 0
        ? 0
        : Math.round(completedFocusMinutes / completedFocusCount),
    mostProductiveDay,
    lastSevenDays: days.map((day) => ({
      ...day,
      minutes: Math.round(day.minutes),
    })),
  };
}

export { isFocusSession };