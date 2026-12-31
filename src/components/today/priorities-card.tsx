"use client";

import { Check, Flag, Plus } from "lucide-react";
import { priorityById } from "@/config/tasks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import { formatTime, timeToMinutes } from "@/lib/task-utils";
import type { DayTask } from "@/types/task";
import { TaskIndicators } from "@/components/scheduling/task-indicators";

export function sortByPriority(tasks: DayTask[]): DayTask[] {
  return [...tasks].sort((a, b) => {
    const rank = priorityById(a.priority).rank - priorityById(b.priority).rank;
    if (rank !== 0) return rank;
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  });
}

export function PrioritiesCard({
  title,
  tasks,
  overdueIds,
  onToggle,
  onOpen,
  onAdd,
}: {
  title: string;
  tasks: DayTask[];
  overdueIds: ReadonlySet<string>;
  onToggle: (task: DayTask) => void;
  onOpen: (task: DayTask) => void;
  onAdd: () => void;
}) {
  const sorted = sortByPriority(tasks);
  const openHigh = sorted.filter((t) => t.priority === "high" && t.status !== "completed").length;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>{title}</CardTitle>
          <p className="mt-1 text-sm text-foreground-muted">
            {sorted.length === 0
              ? "What matters most today"
              : `${openHigh} high-priority ${openHigh === 1 ? "item" : "items"} still open`}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={onAdd}>
          <Plus aria-hidden />
          Add
        </Button>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {sorted.length === 0 ? (
          <EmptyState
            icon={Flag}
            title="No priorities yet"
            description="Add your first activity and mark it high priority to pin it here."
            action={
              <Button variant="primary" size="sm" onClick={onAdd}>
                <Plus aria-hidden />
                Add activity
              </Button>
            }
          />
        ) : (
          <ul className="flex flex-col divide-y divide-border/70">
            {sorted.map((task) => {
              const priority = priorityById(task.priority);
              return (
                <li key={task.id} className="flex items-center gap-3 py-3 first:pt-1 last:pb-1">
                  <button
                    type="button"
                    onClick={() => onToggle(task)}
                    aria-pressed={task.status === "completed"}
                    aria-label={task.status === "completed" ? `Mark ${task.title} as not done` : `Mark ${task.title} complete`}
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                      task.status === "completed"
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-border-strong bg-surface text-transparent hover:border-accent hover:text-accent/60",
                    )}
                  >
                    <Check className="size-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpen(task)}
                    className="min-w-0 flex-1 text-left"
                    aria-label={`View details for ${task.title}`}
                  >
                    <span
                      className={cn(
                        "block truncate text-sm font-medium",
                        task.status === "completed" ? "text-foreground-muted line-through" : "text-foreground",
                      )}
                    >
                      {task.title}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1">
                      <span className="text-xs text-foreground-muted">
                        {formatTime(task.startTime)} – {formatTime(task.endTime)}
                        {overdueIds.has(task.id) ? " · Overdue" : ""}
                      </span>
                      <TaskIndicators task={task} limit={1} />
                    </span>
                  </button>
                  <Badge tone={priority.badgeTone} className="shrink-0">
                    {priority.label}
                  </Badge>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
