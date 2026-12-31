import type {
  ActiveFocusTimer,
  FocusPhase,
  FocusPreferences,
  FocusStartOptions,
} from "../../types/focus";

export const PHASE_LABELS: Record<FocusPhase, string> = {
  focus: "Focus",
  "short-break": "Short break",
  "long-break": "Long break",
  "custom-focus": "Custom focus",
  "custom-break": "Custom break",
};

export function isFocusPhase(phase: FocusPhase): boolean {
  return phase === "focus" || phase === "custom-focus";
}

export function phaseDurationMinutes(
  phase: FocusPhase,
  preferences: FocusPreferences,
): number {
  if (phase === "focus") return preferences.focusMinutes;
  if (phase === "short-break") return preferences.shortBreakMinutes;
  if (phase === "long-break") return preferences.longBreakMinutes;
  return preferences.focusMinutes;
}

export function timerId(now = Date.now()): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `focus-${crypto.randomUUID()}`;
  }
  return `focus-${now}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createActiveTimer(
  options: FocusStartOptions,
  preferences: FocusPreferences,
  cycleCompleted: number,
  now = Date.now(),
): ActiveFocusTimer {
  const phase = options.phase ?? "focus";
  const minutes =
    options.durationMinutes !== undefined
      ? Math.max(1, Math.round(options.durationMinutes))
      : phaseDurationMinutes(phase, preferences);
  const plannedMs = minutes * 60_000;
  const autoStart = options.autoStart ?? true;
  const startedAt = new Date(now).toISOString();
  return {
    id: timerId(now),
    phase,
    status: autoStart ? "running" : "idle",
    taskId: options.taskId ?? null,
    plannedMinutes: minutes,
    startedAt,
    targetAt: autoStart ? now + plannedMs : null,
    remainingMs: plannedMs,
    cycleCompleted,
    updatedAt: startedAt,
  };
}

export function remainingFor(timer: ActiveFocusTimer, now: number): number {
  if (timer.status === "running" && timer.targetAt !== null) {
    return Math.max(0, timer.targetAt - now);
  }
  return Math.max(0, timer.remainingMs);
}

export function progressFor(timer: ActiveFocusTimer, now: number): number {
  const total = Math.max(1, timer.plannedMinutes * 60_000);
  return Math.min(1, Math.max(0, 1 - remainingFor(timer, now) / total));
}

export function formatCountdown(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function elapsedMinutesFor(
  timer: ActiveFocusTimer,
  now: number,
): number {
  const remaining = remainingFor(timer, now);
  const elapsedMs = Math.max(0, timer.plannedMinutes * 60_000 - remaining);
  return Math.round((elapsedMs / 60_000) * 10) / 10;
}

export function nextPhaseAfter(
  phase: FocusPhase,
  cycleCompleted: number,
  preferences: FocusPreferences,
): { phase: FocusPhase; cycleCompleted: number } {
  if (isFocusPhase(phase)) {
    const nextCycle = cycleCompleted + 1;
    const long = nextCycle % preferences.longBreakAfter === 0;
    return {
      phase: long ? "long-break" : "short-break",
      cycleCompleted: nextCycle,
    };
  }
  return { phase: "focus", cycleCompleted };
}

export function nextPhaseLabel(
  phase: FocusPhase,
  cycleCompleted: number,
  preferences: FocusPreferences,
): string {
  const next = nextPhaseAfter(phase, cycleCompleted, preferences);
  return PHASE_LABELS[next.phase];
}

export function phaseAccent(
  phase: FocusPhase,
): "accent" | "sky" | "butter" | "lilac" {
  if (phase === "focus") return "accent";
  if (phase === "short-break") return "sky";
  if (phase === "long-break") return "lilac";
  if (phase === "custom-focus") return "butter";
  return "sky";
}

export function sanitizeActiveTimer(raw: unknown): ActiveFocusTimer | null {
  if (typeof raw !== "object" || raw === null) return null;
  const value = raw as Record<string, unknown>;
  const phase =
    value.phase === "focus" ||
    value.phase === "short-break" ||
    value.phase === "long-break" ||
    value.phase === "custom-focus" ||
    value.phase === "custom-break"
      ? value.phase
      : null;
  const status =
    value.status === "idle" ||
    value.status === "running" ||
    value.status === "paused"
      ? value.status
      : null;
  if (!phase || !status || typeof value.id !== "string") return null;
  const plannedMinutes =
    typeof value.plannedMinutes === "number" &&
    Number.isFinite(value.plannedMinutes) &&
    value.plannedMinutes > 0
      ? Math.min(480, value.plannedMinutes)
      : 25;
  const remainingMs =
    typeof value.remainingMs === "number" &&
    Number.isFinite(value.remainingMs) &&
    value.remainingMs >= 0
      ? value.remainingMs
      : plannedMinutes * 60_000;
  return {
    id: value.id,
    phase,
    status,
    taskId: typeof value.taskId === "string" ? value.taskId : null,
    plannedMinutes,
    startedAt:
      typeof value.startedAt === "string"
        ? value.startedAt
        : new Date().toISOString(),
    targetAt:
      typeof value.targetAt === "number" && Number.isFinite(value.targetAt)
        ? value.targetAt
        : null,
    remainingMs,
    cycleCompleted:
      typeof value.cycleCompleted === "number" &&
      Number.isFinite(value.cycleCompleted) &&
      value.cycleCompleted >= 0
        ? Math.floor(value.cycleCompleted)
        : 0,
    updatedAt:
      typeof value.updatedAt === "string"
        ? value.updatedAt
        : new Date().toISOString(),
  };
}