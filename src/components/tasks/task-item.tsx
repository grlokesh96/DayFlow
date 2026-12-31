"use client";

import { Bell, Check, Flag } from "lucide-react";
import {
  CATEGORY_ICONS,
  getCategory,
  priorityById,
  statusById,
} from "@/config/tasks";
import { Badge } from "@/components/ui/badge";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  formatDateKeyLong,
  formatDurationMinutes,
  formatTime,
  durationOf,
} from "@/lib/task-utils";
import { NEXT_PRIORITY, type TaskView } from "@/lib/task-filters";
import type { CategoryDefinition, DayTask } from "@/types/task";
import { TaskIndicators } from "@/components/scheduling/task-indicators";
import { activeReminderCount } from "@/lib/reminders/engine";

interface TaskItemProps {
  task: DayTask;
  view: TaskView;
  categories: CategoryDefinition[];
  overdue: boolean;
  onOpen: (task: DayTask) => void;
  onToggle: (task: DayTask) => void;
  onCyclePriority: (task: DayTask) => void;
}

function ToggleButton({
  task,
  onToggle,
}: {
  task: DayTask;
  onToggle: (task: DayTask) => void;
}) {
  const completed = task.status === "completed";
  return (
    <button
      type="button"
      onClick={() => onToggle(task)}
      aria-pressed={completed}
      aria-label={
        completed
          ? `Mark ${task.title} as not started`
          : `Mark ${task.title} complete`
      }
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors",
        completed
          ? "border-accent bg-accent text-accent-foreground"
          : task.status === "in-progress"
            ? "border-sky bg-sky-soft text-sky hover:bg-accent hover:text-accent-foreground"
            : "border-border-strong bg-surface text-transparent hover:border-accent hover:text-accent/60",
      )}
    >
      <Check className="size-3.5" aria-hidden />
    </button>
  );
}

function PriorityButton({
  task,
  onCyclePriority,
}: {
  task: DayTask;
  onCyclePriority: (task: DayTask) => void;
}) {
  const priority = priorityById(task.priority);
  const next = NEXT_PRIORITY[task.priority];
  return (
    <Tooltip label={`Change priority (now ${priority.label})`} side="top">
      <button
        type="button"
        onClick={() => onCyclePriority(task)}
        aria-label={`Change priority from ${priority.label} to ${priorityById(next).label}`}
        className="shrink-0 rounded-full transition hover:brightness-110"
      >
        <Badge tone={priority.badgeTone}>{priority.label}</Badge>
      </button>
    </Tooltip>
  );
}

export function TaskItem({
  task,
  view,
  categories,
  overdue,
  onOpen,
  onToggle,
  onCyclePriority,
}: TaskItemProps) {
  const category = getCategory(categories, task.category);
  const CategoryIcon = CATEGORY_ICONS[category.icon] ?? CATEGORY_ICONS.sparkles;
  const status = statusById(task.status);
  const completed = task.status === "completed";
  const cancelled = task.status === "cancelled";

  const title = (
    <span
      className={cn(
        "min-w-0 truncate text-sm font-medium",
        completed || cancelled ? "text-foreground-muted line-through" : "text-foreground",
        view === "grid" && "font-display text-[17px] font-semibold text-foreground",
        view === "grid" && (completed || cancelled) && "text-foreground-muted",
      )}
    >
      {task.title}
    </span>
  );

  const meta = (
    <span className="truncate text-xs text-foreground-muted">
      {formatDateKeyLong(task.date)} · {formatTime(task.startTime)} – {formatTime(task.endTime)} ·{" "}
      {formatDurationMinutes(durationOf(task))}
    </span>
  );

  const badges = (
    <>
      <Badge tone={category.tone}>
        <CategoryIcon className="size-3.5" aria-hidden />
        {category.label}
      </Badge>
      <Badge tone={status.badgeTone}>{status.label}</Badge>
      {overdue ? <Badge tone="danger">Overdue</Badge> : null}
      <TaskIndicators task={task} limit={2} />
      {activeReminderCount(task) > 0 && !completed && !cancelled ? (
        <Badge tone="lilac">
          <Bell className="size-3" aria-hidden />
          {activeReminderCount(task) > 1 ? activeReminderCount(task) : "Reminder"}
        </Badge>
      ) : null}
      {task.deadline && !completed && !cancelled ? (
        <Badge tone="neutral">
          <Flag className="size-3" aria-hidden />
          Due {formatDateKeyLong(task.deadline)}
        </Badge>
      ) : null}
    </>
  );

  const openButton = (children: React.ReactNode, className?: string) => (
    <button
      type="button"
      onClick={() => onOpen(task)}
      aria-label={`View details for ${task.title}`}
      className={cn("min-w-0 flex-1 text-left", className)}
    >
      {children}
    </button>
  );

  if (view === "grid") {
    return (
      <li className="flex h-full flex-col gap-3 rounded-xl border border-border bg-surface p-5 shadow-paper transition duration-200 hover:-translate-y-0.5 hover:shadow-lifted">
        <div className="flex items-center justify-between gap-2">
          <ToggleButton task={task} onToggle={onToggle} />
          <PriorityButton task={task} onCyclePriority={onCyclePriority} />
        </div>
        {openButton(
          <span className="flex flex-col gap-1.5">
            {title}
            {task.description ? (
              <span className="line-clamp-2 text-sm leading-relaxed text-foreground-muted">
                {task.description}
              </span>
            ) : null}
            {meta}
          </span>,
        )}
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">{badges}</div>
      </li>
    );
  }

  if (view === "compact") {
    return (
      <li className="flex items-center gap-2.5 px-3 py-1.5">
        <ToggleButton task={task} onToggle={onToggle} />
        <button
          type="button"
          onClick={() => onOpen(task)}
          aria-label={`View details for ${task.title}`}
          className="flex min-w-0 flex-1 items-baseline gap-2 text-left"
        >
          {title}
          <span className="hidden shrink-0 text-xs text-foreground-muted sm:inline">
            {formatTime(task.startTime)} · {formatDurationMinutes(durationOf(task))}
          </span>
        </button>
        <span className="hidden md:inline-flex">
          <Badge tone={category.tone}>{category.label}</Badge>
        </span>
        <Badge tone={status.badgeTone} className="hidden sm:inline-flex">
          {status.label}
        </Badge>
        <PriorityButton task={task} onCyclePriority={onCyclePriority} />
      </li>
    );
  }

  // List view
  return (
    <li className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
      <span className="mt-0.5">
        <ToggleButton task={task} onToggle={onToggle} />
      </span>
      {openButton(
        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {title}
            {overdue ? <Badge tone="danger">Overdue</Badge> : null}
          </span>
          {task.description ? (
            <span className="line-clamp-1 text-sm text-foreground-muted">{task.description}</span>
          ) : null}
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {meta}
            {badges}
          </span>
        </span>,
      )}
      <PriorityButton task={task} onCyclePriority={onCyclePriority} />
    </li>
  );
}
