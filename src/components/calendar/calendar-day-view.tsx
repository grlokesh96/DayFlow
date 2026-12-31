"use client";

import { CalendarClock, Flag, Repeat } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  calendarColorMeta,
  occurrenceMinutesOnDate,
  occurrencesOnDate,
} from "@/lib/calendar";
import { calculateAvailability } from "@/lib/scheduling/availability";
import type { SchedulingPreferences } from "@/types/scheduling";
import type {
  CalendarEvent,
  CalendarFilters,
  CalendarOccurrence,
} from "@/types/calendar";
import type { DayTask } from "@/types/task";
import {
  formatDateKeyLong,
  formatTime,
  timeToMinutes,
} from "@/lib/task-utils";

const START_HOUR = 5;
const END_HOUR = 23;
const HOUR_PX = 56;
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, index) => START_HOUR + index);
const TOTAL = (END_HOUR - START_HOUR) * HOUR_PX;

export function CalendarDayView({
  dateKey,
  todayKey,
  events,
  tasks,
  filters,
  preferences,
  onOpenEvent,
  onOpenTask,
}: {
  dateKey: string;
  todayKey: string;
  events: CalendarEvent[];
  tasks: DayTask[];
  filters: CalendarFilters;
  preferences: SchedulingPreferences;
  onOpenEvent: (event: CalendarEvent, occurrence: CalendarOccurrence) => void;
  onOpenTask: (task: DayTask) => void;
}) {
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
  const allDay = occurrences.filter(
    (occurrence) =>
      occurrence.allDay || occurrence.endDate !== occurrence.startDate,
  );
  const timed = occurrences.filter(
    (occurrence) =>
      !occurrence.allDay && occurrence.endDate === occurrence.startDate,
  );
  const deadlines = filters.deadlines
    ? tasks.filter(
        (task) =>
          task.deadline === dateKey &&
          task.status !== "cancelled" &&
          task.status !== "completed",
      )
    : [];
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const upcoming = [
    ...dayTasks
      .filter(
        (task) =>
          task.status !== "completed" &&
          (dateKey > todayKey ||
            (dateKey === todayKey &&
              timeToMinutes(task.endTime) > nowMinutes)),
      )
      .map((task) => ({
        id: task.id,
        title: task.title,
        startTime: task.startTime,
        endTime: task.endTime,
        kind: "task" as const,
      })),
    ...occurrences
      .filter(
        (occurrence) =>
          !occurrence.allDay &&
          (dateKey > todayKey ||
            (dateKey === todayKey &&
              timeToMinutes(occurrence.endTime) > nowMinutes)),
      )
      .map((occurrence) => ({
        id: occurrence.id,
        title: occurrence.title,
        startTime: occurrence.startTime,
        endTime: occurrence.endTime,
        kind: "event" as const,
      })),
  ]
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .slice(0, 5);

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <Card>
        <CardHeader>
          <CardTitle>{formatDateKeyLong(dateKey)}</CardTitle>
          <p className="text-sm text-foreground-muted">
            {availability.isWorkingDay
              ? `${Math.round(availability.totalFreeMinutes / 60 * 10) / 10} hours free inside your working hours`
              : "Not a configured working day"}
            {" · "}
            {dayTasks.length} tasks · {occurrences.length} events
          </p>
        </CardHeader>
        <CardContent>
          {allDay.length > 0 ? (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {allDay.map((occurrence) => {
                const color = calendarColorMeta(occurrence.color);
                const event = events.find((item) => item.id === occurrence.eventId);
                return (
                  <button
                    key={occurrence.id}
                    type="button"
                    onClick={() => event && onOpenEvent(event, occurrence)}
                    className={cn("rounded-full border px-3 py-1 text-xs font-medium", color.blockClass, color.textClass)}
                  >
                    {occurrence.isRecurring ? <Repeat className="mr-1 inline size-3" aria-hidden /> : null}
                    {occurrence.title} · all day
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="flex" role="group" aria-label={`Calendar for ${formatDateKeyLong(dateKey)}`}>
            <div className="relative w-14 shrink-0 sm:w-16" style={{ height: TOTAL }} aria-hidden>
              {HOURS.map((hour, index) => (
                <span
                  key={hour}
                  className="absolute right-2 text-[11px] font-medium whitespace-nowrap text-foreground-muted"
                  style={{
                    top: index * HOUR_PX,
                    transform: index === 0 ? "translateY(0)" : index === HOURS.length - 1 ? "translateY(-100%)" : "translateY(-50%)",
                  }}
                >
                  {formatTime(hour * 60)}
                </span>
              ))}
            </div>
            <div className="relative min-w-0 flex-1" style={{ height: TOTAL }}>
              {HOURS.map((hour, index) => (
                <div key={hour} aria-hidden>
                  <div className="absolute inset-x-0 border-t border-border/70" style={{ top: index * HOUR_PX }} />
                  <div className="absolute inset-x-0 border-t border-dashed border-border/35" style={{ top: index * HOUR_PX + HOUR_PX / 2 }} />
                </div>
              ))}

              {availability.isWorkingDay
                ? availability.freeSlots.map((slot) => (
                    <div
                      key={`${slot.start}-${slot.end}`}
                      className="pointer-events-none absolute inset-x-1 rounded-lg border border-dashed border-accent/35 bg-accent-soft/20 px-2 py-1"
                      style={{
                        top: ((slot.start - START_HOUR * 60) / 60) * HOUR_PX + 2,
                        height: Math.max(16, ((slot.end - slot.start) / 60) * HOUR_PX - 4),
                      }}
                    >
                      {slot.end - slot.start >= 45 ? (
                        <span className="text-[10px] font-medium text-accent">
                          Free · {formatTime(slot.start)}–{formatTime(slot.end)}
                        </span>
                      ) : null}
                    </div>
                  ))
                : null}

              {timed.map((occurrence) => {
                const minutes = occurrenceMinutesOnDate(occurrence, dateKey);
                const color = calendarColorMeta(occurrence.color);
                const event = events.find((item) => item.id === occurrence.eventId);
                return (
                  <button
                    key={occurrence.id}
                    type="button"
                    onClick={() => event && onOpenEvent(event, occurrence)}
                    className={cn("absolute right-1 left-1 z-10 overflow-hidden rounded-lg border px-3 py-1.5 text-left shadow-paper", color.blockClass)}
                    style={{
                      top: ((minutes.start - START_HOUR * 60) / 60) * HOUR_PX + 2,
                      height: Math.max(26, ((minutes.end - minutes.start) / 60) * HOUR_PX - 4),
                    }}
                  >
                    <span className={cn("block truncate text-[13px] font-semibold", color.textClass)}>{occurrence.title}</span>
                    <span className="block text-[11px] text-foreground-muted">
                      {formatTime(minutes.start)}–{formatTime(minutes.end)}
                      {occurrence.location ? ` · ${occurrence.location}` : ""}
                    </span>
                  </button>
                );
              })}

              {dayTasks.map((task) => {
                const start = timeToMinutes(task.startTime);
                const end = timeToMinutes(task.endTime);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onOpenTask(task)}
                    className="absolute right-2 left-2 z-20 overflow-hidden rounded-lg border border-accent/40 bg-accent-soft/90 px-3 py-1.5 text-left shadow-paper"
                    style={{
                      top: ((start - START_HOUR * 60) / 60) * HOUR_PX + 2,
                      height: Math.max(26, ((end - start) / 60) * HOUR_PX - 4),
                    }}
                  >
                    <span className="block truncate text-[13px] font-semibold text-foreground">{task.title}</span>
                    <span className="block text-[11px] text-foreground-muted">
                      {formatTime(start)}–{formatTime(end)} · Task
                    </span>
                  </button>
                );
              })}

              {dateKey === todayKey && nowMinutes >= START_HOUR * 60 && nowMinutes <= END_HOUR * 60 ? (
                <div
                  className="pointer-events-none absolute inset-x-0 z-30 border-t-2 border-clay"
                  style={{ top: ((nowMinutes - START_HOUR * 60) / 60) * HOUR_PX }}
                  aria-hidden
                >
                  <span className="absolute -top-2.5 right-0 rounded-full bg-clay px-2 py-0.5 text-[10px] font-bold text-surface-raised">
                    {formatTime(nowMinutes)}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Upcoming</CardTitle>
            <p className="text-sm text-foreground-muted">Next activities for this day</p>
          </CardHeader>
          <CardContent>
            {upcoming.length === 0 ? (
              <p className="text-sm text-foreground-muted">Nothing else scheduled.</p>
            ) : (
              <ol className="flex flex-col gap-2">
                {upcoming.map((item) => (
                  <li key={`${item.kind}-${item.id}`} className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2">
                    <span className="w-14 shrink-0 text-xs font-semibold text-foreground-muted">
                      {formatTime(item.startTime)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">{item.title}</span>
                      <span className="text-[11px] text-foreground-muted">
                        {item.startTime}–{item.endTime}
                      </span>
                    </span>
                    <Badge tone={item.kind === "event" ? "sky" : "accent"}>
                      {item.kind === "event" ? "Event" : "Task"}
                    </Badge>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flag className="size-4 text-clay" aria-hidden />
              Deadlines
            </CardTitle>
          </CardHeader>
          <CardContent>
            {deadlines.length === 0 ? (
              <p className="text-sm text-foreground-muted">No deadlines on this date.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {deadlines.map((task) => (
                  <li key={task.id} className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2">
                    <CalendarClock className="size-4 shrink-0 text-clay" aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{task.title}</span>
                    <Badge tone="clay">Due</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
