"use client";

import { Bell, Play, Timer } from "lucide-react";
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
import { FocusTimerCard } from "@/components/focus/focus-timer-card";
import { useFocusTimer } from "@/components/focus/focus-timer-provider";
import { useNow } from "@/hooks/use-now";
import { useNotificationPreferences } from "@/hooks/use-notification-preferences";
import { useTasks } from "@/hooks/use-tasks";
import { useGoals } from "@/lib/goals/store";
import { useHabits, useHabitEntries } from "@/lib/habits/store";
import {
  getUpcomingReminders,
  reminderTimeLabel,
} from "@/lib/reminders/engine";
import { getUpcomingGoalHabitReminders } from "@/lib/reminders/goals-habits";
import { priorityById } from "@/config/tasks";
import { formatTime } from "@/lib/task-utils";

export function ReminderFocusPanel() {
  const tasks = useTasks();
  const goals = useGoals();
  const habits = useHabits();
  const habitEntries = useHabitEntries();
  const now = useNow();
  const [preferences] = useNotificationPreferences();
  const { stats, startFocus, timer } = useFocusTimer();
  const todayKey = now
    ? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
    : "";
  const upcoming = now
    ? [
        ...getUpcomingReminders(tasks, now, preferences, 4, 72),
        ...getUpcomingGoalHabitReminders(
          goals,
          habits,
          habitEntries,
          now,
          preferences,
          todayKey,
          4,
          72,
        ),
      ]
        .sort((a, b) => a.at - b.at)
        .slice(0, 4)
    : [];

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Reminders &amp; focus</CardTitle>
          <CardDescription>
            What needs your attention next, and a timer that stays accurate in
            the background.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => startFocus({ taskId: null, phase: "focus" })}
          >
            <Play aria-hidden />
            Quick focus
          </Button>
          <Link href="/focus">
            <Button variant="secondary" size="sm">
              <Timer aria-hidden />
              Focus space
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <div className="rounded-xl border border-border bg-surface-muted/30 px-4 py-5">
            <FocusTimerCard compact />
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-border bg-surface-muted/40 px-3 py-2.5">
                <p className="text-[11px] font-medium tracking-wide text-foreground-muted uppercase">
                  Sessions today
                </p>
                <p className="mt-1 font-display text-xl font-semibold text-foreground">
                  {stats.todayCompletedSessions}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-surface-muted/40 px-3 py-2.5">
                <p className="text-[11px] font-medium tracking-wide text-foreground-muted uppercase">
                  Focus time
                </p>
                <p className="mt-1 font-display text-xl font-semibold text-accent">
                  {stats.todayMinutes}m
                </p>
              </div>
              <div className="rounded-lg border border-border bg-surface-muted/40 px-3 py-2.5">
                <p className="text-[11px] font-medium tracking-wide text-foreground-muted uppercase">
                  Active timer
                </p>
                <p className="mt-1 truncate font-display text-xl font-semibold text-foreground">
                  {timer?.status === "running"
                    ? "Running"
                    : timer?.status === "paused"
                      ? "Paused"
                      : "Idle"}
                </p>
              </div>
            </div>

            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Bell className="size-4 text-accent" aria-hidden />
                {upcoming.length > 0 ? "Next reminders" : "Upcoming reminders"}
              </p>
              {upcoming.length === 0 ? (
                <p className="mt-2 rounded-lg border border-dashed border-border-strong/70 bg-surface-muted/30 px-4 py-5 text-sm text-foreground-muted">
                  {preferences.remindersEnabled
                    ? "No reminders in the next 72 hours. Add one from any task."
                    : "Reminders are turned off in Settings."}
                </p>
              ) : (
                <ul className="mt-2 flex flex-col gap-1.5">
                  {upcoming.map((reminder, index) => (
                    <li
                      key={reminder.key}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-surface px-3.5 py-2.5"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          {index === 0 ? (
                            <Badge tone="accent">Next</Badge>
                          ) : null}
                          <span className="truncate text-sm font-medium text-foreground">
                            {reminder.taskTitle}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-xs text-foreground-muted">
                          {reminderTimeLabel(reminder)} · task at {formatTime(reminder.taskStartTime)}
                        </span>
                      </span>
                      <Badge tone={priorityById(reminder.priority).badgeTone}>
                        {priorityById(reminder.priority).label}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}