"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useFocusPreferences } from "@/hooks/use-focus-preferences";
import {
  appendFocusSession,
  computeFocusStats,
  createActiveTimer,
  elapsedMinutesFor,
  formatCountdown,
  isFocusPhase,
  nextPhaseAfter,
  nextPhaseLabel,
  PHASE_LABELS,
  phaseDurationMinutes,
  remainingFor,
  sanitizeActiveTimer,
  sanitizeFocusSessions,
  type ActiveFocusTimer,
  type FocusPhase,
  type FocusSession,
  type FocusStartOptions,
} from "@/lib/focus";
import { playReminderSound } from "@/lib/reminders/sound";
import { STORAGE_KEYS } from "@/lib/storage";

interface FocusTimerContextValue {
  timer: ActiveFocusTimer | null;
  remainingMs: number;
  progress: number;
  phaseLabel: string;
  nextLabel: string;
  preferences: ReturnType<typeof useFocusPreferences>[0];
  setPreferences: ReturnType<typeof useFocusPreferences>[1];
  sessions: FocusSession[];
  stats: ReturnType<typeof computeFocusStats>;
  startFocus: (options?: FocusStartOptions) => void;
  startCurrent: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  skip: () => void;
  endSession: () => void;
  clearHistory: () => void;
}

const FocusTimerContext = createContext<FocusTimerContextValue | null>(null);
const EMPTY_SESSIONS: FocusSession[] = [];

