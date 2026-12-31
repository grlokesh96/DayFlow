"use client";

import { CalendarDays, Clock3, Flag, Repeat } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  calendarColorMeta,
  computeMonthlySummary,
  expandEvents,
  occurrencesOnDate,
  weekDates,
} from "@/lib/calendar";
import { addDaysToKey } from "@/lib/task-utils";
import { useCalendarEvents } from "@/lib/calendar/events-store";
import { useTasks } from "@/hooks/use-tasks";
import { useNow } from "@/hooks/use-now";
import { formatTime } from "@/lib/task-utils";

export function CalendarDashboardPanel() {
  const events = useCalendarEvents();
  const tasks = useTasks();
  const now = useNow();
  const todayKey = now
    ? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
    : "";
  const month = todayKey.slice(0, 7);
  const todayEvents = todayKey
    ? occurrencesOnDate(events, todayKey).filter(
        (occurrence) =>
          !occurrence.allDay &&
          occurrence.endDate === occurrence.startDate,
      )
    : [];
  const allDay = todayKey
    ? occurrencesOnDate(events, todayKey).filter(
        (occurrence) =>
          occurrence.allDay || occurrence.endDate !== occurrence.startDate,
      )
    : [];
  const upcoming = todayKey
    ? expandEvents(events, todayKey, addDaysToKey(todayKey, 60))
        .filter(
          (occurrence) =>
            occurrence.startDate > todayKey ||
            (occurrence.startDate === todayKey &&
              (now?.getHours() ?? 0) * 60 +
                (now?.getMinutes() ?? 0) <=
                Number(occurrence.endTime.replace(":", ""))),
        )
        .slice(0, 4)
    : [];
  const week = todayKey ? weekDates(todayKey) : [];
  const weekEventCount = week.reduce(
    (sum, dateKey) => sum + occurrencesOnDate(events, dateKey).length,
    0,
  );
  const deadlines = tasks
    .filter(
      (task) =>
        task.deadline !== null &&
        task.deadline >= todayKey &&
        task.status !== "completed" &&
        task.status !== "cancelled",
    )
    .sort((a, b) => (a.deadline ?? "").localeCompare(b.deadline ?? ""))
    .slice(0, 4);
  const summary = todayKey
    ? computeMonthlySummary(month, tasks, events, todayKey)
    : null;

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Calendar &amp; month</CardTitle>
          <CardDescription>
            Today&apos;s appointments, the week ahead and important deadlines.
          </CardDescription>
        </div>
        <Link href="/calendar">
          <Button variant="secondary" size="sm">
            <CalendarDays aria-hidden />
            Open calendar
          </Button>
        </Link>
      </CardHeader>
      <CardContent>
        <div className="grid gap-5 lg:grid-cols-3">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Clock3 className="size-4 text-accent" aria-hidden />
              Today&apos;s appointments
            </p>
            {allDay.length === 0 && todayEvents.length === 0 ? (
              <p className="mt-2 text-sm text-foreground-muted">
                No calendar events today.
              </p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {[...allDay, ...todayEvents].slice(0, 4).map((occurrence) => {
                  const color = calendarColorMeta(occurrence.color);
                  return (
                    <li
                      key={occurrence.id}
                      className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2"
                    >
                      <span className={`size-2 shrink-0 rounded-full ${color.swatchClass}`} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">
                          {occurrence.title}
                        </span>
                        <span className="block text-xs text-foreground-muted">
                          {occurrence.allDay
                            ? "All day"
                            : `${formatTime(occurrence.startTime)}–${formatTime(occurrence.endTime)}`}
                        </span>
                      </span>
                      {occurrence.isRecurring ? (
                        <Repeat className="size-3 text-foreground-muted" aria-hidden />
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <CalendarDays className="size-4 text-lilac" aria-hidden />
              Next calendar event
            </p>
            {upcoming.length === 0 ? (
              <p className="mt-2 text-sm text-foreground-muted">
                No upcoming events.
              </p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {upcoming.slice(0, 2).map((occurrence) => (
                  <li key={occurrence.id} className="rounded-lg border border-border bg-surface px-3 py-2">
                    <p className="truncate text-sm font-medium text-foreground">
                      {occurrence.title}
                    </p>
                    <p className="text-xs text-foreground-muted">
                      {occurrence.startDate} · {occurrence.allDay ? "All day" : `${occurrence.startTime}–${occurrence.endTime}`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Flag className="size-4 text-clay" aria-hidden />
              Important deadlines
            </p>
            {deadlines.length === 0 ? (
              <p className="mt-2 text-sm text-foreground-muted">
                No upcoming deadlines.
              </p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {deadlines.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2"
                  >
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                      {task.title}
                    </span>
                    <Badge tone="clay">{task.deadline}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <CalendarDays className="size-4 text-sky" aria-hidden />
              This week &amp; month
            </p>
            <div className="mt-2 flex flex-col gap-2">
              <div className="rounded-lg border border-border bg-surface-muted/35 px-3.5 py-2.5">
                <p className="text-xs text-foreground-muted">This week</p>
                <p className="mt-0.5 text-sm font-medium text-foreground">
                  {weekEventCount} events · {week.length} days
                </p>
              </div>
              {summary ? (
                <div className="rounded-lg border border-border bg-surface-muted/35 px-3.5 py-2.5">
                  <p className="text-xs text-foreground-muted">Month progress</p>
                  <p className="mt-0.5 text-sm font-medium text-foreground">
                    {summary.completionPercent}% complete · {summary.eventCount} events
                  </p>
                  <p className="mt-0.5 text-xs text-foreground-muted">
                    {summary.completedTasks}/{summary.totalTasks} tasks · {summary.focusMinutes}m focus
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
