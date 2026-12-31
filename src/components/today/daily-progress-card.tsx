"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  TIMELINE_END_MINUTES,
  TIMELINE_START_MINUTES,
  formatDurationMinutes,
  formatHours,
  type DayStats,
} from "@/lib/task-utils";

/** Two-segment donut: completed activities (sage) vs remaining (butter). */
function ProgressDonut({ percent }: { percent: number }) {
  const size = 132;
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, percent));
  const doneLength = (clamped / 100) * circumference;
  const remainingLength = circumference - doneLength;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-hidden>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--surface-muted)" strokeWidth={stroke} />
        {clamped > 0 && clamped < 100 ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--butter)"
            strokeWidth={stroke}
            strokeDasharray={`${remainingLength} ${circumference}`}
            strokeDashoffset={-doneLength}
          />
        ) : null}
        {clamped > 0 ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${doneLength} ${circumference}`}
          />
        ) : null}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-[26px] leading-none font-semibold text-foreground">{Math.round(clamped)}%</span>
        <span className="mt-1 text-[11px] text-foreground-muted">complete</span>
      </div>
    </div>
  );
}

export function DailyProgressCard({ stats }: { stats: DayStats }) {
  const windowMinutes = TIMELINE_END_MINUTES - TIMELINE_START_MINUTES;
  const plannedPercent = windowMinutes === 0 ? 0 : (stats.scheduledMinutes / windowMinutes) * 100;
  const focusPercent = stats.focusMinutes === 0 ? 0 : (stats.completedFocusMinutes / stats.focusMinutes) * 100;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Daily progress</CardTitle>
        <p className="text-sm text-foreground-muted">How the day is shaping up, from your actual schedule.</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-5">
          <ProgressDonut percent={stats.completionPercent} />
          <ul className="flex min-w-44 flex-1 flex-col gap-2.5 text-sm">
            <li className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-foreground-muted">
                <span className="size-2.5 rounded-full bg-accent" aria-hidden /> Completed
              </span>
              <span className="font-semibold text-foreground">{stats.completed} activities</span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-foreground-muted">
                <span className="size-2.5 rounded-full bg-butter" aria-hidden /> Remaining
              </span>
              <span className="font-semibold text-foreground">{stats.pending} activities</span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-foreground-muted">
                <span className="size-2.5 rounded-full bg-surface-muted ring-1 ring-border" aria-hidden /> Free time
              </span>
              <span className="font-semibold text-foreground">{formatHours(stats.availableMinutes)}</span>
            </li>
          </ul>
        </div>

        <div className="flex flex-col gap-4">
          <Progress
            value={plannedPercent}
            label={`Planned hours · ${formatHours(stats.scheduledMinutes)} of ${formatHours(windowMinutes)} window`}
            tone="accent"
            showValue
          />
          <Progress
            value={focusPercent}
            label={`Focus completed · ${formatDurationMinutes(stats.completedFocusMinutes)} of ${formatDurationMinutes(stats.focusMinutes)} planned`}
            tone="butter"
            showValue
          />
        </div>
      </CardContent>
    </Card>
  );
}
