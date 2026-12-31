"use client";

import {
  ArrowRight,
  CalendarDays,
  Clock3,
  MoveRight,
  RotateCcw,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { applyTaskScheduleMutations } from "@/hooks/use-tasks";
import {
  appendScheduleHistory,
  prepareScheduleApplication,
  proposeTaskMove,
} from "@/lib/scheduling";
import {
  addDaysToKey,
  formatDateKeyLong,
  formatDurationMinutes,
  formatTime,
  schedulingDurationOf,
  timeToMinutes,
} from "@/lib/task-utils";
import type {
  SchedulingPreferences,
  TaskMoveProposal,
} from "@/types/scheduling";
import type { DayTask } from "@/types/task";
import type { CalendarEvent } from "@/types/calendar";
import { SchedulePreviewModal } from "./schedule-preview-modal";

export function RescheduleTaskModal({
  open,
  task,
  tasks,
  preferences,
  calendarEvents = [],
  onClose,
  onApplied,
}: {
  open: boolean;
  task: DayTask | null;
  tasks: DayTask[];
  preferences: SchedulingPreferences;
  calendarEvents?: CalendarEvent[];
  onClose: () => void;
  onApplied: (message: string) => void;
}) {
  const signature = `${open}|${task?.id ?? ""}|${task?.date ?? ""}|${task?.startTime ?? ""}|${task?.endTime ?? ""}`;
  const [previousSignature, setPreviousSignature] = useState(signature);
  const [date, setDate] = useState(task?.date ?? "");
  const [startTime, setStartTime] = useState(task?.startTime ?? "09:00");
  const [duration, setDuration] = useState(
    task ? schedulingDurationOf(task) : preferences.preferredTaskDuration,
  );
  const [proposal, setProposal] = useState<TaskMoveProposal | null>(null);
  const [error, setError] = useState("");

  if (signature !== previousSignature) {
    setPreviousSignature(signature);
    if (open && task) {
      setDate(task.date);
      setStartTime(task.startTime);
      setDuration(schedulingDurationOf(task));
      setProposal(null);
      setError("");
    }
  }

  const endTime = useMemo(() => {
    const start = timeToMinutes(startTime);
    return `${String(Math.floor((start + duration) / 60)).padStart(2, "0")}:${String((start + duration) % 60).padStart(2, "0")}`;
  }, [startTime, duration]);

  const buildProposal = (
    targetDate: string,
    reason: string,
  ): TaskMoveProposal | null => {
    if (!task) return null;
    if (duration < 5) {
      setError("Choose a duration of at least 5 minutes.");
      return null;
    }
    setError("");
    return proposeTaskMove(
      tasks,
      {
        taskId: task.id,
        dateKey: targetDate,
        startTime,
        endTime,
        source: "manual-reschedule",
        reason,
        confirmedFixedMove: true,
      },
      preferences,
      calendarEvents,
    );
  };

  const openPreview = (targetDate: string, reason: string) => {
    const next = buildProposal(targetDate, reason);
    if (!next) return;
    setProposal(next);
  };

  const applyProposal = () => {
    if (!proposal || !proposal.canApply) return;
    const prepared = prepareScheduleApplication({
      beforeTasks: tasks,
      proposedTasks: proposal.proposedTasks,
      changedTaskIds: proposal.changes.map((change) => change.taskId),
      source: "manual-reschedule",
      reason:
        proposal.changes.length > 1
          ? "Manual reschedule with schedule reflow."
          : `Rescheduled “${task?.title ?? "activity"}”.`,
      dateKey: proposal.targetDateKey,
    });
    applyTaskScheduleMutations(prepared.mutations);
    appendScheduleHistory(prepared.batch);
    onApplied(
      `Rescheduled “${task?.title ?? "activity"}” to ${formatDateKeyLong(proposal.targetDateKey)} at ${formatTime(proposal.proposedTasks.find((item) => item.id === task?.id)?.startTime ?? startTime)}.`,
    );
    setProposal(null);
    onClose();
  };

  const quickMoves = task
    ? [
        {
          label: "Move to tomorrow",
          date: addDaysToKey(task.date, 1),
          reason: "Moved manually to tomorrow.",
        },
        {
          label: "Move to next week",
          date: addDaysToKey(task.date, 7),
          reason: "Moved manually to next week.",
        },
      ]
    : [];

  return (
    <>
      <Modal
        open={open && proposal === null}
        onClose={onClose}
        title="Reschedule task"
        description={
          task
            ? `Change the day, start time or duration for “${task.title}”. The full duration is preserved unless you change it.`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() =>
                openPreview(
                  date,
                  `Rescheduled manually to ${formatDateKeyLong(date)} at ${formatTime(startTime)}.`,
                )
              }
            >
              <MoveRight aria-hidden />
              Preview reschedule
            </Button>
          </>
        }
      >
        {task ? (
          <div className="flex flex-col gap-5 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                tone={task.schedulingType === "flexible" ? "sky" : "neutral"}
              >
                {task.schedulingType === "flexible"
                  ? "Flexible"
                  : "Fixed time"}
              </Badge>
              <span className="text-xs text-foreground-muted">
                Currently {formatDateKeyLong(task.date)} · {formatTime(task.startTime)}–{formatTime(task.endTime)}
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {quickMoves.map((quick) => (
                <Button
                  key={quick.label}
                  variant="secondary"
                  onClick={() => openPreview(quick.date, quick.reason)}
                  className="justify-start"
                >
                  <CalendarDays aria-hidden />
                  <span className="flex flex-col items-start">
                    <span>{quick.label}</span>
                    <span className="text-[11px] font-normal text-foreground-muted">
                      {formatDateKeyLong(quick.date)}
                    </span>
                  </span>
                </Button>
              ))}
            </div>

            <Field
              label="Choose date"
              htmlFor="reschedule-date"
              hint="The task keeps its start time unless you change it below."
            >
              <Input
                id="reschedule-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Change start time" htmlFor="reschedule-start">
                <Input
                  id="reschedule-start"
                  type="time"
                  step={preferences.snapInterval * 60}
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                />
              </Field>
              <Field
                label="Change duration"
                htmlFor="reschedule-duration"
                hint={`Ends at ${formatTime(endTime)}`}
              >
                <span className="flex items-center gap-2">
                  <Input
                    id="reschedule-duration"
                    type="number"
                    min={5}
                    max={720}
                    step={5}
                    value={duration}
                    onChange={(event) =>
                      setDuration(Math.max(0, Number(event.target.value)))
                    }
                  />
                  <span className="shrink-0 text-xs text-foreground-muted">
                    minutes
                  </span>
                </span>
              </Field>
            </div>

            <p className="flex items-start gap-2 rounded-lg bg-surface-muted/50 px-3.5 py-3 text-xs leading-relaxed text-foreground-muted">
              <Clock3 className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Fixed commitments can only move with your explicit confirmation.
              If the new slot displaces flexible work, you’ll review the
              reflow before anything changes.
            </p>

            {error ? (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <SchedulePreviewModal
        open={proposal !== null}
        onClose={() => setProposal(null)}
        title="Review reschedule"
        description={
          proposal
            ? `${proposal.summary} Fixed activities are protected during reflow.`
            : ""
        }
        dateKeys={[
          ...new Set(
            [task?.date, proposal?.targetDateKey].filter(
              (value): value is string => Boolean(value),
            ),
          ),
        ]}
        originalTasks={proposal?.originalTasks ?? []}
        proposedTasks={proposal?.proposedTasks ?? []}
        changes={proposal?.changes ?? []}
        unscheduled={proposal?.unscheduled ?? []}
        conflicts={proposal?.conflicts ?? []}
        canApply={proposal?.canApply ?? false}
        applyLabel="Apply changes"
        onApply={applyProposal}
        onRegenerate={() => {
          if (task) {
            openPreview(
              proposal?.targetDateKey ?? date,
              "Regenerated the reschedule proposal.",
            );
          }
        }}
        onRestore={() => setProposal(null)}
        restoreLabel="Restore previous schedule"
        footerNote={
          proposal?.canApply
            ? `Only ${proposal.changes.length} ${proposal.changes.length === 1 ? "activity" : "activities"} will change. A restorable entry is added to schedule history.`
            : "Resolve the conflicts above before applying this move."
        }
        extraContent={
          proposal?.changes.length ? (
            <p className="flex items-center gap-2 text-xs text-foreground-muted">
              <ArrowRight className="size-3.5" aria-hidden />
              {formatDurationMinutes(
                proposal.changes.reduce(
                  (sum, change) =>
                    sum +
                    Math.max(
                      0,
                      timeToMinutes(change.toEnd) -
                        timeToMinutes(change.toStart),
                    ),
                  0,
                ),
              )}{" "}
              of scheduled time in the proposal.
            </p>
          ) : null
        }
      />
    </>
  );
}

export function RescheduleButton({
  onClick,
  label = "Reschedule",
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <Button variant="secondary" onClick={onClick}>
      <RotateCcw aria-hidden />
      {label}
    </Button>
  );
}