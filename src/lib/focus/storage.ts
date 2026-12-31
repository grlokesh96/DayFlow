import { storage, STORAGE_KEYS } from "../storage";
import type {
  FocusPhase,
  FocusSession,
  FocusSessionStatus,
} from "../../types/focus";

const MAX_SESSIONS = 1000;
const VALID_PHASES: FocusPhase[] = [
  "focus",
  "short-break",
  "long-break",
  "custom-focus",
  "custom-break",
];
const VALID_STATUSES: FocusSessionStatus[] = [
  "completed",
  "interrupted",
  "skipped",
];

function sanitizeSession(raw: unknown): FocusSession | null {
  if (typeof raw !== "object" || raw === null) return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.id !== "string") return null;
  if (!VALID_PHASES.includes(value.phase as FocusPhase)) return null;
  if (!VALID_STATUSES.includes(value.status as FocusSessionStatus)) {
    return null;
  }
  const startedAt =
    typeof value.startedAt === "string" ? value.startedAt : "";
  const endedAt = typeof value.endedAt === "string" ? value.endedAt : "";
  if (
    !Number.isFinite(new Date(startedAt).getTime()) ||
    !Number.isFinite(new Date(endedAt).getTime())
  ) {
    return null;
  }
  return {
    id: value.id,
    taskId: typeof value.taskId === "string" ? value.taskId : null,
    phase: value.phase as FocusPhase,
    startedAt,
    endedAt,
    plannedMinutes:
      typeof value.plannedMinutes === "number" &&
      Number.isFinite(value.plannedMinutes) &&
      value.plannedMinutes > 0
        ? Math.min(480, value.plannedMinutes)
        : 1,
    actualMinutes:
      typeof value.actualMinutes === "number" &&
      Number.isFinite(value.actualMinutes) &&
      value.actualMinutes >= 0
        ? Math.min(480, Math.round(value.actualMinutes * 10) / 10)
        : 0,
    status: value.status as FocusSessionStatus,
  };
}

export function sanitizeFocusSessions(raw: unknown): FocusSession[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const sessions: FocusSession[] = [];
  for (const entry of raw) {
    const session = sanitizeSession(entry);
    if (!session || seen.has(session.id)) continue;
    seen.add(session.id);
    sessions.push(session);
  }
  return sessions
    .sort(
      (a, b) =>
        new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime(),
    )
    .slice(0, MAX_SESSIONS);
}

export function readFocusSessions(): FocusSession[] {
  return sanitizeFocusSessions(
    storage.get<unknown>(STORAGE_KEYS.focusSessions, []),
  );
}

export function writeFocusSessions(sessions: FocusSession[]): void {
  storage.set(STORAGE_KEYS.focusSessions, sanitizeFocusSessions(sessions));
}

/** Prepend a session; the id guard prevents duplicate timer completion. */
export function appendFocusSession(session: FocusSession): FocusSession[] {
  const existing = readFocusSessions();
  if (existing.some((item) => item.id === session.id)) return existing;
  const next = [session, ...existing];
  writeFocusSessions(next);
  return next;
}

export function clearFocusSessions(): void {
  storage.set(STORAGE_KEYS.focusSessions, []);
}

export { MAX_SESSIONS as MAX_FOCUS_SESSIONS };