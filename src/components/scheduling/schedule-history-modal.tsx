"use client";

import { ArrowRight, History, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import {
  scheduleSourceLabel,
  useScheduleHistory,
} from "@/hooks/use-schedule-history";
import {
  applyTaskScheduleMutations,
  useTasks,
} from "@/hooks/use-tasks";
import {
  appendScheduleHistory,
  markScheduleBatchRestored,
  mutationsForTasks,
  restoreScheduleBatch,
} from "@/lib/scheduling";
import { formatFullDate } from "@/lib/date";
import {
  formatDateKeyLong,
  formatTime,
} from "@/lib/task-utils";
import type { ScheduleChangeBatch } from "@/types/scheduling";

function timestampLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${formatFullDate(date)} · ${date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

export function ScheduleHistoryModal({
  open,
  onClose,
  onRestored,
}: {
  open: boolean;
  onClose: () => void;
  onRestored: (message: string) => void;
}) {
  const [history] = useScheduleHistory();
  const tasks = useTasks();
  const [restoreTarget, setRestoreTarget] =
    useState<ScheduleChangeBatch | null>(null);

  const restore = () => {
    if (!restoreTarget) return;
    const restoredAt = new Date().toISOString();
    const result = restoreScheduleBatch(restoreTarget, tasks, restoredAt);
    if (result.restoredCount === 0) {
      onRestored("None of the original task records are still available.");
      setRestoreTarget(null);
      return;
    }
    const ids = new Set(restoreTarget.snapshot.map((state) => state.id));
    applyTaskScheduleMutations(
      mutationsForTasks(result.tasks, ids),
    );
    appendScheduleHistory(result.restoreBatch);
    markScheduleBatchRestored(restoreTarget.id, restoredAt);
    onRestored(
      `Restored ${result.restoredCount} ${result.restoredCount === 1 ? "activity" : "activities"} to the previous schedule.`,
    );
    setRestoreTarget(null);
    onClose();
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Schedule history"
        description="Significant schedule changes are saved on this device. Restore a previous schedule whenever plans change again."
        className="sm:max-w-2xl"
        footer={
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        }
      >
        <div className="flex flex-col gap-3 pb-3">
          {history.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border-strong/70 bg-surface-muted/40 px-5 py-8 text-center">
              <History
                className="mx-auto size-6 text-foreground-muted"
                aria-hidden
              />
              <p className="mt-2 text-sm font-medium text-foreground">
                No schedule changes yet
              </p>
              <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                Moves, running-late adjustments, carryovers and restores will
                appear here.
              </p>
            </div>
          ) : (
            <ol className="flex flex-col gap-2.5">
              {history.map((batch) => (
                <li
                  key={batch.id}
                  className="rounded-lg border border-border bg-surface px-4 py-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          tone={
                            batch.source === "running-late"
                              ? "butter"
                              : batch.source === "carryover"
                                ? "clay"
                                : batch.source === "restore"
                                  ? "neutral"
                                  : "sky"
                          }
                        >
                          {scheduleSourceLabel(batch.source)}
                        </Badge>
                        {batch.restoredAt ? (
                          <Badge tone="neutral">Restored</Badge>
                        ) : null}
                        <span className="text-xs text-foreground-muted">
                          {timestampLabel(batch.changedAt)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-foreground">
                        {batch.reason}
                      </p>
                      <p className="mt-0.5 text-xs text-foreground-muted">
                        {formatDateKeyLong(batch.dateKey)}
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setRestoreTarget(batch)}
                    >
                      <RotateCcw aria-hidden />
                      Restore
                    </Button>
                  </div>
                  <ul className="mt-2.5 flex flex-col gap-1.5 border-t border-border/70 pt-2.5">
                    {batch.changes.map((change) => (
                      <li
                        key={`${batch.id}-${change.taskId}`}
                        className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs"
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
                          className="size-3 text-foreground-muted"
                          aria-hidden
                        />
                        <span className="text-accent">
                          {change.toDate !== change.fromDate
                            ? `${formatDateKeyLong(change.toDate)} `
                            : ""}
                          {formatTime(change.toStart)}–{formatTime(change.toEnd)}
                        </span>
                        <span className="w-full text-foreground-muted">
                          {change.reason}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          )}
          <p className="text-xs leading-relaxed text-foreground-muted">
            Restoring updates the same task records and creates a new history
            entry. Tasks deleted since the original change are not recreated.
          </p>
        </div>
      </Modal>

      <ConfirmDialog
        open={restoreTarget !== null}
        onClose={() => setRestoreTarget(null)}
        onConfirm={restore}
        title="Restore this schedule?"
        description={
          restoreTarget
            ? `The current schedule for ${restoreTarget.changes.length} ${restoreTarget.changes.length === 1 ? "activity" : "activities"} will be replaced by the times from before “${restoreTarget.reason}”.`
            : ""
        }
        confirmLabel="Restore schedule"
      />
    </>
  );
}
