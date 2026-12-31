"use client";

import { Flame, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useNow } from "@/hooks/use-now";
import { useGoalsHabitsPreferences } from "@/hooks/use-goals-habits-preferences";
import { useHabitEntries, useHabits } from "@/lib/habits/store";
import { computeHabitAnalytics } from "@/lib/habits/analytics";
import { formatDateKey } from "@/lib/task-utils";

function StatCard({
  label,
  value,
  tone = "text-foreground",
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface-muted/40 px-3.5 py-3">
      <p className="text-[11px] font-medium tracking-wide text-foreground-muted uppercase">
        {label}
      </p>
      <p className={`mt-1 font-display text-xl font-semibold ${tone}`}>
        {value}
      </p>
    </div>
  );
}

export function HabitAnalyticsPanel() {
  const habits = useHabits();
  const entries = useHabitEntries();
  const [preferences] = useGoalsHabitsPreferences();
  const now = useNow();
  const todayKey = now ? formatDateKey(now) : "";
  const analytics = todayKey
    ? computeHabitAnalytics(habits, entries, todayKey, preferences)
    : null;

  if (!analytics) return null;

  const maxScheduled = Math.max(
    1,
    ...analytics.lastSevenDays.map((day) => day.scheduled),
  );
  const chartWidth = 640;
  const chartHeight = 150;
  const barWidth = 44;
  const gap = (chartWidth - barWidth * 7) / 8;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        <StatCard label="Habits" value={String(analytics.totalHabits)} />
        <StatCard label="Active" value={String(analytics.activeHabits)} tone="text-sky" />
        <StatCard label="Today" value={`${analytics.completedToday}/${analytics.scheduledToday}`} tone="text-accent" />
        <StatCard label="Today %" value={`${analytics.todayCompletionPercent}%`} />
        <StatCard label="Week" value={`${analytics.weeklyConsistency}%`} />
        <StatCard label="Month" value={`${analytics.monthlyConsistency}%`} />
        <StatCard label="Best" value={analytics.bestHabits[0]?.name.slice(0, 10) ?? "—"} />
        <StatCard label="Attention" value={String(analytics.needsAttention.length)} tone={analytics.needsAttention.length > 0 ? "text-clay" : "text-foreground"} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="size-4.5 text-accent" aria-hidden />
              Last 7 days
            </CardTitle>
            <CardDescription>
              Scheduled habits completed per day. Unscheduled days are not
              failures.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <svg viewBox={`0 0 ${chartWidth} ${chartHeight + 34}`} className="w-full" role="img" aria-label="Habit completion over the last seven days">
              {analytics.lastSevenDays.map((day, index) => {
                const height = Math.max(3, (day.scheduled / maxScheduled) * chartHeight);
                const completedHeight = Math.max(
                  day.completed > 0 ? 3 : 0,
                  (day.completed / maxScheduled) * chartHeight,
                );
                const x = gap + index * (barWidth + gap);
                return (
                  <g key={day.dateKey}>
                    <rect x={x} y={8} width={barWidth} height={chartHeight} rx={8} fill="var(--surface-muted)" />
                    <rect x={x} y={8 + chartHeight - height} width={barWidth} height={height} rx={8} fill="var(--butter-soft)" />
                    <rect x={x} y={8 + chartHeight - completedHeight} width={barWidth} height={completedHeight} rx={8} fill="var(--accent)" />
                    <text x={x + barWidth / 2} y={chartHeight + 24} textAnchor="middle" fontSize="11" fill="var(--foreground-muted)">
                      {day.label}
                    </text>
                    <text x={x + barWidth / 2} y={Math.max(20, 4 + chartHeight - completedHeight)} textAnchor="middle" fontSize="10" fill="var(--foreground)">
                      {day.completed}/{day.scheduled}
                    </text>
                  </g>
                );
              })}
            </svg>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flame className="size-4.5 text-clay" aria-hidden />
              Best and needs attention
            </CardTitle>
            <CardDescription>
              Based on each habit&apos;s scheduled history, not raw calendar days.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div>
              <p className="text-xs font-semibold tracking-wide text-foreground-muted uppercase">
                Best performing
              </p>
              {analytics.bestHabits.length === 0 ? (
                <p className="mt-1 text-sm text-foreground-muted">No habit history yet.</p>
              ) : (
                <ul className="mt-2 flex flex-col gap-1.5">
                  {analytics.bestHabits.map((habit) => (
                    <li key={habit.habitId} className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2">
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                        {habit.name}
                      </span>
                      <Badge tone="accent">{habit.percent}%</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-foreground-muted uppercase">
                Needs attention
              </p>
              {analytics.needsAttention.length === 0 ? (
                <p className="mt-1 text-sm text-foreground-muted">
                  Nothing below 50% right now.
                </p>
              ) : (
                <ul className="mt-2 flex flex-col gap-1.5">
                  {analytics.needsAttention.map((habit) => (
                    <li key={habit.habitId} className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2">
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                        {habit.name}
                      </span>
                      <Badge tone="clay">{habit.percent}%</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
