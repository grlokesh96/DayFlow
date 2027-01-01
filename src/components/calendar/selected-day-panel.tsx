"use client";

import { CalendarDays, Plus, Repeat } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { occurrencesOnDate, taskIsOverdue } from "@/lib/calendar";
import {
  computeDayStats,
  formatDateKeyLong,
  formatTime,
  tasksForDate,
} from "@/lib/task-utils";
import { cn } from "@/lib/utils";
import type {
  CalendarEvent,
  CalendarFilters,
  CalendarOccurrence,
} from "@/types/calendar";
import type { DayTask } from "@/types/task";

/**
 * Phase 12 selected-day detail panel. Purely presentational: it reads the
 * same task/event stores and the existing `computeDayStats` calculation
 * as the rest of the dashboard — no duplicated scheduling state or math.
 * Status language (completed / overdue / in progress / upcoming) mirrors
 * the day/week views via the shared `taskIsOverdue` helper.
 */
export function SelectedDayPanel({
  dateKey,
  todayKey,
  tasks,
  events,
  filters,
  onOpenTask,
  onOpenEvent,
  onAddTask,
  onAddEvent,
}: {
  dateKey: string;
  todayKey: string;
  tasks: DayTask[];
  events: CalendarEvent[];
  filters: CalendarFilters;
  onOpenTask: (task: DayTask) => void;
  onOpenEvent: (event: CalendarEvent, occurrence: CalendarOccurrence) => void;
  onAddTask?: () => void;
  onAddEvent?: () => void;
}) {
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const stats = computeDayStats(tasksForDate(tasks, dateKey), dateKey, todayKey, nowMinutes);

  const dayTasks = filters.showTasks
    ? tasksForDate(tasks, dateKey).filter(
        (task) =>
          task.status !== "cancelled" &&
          (filters.categories.length === 0 || filters.categories.includes(task.category)) &&
          (task.status === "completed"
            ? filters.completedTasks
            : taskIsOverdue(task, todayKey, nowMinutes)
              ? filters.overdueTasks
              : filters.pendingTasks),
      )
    : [];

  const occurrences = filters.showEvents
    ? occurrencesOnDate(events, dateKey).filter(
        (occurrence) =>
          (!occurrence.isRecurring || filters.recurringEvents) &&
          (filters.categories.length === 0 ||
            filters.categories.includes(occurrence.category)),
      )
    : [];

  const statusOf = (task: DayTask): { label: string; tone: "accent" | "danger" | "sky" | "neutral" } => {
    if (task.status === "completed") return { label: "Done", tone: "accent" };
    if (taskIsOverdue(task, todayKey, nowMinutes)) return { label: "Overdue", tone: "danger" };
    if (task.status === "in-progress") return { label: "In progress", tone: "sky" };
    return { label: "Upcoming", tone: "neutral" };
  };

  const isEmpty = dayTasks.length === 0 && occurrences.length === 0;

  return (
    <section
      aria-label={`Selected day details for ${formatDateKeyLong(dateKey)}`}
      className="rounded-xl border border-border bg-surface p-4 shadow-paper sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold tracking-tight text-foreground">
          <CalendarDays className="size-4 shrink-0 text-accent" aria-hidden />
          {formatDateKeyLong(dateKey)}
          {dateKey === todayKey ? <Badge tone="accent">Today</Badge> : null}
        </h2>
        <div className="ml-auto flex flex-wrap gap-1.5">
          <Badge tone="accent">{stats.completed} done</Badge>
          <Badge tone="neutral">{stats.pending} open</Badge>
          {stats.overdue > 0 ? <Badge tone="danger">{stats.overdue} overdue</Badge> : null}
          <Badge tone="sky">{occurrences.length} {occurrences.length === 1 ? "event" : "events"}</Badge>
        </div>
      </div>

      <Progress
        className="mt-3 max-w-md"
        value={stats.completionPercent}
        label="Daily progress"
        showValue
      />

      {isEmpty ? (
        <EmptyState
          className="mt-4"
          icon={CalendarDays}
          title="Nothing scheduled on this day"
          description="Add an activity or event, or pick another date to see its plan."
          action={
            <div className="flex flex-wrap gap-2">
              {onAddTask ? (
                <Button size="sm" variant="primary" onClick={onAddTask}>
                  <Plus aria-hidden /> Add activity
                </Button>
              ) : null}
              {onAddEvent ? (
                <Button size="sm" variant="secondary" onClick={onAddEvent}>
                  <Plus aria-hidden /> New event
                </Button>
              ) : null}
            </div>
          }
        />
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-foreground-muted uppercase">
              Tasks
            </h3>
            {dayTasks.length === 0 ? (
              <p className="mt-2 text-sm text-foreground-muted">No tasks on this date.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {dayTasks.map((task) => {
                  const status = statusOf(task);
                  const completed = task.status === "completed";
                  return (
                    <li key={task.id}>
                      <button
                        type="button"
                        onClick={() => onOpenTask(task)}
                        aria-label={`${task.title}, ${formatTime(task.startTime)} to ${formatTime(task.endTime)}, ${status.label}`}
                        className="flex min-h-9 w-full items-center gap-2.5 rounded-lg border border-border bg-surface px-3 py-2 text-left transition-colors duration-150 ease-standard hover:bg-surface-hover"
                      >
                        <span className="w-[4.5rem] shrink-0 text-xs font-medium tabular-nums text-foreground-muted">
                          {formatTime(task.startTime)}
                        </span>
                        <span
                          className={cn(
                            "min-w-0 flex-1 truncate text-sm font-medium text-foreground",
                            completed && "text-foreground-muted line-through",
                          )}
                        >
                          {task.title}
                        </span>
                        <Badge tone={status.tone}>{status.label}</Badge>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-foreground-muted uppercase">
              Events
            </h3>
            {occurrences.length === 0 ? (
              <p className="mt-2 text-sm text-foreground-muted">No events on this date.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {occurrences.map((occurrence) => {
                  const event = events.find((item) => item.id === occurrence.eventId);
                  return (
                    <li key={occurrence.id}>
                      <button
                        type="button"
                        onClick={() => event && onOpenEvent(event, occurrence)}
                        aria-label={`${occurrence.title}, ${occurrence.allDay ? "all day" : `${formatTime(occurrence.startTime)} to ${formatTime(occurrence.endTime)}`}`}
                        className="flex min-h-9 w-full items-center gap-2.5 rounded-lg border border-border bg-surface px-3 py-2 text-left transition-colors duration-150 ease-standard hover:bg-surface-hover"
                      >
                        <span className="w-[4.5rem] shrink-0 text-xs font-medium tabular-nums text-foreground-muted">
                          {occurrence.allDay ? "All day" : formatTime(occurrence.startTime)}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                          {occurrence.isRecurring ? (
                            <Repeat className="mr-1 inline size-3.5 -translate-y-px" aria-hidden />
                          ) : null}
                          {occurrence.title}
                        </span>
                        <Badge tone="sky">Event</Badge>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
