"use client";

import {
  Check,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Square,
  Timer,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProgressRing } from "@/components/ui/progress-ring";
import { useFocusTimer } from "./focus-timer-provider";
import { formatCountdown, phaseAccent, PHASE_LABELS } from "@/lib/focus";
import { setTaskStatus, useTasks } from "@/hooks/use-tasks";
import { priorityById } from "@/config/tasks";
import {
  formatDurationMinutes,
  formatTime,
  schedulingDurationOf,
} from "@/lib/task-utils";
import { cn } from "@/lib/utils";

export function FocusTimerCard({
  compact = false,
  distractionFree = false,
  className,
}: {
  compact?: boolean;
  distractionFree?: boolean;
  className?: string;
}) {
  const {
    timer,
    remainingMs,
    progress,
    phaseLabel,
    nextLabel,
    stats,
    startCurrent,
    pause,
    resume,
    reset,
    skip,
    endSession,
  } = useFocusTimer();
  const tasks = useTasks();
  const task = timer?.taskId
    ? (tasks.find((item) => item.id === timer.taskId) ?? null)
    : null;
  const running = timer?.status === "running";
  const paused = timer?.status === "paused";
  const idle = !timer || timer.status === "idle";
  const tone = timer ? phaseAccent(timer.phase) : "accent";
  const plannedMs = timer ? timer.plannedMinutes * 60_000 : 0;
  const elapsedMs = Math.max(0, plannedMs - remainingMs);
  const stateLabel = running ? "running" : paused ? "paused" : "ready";
  const size = distractionFree ? 300 : compact ? 132 : 230;
  const stroke = distractionFree ? 10 : compact ? 8 : 10;

  return (
    <div
      className={cn(
        "flex flex-col items-center text-center",
        distractionFree ? "gap-7" : "gap-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Badge tone={tone}>
          <Timer className="size-3.5" aria-hidden />
          {phaseLabel}
        </Badge>
        {timer ? (
          <Badge tone="neutral">
            Cycle {timer.cycleCompleted + 1} · next {nextLabel}
          </Badge>
        ) : null}
        {running ? (
          <Badge tone="accent">Running</Badge>
        ) : paused ? (
          <Badge tone="butter">Paused</Badge>
        ) : null}
        {/* Announces phase/state changes only (not per-tick countdown). */}
        <span role="status" className="sr-only">
          {phaseLabel} session {stateLabel}
          {task ? ` for ${task.title}` : ""}
        </span>
      </div>

      <ProgressRing
        value={progress * 100}
        label={`${phaseLabel} timer progress`}
        tone={tone}
        size={size}
        strokeWidth={stroke}
      >
        <div className="flex flex-col items-center">
          <span
            className={cn(
              "font-display font-semibold tracking-tight text-foreground tabular-nums",
              distractionFree
                ? "text-6xl sm:text-7xl"
                : compact
                  ? "text-3xl"
                  : "text-5xl sm:text-6xl",
            )}
            role="timer"
            aria-live="off"
            aria-label={`${formatCountdown(remainingMs)} remaining`}
          >
            {formatCountdown(remainingMs)}
          </span>
          {!compact ? (
            <span className="mt-1 text-xs text-foreground-muted">
              {running ? "remaining" : paused ? "paused" : "ready"}
            </span>
          ) : null}
          {!compact && timer ? (
            <span className="mt-0.5 text-xs tabular-nums text-foreground-muted">
              {formatCountdown(elapsedMs)} elapsed of {formatCountdown(plannedMs)}
            </span>
          ) : null}
        </div>
      </ProgressRing>

      {task ? (
        <div className="max-w-md">
          <p className="text-sm font-medium text-foreground">{task.title}</p>
          <p className="mt-0.5 flex flex-wrap items-center justify-center gap-1.5 text-xs text-foreground-muted">
            <Badge tone={priorityById(task.priority).badgeTone}>
              {priorityById(task.priority).label}
            </Badge>
            <span>
              Scheduled {formatTime(task.startTime)}–{formatTime(task.endTime)} · {formatDurationMinutes(schedulingDurationOf(task))} task
            </span>
          </p>
        </div>
      ) : (
        <p className="text-xs text-foreground-muted">
          {timer?.taskId
            ? "The linked task is no longer available."
            : "No task linked — this session is for open focus."}
        </p>
      )}

      <div
        className={cn(
          "flex flex-wrap items-center justify-center gap-2",
          distractionFree && "gap-3",
        )}
      >
        {running ? (
          <Button variant="primary" size={distractionFree ? "lg" : "md"} onClick={pause}>
            <Pause aria-hidden />
            Pause
          </Button>
        ) : paused ? (
          <Button variant="primary" size={distractionFree ? "lg" : "md"} onClick={resume}>
            <Play aria-hidden />
            Resume
          </Button>
        ) : (
          <Button variant="primary" size={distractionFree ? "lg" : "md"} onClick={startCurrent}>
            <Play aria-hidden />
            {idle ? `Start ${PHASE_LABELS[timer?.phase ?? "focus"].toLowerCase()}` : "Start"}
          </Button>
        )}
        {!distractionFree ? (
          <>
            <Button variant="secondary" onClick={skip} disabled={!timer}>
              <SkipForward aria-hidden />
              Skip
            </Button>
            <Button variant="secondary" onClick={reset} disabled={!timer}>
              <RotateCcw aria-hidden />
              Reset
            </Button>
            <Button variant="ghost" onClick={endSession} disabled={!timer}>
              <Square aria-hidden />
              End session
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" size="lg" onClick={skip} disabled={!timer}>
              <SkipForward aria-hidden />
              Skip
            </Button>
            <Button variant="ghost" size="lg" onClick={endSession} disabled={!timer}>
              <Square aria-hidden />
              End
            </Button>
          </>
        )}
      </div>

      {!compact ? (
        <p className="text-xs text-foreground-muted">
          {stats.todayCompletedSessions} focus {stats.todayCompletedSessions === 1 ? "session" : "sessions"} completed today · {stats.todayMinutes} min focused
        </p>
      ) : null}

      {task && task.status !== "completed" && !distractionFree ? (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setTaskStatus(task.id, "completed")}
        >
          <Check aria-hidden />
          Mark “{task.title}” complete
        </Button>
      ) : null}

      {compact ? (
        <Link
          href="/focus"
          className="text-xs font-medium text-accent underline-offset-2 hover:underline"
        >
          Open focus space →
        </Link>
      ) : null}
    </div>
  );
}