"use client";

import { Flag, Repeat } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  WEEKDAY_LABELS,
  calendarColorMeta,
  formatShortDate,
  isSameMonth,
  monthGridDates,
  occurrencesOnDate,
  taskIsOverdue,
} from "@/lib/calendar";
import type {
  CalendarEvent,
  CalendarFilters,
  CalendarOccurrence,
} from "@/types/calendar";
import type { DayTask } from "@/types/task";

export function CalendarMonthView({
  month,
  selectedDate,
  todayKey,
  events,
  tasks,
  filters,
  onSelectDate,
  onOpenEvent,
  onOpenTask,
}: {
  month: string;
  selectedDate: string;
  todayKey: string;
  events: CalendarEvent[];
  tasks: DayTask[];
  filters: CalendarFilters;
  onSelectDate: (dateKey: string) => void;
  onOpenEvent: (event: CalendarEvent, occurrence: CalendarOccurrence) => void;
  onOpenTask: (task: DayTask) => void;
}) {
  const days = monthGridDates(month);
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-paper">
      <div className="grid grid-cols-7 border-b border-border bg-surface-muted/40">
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className="px-2 py-2.5 text-center text-[11px] font-semibold tracking-wide text-foreground-muted uppercase">
            {label}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((dateKey) => {
          const inMonth = isSameMonth(dateKey, month);
          const selected = dateKey === selectedDate;
          const isToday = dateKey === todayKey;
          const occurrences = filters.showEvents
            ? occurrencesOnDate(events, dateKey).filter(
                (occurrence) =>
                  (!occurrence.isRecurring || filters.recurringEvents) &&
                  (filters.categories.length === 0 ||
                    filters.categories.includes(occurrence.category)),
              )
            : [];
          const dayTasks = filters.showTasks
            ? tasks.filter(
                (task) =>
                  task.date === dateKey &&
                  task.status !== "cancelled" &&
                  (filters.categories.length === 0 ||
                    filters.categories.includes(task.category)) &&
                  (task.status === "completed"
                    ? filters.completedTasks
                    : taskIsOverdue(task, todayKey, nowMinutes)
                      ? filters.overdueTasks
                      : filters.pendingTasks),
              )
            : [];
          const completed = dayTasks.filter((task) => task.status === "completed").length;
          const pending = dayTasks.length - completed;
          const deadlines = filters.deadlines
            ? tasks.filter(
                (task) =>
                  task.deadline === dateKey &&
                  task.status !== "cancelled" &&
                  task.status !== "completed",
              )
            : [];

          return (
            <div
              key={dateKey}
              className={cn(
                "min-h-[7.5rem] border-r border-b border-border/70 p-1.5 align-top transition-colors last:border-r-0 sm:min-h-[8.5rem] sm:p-2",
                !inMonth && "bg-surface-muted/20",
                selected && "bg-accent-soft/35 ring-1 ring-inset ring-accent/50",
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => onSelectDate(dateKey)}
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                    isToday
                      ? "bg-accent text-accent-foreground"
                      : selected
                        ? "text-accent"
                        : "text-foreground-muted hover:bg-surface-muted",
                  )}
                  aria-label={`Select ${dateKey}`}
                  aria-pressed={selected}
                >
                  {Number(dateKey.slice(8, 10))}
                </button>
                {deadlines.length > 0 ? (
                  <span className="flex items-center gap-0.5 text-[10px] font-medium text-clay" title={`${deadlines.length} deadline${deadlines.length === 1 ? "" : "s"}`}>
                    <Flag className="size-3" aria-hidden />
                    {deadlines.length}
                  </span>
                ) : null}
              </div>

              <div className="mt-1 flex flex-col gap-1">
                {occurrences.slice(0, 3).map((occurrence) => {
                  const color = calendarColorMeta(occurrence.color);
                  return (
                    <button
                      key={occurrence.id}
                      type="button"
                      onClick={() => {
                        const event = events.find((item) => item.id === occurrence.eventId);
                        if (event) onOpenEvent(event, occurrence);
                      }}
                      className={cn("flex items-center gap-1 truncate rounded px-1 py-0.5 text-left text-[10px] font-medium", color.blockClass, color.textClass)}
                      title={`${occurrence.title} · ${occurrence.allDay ? "All day" : `${occurrence.startTime}–${occurrence.endTime}`}`}
                    >
                      {occurrence.isRecurring ? <Repeat className="size-2.5 shrink-0" aria-hidden /> : null}
                      <span className="truncate">{occurrence.title}</span>
                    </button>
                  );
                })}
                {occurrences.length > 3 ? (
                  <span className="px-1 text-[10px] text-foreground-muted">
                    +{occurrences.length - 3} more
                  </span>
                ) : null}
              </div>

              {dayTasks.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  <Badge tone="neutral" className="px-1.5 py-0 text-[10px]">
                    {dayTasks.length} {dayTasks.length === 1 ? "task" : "tasks"}
                  </Badge>
                  {completed > 0 ? <span className="text-[10px] font-medium text-accent">{completed} done</span> : null}
                  {pending > 0 ? <span className="text-[10px] text-foreground-muted">{pending} open</span> : null}
                </div>
              ) : null}
              {dayTasks.slice(0, 1).map((task) => {
                const completed = task.status === "completed";
                const overdue = !completed && taskIsOverdue(task, todayKey, nowMinutes);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onOpenTask(task)}
                    aria-label={`${task.title}, ${completed ? "completed" : overdue ? "overdue" : "upcoming"}`}
                    title={`${task.title} · ${completed ? "Done" : overdue ? "Overdue" : "Open"}`}
                    className={cn(
                      "mt-1 block w-full truncate rounded border px-1.5 py-0.5 text-left text-[10px] hover:text-foreground",
                      completed && "border-border/70 bg-surface-muted/60 text-foreground-muted line-through",
                      overdue && "border-clay/40 bg-clay-soft/50 text-clay",
                      !completed && !overdue && "border-border/70 bg-surface text-foreground-muted",
                    )}
                  >
                    {task.title}
                  </button>
                );
              })}
              <span className="sr-only">
                {formatShortDate(dateKey)}: {occurrences.length} events, {dayTasks.length} tasks
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
