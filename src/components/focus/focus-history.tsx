"use client";

import { Clock3, Flame, Timer, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useTasks } from "@/hooks/use-tasks";
import { useFocusTimer } from "./focus-timer-provider";
import { PHASE_LABELS } from "@/lib/focus";
import { formatDateKey, formatDateKeyLong } from "@/lib/task-utils";

function Stat({
  label,
  value,
  icon: Icon,
  tone = "text-foreground",
}: {
  label: string;
  value: string;
  icon: typeof Clock3;
  tone?: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface-muted/40 px-4 py-3">
      <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-foreground-muted uppercase">
        <Icon className="size-3.5" aria-hidden />
        {label}
      </p>
      <p className={`mt-1 font-display text-2xl font-semibold ${tone}`}>
        {value}
      </p>
    </div>
  );
}

export function FocusHistory() {
  const { sessions, stats } = useFocusTimer();
  const tasks = useTasks();
  const taskTitle = (id: string | null) =>
    id ? (tasks.find((task) => task.id === id)?.title ?? "Removed task") : "Open focus";
  const maxMinutes = Math.max(30, ...stats.lastSevenDays.map((day) => day.minutes));
  const chartHeight = 150;
  const chartWidth = 640;
  const barWidth = 44;
  const gap = (chartWidth - barWidth * 7) / 8;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Today's focus" value={`${stats.todayMinutes}m`} icon={Clock3} tone="text-accent" />
        <Stat label="Sessions today" value={String(stats.todayCompletedSessions)} icon={Timer} />
        <Stat label="Last 7 days" value={`${stats.weekMinutes}m`} icon={TrendingUp} tone="text-sky" />
        <Stat label="Average session" value={`${stats.averageSessionMinutes}m`} icon={Flame} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Focus history</CardTitle>
          <CardDescription>
            {stats.mostProductiveDay
              ? `Most productive day: ${formatDateKeyLong(stats.mostProductiveDay.dateKey)} · ${stats.mostProductiveDay.minutes} minutes.`
              : "Complete a focus session to see your weekly pattern."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="w-full overflow-x-auto" role="img" aria-label="Focus minutes for the last seven days">
            <svg viewBox={`0 0 ${chartWidth} ${chartHeight + 34}`} className="min-w-[420px]" aria-hidden>
              {stats.lastSevenDays.map((day, index) => {
                const height = Math.max(3, (day.minutes / maxMinutes) * chartHeight);
                const x = gap + index * (barWidth + gap);
                const y = chartHeight - height;
                return (
                  <g key={day.dateKey}>
                    <rect x={x} y={8} width={barWidth} height={chartHeight} rx={8} fill="var(--surface-muted)" />
                    <rect x={x} y={y + 8} width={barWidth} height={height} rx={8} fill="var(--accent)" opacity={day.minutes === 0 ? 0.25 : 0.85} />
                    <text x={x + barWidth / 2} y={chartHeight + 24} textAnchor="middle" fontSize="11" fill="var(--foreground-muted)">
                      {day.label}
                    </text>
                    {day.minutes > 0 ? (
                      <text x={x + barWidth / 2} y={Math.max(20, y + 2)} textAnchor="middle" fontSize="10" fill="var(--foreground)">
                        {day.minutes}m
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </svg>
          </div>
          <p className="mt-2 text-xs text-foreground-muted">
            Last seven days · focus and custom-focus sessions, including interrupted time.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent sessions</CardTitle>
          <CardDescription>Completed, interrupted and skipped sessions are kept on this device.</CardDescription>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border-strong/70 bg-surface-muted/40 px-5 py-8 text-center text-sm text-foreground-muted">
              No focus sessions yet. Start a timer and it will appear here.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-border/70">
              {sessions.slice(0, 12).map((session) => (
                <li key={session.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 first:pt-1">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{taskTitle(session.taskId)}</p>
                    <p className="mt-0.5 text-xs text-foreground-muted">
                      {PHASE_LABELS[session.phase]} · {formatDateKeyLong(formatDateKey(new Date(session.startedAt)))}
                    </p>
                  </div>
                  <Badge tone={session.status === "completed" ? "accent" : session.status === "skipped" ? "neutral" : "clay"}>
                    {session.status}
                  </Badge>
                  <span className="w-20 text-right text-sm font-medium text-foreground">{session.actualMinutes}m</span>
                  <span className="w-24 text-right text-xs text-foreground-muted">planned {session.plannedMinutes}m</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}