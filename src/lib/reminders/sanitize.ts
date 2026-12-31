import type { TaskReminder } from "../../types/task";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Sanitize reminder arrays shared by goals, milestones and habits. */
export function sanitizeReminders(raw: unknown): TaskReminder[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const reminders: TaskReminder[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const value = entry as Record<string, unknown>;
    const id = typeof value.id === "string" ? value.id : "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    reminders.push({
      id,
      enabled: value.enabled !== false,
      offsetMinutes:
        typeof value.offsetMinutes === "number" &&
        Number.isFinite(value.offsetMinutes) &&
        value.offsetMinutes >= 0 &&
        value.offsetMinutes <= 7 * 24 * 60
          ? Math.round(value.offsetMinutes)
          : 10,
      customTime:
        typeof value.customTime === "string" && TIME_RE.test(value.customTime)
          ? value.customTime
          : null,
    });
  }
  return reminders;
}

export function newReminderId(prefix = "reminder"): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}