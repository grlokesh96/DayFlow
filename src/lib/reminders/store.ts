import { storage, STORAGE_KEYS } from "../storage";
import type { DeliveredReminder } from "../../types/reminders";

const MAX_DELIVERED = 500;
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

function sanitize(raw: unknown): DeliveredReminder[] {
  if (!Array.isArray(raw)) return [];
  const cutoff = Date.now() - RETENTION_MS;
  const seen = new Set<string>();
  const entries: DeliveredReminder[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const value = entry as Record<string, unknown>;
    if (typeof value.key !== "string" || seen.has(value.key)) continue;
    const deliveredAt =
      typeof value.deliveredAt === "string" ? value.deliveredAt : "";
    const timestamp = new Date(deliveredAt).getTime();
    if (!Number.isFinite(timestamp) || timestamp < cutoff) continue;
    seen.add(value.key);
    entries.push({
      key: value.key,
      deliveredAt,
      dismissed: value.dismissed === true,
    });
  }
  return entries.slice(-MAX_DELIVERED);
}

export function readDeliveredReminders(): DeliveredReminder[] {
  return sanitize(storage.get<unknown>(STORAGE_KEYS.reminderLog, []));
}

export function writeDeliveredReminders(
  entries: DeliveredReminder[],
): void {
  storage.set(STORAGE_KEYS.reminderLog, sanitize(entries));
}

export function markRemindersDelivered(
  delivered: { key: string; dismissed?: boolean }[],
  deliveredAt = new Date().toISOString(),
): DeliveredReminder[] {
  if (delivered.length === 0) return readDeliveredReminders();
  const existing = readDeliveredReminders();
  const byKey = new Map(existing.map((entry) => [entry.key, entry]));
  for (const item of delivered) {
    const previous = byKey.get(item.key);
    byKey.set(item.key, {
      key: item.key,
      deliveredAt: previous?.deliveredAt ?? deliveredAt,
      dismissed: item.dismissed ?? previous?.dismissed ?? false,
    });
  }
  const next = [...byKey.values()];
  writeDeliveredReminders(next);
  return next;
}

export function dismissReminder(key: string): DeliveredReminder[] {
  return markRemindersDelivered([{ key, dismissed: true }]);
}

export function deliveredKeySet(
  entries: DeliveredReminder[],
): Set<string> {
  return new Set(entries.map((entry) => entry.key));
}