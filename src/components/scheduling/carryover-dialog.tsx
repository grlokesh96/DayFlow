"use client";

import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { applyTaskScheduleMutations } from "@/hooks/use-tasks";
import {
  appendScheduleHistory,
  carryoverDeadlineCount,
  executeCarryover,
  nextCalendarDay,
  prepareScheduleApplication,
  previewCarryover,
} from "@/lib/scheduling";
import {
  formatDateKeyLong,
  formatDurationMinutes,
  formatTime,
} from "@/lib/task-utils";
import type { SchedulingPreferences } from "@/types/scheduling";
import type { DayTask } from "@/types/task";
import type { CalendarEvent } from "@/types/calendar";

export function CarryoverDialog({
  open,
  tasks,
  sourceDate,
  taskIds,
  reason,
  preferences,
  calendarEvents = [],
  onClose,
  onApplied,
}: {
  open: boolean;
  tasks: DayTask[];
  sourceDate: string;
  taskIds: string[];
  reason: string;
  preferences: SchedulingPreferences;
  calendarEvents?: CalendarEvent[];
  onClose: () => void;
  onApplied: (message: string) => void;
}) {
  const signature = `${open}|${sourceDate}|${taskIds.join(",")}`;
  const [previousSignature, setPreviousSignature] = useState(signature);
  const [targetDate, setTargetDate] = useState(() =>
    nextCalendarDay(sourceDate),
  );
  const [acknowledgeDeadline, setAcknowledgeDeadline] = useState(false);

  if (signature !== previousSignature) {
    setPreviousSignature(signature);
    if (open) {
      setTargetDate(nextCalendarDay(sourceDate));
      setAcknowledgeDeadline(false);
    }
  }

  const options = useMemo(
    () => ({ taskIds, sourceDate, targetDate, reason, acknowledgeDeadline }),
    [taskIds, sourceDate, targetDate, reason, acknowledgeDeadline],
  );
  const preview = useMemo(
    () => previewCarryover(tasks, options, preferences, calendarEvents),
    [tasks, options, preferences, calendarEvents],
  );
  const deadlineWarnings = carryoverDeadlineCount(preview);

  const apply = () => {
    if (!preview.canApply) return;
    const appliedAt = new Date().toISOString();
    const executed = executeCarryover(tasks, preview, options, appliedAt);
    if (executed.changedTaskIds.length === 0) {
      onApplied("Nothing was carried over — the tasks may have already moved.");
      onClose();
      return;
    }
    const prepared = prepareScheduleApplication({
      beforeTasks: tasks,
      proposedTasks: executed.tasks,
      changedTaskIds: executed.changedTaskIds,
      source: "carryover",
      reason,
      dateKey: sourceDate,
      at: appliedAt,
      markChanges: false,
    });
    applyTaskScheduleMutations(prepared.mutations);
    appendScheduleHistory(prepared.batch);
    onApplied(
      `${executed.changedTaskIds.length} ${executed.changedTaskIds.length === 1 ? "task" : "tasks"} carried to ${formatDateKeyLong(targetDate)}.`,
    );
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Carry over tasks"
      description="Move unfinished work to another day without losing its details. Existing task records are updated, not duplicated."
      className="sm:max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={apply} disabled={!preview.canApply}>
            <Check aria-hidden />
            Apply carryover
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 pb-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Button
            variant="secondary"
            onClick={() => setTargetDate(nextCalendarDay(sourceDate))}
            className="justify-start"
          >
            <CalendarDays aria-hidden />
            <span className="flex flex-col items-start">
              <span>Carry to tomorrow</span>
              <span className="text-[11px] font-normal text-foreground-muted">
                {formatDateKeyLong(nextCalendarDay(sourceDate))}
              </span>
            </span>
          </Button>
          <Field label="Choose another date" htmlFor="carryover-date">
            <Input
              id="carryover-date"
              type="date"
              value={targetDate}
              onChange={(event) => setTargetDate(event.target.value)}
            />
          </Field>
        </div>

        <p className="text-xs leading-relaxed text-foreground-muted">
          From {formatDateKeyLong(sourceDate)} to{" "}
          <strong className="font-medium text-foreground">
            {formatDateKeyLong(targetDate)}
          </strong>
          . The scheduler checks the destination day and keeps the full
          remaining duration.
        </p>

        {preview.items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border-strong/70 bg-surface-muted/40 px-4 py-6 text-center text-sm text-foreground-muted">
            No unfinished tasks are eligible for carryover from this day.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {preview.items.map((item) => (
              <li
                key={item.taskId}
                className="rounded-lg border border-border bg-surface px-4 py-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <p className="min-w-0 flex-1 text-sm font-medium text-foreground">
                    {item.title}
                  </p>
                  <Badge tone={item.priority === "high" ? "clay" : "neutral"}>
                    {item.priority} priority
                  </Badge>
                  <Badge tone={item.canCarry ? "accent" : "danger"}>
                    {item.canCarry ? "Fits" : "No slot"}
                  </Badge>
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-foreground-muted">
                  <Clock3 className="size-3.5" aria-hidden />
                  {formatTime(item.startTime)}–{formatTime(item.endTime)} ·{" "}
                  {formatDurationMinutes(item.durationMinutes)}
                  <ArrowRight className="size-3" aria-hidden />
                  {formatDateKeyLong(item.targetDate)}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                  {item.reason}
                </p>
                {item.deadlineWarning ? (
                  <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-clay">
                    <AlertTriangle
                      className="mt-0.5 size-3.5 shrink-0"
                      aria-hidden
                    />
                    {item.deadlineWarning}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {deadlineWarnings > 0 ? (
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-clay/35 bg-clay-soft/45 px-4 py-3">
            <input
              type="checkbox"
              checked={acknowledgeDeadline}
              onChange={(event) => setAcknowledgeDeadline(event.target.checked)}
              className="mt-1 size-4 accent-[var(--accent)]"
            />
            <span>
              <span className="block text-sm font-medium text-foreground">
                Keep the existing deadlines and carry over anyway
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-foreground-muted">
                The deadline will not be changed. To pick a new deadline,
                cancel and edit the task explicitly instead.
              </span>
            </span>
          </label>
        ) : null}

        {preview.items.some((item) => !item.canCarry) ? (
          <p className="rounded-lg border border-butter/35 bg-butter-soft/45 px-4 py-3 text-xs leading-relaxed text-foreground-muted">
            Choose another date or shorten another flexible activity on that
            day. The task will not be dropped or have its duration reduced.
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
