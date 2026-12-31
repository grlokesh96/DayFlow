"use client";

import { Bell, CalendarDays, Check, Clock3, Flag, MoveRight, Pencil, Play, RotateCcw, Target, Trash2 } from "lucide-react";
import { CATEGORY_ICONS, getCategory, priorityById, statusById } from "@/config/tasks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/input";
import { TASK_STATUSES } from "@/config/tasks";
import { useCategories } from "@/hooks/use-categories";
import { formatFullDate } from "@/lib/date";
import {
  formatDateKeyLong,
  formatDurationMinutes,
  formatTime,
  durationOf,
} from "@/lib/task-utils";
import type { DayTask, TaskStatus } from "@/types/task";
import { TaskIndicators } from "@/components/scheduling/task-indicators";
import { useGoals } from "@/lib/goals/store";
import { activeReminderCount } from "@/lib/reminders/engine";
import { reminderOffsetLabel } from "@/lib/reminders/preferences";

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${formatFullDate(date)} · ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

export function TaskDetailsModal({
  task,
  overdue,
  onClose,
  onEdit,
  onToggle,
  onDeleteRequest,
  onStatusChange,
  onReschedule,
  onStartFocus,
}: {
  task: DayTask | null;
  overdue: boolean;
  onClose: () => void;
  onEdit: (task: DayTask) => void;
  onToggle: (task: DayTask) => void;
  onDeleteRequest: (task: DayTask) => void;
  onStatusChange?: (task: DayTask, status: TaskStatus) => void;
  onReschedule?: (task: DayTask) => void;
  onStartFocus?: (task: DayTask) => void;
}) {
  const [categories] = useCategories();
  const goals = useGoals();
  const linkedGoal = task?.goalId
    ? (goals.find((goal) => goal.id === task.goalId) ?? null)
    : null;
  const category = task ? getCategory(categories, task.category) : null;
  const priority = task ? priorityById(task.priority) : null;
  const statusInfo = task ? statusById(task.status) : null;
  const CategoryIcon = category ? (CATEGORY_ICONS[category.icon] ?? CATEGORY_ICONS.sparkles) : null;
  const completed = task?.status === "completed";

  return (
    <Modal
      open={task !== null}
      onClose={onClose}
      title={task?.title ?? "Activity"}
      description={task ? `${formatTime(task.startTime)} – ${formatTime(task.endTime)} · ${formatDurationMinutes(durationOf(task))}` : undefined}
      footer={
        task ? (
          <>
            <Button
              variant="ghost"
              onClick={() => onDeleteRequest(task)}
              className="mr-auto text-danger hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 aria-hidden />
              Delete
            </Button>
            {onStartFocus && !completed ? (
              <Button variant="secondary" onClick={() => onStartFocus(task)}>
                <Play aria-hidden />
                Focus
              </Button>
            ) : null}
            {onReschedule ? (
              <Button variant="secondary" onClick={() => onReschedule(task)}>
                <MoveRight aria-hidden />
                Reschedule
              </Button>
            ) : null}
            <Button variant="secondary" onClick={() => onToggle(task)}>
              {completed ? <RotateCcw aria-hidden /> : <Check aria-hidden />}
              {completed ? "Mark as not done" : "Mark complete"}
            </Button>
            <Button variant="primary" onClick={() => onEdit(task)}>
              <Pencil aria-hidden />
              Edit activity
            </Button>
          </>
        ) : undefined
      }
    >
      {task && category && priority && statusInfo && CategoryIcon ? (
        <div className="flex flex-col gap-4 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={category.tone}>
              <CategoryIcon className="size-3.5" aria-hidden />
              {category.label}
            </Badge>
            <Badge tone={priority.badgeTone}>{priority.label} priority</Badge>
            <Badge tone={statusInfo.badgeTone}>{statusInfo.label}</Badge>
            {overdue ? <Badge tone="danger">Overdue</Badge> : null}
            <TaskIndicators task={task} />
          </div>

          {task.description ? (
            <p className="text-sm leading-relaxed text-foreground-muted">{task.description}</p>
          ) : null}

          <dl className="flex flex-col gap-2.5 text-sm">
            <div className="flex items-start gap-2.5">
              <CalendarDays className="mt-0.5 size-4 shrink-0 text-foreground-muted" aria-hidden />
              <div>
                <dt className="sr-only">Date</dt>
                <dd className="text-foreground">{formatDateKeyLong(task.date)}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Clock3 className="mt-0.5 size-4 shrink-0 text-foreground-muted" aria-hidden />
              <div>
                <dt className="sr-only">Time</dt>
                <dd className="text-foreground">
                  {formatTime(task.startTime)} – {formatTime(task.endTime)}
                  <span className="text-foreground-muted"> · {formatDurationMinutes(durationOf(task))}</span>
                </dd>
              </div>
            </div>
            {task.deadline ? (
              <div className="flex items-start gap-2.5">
                <Flag className="mt-0.5 size-4 shrink-0 text-foreground-muted" aria-hidden />
                <div>
                  <dt className="sr-only">Deadline</dt>
                  <dd className="text-foreground">
                    Deadline: {formatDateKeyLong(task.deadline)}
                  </dd>
                </div>
              </div>
            ) : null}
            {linkedGoal ? (
              <div className="flex items-center gap-2 rounded-lg bg-lilac-soft/45 px-3.5 py-2.5">
                <Target className="size-4 shrink-0 text-lilac" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-foreground-muted">
                    Linked goal
                  </p>
                  <p className="truncate text-sm font-medium text-foreground">
                    {linkedGoal.title}
                  </p>
                </div>
                <Badge tone="lilac">{linkedGoal.status.replace("-", " ")}</Badge>
              </div>
            ) : null}

            {task.reminders && task.reminders.length > 0 ? (
              <div className="rounded-lg bg-surface-muted/50 px-3.5 py-2.5">
                <p className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <Bell className="size-3.5 text-accent" aria-hidden />
                  {activeReminderCount(task)} active {activeReminderCount(task) === 1 ? "reminder" : "reminders"}
                </p>
                <ul className="mt-1.5 flex flex-col gap-1">
                  {task.reminders.map((reminder) => (
                    <li
                      key={reminder.id}
                      className="text-xs text-foreground-muted"
                    >
                      {reminder.enabled ? "" : "Paused · "}
                      {reminder.customTime
                        ? `At ${reminder.customTime} on ${formatDateKeyLong(task.date)}`
                        : reminderOffsetLabel(reminder.offsetMinutes)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {task.carryover ? (
              <div className="rounded-lg bg-clay-soft/45 px-3.5 py-2.5 text-xs leading-relaxed text-foreground-muted">
                <p className="font-medium text-foreground">
                  Carried from {formatDateKeyLong(task.carryover.lastCarriedFromDate)}
                </p>
                <p className="mt-0.5">
                  Originally scheduled {formatDateKeyLong(task.carryover.originalDate)} · {task.carryover.reason}
                </p>
              </div>
            ) : null}
            {task.lastScheduleChange ? (
              <div className="rounded-lg bg-surface-muted/50 px-3.5 py-2.5 text-xs leading-relaxed text-foreground-muted">
                <p className="font-medium text-foreground">
                  Last schedule change
                </p>
                <p className="mt-0.5">
                  {task.lastScheduleChange.reason} · {formatTimestamp(task.lastScheduleChange.at)}
                </p>
              </div>
            ) : null}
            <div className="text-xs text-foreground-muted">
              {task.createdAt ? <p>Created {formatTimestamp(task.createdAt)}</p> : null}
              {task.completedAt ? <p className="mt-0.5">Completed {formatTimestamp(task.completedAt)}</p> : null}
            </div>
          </dl>

          {onStatusChange ? (
            <Field label="Status" htmlFor="details-status">
              <Select
                id="details-status"
                value={task.status}
                onChange={(e) => onStatusChange(task, e.target.value as TaskStatus)}
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}

          {task.notes ? (
            <div className="rounded-lg bg-surface-muted/50 px-4 py-3">
              <p className="text-xs font-medium text-foreground-muted">Notes</p>
              <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-foreground">{task.notes}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
