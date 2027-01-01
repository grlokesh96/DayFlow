"use client";

import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { motionTransition } from "@/lib/motion";
import {
  formatDateKeyLong,
  formatDurationMinutes,
  formatTime,
  sortTasks,
} from "@/lib/task-utils";
import { cn } from "@/lib/utils";
import type {
  ScheduleTaskChange,
  SchedulingConflict,
  UnscheduledTaskPlan,
} from "@/types/scheduling";
import type { DayTask } from "@/types/task";
import type { ReactNode } from "react";

function ScheduleColumn({
  title,
  tasks,
  changedIds,
  tone,
}: {
  title: string;
  tasks: DayTask[];
  changedIds: ReadonlySet<string>;
  tone: "before" | "after";
}) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-surface-muted/30 p-3">
      <p className="mb-2 text-xs font-semibold tracking-wide text-foreground-muted uppercase">
        {title}
      </p>
      {tasks.length === 0 ? (
        <p className="py-4 text-center text-xs text-foreground-muted">
          Nothing scheduled.
        </p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {tasks.map((task) => {
            const changed = changedIds.has(task.id);
            return (
              <li
                key={`${tone}-${task.id}`}
                className={cn(
                  "rounded-md border px-2.5 py-2 text-xs",
                  changed && tone === "after"
                    ? "border-accent/50 bg-accent-soft/50"
                    : changed
                      ? "border-clay/40 bg-clay-soft/35"
                      : "border-border/70 bg-surface",
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate font-medium text-foreground">
                    {task.title}
                  </span>
                  {changed ? (
                    <Badge tone={tone === "after" ? "accent" : "clay"}>
                      {tone === "after" ? "New" : "Before"}
                    </Badge>
                  ) : null}
                </span>
                <span className="mt-0.5 block text-foreground-muted">
                  {task.date !== "" ? `${formatDateKeyLong(task.date)} · ` : ""}
                  {formatTime(task.startTime)}–{formatTime(task.endTime)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export function SchedulePreviewModal({
  open,
  onClose,
  title,
  description,
  dateKeys,
  originalTasks,
  proposedTasks,
  changes,
  unscheduled = [],
  conflicts = [],
  canApply,
  applyLabel = "Apply changes",
  onApply,
  onRegenerate,
  onRestore,
  extraAction,
  restoreLabel = "Restore previous schedule",
  footerNote,
  extraContent,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  dateKeys: string[];
  originalTasks: DayTask[];
  proposedTasks: DayTask[];
  changes: ScheduleTaskChange[];
  unscheduled?: UnscheduledTaskPlan[];
  conflicts?: SchedulingConflict[];
  canApply: boolean;
  applyLabel?: string;
  onApply: () => void;
  onRegenerate?: () => void;
  onRestore?: () => void;
  extraAction?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
  };
  restoreLabel?: string;
  footerNote?: string;
  extraContent?: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const changedIds = new Set(changes.map((change) => change.taskId));
  const relevant = (tasks: DayTask[]) =>
    sortTasks(
      tasks.filter(
        (task) =>
          task.status !== "cancelled" &&
          (dateKeys.length === 0 || dateKeys.includes(task.date)),
      ),
    );
  const before = relevant(originalTasks);
  const after = relevant(proposedTasks);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      className="sm:max-w-4xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          {onRestore ? (
            <Button variant="secondary" onClick={onRestore}>
              <RotateCcw aria-hidden />
              {restoreLabel}
            </Button>
          ) : null}
          {onRegenerate ? (
            <Button variant="secondary" onClick={onRegenerate}>
              <RefreshCw aria-hidden />
              Regenerate schedule
            </Button>
          ) : null}
          {extraAction ? (
            <Button
              variant="secondary"
              onClick={extraAction.onClick}
              disabled={extraAction.disabled}
            >
              {extraAction.label}
            </Button>
          ) : null}
          <Button variant="primary" onClick={onApply} disabled={!canApply}>
            <Check aria-hidden />
            {applyLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 pb-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
          <Badge tone="neutral">
            <CalendarClock className="size-3.5" aria-hidden />
            {changes.length} {changes.length === 1 ? "change" : "changes"}
          </Badge>
          <span>
            The original schedule stays untouched until you apply this
            proposal.
          </span>
        </div>

        {extraContent}

        <div className="grid gap-3 md:grid-cols-2">
          <ScheduleColumn
            title="Original schedule"
            tasks={before}
            changedIds={changedIds}
            tone="before"
          />
          <ScheduleColumn
            title="Proposed schedule"
            tasks={after}
            changedIds={changedIds}
            tone="after"
          />
        </div>

        {changes.length > 0 ? (
          <section aria-labelledby="schedule-change-summary">
            <h3
              id="schedule-change-summary"
              className="text-sm font-semibold text-foreground"
            >
              What changes
            </h3>
            <ul className="mt-2 flex flex-col gap-1.5">
              {changes.map((change, index) => (
                <motion.li
                  key={change.taskId}
                  initial={reduceMotion ? false : { opacity: 0, x: -5 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    ...motionTransition("fast", reduceMotion),
                    delay: reduceMotion ? 0 : Math.min(index * 0.02, 0.15),
                  }}
                  className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-border bg-surface px-3 py-2 text-xs"
                >
                  <span className="font-medium text-foreground">
                    {change.title}
                  </span>
                  <span className="text-foreground-muted">
                    {change.fromDate !== change.toDate
                      ? `${formatDateKeyLong(change.fromDate)} `
                      : ""}
                    {formatTime(change.fromStart)}–{formatTime(change.fromEnd)}
                  </span>
                  <ArrowRight
                    className="size-3.5 text-foreground-muted"
                    aria-hidden
                  />
                  <span className="font-medium text-accent">
                    {change.toDate !== change.fromDate
                      ? `${formatDateKeyLong(change.toDate)} `
                      : ""}
                    {formatTime(change.toStart)}–{formatTime(change.toEnd)}
                  </span>
                  <span className="w-full text-foreground-muted">
                    {change.reason}
                  </span>
                </motion.li>
              ))}
            </ul>
          </section>
        ) : null}

        {unscheduled.length > 0 ? (
          <section
            aria-labelledby="preview-unscheduled"
            className="rounded-lg border border-clay/35 bg-clay-soft/40 p-4"
          >
            <h3
              id="preview-unscheduled"
              className="flex items-center gap-2 text-sm font-semibold text-foreground"
            >
              <AlertTriangle className="size-4 text-clay" aria-hidden />
              Needs rescheduling or carryover ({unscheduled.length})
            </h3>
            <ul className="mt-2 flex flex-col gap-2">
              {unscheduled.map((item) => (
                <li key={item.taskId} className="text-xs leading-relaxed">
                  <p className="font-medium text-foreground">
                    {item.title} · {formatDurationMinutes(item.requiredMinutes)} needed
                  </p>
                  <p className="text-foreground-muted">{item.reason}</p>
                  <p className="text-foreground-muted">{item.suggestion}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {conflicts.length > 0 ? (
          <section aria-labelledby="preview-conflicts">
            <h3
              id="preview-conflicts"
              className="flex items-center gap-2 text-sm font-semibold text-foreground"
            >
              <AlertTriangle className="size-4 text-clay" aria-hidden />
              Conflicts and checks
            </h3>
            <ul className="mt-2 flex flex-col gap-2">
              {conflicts.map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    "rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed",
                    item.severity === "error"
                      ? "border-danger/30 bg-danger-soft/50"
                      : "border-butter/35 bg-butter-soft/45",
                  )}
                >
                  <p className="font-medium text-foreground">{item.title}</p>
                  <p className="text-foreground-muted">{item.message}</p>
                  {item.suggestion ? (
                    <p className="mt-0.5 text-foreground-muted">
                      {item.suggestion}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {footerNote ? (
          <p className="text-xs leading-relaxed text-foreground-muted">
            {footerNote}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}