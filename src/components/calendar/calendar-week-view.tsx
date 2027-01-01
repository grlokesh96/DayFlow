"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import {
  WEEKDAY_LABELS,
  calendarColorMeta,
  expandEvents,
  occurrenceMinutesOnDate,
  taskIsOverdue,
  weekDates,
} from "@/lib/calendar";
import { calculateAvailability } from "@/lib/scheduling/availability";
import type { SchedulingPreferences } from "@/types/scheduling";
import type {
  CalendarEvent,
  CalendarFilters,
  CalendarOccurrence,
} from "@/types/calendar";
import type { DayTask } from "@/types/task";
import { formatTime, timeToMinutes } from "@/lib/task-utils";

const START_HOUR = 5;
const END_HOUR = 23;
const HOUR_PX = 48;
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, index) => START_HOUR + index);
const TOTAL = (END_HOUR - START_HOUR) * HOUR_PX;

export function CalendarWeekView({
  selectedDate,
  todayKey,
  events,
  tasks,
  filters,
  preferences,
  onSelectDate,
  onOpenEvent,
  onOpenTask,
}: {
  selectedDate: string;
  todayKey: string;
  events: CalendarEvent[];
  tasks: DayTask[];
  filters: CalendarFilters;
  preferences: SchedulingPreferences;
  onSelectDate: (dateKey: string) => void;
  onOpenEvent: (event: CalendarEvent, occurrence: CalendarOccurrence) => void;
  onOpenTask: (task: DayTask) => void;
}) {
  const days = weekDates(selectedDate);
  const occurrences = useMemo(
    () => expandEvents(events, days[0], days[6]),
    [events, days],
  );
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const dayData = useMemo(
    () =>
      days.map((dateKey) => {
        const dayOccurrences = filters.showEvents
          ? occurrences.filter(
              (occurrence) =>
                occurrence.startDate <= dateKey &&
                occurrence.endDate >= dateKey &&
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
                  : filters.pendingTasks),
            )
          : [];
        const availability = calculateAvailability(
          tasks,
          dateKey,
          preferences,
          null,
          events,
        );
        return { dateKey, dayOccurrences, dayTasks, availability };
      }),
    [days, events, occurrences, tasks, filters, preferences],
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-paper">
      <div className="min-w-[840px]">
        <div className="grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] border-b border-border bg-surface-muted/35">
          <div />
          {dayData.map(({ dateKey }) => {
            const date = new Date(`${dateKey}T12:00:00`);
            const isToday = dateKey === todayKey;
            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => onSelectDate(dateKey)}
                className={cn(
                  "border-l border-border/70 px-2 py-3 text-center transition-colors hover:bg-surface-muted/50",
                  isToday && "bg-accent-soft/45",
                )}
              >
                <span className="block text-[11px] font-medium tracking-wide text-foreground-muted uppercase">
                  {WEEKDAY_LABELS[date.getDay()]}
                </span>
                <span className={cn("mt-0.5 block font-display text-lg font-semibold", isToday ? "text-accent" : "text-foreground")}>
                  {date.getDate()}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] border-b border-border">
          <div className="px-1 py-2 text-right text-[10px] text-foreground-muted">all-day</div>
          {dayData.map(({ dateKey, dayOccurrences }) => {
            const allDay = dayOccurrences.filter(
              (occurrence) =>
                occurrence.allDay ||
                occurrence.endDate !== occurrence.startDate,
            );
            return (
              <div key={dateKey} className="min-h-10 border-l border-border/70 p-1">
                <div className="flex flex-col gap-1">
                  {allDay.map((occurrence) => {
                    const color = calendarColorMeta(occurrence.color);
                    const event = events.find((item) => item.id === occurrence.eventId);
                    return (
                      <button
                        key={occurrence.id}
                        type="button"
                        onClick={() => event && onOpenEvent(event, occurrence)}
                        className={cn("truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium", color.blockClass, color.textClass)}
                        title={occurrence.title}
                      >
                        {occurrence.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]">
          <div className="relative" style={{ height: TOTAL }} aria-hidden>
            {HOURS.map((hour, index) => (
              <span
                key={hour}
                className="absolute right-1.5 text-[10px] font-medium whitespace-nowrap text-foreground-muted"
                style={{
                  top: index * HOUR_PX,
                  transform: index === 0 ? "translateY(0)" : index === HOURS.length - 1 ? "translateY(-100%)" : "translateY(-50%)",
                }}
              >
                {formatTime(hour * 60)}
              </span>
            ))}
          </div>

          {dayData.map(({ dateKey, dayOccurrences, dayTasks, availability }) => {
            const timed = dayOccurrences.filter(
              (occurrence) =>
                !occurrence.allDay && occurrence.endDate === occurrence.startDate,
            );
            return (
              <div
                key={dateKey}
                className="relative border-l border-border/70"
                style={{ height: TOTAL }}
              >
                {HOURS.map((hour, index) => (
                  <div key={hour} aria-hidden>
                    <div className="absolute inset-x-0 border-t border-border/60" style={{ top: index * HOUR_PX }} />
                    <div className="absolute inset-x-0 border-t border-dashed border-border/30" style={{ top: index * HOUR_PX + HOUR_PX / 2 }} />
                  </div>
                ))}

                {availability.isWorkingDay
                  ? availability.freeSlots.map((slot) => (
                      <div
                        key={`${slot.start}-${slot.end}`}
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0.5 rounded bg-accent-soft/20"
                        style={{
                          top: ((slot.start - START_HOUR * 60) / 60) * HOUR_PX,
                          height: ((slot.end - slot.start) / 60) * HOUR_PX,
                        }}
                        title="Free inside working hours"
                      />
                    ))
                  : null}

                {timed.map((occurrence) => {
                  const minutes = occurrenceMinutesOnDate(occurrence, dateKey);
                  const color = calendarColorMeta(occurrence.color);
                  const event = events.find((item) => item.id === occurrence.eventId);
                  const top = ((minutes.start - START_HOUR * 60) / 60) * HOUR_PX;
                  const height = Math.max(18, ((minutes.end - minutes.start) / 60) * HOUR_PX);
                  return (
                    <button
                      key={occurrence.id}
                      type="button"
                      onClick={() => event && onOpenEvent(event, occurrence)}
                      className={cn("absolute right-0.5 left-1 z-10 overflow-hidden rounded border px-1.5 py-0.5 text-left", color.blockClass)}
                      style={{ top: top + 1, height: height - 2 }}
                      title={`${occurrence.title} · ${occurrence.startTime}–${occurrence.endTime}`}
                    >
                      <span className={cn("block truncate text-[10px] font-semibold", color.textClass)}>{occurrence.title}</span>
                      {height > 30 ? (
                        <span className="block truncate text-[9px] text-foreground-muted">
                          {formatTime(minutes.start)}–{formatTime(minutes.end)}
                        </span>
                      ) : null}
                    </button>
                  );
                })}

                {dayTasks.map((task) => {
                  const start = timeToMinutes(task.startTime);
                  const end = timeToMinutes(task.endTime);
                  const top = ((start - START_HOUR * 60) / 60) * HOUR_PX;
                  const height = Math.max(18, ((end - start) / 60) * HOUR_PX);
                  const completed = task.status === "completed";
                  const overdue = !completed && taskIsOverdue(task, todayKey, nowMinutes);
                  const statusLabel = completed ? "completed" : overdue ? "overdue" : "upcoming";
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => onOpenTask(task)}
                      aria-label={`${task.title}, ${formatTime(start)} to ${formatTime(end)}, ${statusLabel}`}
                      className={cn(
                        "absolute right-1 left-0.5 z-20 overflow-hidden rounded border px-1.5 py-0.5 text-left",
                        completed && "border-border bg-surface-muted/70 opacity-75",
                        overdue && "border-clay/50 bg-clay-soft/80",
                        !completed && !overdue && "border-accent/40 bg-accent-soft/90",
                      )}
                      style={{ top: top + 1, height: height - 2 }}
                      title={`${task.title} · ${formatTime(start)}–${formatTime(end)} · ${statusLabel}`}
                    >
                      <span className={cn("block truncate text-[10px] font-semibold text-foreground", completed && "text-foreground-muted line-through")}>{task.title}</span>
                      {height > 30 ? (
                        <span className="block truncate text-[9px] text-foreground-muted">
                          {formatTime(start)}–{formatTime(end)}
                        </span>
                      ) : null}
                    </button>
                  );
                })}

                {dateKey === todayKey && nowMinutes >= START_HOUR * 60 && nowMinutes <= END_HOUR * 60 ? (
                  <div
                    className="pointer-events-none absolute inset-x-0 z-30 border-t-2 border-clay"
                    style={{ top: ((nowMinutes - START_HOUR * 60) / 60) * HOUR_PX }}
                    aria-hidden
                  >
                    <span className="absolute -top-1 left-0 size-2 rounded-full bg-clay" />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
