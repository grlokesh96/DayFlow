"use client";

import { CalendarDays, Check, Clock3, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { categoryById, priorityById } from "@/config/tasks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
  formatDateKeyLong,
  formatDurationMinutes,
  formatTime,
  durationOf,
} from "@/lib/task-utils";
import type { DayTask } from "@/types/task";

export function TaskDetailsModal({
  task,
  overdue,
  onClose,
  onEdit,
  onToggle,
  onDeleteRequest,
}: {
  task: DayTask | null;
  overdue: boolean;
  onClose: () => void;
  onEdit: (task: DayTask) => void;
  onToggle: (task: DayTask) => void;
  onDeleteRequest: (task: DayTask) => void;
}) {
  const category = task ? categoryById(task.category) : null;
  const priority = task ? priorityById(task.priority) : null;
  const CategoryIcon = category?.icon;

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
            <Button variant="secondary" onClick={() => onToggle(task)}>
              {task.completed ? <RotateCcw aria-hidden /> : <Check aria-hidden />}
              {task.completed ? "Mark as not done" : "Mark complete"}
            </Button>
            <Button variant="primary" onClick={() => onEdit(task)}>
              <Pencil aria-hidden />
              Edit activity
            </Button>
          </>
        ) : undefined
      }
    >
      {task && category && priority && CategoryIcon ? (
        <div className="flex flex-col gap-4 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={category.badgeTone}>
              <CategoryIcon className="size-3.5" aria-hidden />
              {category.label}
            </Badge>
            <Badge tone={priority.badgeTone}>{priority.label} priority</Badge>
            {task.completed ? (
              <Badge tone="accent">Completed</Badge>
            ) : overdue ? (
              <Badge tone="danger">Overdue</Badge>
            ) : (
              <Badge tone="butter">Pending</Badge>
            )}
          </div>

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
          </dl>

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
