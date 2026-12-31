"use client";

import { Flag, Target, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useGoalCategories } from "@/hooks/use-goal-categories";
import { useTasks } from "@/hooks/use-tasks";
import { useGoals } from "@/lib/goals/store";
import { useNow } from "@/hooks/use-now";
import { computeGoalAnalytics } from "@/lib/goals/analytics";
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

export function GoalAnalyticsPanel() {
  const goals = useGoals();
  const tasks = useTasks();
  const [categories] = useGoalCategories();
  const now = useNow();
  const todayKey = now ? formatDateKey(now) : "";
  const analytics = todayKey
    ? computeGoalAnalytics(goals, tasks, categories, todayKey)
    : null;

  if (!analytics) return null;

  const maxTrend = Math.max(10, ...analytics.monthlyTrend.map((item) => item.progress));

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        <StatCard label="Goals" value={String(analytics.totalGoals)} />
        <StatCard label="Active" value={String(analytics.activeGoals)} tone="text-sky" />
        <StatCard label="Done" value={String(analytics.completedGoals)} tone="text-accent" />
        <StatCard label="Paused" value={String(analytics.pausedGoals)} />
        <StatCard label="Overdue" value={String(analytics.overdueGoals)} tone={analytics.overdueGoals > 0 ? "text-clay" : "text-foreground"} />
        <StatCard label="Progress" value={`${analytics.overallProgress}%`} />
        <StatCard label="On time" value={String(analytics.goalsCompletedOnTime)} />
        <StatCard label="Delayed" value={String(analytics.delayedGoals)} tone={analytics.delayedGoals > 0 ? "text-clay" : "text-foreground"} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="size-4.5 text-accent" aria-hidden />
              Progress by category
            </CardTitle>
            <CardDescription>
              {analytics.milestonesCompleted}/{analytics.milestonesTotal} milestones · {analytics.linkedTasksCompleted}/{analytics.linkedTasksTotal} linked tasks complete
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.byCategory.length === 0 ? (
              <p className="text-sm text-foreground-muted">
                Add goals to see category progress.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {analytics.byCategory.map((category) => (
                  <li key={category.category}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-foreground">
                        {category.label}
                      </span>
                      <span className="text-foreground-muted">
                        {category.completedGoals}/{category.totalGoals} done · {category.averageProgress}%
                      </span>
                    </div>
                    <div
                      className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-muted"
                      role="progressbar"
                      aria-label={`${category.label} average progress`}
                      aria-valuenow={category.averageProgress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${category.averageProgress}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="size-4.5 text-sky" aria-hidden />
              Monthly progress trend
            </CardTitle>
            <CardDescription>
              Average progress of goals targeting each month.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <svg viewBox="0 0 560 180" className="w-full" role="img" aria-label="Goal progress over the last six months">
              {analytics.monthlyTrend.map((item, index) => {
                const barHeight = Math.max(3, (item.progress / maxTrend) * 120);
                const x = 30 + index * 88;
                return (
                  <g key={item.month}>
                    <rect x={x} y={20} width={48} height={120} rx={8} fill="var(--surface-muted)" />
                    <rect x={x} y={20 + 120 - barHeight} width={48} height={barHeight} rx={8} fill="var(--accent)" />
                    <text x={x + 24} y={160} textAnchor="middle" fontSize="11" fill="var(--foreground-muted)">
                      {item.label}
                    </text>
                    <text x={x + 24} y={Math.max(14, 15 + 120 - barHeight)} textAnchor="middle" fontSize="10" fill="var(--foreground)">
                      {item.progress}%
                    </text>
                  </g>
                );
              })}
            </svg>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Flag className="size-4.5 text-clay" aria-hidden />
            Milestones and deadlines
          </CardTitle>
          <CardDescription>
            {analytics.goalsCompletedOnTime} goals completed on or before their
            target date · {analytics.delayedGoals} currently delayed
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Badge tone="accent">
              {analytics.milestonesCompleted} milestones completed
            </Badge>
            <Badge tone="neutral">
              {analytics.milestonesTotal - analytics.milestonesCompleted} remaining
            </Badge>
            <Badge tone="sky">
              {analytics.linkedTasksCompleted}/{analytics.linkedTasksTotal} linked tasks done
            </Badge>
            <Badge tone="butter">
              {analytics.completedGoals} goals completed overall
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