export function FocusTimerProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useFocusPreferences();
  const [storedTimer, setStoredTimer] =
    useLocalStorage<ActiveFocusTimer | null>(STORAGE_KEYS.focusTimer, null);
  const timer = useMemo(
    () => sanitizeActiveTimer(storedTimer),
    [storedTimer],
  );
  const [storedSessions, setStoredSessions] =
    useLocalStorage<FocusSession[]>(STORAGE_KEYS.focusSessions, EMPTY_SESSIONS);
  const sessions = useMemo(
    () => sanitizeFocusSessions(storedSessions),
    [storedSessions],
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const completingRef = useRef(false);

  const stats = useMemo(() => computeFocusStats(sessions), [sessions]);
  const remainingMs = timer
    ? remainingFor(timer, nowMs)
    : phaseDurationMinutes("focus", preferences) * 60_000;
  const progress = timer
    ? Math.min(
        1,
        Math.max(
          0,
          1 - remainingMs / Math.max(1, timer.plannedMinutes * 60_000),
        ),
      )
    : 0;
  const phaseLabel = timer ? PHASE_LABELS[timer.phase] : "Focus";
  const nextLabel = timer
    ? nextPhaseLabel(timer.phase, timer.cycleCompleted, preferences)
    : "Short break";

  const recordSession = useCallback(
    (
      current: ActiveFocusTimer,
      status: FocusSession["status"],
      endedAtMs: number,
    ) => {
      const actualMinutes = Math.min(
        current.plannedMinutes,
        elapsedMinutesFor(current, endedAtMs),
      );
      if (actualMinutes <= 0 && status !== "completed") return;
      const session: FocusSession = {
        id: `session-${current.id}`,
        taskId: current.taskId,
        phase: current.phase,
        startedAt: current.startedAt,
        endedAt: new Date(endedAtMs).toISOString(),
        plannedMinutes: current.plannedMinutes,
        actualMinutes:
          status === "completed"
            ? current.plannedMinutes
            : Math.round(actualMinutes * 10) / 10,
        status,
      };
      const next = appendFocusSession(session);
      setStoredSessions(next);
    },
    [setStoredSessions],
  );

  const createNext = useCallback(
    (
      current: ActiveFocusTimer,
      options: { completedFocus: boolean; autoStart: boolean; now: number },
    ): ActiveFocusTimer => {
      const next = nextPhaseAfter(
        current.phase,
        current.cycleCompleted,
        preferences,
      );
      return createActiveTimer(
        {
          phase: next.phase,
          taskId: null,
          autoStart: options.autoStart,
        },
        preferences,
        next.cycleCompleted,
        options.now,
      );
    },
    [preferences],
  );

  const completePhase = useCallback(() => {
    if (!timer || timer.status !== "running" || completingRef.current) return;
    completingRef.current = true;
    const now = Date.now();
    recordSession(timer, "completed", now);
    const focusCompleted = isFocusPhase(timer.phase);
    const next = createNext(timer, {
      completedFocus: focusCompleted,
      autoStart: focusCompleted
        ? preferences.autoStartBreaks
        : preferences.autoStartFocus,
      now,
    });
    setStoredTimer(next);
    setNowMs(now);
    if (preferences.timerSoundEnabled) {
      void playReminderSound("chime", 0.45);
    }
    window.setTimeout(() => {
      completingRef.current = false;
    }, 400);
  }, [
    createNext,
    preferences.autoStartBreaks,
    preferences.autoStartFocus,
    preferences.timerSoundEnabled,
    recordSession,
    setStoredTimer,
    timer,
  ]);

  useEffect(() => {
    if (!timer || timer.status !== "running") return;
    const tick = () => setNowMs(Date.now());
    tick();
    const interval = window.setInterval(tick, 250);
    const onVisibility = () => tick();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [timer]);

  useEffect(() => {
    if (!timer || timer.status !== "running" || timer.targetAt === null) return;
    if (nowMs >= timer.targetAt) completePhase();
  }, [completePhase, nowMs, timer]);

  // Background-tab affordance: mirror the countdown in the document title
  // (derived from the same timestamp-based remainingMs — no extra timers,
  // no effect on completion, which stays timestamp-driven above).
  const originalTitleRef = useRef<string | null>(null);
  const timerStatus = timer?.status;
  useEffect(() => {
    if (originalTitleRef.current === null) {
      originalTitleRef.current = document.title;
    }
    document.title =
      timerStatus === "running"
        ? `${formatCountdown(remainingMs)} · ${phaseLabel} — DayFlow`
        : originalTitleRef.current;
  }, [phaseLabel, remainingMs, timerStatus]);
  useEffect(
    () => () => {
      if (originalTitleRef.current !== null) {
        document.title = originalTitleRef.current;
      }
    },
    [],
  );

  const startFocus = useCallback(
    (options: FocusStartOptions = {}) => {
      const now = Date.now();
      if (
        timer &&
        timer.status !== "idle" &&
        elapsedMinutesFor(timer, now) > 0
      ) {
        recordSession(timer, "interrupted", now);
      }
      const next = createActiveTimer(
        {
          phase: options.phase ?? "focus",
          taskId: options.taskId ?? null,
          durationMinutes: options.durationMinutes,
          autoStart: options.autoStart ?? true,
        },
        preferences,
        timer?.cycleCompleted ?? 0,
        now,
      );
      setStoredTimer(next);
      setNowMs(now);
    },
    [preferences, recordSession, setStoredTimer, timer],
  );

  const startCurrent = useCallback(() => {
    const now = Date.now();
    if (!timer) {
      startFocus({ autoStart: true });
      return;
    }
    if (timer.status === "running") return;
    const remaining = Math.max(
      1000,
      timer.status === "paused"
        ? timer.remainingMs
        : timer.remainingMs > 0
          ? timer.remainingMs
          : timer.plannedMinutes * 60_000,
    );
    setStoredTimer({
      ...timer,
      status: "running",
      targetAt: now + remaining,
      remainingMs: remaining,
      updatedAt: new Date(now).toISOString(),
    });
    setNowMs(now);
  }, [setStoredTimer, startFocus, timer]);

  const pause = useCallback(() => {
    if (!timer || timer.status !== "running") return;
    const now = Date.now();
    setStoredTimer({
      ...timer,
      status: "paused",
      targetAt: null,
      remainingMs: remainingFor(timer, now),
      updatedAt: new Date(now).toISOString(),
    });
    setNowMs(now);
  }, [setStoredTimer, timer]);

  const resume = useCallback(() => {
    if (!timer || timer.status !== "paused") return;
    const now = Date.now();
    const remaining = Math.max(1000, timer.remainingMs);
    setStoredTimer({
      ...timer,
      status: "running",
      targetAt: now + remaining,
      remainingMs: remaining,
      updatedAt: new Date(now).toISOString(),
    });
    setNowMs(now);
  }, [setStoredTimer, timer]);

  const reset = useCallback(() => {
    if (!timer) return;
    const now = Date.now();
    setStoredTimer({
      ...timer,
      status: "idle",
      targetAt: null,
      remainingMs: timer.plannedMinutes * 60_000,
      updatedAt: new Date(now).toISOString(),
    });
    setNowMs(now);
  }, [setStoredTimer, timer]);

  const skip = useCallback(() => {
    if (!timer) return;
    const now = Date.now();
    if (timer.status !== "idle") recordSession(timer, "skipped", now);
    const focusPhase = isFocusPhase(timer.phase);
    const nextPhaseInfo = nextPhaseAfter(
      timer.phase,
      timer.cycleCompleted,
      preferences,
    );
    const next = createActiveTimer(
      {
        phase: nextPhaseInfo.phase,
        taskId: null,
        autoStart: focusPhase
          ? preferences.autoStartBreaks
          : preferences.autoStartFocus,
      },
      preferences,
      // Match completePhase/createNext: a skipped focus still advances
      // the cycle so long-break cadence stays correct.
      nextPhaseInfo.cycleCompleted,
      now,
    );
    setStoredTimer(next);
    setNowMs(now);
  }, [
    preferences,
    recordSession,
    setStoredTimer,
    timer,
  ]);

  const endSession = useCallback(() => {
    if (!timer) return;
    const now = Date.now();
    if (timer.status !== "idle") recordSession(timer, "interrupted", now);
    const idle = createActiveTimer(
      {
        phase: timer.phase,
        taskId: timer.taskId,
        durationMinutes: timer.plannedMinutes,
        autoStart: false,
      },
      preferences,
      timer.cycleCompleted,
      now,
    );
    setStoredTimer(idle);
    setNowMs(now);
  }, [preferences, recordSession, setStoredTimer, timer]);

  const clearHistory = useCallback(() => {
    setStoredSessions([]);
  }, [setStoredSessions]);

  const value = useMemo<FocusTimerContextValue>(
    () => ({
      timer,
      remainingMs,
      progress,
      phaseLabel,
      nextLabel,
      preferences,
      setPreferences,
      sessions,
      stats,
      startFocus,
      startCurrent,
      pause,
      resume,
      reset,
      skip,
      endSession,
      clearHistory,
    }),
    [
      timer,
      remainingMs,
      progress,
      phaseLabel,
      nextLabel,
      preferences,
      setPreferences,
      sessions,
      stats,
      startFocus,
      startCurrent,
      pause,
      resume,
      reset,
      skip,
      endSession,
      clearHistory,
    ],
  );

  return (
    <FocusTimerContext.Provider value={value}>
      {children}
    </FocusTimerContext.Provider>
  );
}

export function useFocusTimer(): FocusTimerContextValue {
  const context = useContext(FocusTimerContext);
  if (!context) {
    throw new Error("useFocusTimer must be used inside FocusTimerProvider");
  }
  return context;
}

export type { FocusPhase };