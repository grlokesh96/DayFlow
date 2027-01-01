"use client";

import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Hourglass,
  ListTodo,
  Target,
  Timer,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { ProgressRing } from "@/components/ui/progress-ring";
import { cn } from "@/lib/utils";
import {
  formatDurationMinutes,
  formatHours,
  type DayStats,
} from "@/lib/task-utils";

function StatRow({
  icon: Icon,
  label,
  value,
  toneClass,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  toneClass?: string;
}) {
  return (
    <li className="flex items-center gap-2 text-sm">
      <Icon className={cn("size-4 shrink-0", toneClass ?? "text-foreground-muted")} aria-hidden />
      <span className="flex-1 text-foreground-muted">{label}</span>
      <span className="font-semibold tabular-nums text-foreground">{value}</span>
    </li>
  );
}

function OverviewCard({
  icon: Icon,
  iconClass,
  label,
  children,
}: {
  icon: LucideIcon;
  iconClass: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <StaggerItem className="h-full">
      <Card className="flex h-full flex-col gap-4 p-6 transition-shadow duration-200 ease-standard hover:shadow-lifted">
        <div className="flex items-center gap-2.5">
          <span className={cn("flex size-9 items-center justify-center rounded-full", iconClass)}>
            <Icon className="size-4.5" aria-hidden />
          </span>
          <h3 className="text-sm font-semibold text-foreground">{label}</h3>
        </div>
        {children}
      </Card>
    </StaggerItem>
  );
}

function achievementText(stats: DayStats): string {
  if (stats.total === 0) return "No tasks scheduled yet";
  if (stats.completionPercent === 100) return "All done — nice work";
  if (stats.completionPercent >= 75) return "Almost there";
  if (stats.completionPercent >= 50) return "More than halfway there";
  if (stats.completed > 0) return "Under way";
  return "Ready when you are";
}

export function OverviewCards({ stats }: { stats: DayStats }) {
  return (
    <section aria-label="Day overview">
      <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <OverviewCard icon={ListTodo} iconClass="bg-accent-soft text-accent" label="Today's tasks">
        <p className="font-display text-[34px] leading-none font-semibold tracking-tight tabular-nums text-foreground">
          {stats.total}
          <span className="ml-2 text-base font-normal text-foreground-muted">
            {stats.total === 1 ? "task" : "tasks"}
          </span>
        </p>
        <ul className="flex flex-col gap-2">
          <StatRow icon={CheckCircle2} label="Completed" value={String(stats.completed)} toneClass="text-accent" />
          <StatRow icon={Hourglass} label="Pending" value={String(stats.pending)} toneClass="text-butter" />
          <StatRow
            icon={AlertCircle}
            label="Overdue"
            value={String(stats.overdue)}
            toneClass={stats.overdue > 0 ? "text-danger" : "text-foreground-muted"}
          />
        </ul>
      </OverviewCard>

      <OverviewCard icon={Clock3} iconClass="bg-sky-soft text-sky" label="Scheduled time">
        <p className="font-display text-[34px] leading-none font-semibold tracking-tight tabular-nums text-foreground">
          {formatHours(stats.scheduledMinutes)}
        </p>
        <ul className="flex flex-col gap-2">
          <StatRow icon={Clock3} label="Planned" value={formatHours(stats.scheduledMinutes)} toneClass="text-sky" />
          <StatRow icon={CheckCircle2} label="Time spent" value={formatHours(stats.completedMinutes)} toneClass="text-accent" />
          <StatRow icon={Hourglass} label="Available" value={formatHours(stats.availableMinutes)} toneClass="text-foreground-muted" />
        </ul>
      </OverviewCard>

      <OverviewCard icon={Target} iconClass="bg-lilac-soft text-lilac" label="Daily productivity">
        <div className="flex items-center gap-4">
          <ProgressRing value={stats.completionPercent} label="Daily completion" tone="lilac" size={76} strokeWidth={8}>
            <span className="text-center leading-none">
              <span className="block text-base font-bold text-foreground">{stats.completionPercent}%</span>
            </span>
          </ProgressRing>
          <div className="min-w-0">
            <p className="font-display text-lg leading-snug font-semibold text-foreground">
              {achievementText(stats)}
            </p>
            <p className="mt-1 text-sm text-foreground-muted">
              {stats.completed} of {stats.total} activities complete
            </p>
          </div>
        </div>
      </OverviewCard>

      <OverviewCard icon={Timer} iconClass="bg-butter-soft text-butter" label="Focus time">
        <p className="font-display text-[34px] leading-none font-semibold tracking-tight tabular-nums text-foreground">
          {formatDurationMinutes(stats.focusMinutes)}
        </p>
        <ul className="flex flex-col gap-2">
          <StatRow icon={Timer} label="Focus sessions" value={String(stats.focusTasks)} toneClass="text-butter" />
          <StatRow icon={Hourglass} label="Average session" value={formatDurationMinutes(stats.averageFocusMinutes)} />
          <StatRow icon={CheckCircle2} label="Completed focus" value={formatDurationMinutes(stats.completedFocusMinutes)} toneClass="text-accent" />
        </ul>
        {stats.focusTasks === 0 ? (
          <p className="text-xs leading-relaxed text-foreground-muted">
            Tag an activity as a focus session to track deep-work time here.
          </p>
        ) : null}
      </OverviewCard>
      </Stagger>
    </section>
  );
}
