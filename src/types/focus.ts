export type FocusPhase =
  | "focus"
  | "short-break"
  | "long-break"
  | "custom-focus"
  | "custom-break";

export type FocusTimerStatus = "idle" | "running" | "paused";

export type FocusSessionStatus = "completed" | "interrupted" | "skipped";

export interface FocusPreferences {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakAfter: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  timerSoundEnabled: boolean;
  /** Show a quiet ambient gradient during distraction-free focus. */
  ambientBackground: boolean;
}

export interface FocusSession {
  id: string;
  taskId: string | null;
  phase: FocusPhase;
  /** ISO timestamps so history is independent of timer ticks. */
  startedAt: string;
  endedAt: string;
  plannedMinutes: number;
  actualMinutes: number;
  status: FocusSessionStatus;
}

export interface ActiveFocusTimer {
  id: string;
  phase: FocusPhase;
  status: FocusTimerStatus;
  taskId: string | null;
  plannedMinutes: number;
  /** ISO timestamp when the current phase began. */
  startedAt: string;
  /** Epoch ms target; source of truth while running. */
  targetAt: number | null;
  /** Frozen remaining time while paused (or between phases). */
  remainingMs: number;
  /** Completed focus sessions in the current Pomodoro cycle. */
  cycleCompleted: number;
  updatedAt: string;
}

export interface FocusDayStat {
  dateKey: string;
  label: string;
  minutes: number;
  sessions: number;
}

export interface FocusStats {
  todayMinutes: number;
  todayCompletedSessions: number;
  weekMinutes: number;
  averageSessionMinutes: number;
  mostProductiveDay: FocusDayStat | null;
  lastSevenDays: FocusDayStat[];
}

export interface FocusStartOptions {
  taskId?: string | null;
  phase?: FocusPhase;
  /** Custom phase duration; falls back to the configured duration. */
  durationMinutes?: number;
  autoStart?: boolean;
}