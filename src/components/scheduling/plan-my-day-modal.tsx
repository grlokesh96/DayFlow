"use client";

import {
  AlertTriangle,
  CalendarClock,
  Check,
  ChevronDown,
  Clock,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { motionTransition } from "@/lib/motion";
import { TONE_BLOCK_CLASSES, getCategory } from "@/config/tasks";
import { useCategories } from "@/hooks/use-categories";
import { useCalendarEvents } from "@/lib/calendar/events-store";
import { useSchedulingPreferences } from "@/hooks/use-scheduling-preferences";
import { addTasks, applyTaskSchedules } from "@/hooks/use-tasks";
import {
  materializeDrafts,
  parseActivityBatch,
  planDay,
} from "@/lib/scheduling";
import {
  formatDateKeyLong,
  formatDurationMinutes,
  formatTime,
} from "@/lib/task-utils";
import { cn } from "@/lib/utils";
import type { ScheduleBlock, SchedulingResult } from "@/types/scheduling";
import type { DayTask, NewTaskInput } from "@/types/task";

const EXAMPLE = `Gym at 5 PM for 1 hour.
Read for 30 minutes.
Complete project documentation for 2 hours.
Buy groceries for 45 minutes.
Study Kubernetes for 1 hour.
Attend meeting at 11 AM for 30 minutes.`;

function StatCard({
  label,
  value,
  tone = "text-foreground",
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface-muted/40 px-3.5 py-3">
      <p className="text-[11px] font-medium tracking-wide text-foreground-muted uppercase">
        {label}
      </p>
      <p className={cn("mt-1 font-display text-xl font-semibold", tone)}>
        {value}
      </p>
    </div>
  );
}

export function PlanMyDayModal({
  open,
  onClose,
  dateKey,
  todayKey,
  tasks,
  nowMinutes,
  onApplied,
}: {
  open: boolean;
  onClose: () => void;
  dateKey: string;
  todayKey: string;
  tasks: DayTask[];
  nowMinutes: number | null;
  onApplied: (message: string) => void;
}) {
  const reduceMotion = useReducedMotion();
  const [preferences] = useSchedulingPreferences();
  const [categories] = useCategories();
  const calendarEvents = useCalendarEvents();
  const [quickText, setQuickText] = useState("");
  const [result, setResult] = useState<SchedulingResult | null>(null);
  const [drafts, setDrafts] = useState<NewTaskInput[]>([]);
  const [draftIds, setDraftIds] = useState<string[]>([]);
  const [batchWarnings, setBatchWarnings] = useState<string[]>([]);
  const [showUnscheduled, setShowUnscheduled] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Reset the proposal when the dialog opens (render-phase sync, matching
  // the existing form components' pattern).
  const openSignature = `${open}|${dateKey}`;
  const [previousOpen, setPreviousOpen] = useState(openSignature);
  if (openSignature !== previousOpen) {
    setPreviousOpen(openSignature);
    if (open) {
      setResult(null);
      setDrafts([]);
      setDraftIds([]);
      setBatchWarnings([]);
      setShowUnscheduled(false);
      setConfirmOpen(false);
    }
  }

  const dayTasks = useMemo(
    () =>
      tasks.filter(
        (task) => task.date === dateKey && task.status !== "cancelled",
      ),
    [tasks, dateKey],
  );

  const generate = () => {
    const batch = quickText.trim()
      ? parseActivityBatch(quickText, {
          dateKey,
          todayKey,
          preferences,
        })
      : { drafts: [], draftIds: [], warnings: [] };
    const { tasks: draftTasks, ids } = materializeDrafts(batch);
    const proposal = planDay({
      dateKey,
      tasks: [...tasks, ...draftTasks],
      preferences,
      nowMinutes,
      draftTaskIds: ids,
      calendarEvents,
    });
    setDrafts(batch.drafts);
    setDraftIds(ids);
    setBatchWarnings(batch.warnings);
    setResult(proposal);
    setShowUnscheduled(false);
  };

  const changedExisting = result
    ? result.scheduled.filter(
        (item) => !item.isDraft && item.schedulingType === "flexible" && item.changed,
      )
    : [];

  const apply = () => {
    if (!result) return;
    const existingUpdates = changedExisting.map((item) => ({
      id: item.taskId,
      startTime: item.startTime,
      endTime: item.endTime,
    }));

    const draftsToSave: NewTaskInput[] = drafts.map((draft, index) => {
      const id = draftIds[index];
      const planned = result.scheduled.find(
        (item) => item.isDraft && item.taskId === id,
      );
      if (!planned) return draft; // Unscheduled work stays pending, never lost.
      return {
        ...draft,
        startTime: planned.startTime,
        endTime: planned.endTime,
        estimatedMinutes:
          draft.estimatedMinutes ?? planned.durationMinutes,
      };
    });

    const created = addTasks(draftsToSave);
    const updated = applyTaskSchedules(existingUpdates);
    const parts: string[] = [];
    if (updated > 0) {
      parts.push(`${updated} ${updated === 1 ? "activity" : "activities"} rescheduled`);
    }
    if (created.length > 0) {
      parts.push(`${created.length} added`);
    }
    onApplied(
      parts.length > 0
        ? `Schedule applied — ${parts.join(", ")}.`
        : "Schedule applied — your timeline is already up to date.",
    );
    setConfirmOpen(false);
    onClose();
  };

  const timelineItems = useMemo(() => {
    if (!result) return [];
    const free: ScheduleBlock[] = result.freeSlots.map((slot, index) => ({
      id: `free-${index}-${slot.start}`,
      kind: "free",
      title: "Open time",
      start: slot.start,
      end: slot.end,
      startTime: formatTime(slot.start),
      endTime: formatTime(slot.end),
      reason: "Available after this proposal.",
    }));
    const kindOrder: Record<ScheduleBlock["kind"], number> = {
      lunch: 0,
      break: 1,
      "fixed-task": 2,
      "flexible-task": 3,
      free: 4,
    };
    return [...result.blocks, ...free].sort(
      (a, b) =>
        a.start - b.start ||
        kindOrder[a.kind] - kindOrder[b.kind] ||
        a.title.localeCompare(b.title),
    );
  }, [result]);

  const revealUnscheduled = () => {
    setShowUnscheduled(true);
    window.setTimeout(() => {
      document
        .getElementById("unscheduled-tasks")
        ?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    }, 40);
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Plan my day"
        description={`A realistic proposal for ${formatDateKeyLong(dateKey)}. Nothing changes until you apply it.`}
        className="sm:max-w-4xl"
        footer={
          result ? (
            <>
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="secondary" onClick={generate}>
                <RefreshCw aria-hidden />
                Regenerate
              </Button>
              {result.unscheduled.length > 0 ? (
                <Button variant="secondary" onClick={revealUnscheduled}>
                  <AlertTriangle aria-hidden />
                  View unscheduled
                </Button>
              ) : null}
              <Button variant="primary" onClick={() => setConfirmOpen(true)}>
                <Check aria-hidden />
                Apply schedule
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="primary" onClick={generate}>
                <Sparkles aria-hidden />
                Generate plan
              </Button>
            </>
          )
        }
      >
        <AnimatePresence mode="wait" initial={false}>
          {!result ? (
            <motion.div
              key="setup"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={motionTransition("normal", reduceMotion)}
              className="flex flex-col gap-4 pb-3"
            >
              <div className="rounded-lg border border-border bg-surface-muted/40 px-4 py-3">
                <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <CalendarClock className="size-4 text-accent" aria-hidden />
                  Your availability
                </p>
                <p className="mt-1 text-sm leading-relaxed text-foreground-muted">
                  {formatTime(preferences.dayStart)} – {formatTime(preferences.dayEnd)}
                  {preferences.lunch.enabled
                    ? ` · lunch ${formatTime(preferences.lunch.start)}–${formatTime(preferences.lunch.end)}`
                    : ""}
                  {" · "}
                  {preferences.autoBreaks
                    ? `${preferences.breakDuration}m breaks after ${preferences.maxConsecutiveWork}m focus`
                    : "automatic breaks off"}
                </p>
                <p className="mt-1 text-xs text-foreground-muted">
                  {dayTasks.length}{" "}
                  {dayTasks.length === 1 ? "activity" : "activities"} already on
                  this day. Fixed times are protected; flexible activities may
                  move.
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="plan-quick-add"
                  className="text-sm font-medium text-foreground"
                >
                  Add activities in plain words{" "}
                  <span className="font-normal text-foreground-muted">
                    (optional, one per line)
                  </span>
                </label>
                <textarea
                  id="plan-quick-add"
                  value={quickText}
                  onChange={(event) => setQuickText(event.target.value)}
                  rows={5}
                  placeholder={EXAMPLE}
                  className="w-full resize-y rounded-lg border border-border bg-surface px-4 py-3 text-sm leading-relaxed text-foreground shadow-paper transition-colors placeholder:text-foreground-muted/60 hover:border-border-strong focus:border-ring focus:outline-none"
                />
                <p className="text-xs leading-relaxed text-foreground-muted">
                  Say “at 5 PM” for a fixed commitment, or just a duration for
                  flexible work. Parsed activities are reviewed here before
                  anything is saved.
                </p>
                <button
                  type="button"
                  onClick={() => setQuickText(EXAMPLE)}
                  className="self-start text-xs font-medium text-accent underline-offset-2 hover:underline"
                >
                  Use the example activities
                </button>
              </div>

              {dayTasks.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <p className="text-sm font-medium text-foreground">
                    Already on this day
                  </p>
                  <ul className="flex max-h-40 flex-col gap-1.5 overflow-y-auto pr-1">
                    {dayTasks.map((task) => (
                      <li
                        key={task.id}
                        className="flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-surface px-3 py-2 text-sm"
                      >
                        <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                          {task.title}
                        </span>
                        <span className="text-xs text-foreground-muted">
                          {formatTime(task.startTime)} – {formatTime(task.endTime)}
                        </span>
                        <Badge
                          tone={
                            (task.schedulingType ?? "fixed") === "fixed"
                              ? "neutral"
                              : "sky"
                          }
                        >
                          {(task.schedulingType ?? "fixed") === "fixed"
                            ? "Fixed"
                            : "Flexible"}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </motion.div>
          ) : (
            <motion.div
              key="result"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={motionTransition("normal", reduceMotion)}
              className="flex flex-col gap-5 pb-3"
            >
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                <StatCard
                  label="Considered"
                  value={String(result.stats.totalTasksConsidered)}
                />
                <StatCard
                  label="Scheduled"
                  value={String(result.stats.scheduledTaskCount)}
                  tone="text-accent"
                />
                <StatCard
                  label="Unscheduled"
                  value={String(result.stats.unscheduledTaskCount)}
                  tone={
                    result.stats.unscheduledTaskCount > 0
                      ? "text-clay"
                      : "text-foreground"
                  }
                />
                <StatCard
                  label="Allocated"
                  value={formatDurationMinutes(
                    result.stats.totalAllocatedMinutes,
                  )}
                />
                <StatCard
                  label="Free"
                  value={formatDurationMinutes(
                    result.stats.remainingFreeMinutes,
                  )}
                  tone="text-sky"
                />
                <StatCard
                  label="Conflicts"
                  value={String(result.stats.conflictCount)}
                  tone={
                    result.stats.conflictCount > 0
                      ? "text-danger"
                      : "text-foreground"
                  }
                />
              </div>

              <p className="flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
                <Badge tone="neutral">
                  {result.stats.utilizationPercent}% of availability planned
                </Badge>
                <Badge tone="neutral">
                  {formatDurationMinutes(result.stats.breakMinutes)} breaks
                </Badge>
                <span>
                  {formatTime(preferences.dayStart)} – {formatTime(preferences.dayEnd)}
                </span>
              </p>

              {batchWarnings.length > 0 ? (
                <ul className="flex flex-col gap-1 rounded-lg border border-butter/30 bg-butter-soft/50 px-4 py-3">
                  {batchWarnings.map((warning) => (
                    <li
                      key={warning}
                      className="flex items-start gap-2 text-xs leading-relaxed text-foreground-muted"
                    >
                      <AlertTriangle
                        className="mt-0.5 size-3.5 shrink-0 text-butter"
                        aria-hidden
                      />
                      {warning}
                    </li>
                  ))}
                </ul>
              ) : null}

              {result.conflicts.length > 0 ? (
                <section
                  aria-labelledby="schedule-conflicts"
                  className="flex flex-col gap-2"
                >
                  <h3
                    id="schedule-conflicts"
                    className="flex items-center gap-2 text-sm font-semibold text-foreground"
                  >
                    <AlertTriangle className="size-4 text-clay" aria-hidden />
                    Conflicts and things to review
                  </h3>
                  <ul className="flex flex-col gap-2">
                    {result.conflicts.map((conflict) => (
                      <li
                        key={conflict.id}
                        className={cn(
                          "rounded-lg border px-4 py-3",
                          conflict.severity === "error"
                            ? "border-danger/30 bg-danger-soft/50"
                            : "border-butter/35 bg-butter-soft/45",
                        )}
                      >
                        <p className="text-sm font-medium text-foreground">
                          {conflict.title}
                        </p>
                        <p className="mt-0.5 text-sm leading-relaxed text-foreground-muted">
                          {conflict.message}
                        </p>
                        {conflict.suggestion ? (
                          <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                            {conflict.suggestion}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <section aria-labelledby="proposed-timeline">
                <h3
                  id="proposed-timeline"
                  className="flex items-center gap-2 text-sm font-semibold text-foreground"
                >
                  <Clock className="size-4 text-accent" aria-hidden />
                  Proposed timeline
                </h3>
                <ol className="mt-3 flex flex-col gap-1.5">
                  {timelineItems.map((block, index) => {
                    const category =
                      block.category !== undefined
                        ? getCategory(categories, block.category)
                        : null;
                    const isFree = block.kind === "free";
                    const isBreak =
                      block.kind === "break" || block.kind === "lunch";
                    return (
                      <motion.li
                        key={block.id}
                        initial={reduceMotion ? false : { opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          ...motionTransition("fast", reduceMotion),
                          delay: reduceMotion ? 0 : Math.min(index * 0.015, 0.18),
                        }}
                        className={cn(
                          "flex items-stretch gap-3 rounded-lg border px-3 py-2.5",
                          isFree
                            ? "border-dashed border-border-strong/60 bg-transparent"
                            : isBreak
                              ? "border-border bg-surface-muted/45"
                              : "border-border bg-surface shadow-paper",
                        )}
                      >
                        <div className="w-[4.6rem] shrink-0 pt-0.5 text-right">
                          <p className="text-xs font-semibold text-foreground">
                            {formatTime(block.startTime)}
                          </p>
                          <p className="text-[11px] text-foreground-muted">
                            {formatTime(block.endTime)}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "w-1 shrink-0 rounded-full",
                            isFree
                              ? "bg-border-strong/50"
                              : isBreak
                                ? "bg-foreground-muted/40"
                                : category
                                  ? TONE_BLOCK_CLASSES[category.tone].barClass
                                  : "bg-accent",
                          )}
                          aria-hidden
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p
                              className={cn(
                                "truncate text-sm font-medium",
                                isFree
                                  ? "text-foreground-muted"
                                  : "text-foreground",
                              )}
                            >
                              {block.title}
                            </p>
                            {block.kind === "fixed-task" ? (
                              <Badge tone="neutral">Fixed</Badge>
                            ) : null}
                            {block.kind === "flexible-task" ? (
                              <Badge tone="sky">Flexible</Badge>
                            ) : null}
                            {block.isDraft ? (
                              <Badge tone="lilac">New</Badge>
                            ) : null}
                            {block.kind === "break" || block.kind === "lunch" ? (
                              <Badge tone="neutral">
                                {formatDurationMinutes(block.end - block.start)}
                              </Badge>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">
                            {block.reason}
                          </p>
                        </div>
                      </motion.li>
                    );
                  })}
                </ol>
              </section>

              {result.unscheduled.length > 0 ? (
                <section
                  id="unscheduled-tasks"
                  aria-labelledby="unscheduled-heading"
                  className={cn(
                    "scroll-mt-4 rounded-lg border border-clay/30 bg-clay-soft/40 p-4",
                    showUnscheduled && "ring-2 ring-clay/40",
                  )}
                >
                  <h3
                    id="unscheduled-heading"
                    className="flex items-center gap-2 text-sm font-semibold text-foreground"
                  >
                    <AlertTriangle className="size-4 text-clay" aria-hidden />
                    Unscheduled activities ({result.unscheduled.length})
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                    These stay in your task list with their full duration. They
                    are not deleted or moved to another day.
                  </p>
                  <ul className="mt-3 flex flex-col gap-3">
                    {result.unscheduled.map((item) => (
                      <li
                        key={item.taskId}
                        className="rounded-lg border border-border bg-surface px-4 py-3"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="min-w-0 flex-1 text-sm font-medium text-foreground">
                            {item.title}
                          </p>
                          <Badge tone="clay">
                            {formatDurationMinutes(item.requiredMinutes)} needed
                          </Badge>
                          {item.isDraft ? <Badge tone="lilac">New</Badge> : null}
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-foreground-muted">
                          {item.reason}
                        </p>
                        <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-foreground-muted">
                          <ChevronDown
                            className="mt-0.5 size-3.5 shrink-0 -rotate-90"
                            aria-hidden
                          />
                          {item.suggestion}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={apply}
        title="Apply this schedule?"
        description={
          result
            ? `This will update ${changedExisting.length} existing ${changedExisting.length === 1 ? "activity" : "activities"} and add ${drafts.length} new ${drafts.length === 1 ? "activity" : "activities"}. Fixed activities stay exactly as they are.`
            : ""
        }
        confirmLabel="Apply schedule"
      />
    </>
  );
}