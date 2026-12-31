"use client";

import { AlertTriangle, Clock3, TimerReset } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { applyTaskScheduleMutations } from "@/hooks/use-tasks";
import {
  appendScheduleHistory,
  delayAnchorOptions,
  prepareScheduleApplication,
  proposeRunningLateAdjustment,
} from "@/lib/scheduling";
import {
  formatDateKeyLong,
  formatDurationMinutes,
  formatTime,
  timeToMinutes,
} from "@/lib/task-utils";
import type {
  DelayAdjustmentResult,
  SchedulingPreferences,
} from "@/types/scheduling";
import type { DayTask } from "@/types/task";
import type { CalendarEvent } from "@/types/calendar";
import { SchedulePreviewModal } from "./schedule-preview-modal";

const DELAY_OPTIONS = [15, 30, 45, 60];

export function RunningLateModal({
  open,
  dateKey,
  isToday,
  nowMinutes,
  tasks,
  preferences,
  calendarEvents = [],
  onClose,
  onApplied,
  onCarryoverRequested,
}: {
  open: boolean;
  dateKey: string;
  isToday: boolean;
  nowMinutes: number | null;
  tasks: DayTask[];
  preferences: SchedulingPreferences;
  calendarEvents?: CalendarEvent[];
  onClose: () => void;
  onApplied: (message: string) => void;
  onCarryoverRequested: (
    taskIds: string[],
    proposal: DelayAdjustmentResult,
  ) => void;
}) {
  const [delay, setDelay] = useState(30);
  const [customDelay, setCustomDelay] = useState("30");
  const [anchorMode, setAnchorMode] = useState<"now" | "task">("now");
  const [anchorTaskId, setAnchorTaskId] = useState("");
  const [proposal, setProposal] = useState<DelayAdjustmentResult | null>(null);
  const [error, setError] = useState("");

  const signature = `${open}|${dateKey}`;
  const [previousSignature, setPreviousSignature] = useState(signature);
  if (signature !== previousSignature) {
    setPreviousSignature(signature);
    if (open) {
      setProposal(null);
      setError("");
      setDelay(30);
      setCustomDelay("30");
      setAnchorMode("now");
      setAnchorTaskId("");
    }
  }

  const anchors = useMemo(
    () => delayAnchorOptions(tasks, dateKey),
    [tasks, dateKey],
  );

  const generate = () => {
    const selectedDelay =
      delay === -1 ? Math.round(Number(customDelay)) : delay;
    if (
      !Number.isFinite(selectedDelay) ||
      selectedDelay < 1 ||
      selectedDelay > 720
    ) {
      setError("Enter a delay between 1 and 720 minutes.");
      return;
    }
    if (anchorMode === "task" && !anchorTaskId) {
      setError("Choose the activity where the delay starts.");
      return;
    }
    setError("");
    setProposal(
      proposeRunningLateAdjustment(
        tasks,
        {
          dateKey,
          delayMinutes: selectedDelay,
          anchorTaskId: anchorMode === "task" ? anchorTaskId : null,
          nowMinutes:
            nowMinutes ??
            (isToday ? null : timeToMinutes(preferences.dayStart)),
        },
        preferences,
        calendarEvents,
      ),
    );
  };

  const apply = () => {
    if (!proposal) return;
    const prepared = prepareScheduleApplication({
      beforeTasks: tasks,
      proposedTasks: proposal.proposedTasks,
      changedTaskIds: proposal.affected.map((change) => change.taskId),
      source: "running-late",
      reason: `Adjusted for a ${proposal.delayMinutes}-minute delay.`,
      dateKey,
      delayMinutes: proposal.delayMinutes,
    });
    applyTaskScheduleMutations(prepared.mutations);
    appendScheduleHistory(prepared.batch);
    onApplied(
      `Schedule adjusted for a ${proposal.delayMinutes}-minute delay.`,
    );
    setProposal(null);
    onClose();
  };

  const canApply =
    proposal !== null &&
    proposal.affected.length > 0 &&
    proposal.unscheduled.length === 0 &&
    !proposal.conflicts.some((item) => item.severity === "error");

  return (
    <>
      <Modal
        open={open && proposal === null}
        onClose={onClose}
        title="I'm running late"
        description={`Tell DayFlow how much time you've lost on ${formatDateKeyLong(dateKey)}. It will protect fixed commitments and preview every change. Nothing moves until you apply the adjustment.`}
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" onClick={generate}>
              <TimerReset aria-hidden />
              Calculate adjustment
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-5 pb-3">
          <fieldset>
            <legend className="text-sm font-medium text-foreground">
              How late are you?
            </legend>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {DELAY_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={delay === option}
                  onClick={() => {
                    setDelay(option);
                    setCustomDelay(String(option));
                  }}
                  className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                    delay === option
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border bg-surface text-foreground-muted hover:text-foreground"
                  }`}
                >
                  {option} min
                </button>
              ))}
              <button
                type="button"
                aria-pressed={delay === -1}
                onClick={() => setDelay(-1)}
                className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                  delay === -1
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-border bg-surface text-foreground-muted hover:text-foreground"
                }`}
              >
                Custom
              </button>
            </div>
            {delay === -1 ? (
              <Field
                label="Custom delay"
                htmlFor="custom-delay"
                hint="Between 1 and 720 minutes"
                className="mt-3"
              >
                <Input
                  id="custom-delay"
                  type="number"
                  min={1}
                  max={720}
                  step={5}
                  value={customDelay}
                  onChange={(event) => setCustomDelay(event.target.value)}
                />
              </Field>
            ) : null}
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium text-foreground">
              Start the adjustment from
            </legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 ${
                  anchorMode === "now"
                    ? "border-accent bg-accent-soft/50"
                    : "border-border bg-surface"
                }`}
              >
                <input
                  type="radio"
                  name="delay-anchor"
                  checked={anchorMode === "now"}
                  onChange={() => setAnchorMode("now")}
                  className="mt-1 accent-[var(--accent)]"
                />
                <span>
                  <span className="block text-sm font-medium text-foreground">
                    Current time
                  </span>
                  <span className="mt-0.5 block text-xs text-foreground-muted">
                    {isToday && nowMinutes !== null
                      ? `Now · ${formatTime(nowMinutes)}`
                      : "Use the selected day's upcoming work"}
                  </span>
                </span>
              </label>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 ${
                  anchorMode === "task"
                    ? "border-accent bg-accent-soft/50"
                    : "border-border bg-surface"
                }`}
              >
                <input
                  type="radio"
                  name="delay-anchor"
                  checked={anchorMode === "task"}
                  onChange={() => setAnchorMode("task")}
                  className="mt-1 accent-[var(--accent)]"
                />
                <span>
                  <span className="block text-sm font-medium text-foreground">
                    A selected activity
                  </span>
                  <span className="mt-0.5 block text-xs text-foreground-muted">
                    Start from its scheduled time
                  </span>
                </span>
              </label>
            </div>
            {anchorMode === "task" ? (
              <Field
                label="Activity"
                htmlFor="delay-anchor-task"
                className="mt-3"
              >
                <Select
                  id="delay-anchor-task"
                  value={anchorTaskId}
                  onChange={(event) => setAnchorTaskId(event.target.value)}
                >
                  <option value="">Choose an activity…</option>
                  {anchors.map((task) => (
                    <option key={task.id} value={task.id}>
                      {formatTime(task.startTime)} · {task.title}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : null}
          </fieldset>

          <p className="flex items-start gap-2 rounded-lg bg-surface-muted/50 px-3.5 py-3 text-xs leading-relaxed text-foreground-muted">
            <Clock3 className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Flexible activities keep their order but may move by different
            amounts to avoid fixed commitments. Breaks, buffers, working hours
            and deadlines are checked before a proposal is shown.
          </p>

          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}
        </div>
      </Modal>

      <SchedulePreviewModal
        open={proposal !== null}
        onClose={() => setProposal(null)}
        title="Review delay adjustment"
        description={
          proposal
            ? `${proposal.summary} Fixed commitments stay exactly where they are.`
            : ""
        }
        dateKeys={[dateKey]}
        originalTasks={proposal?.originalTasks ?? []}
        proposedTasks={proposal?.proposedTasks ?? []}
        changes={proposal?.affected ?? []}
        unscheduled={proposal?.unscheduled ?? []}
        conflicts={proposal?.conflicts ?? []}
        canApply={canApply}
        applyLabel="Apply adjustments"
        onApply={apply}
        onRegenerate={generate}
        onRestore={() => setProposal(null)}
        restoreLabel="Restore previous schedule"
        extraAction={
          proposal && proposal.unscheduled.length > 0
            ? {
                label: `Carry over ${proposal.unscheduled.length} & apply`,
                onClick: () =>
                  onCarryoverRequested(
                    proposal.unscheduled.map((item) => item.taskId),
                    proposal,
                  ),
              }
            : undefined
        }
        extraContent={
          proposal ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="butter">
                  {proposal.delayMinutes} min delay
                </Badge>
                <Badge tone="accent">
                  {proposal.affected.length} adjusted
                </Badge>
                <Badge tone="neutral">
                  {proposal.unchanged.length} unchanged
                </Badge>
                <Badge
                  tone={proposal.unscheduled.length > 0 ? "clay" : "neutral"}
                >
                  {proposal.unscheduled.length} need carryover
                </Badge>
              </div>
              {proposal.unscheduled.length > 0 ? (
                <p className="flex items-start gap-2 text-xs leading-relaxed text-clay">
                  <AlertTriangle
                    className="mt-0.5 size-3.5 shrink-0"
                    aria-hidden
                  />
                  Some work no longer fits. Carry it to another day to finish
                  the adjustment, or cancel and keep the original schedule.
                </p>
              ) : null}
              {proposal.freeSlots.length > 0 ? (
                <p className="text-xs text-foreground-muted">
                  {formatDurationMinutes(
                    proposal.freeSlots.reduce(
                      (sum, slot) => sum + (slot.end - slot.start),
                      0,
                    ),
                  )}{" "}
                  remains free after the proposed adjustment.
                </p>
              ) : null}
            </div>
          ) : null
        }
        footerNote="Fixed activities and tasks that are already in progress are preserved. Applying records a restorable entry in schedule history."
      />
    </>
  );
}
