"use client";

import { Check, Flame, Target, Trophy } from "lucide-react";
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
import { Progress } from "@/components/ui/progress";
import { useNow } from "@/hooks/use-now";
import { useTasks } from "@/hooks/use-tasks";
import { useGoals } from "@/lib/goals/store";
import { useHabitEntries, useHabits, saveHabitEntry } from "@/lib/habits/store";
import { useGoalsHabitsPreferences } from "@/hooks/use-goals-habits-preferences";

import {
  computeGoalAnalytics,
  goalDeadlineLabel,
  recentlyCompletedGoals,
  upcomingMilestones,
} from "@/lib/goals/analytics";
import { computeGoalProgress } from "@/lib/goals/progress";
import {
  computeHabitStats,
  habitDayState,
  habitTargetLabel,
} from "@/lib/habits";
import { formatDateKey } from "@/lib/task-utils";
import { HabitIcon } from "@/components/habits/habit-icon";

export function GoalsHabitsDashboardPanel() {
  const goals = useGoals();
  const habits = useHabits();
  const entries = useHabitEntries();
  const tasks = useTasks();
  const [preferences] = useGoalsHabitsPreferences();
  const now = useNow();
  const todayKey = now ? formatDateKey(now) : "";

  const activeGoals = goals.filter(
    (goal) =>
      goal.status === "not-started" || goal.status === "in-progress",
  );
  const analytics = todayKey
    ? computeGoalAnalytics(goals, tasks, [], todayKey)
    : null;
  const milestones = todayKey ? upcomingMilestones(goals, todayKey, 3) : [];
  const recent = recentlyCompletedGoals(goals, 3);
  const todayHabits = todayKey
    ? habits.filter(
        (habit) => habitDayState(habit, todayKey, entries).scheduled,
      )
    : [];
  const completedToday = todayHabits.filter(
    (habit) => habitDayState(habit, todayKey, entries).completed,
  ).length;
  const bestStreak = todayKey
    ? Math.max(
        0,
        ...habits.map(
          (habit) =>
            computeHabitStats(habit, entries, todayKey, preferences)
              .currentStreak,
        ),
      )
    : 0;

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Goals &amp; habits</CardTitle>
          <CardDescription>
            Long-term progress and today&apos;s consistency, side by side.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/goals?tab=habits">
            <Button variant="secondary" size="sm">
              <Flame aria-hidden />
              Habits
            </Button>
          </Link>
          <Link href="/goals">
            <Button variant="secondary" size="sm">
              <Target aria-hidden />
              Goals
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid items-start gap-5 lg:grid-cols-3">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Target className="size-4 text-accent" aria-hidden />
              Active goals
            </p>
            {activeGoals.length === 0 ? (
              <p className="mt-2 text-sm text-foreground-muted">
                No active goals. Create one to track milestones and progress.
              </p>
            ) : (
              <ul className="mt-2 flex flex-col gap-2">
                {activeGoals.slice(0, 3).map((goal) => {
                  const progress = computeGoalProgress(goal, tasks);
                  const deadline = goalDeadlineLabel(goal, todayKey);
                  return (
                    <li
                      key={goal.id}
                      className="rounded-lg border border-border bg-surface px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                          {goal.title}
                        </span>
                        <span className="text-xs font-semibold text-accent">
                          {progress.progress}%
                        </span>
                      </div>
                      <Progress
                        value={progress.progress}
                        label={`${goal.title} progress`}
                        className="mt-1.5"
                      />
                      {deadline ? (
                        <p className="mt-1 text-[11px] text-foreground-muted">
                          {deadline.label}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
            {analytics ? (
              <p className="mt-2 text-xs text-foreground-muted">
                {analytics.overallProgress}% average · {analytics.overdueGoals} overdue
              </p>
            ) : null}
          </div>

          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Flame className="size-4 text-clay" aria-hidden />
              Today&apos;s habits
            </p>
            <p className="mt-1 text-xs text-foreground-muted">
              {completedToday}/{todayHabits.length} complete · best streak {bestStreak}
            </p>
            {todayHabits.length === 0 ? (
              <p className="mt-2 text-sm text-foreground-muted">
                No habits scheduled today.
              </p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {todayHabits.slice(0, 4).map((habit) => {
                  const state = habitDayState(habit, todayKey, entries);
                  return (
                    <li
                      key={habit.id}
                      className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2"
                    >
                      <HabitIcon icon={habit.icon} className="size-4 shrink-0 text-accent" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">
                          {habit.name}
                        </span>
                        <span className="text-[11px] text-foreground-muted">
                          {habitTargetLabel(habit)}
                        </span>
                      </span>
                      <Button
                        variant={state.completed ? "secondary" : "primary"}
                        size="sm"
                        onClick={() =>
                          saveHabitEntry(habit, todayKey, {
                            completed: !state.completed,
                            value: state.completed ? 0 : habit.targetValue,
                            skipped: false,
                          })
                        }
                      >
                        <Check aria-hidden />
                        {state.completed ? "Done" : "Do"}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Trophy className="size-4 text-lilac" aria-hidden />
              Milestones &amp; wins
            </p>
            {milestones.length === 0 && recent.length === 0 ? (
              <p className="mt-2 text-sm text-foreground-muted">
                Upcoming milestones and completed goals will appear here.
              </p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {milestones.map(({ goal, milestone, daysUntil }) => (
                  <li
                    key={milestone.id}
                    className="rounded-lg border border-border bg-surface px-3 py-2"
                  >
                    <p className="truncate text-sm font-medium text-foreground">
                      {milestone.title}
                    </p>
                    <p className="text-[11px] text-foreground-muted">
                      {goal.title} · {daysUntil === 0 ? "today" : `in ${daysUntil}d`}
                    </p>
                  </li>
                ))}
                {recent.map((goal) => (
                  <li
                    key={goal.id}
                    className="flex items-center gap-2 rounded-lg border border-accent/30 bg-accent-soft/35 px-3 py-2"
                  >
                    <Badge tone="accent">Done</Badge>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                      {goal.title}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
