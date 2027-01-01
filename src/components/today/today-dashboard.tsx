"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  HardDrive,
  History,
  Plus,
  Sparkles,
  TimerReset,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/loading-state";
import { motionTransition } from "@/lib/motion";
import { useNow } from "@/hooks/use-now";
import { useRouter } from "next/navigation";
import { useFocusTimer } from "@/components/focus/focus-timer-provider";
import { useScheduleHistory } from "@/hooks/use-schedule-history";
import { useSchedulingPreferences } from "@/hooks/use-scheduling-preferences";
import { useLocalStorage } from "@/hooks/use-local-storage";
import {
  addTask,
  applyTaskScheduleMutations,
  deleteTask,
  getTasksSnapshot,
  setTaskStatus,
  toggleTask,
  updateTask,
  useTasks,
} from "@/hooks/use-tasks";
import { SuccessToast } from "@/components/ui/toast";
import { formatFullDate, greetingForHour } from "@/lib/date";
import { STORAGE_KEYS } from "@/lib/storage";
import {
  addDaysToKey,
  computeDayStats,
  formatDateKey,
  formatDateKeyLong,
  getNextActivity,
  isDeadlineOverdue,
  isOpenTask,
  isValidDateKey,
  minutesToTime,
  parseDateKey,
  tasksForDate,
  timeToMinutes,
  type DayStats,
} from "@/lib/task-utils";
import { PlanMyDayModal } from "@/components/scheduling/plan-my-day-modal";
import { ReminderFocusPanel } from "@/components/reminders/reminder-focus-panel";
import { CalendarDashboardPanel } from "@/components/calendar/calendar-dashboard-panel";
import { GoalsHabitsDashboardPanel } from "@/components/goals/goals-habits-dashboard-panel";
import { HealthDashboardPanel } from "@/components/health/health-dashboard-panel";
import { MoneyDashboardPanel } from "@/components/money/money-dashboard-panel";
import { FamilyDashboardPanel } from "@/components/family/family-dashboard-panel";
import { BooksDashboardPanel } from "@/components/books/books-dashboard-panel";
import { JournalDashboardPanel } from "@/components/journal/journal-dashboard-panel";
import { AnalyticsDashboardPanel } from "@/components/analytics/analytics-dashboard-panel";
import { useCalendarEvents } from "@/lib/calendar/events-store";
import { RescheduleTaskModal } from "@/components/scheduling/reschedule-task-modal";
import { RunningLateModal } from "@/components/scheduling/running-late-modal";
import { CarryoverDialog } from "@/components/scheduling/carryover-dialog";
import { ScheduleHistoryModal } from "@/components/scheduling/schedule-history-modal";
import { SchedulePreviewModal } from "@/components/scheduling/schedule-preview-modal";
import {
  appendScheduleHistory,
  calculateAvailability,
  evaluateCarryoverCandidates,
  prepareScheduleApplication,
  proposeTaskMove,
} from "@/lib/scheduling";
import { DEFAULT_PROFILE, type UserProfile } from "@/types/profile";
import type {
  DelayAdjustmentResult,
  TaskMoveProposal,
} from "@/types/scheduling";
import type { DayTask, NewTaskInput } from "@/types/task";
import { DailyProgressCard } from "./daily-progress-card";
import { DailyTimeline } from "./daily-timeline";
import { DaySections } from "./day-sections";
import { OverviewCards } from "./overview-cards";
import { ProgressOrb } from "./progress-orb";
import { PrioritiesCard } from "./priorities-card";
import { TaskDetailsModal } from "./task-details-modal";
import { TaskFormModal } from "./task-form-modal";
import { UpcomingCard } from "./upcoming-card";

function motivationalMessage(stats: DayStats, isToday: boolean, hour: number): string {
  if (!isToday) return "Plan this day ahead — add activities to the timeline below.";
  if (stats.total === 0) return "Add your first activity below to shape the day.";
  if (stats.completionPercent === 100) return "Everything is done. Enjoy the rest of your day.";
  if (hour < 12) return "Make today meaningful. One task at a time.";
  if (hour < 17) return "Keep going — finish what matters most next.";
  if (hour < 21) return "Wind down well and close out the day's last items.";
  return "Reflect on today, then rest well.";
}

interface FormState {
  open: boolean;
  editing: DayTask | null;
  initial: Partial<NewTaskInput>;
}

export function TodayDashboard() {
  const reduceMotion = useReducedMotion();
  const now = useNow();
  const tasks = useTasks();
  const calendarEvents = useCalendarEvents();
  const [profile] = useLocalStorage<UserProfile>(STORAGE_KEYS.profile, DEFAULT_PROFILE);
  const [schedulingPreferences] = useSchedulingPreferences();

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [formState, setFormState] = useState<FormState>({ open: false, editing: null, initial: {} });
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DayTask | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [planOpen, setPlanOpen] = useState(false);
  const [runningLateOpen, setRunningLateOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [rescheduleTaskId, setRescheduleTaskId] = useState<string | null>(null);
  const [moveProposal, setMoveProposal] = useState<TaskMoveProposal | null>(null);
  const [pendingDelay, setPendingDelay] =
    useState<DelayAdjustmentResult | null>(null);
  const [carryoverState, setCarryoverState] = useState<{
    taskIds: string[];
    reason: string;
  } | null>(null);
  const [scheduleHistory] = useScheduleHistory();
  const { startFocus } = useFocusTimer();
  const router = useRouter();

  const todayKey = now ? formatDateKey(now) : "";
  const selectedDateKey = selectedKey ?? todayKey;
  const isToday = selectedDateKey === todayKey && todayKey !== "";
  const nowMinutes = now ? now.getHours() * 60 + now.getMinutes() : null;

  const dayTasks = useMemo(
    () => (selectedDateKey ? tasksForDate(tasks, selectedDateKey) : []),
    [tasks, selectedDateKey],
  );
  const stats = useMemo<DayStats | null>(
    () =>
      selectedDateKey && todayKey
        ? computeDayStats(dayTasks, selectedDateKey, todayKey, nowMinutes)
        : null,
    [dayTasks, selectedDateKey, todayKey, nowMinutes],
  );
  const nextActivity = useMemo(
    () =>
      selectedDateKey && todayKey
        ? getNextActivity(dayTasks, selectedDateKey, todayKey, nowMinutes)
        : null,
    [dayTasks, selectedDateKey, todayKey, nowMinutes],
  );
  const availability = useMemo(
    () =>
      selectedDateKey
        ? calculateAvailability(
            tasks,
            selectedDateKey,
            schedulingPreferences,
            isToday ? nowMinutes : null,
            calendarEvents,
          )
        : null,
    [
      tasks,
      selectedDateKey,
      schedulingPreferences,
      isToday,
      nowMinutes,
      calendarEvents,
    ],
  );
  const overdueIds = useMemo(() => {
    const ids = new Set<string>();
    if (!todayKey || !selectedDateKey) return ids;
    for (const task of dayTasks) {
      if (!isOpenTask(task)) continue;
      if (isDeadlineOverdue(task, todayKey)) ids.add(task.id);
      if (selectedDateKey < todayKey) ids.add(task.id);
      else if (isToday && nowMinutes !== null && timeToMinutes(task.endTime) <= nowMinutes) {
        ids.add(task.id);
      }
    }
    return ids;
  }, [dayTasks, selectedDateKey, todayKey, isToday, nowMinutes]);

  const carryoverCandidates = useMemo(() => {
    if (!selectedDateKey || !todayKey || selectedDateKey > todayKey) return [];
    return evaluateCarryoverCandidates(
      tasks,
      selectedDateKey,
      isToday ? nowMinutes : 23 * 60 + 59,
    );
  }, [tasks, selectedDateKey, todayKey, isToday, nowMinutes]);

  const detailsTask = selectedTaskId ? (tasks.find((t) => t.id === selectedTaskId) ?? null) : null;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const taskId = params.get("task");
    if (taskId) window.history.replaceState({}, "", "/");
    const queryTimer = window.setTimeout(() => {
      if (taskId) setSelectedTaskId(taskId);
    }, 0);
    const onOpenTask = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (typeof id === "string") setSelectedTaskId(id);
    };
    window.addEventListener("dayflow:open-task", onOpenTask);
    return () => {
      window.clearTimeout(queryTimer);
      window.removeEventListener("dayflow:open-task", onOpenTask);
    };
  }, []);

  if (!todayKey || !stats) {
    return <LoadingState label="Loading your day" />;
  }

  const name = profile.displayName.trim();
  const hour = now?.getHours() ?? 9;
  const greeting = greetingForHour(hour);
  const heading = isToday
    ? `${greeting}${name ? `, ${name.split(/\s+/)[0]}` : ""}!`
    : new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(parseDateKey(selectedDateKey));

  const openAdd = (initial: Partial<NewTaskInput> = {}) => {
    setSelectedTaskId(null);
    setFormState({ open: true, editing: null, initial: { date: selectedDateKey, ...initial } });
  };
  const openEdit = (task: DayTask) => {
    setSelectedTaskId(null);
    setFormState({ open: true, editing: task, initial: {} });
  };
  const handleSave = (input: NewTaskInput) => {
    if (formState.editing) {
      updateTask(formState.editing.id, input);
      setToast("Activity updated");
    } else {
      addTask(input);
      setToast("Activity added to your day");
    }
    setFormState((prev) => ({ ...prev, open: false }));
  };

  const displayTasks = dayTasks.filter((t) => t.status !== "cancelled");
  const rescheduleTask = rescheduleTaskId
    ? (tasks.find((task) => task.id === rescheduleTaskId) ?? null)
    : null;

  const openMovePreview = (
    task: DayTask,
    startTime: string,
    source: "manual-drag" | "manual-reschedule" = "manual-drag",
  ) => {
    setMoveProposal(
      proposeTaskMove(
        tasks,
        {
          taskId: task.id,
          dateKey: task.date,
          startTime,
          source,
          reason:
            source === "manual-drag"
              ? "Dragged to a new time on the timeline."
              : "Moved with the keyboard controls.",
          confirmedFixedMove: true,
        },
        schedulingPreferences,
        calendarEvents,
      ),
    );
  };

  const handleKeyboardMove = (task: DayTask, direction: -1 | 1) => {
    const step = schedulingPreferences.snapInterval === 30 ? 30 : 15;
    const current = timeToMinutes(task.startTime);
    const snapped = Math.round(current / step) * step;
    const next = Math.max(
      5 * 60,
      Math.min(23 * 60 - 1, snapped + direction * step),
    );
    openMovePreview(task, minutesToTime(next), "manual-reschedule");
  };

  const applyMoveProposal = () => {
    if (!moveProposal || !moveProposal.canApply) return;
    const reason =
      moveProposal.source === "manual-drag"
        ? "Dragged to a new time on the timeline."
        : "Moved with the keyboard controls.";
    const prepared = prepareScheduleApplication({
      beforeTasks: tasks,
      proposedTasks: moveProposal.proposedTasks,
      changedTaskIds: moveProposal.changes.map((change) => change.taskId),
      source: moveProposal.source,
      reason,
      dateKey: moveProposal.targetDateKey,
    });
    applyTaskScheduleMutations(prepared.mutations);
    appendScheduleHistory(prepared.batch);
    setToast(
      moveProposal.changes.length > 1
        ? `Schedule updated — ${moveProposal.changes.length} activities moved, fixed commitments preserved.`
        : "Activity rescheduled.",
    );
    setMoveProposal(null);
  };

  const openCarryover = (taskIds: string[], reason: string) => {
    setCarryoverState({ taskIds, reason });
  };

  const handleCarryoverRequested = (
    taskIds: string[],
    proposal: DelayAdjustmentResult,
  ) => {
    setPendingDelay(proposal);
    setRunningLateOpen(false);
    openCarryover(
      taskIds,
      `Running ${proposal.delayMinutes} minutes late left no room for this work.`,
    );
  };

  const handleCarryoverApplied = (message: string) => {
    if (pendingDelay) {
      const latest = getTasksSnapshot();
      const affectedIds = new Set(
        pendingDelay.affected.map((change) => change.taskId),
      );
      // Only apply the delay to activities that were adjusted. Tasks just
      // carried to another day keep their new date and time.
      const proposed = latest.map((task) =>
        affectedIds.has(task.id)
          ? (pendingDelay.proposedTasks.find(
              (item) => item.id === task.id,
            ) ?? task)
          : task,
      );
      const prepared = prepareScheduleApplication({
        beforeTasks: latest,
        proposedTasks: proposed,
        changedTaskIds: [...affectedIds],
        source: "running-late",
        reason: `Adjusted for a ${pendingDelay.delayMinutes}-minute delay after carryover.`,
        dateKey: pendingDelay.dateKey,
        delayMinutes: pendingDelay.delayMinutes,
      });
      applyTaskScheduleMutations(prepared.mutations);
      appendScheduleHistory(prepared.batch);
      message = `${message} Remaining activities were adjusted for the delay.`;
    }
    setPendingDelay(null);
    setCarryoverState(null);
    setToast(message);
  };

  return (
    <div className="flex flex-col gap-6">
      <motion.section
        aria-labelledby="today-heading"
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={motionTransition("entrance", reduceMotion)}
        className="paper-stack overflow-hidden rounded-xl border border-border bg-surface"
      >
        <div className="grid items-center gap-6 p-6 sm:p-8 md:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground-muted">
              {formatFullDate(now ?? parseDateKey(selectedDateKey))}
              {!isToday ? <Badge tone="sky">Viewing {formatDateKeyLong(selectedDateKey)}</Badge> : null}
            </p>
            <h1
              id="today-heading"
              className="mt-2 font-display text-3xl leading-tight font-semibold tracking-tight text-balance text-foreground sm:text-4xl"
            >
              {heading}
            </h1>
            <p className="mt-3 max-w-xl leading-relaxed text-foreground-muted">
              {motivationalMessage(stats, isToday, hour)}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={() => openAdd()}>
                <Plus aria-hidden />
                Add activity
              </Button>
              <Button variant="secondary" onClick={() => setPlanOpen(true)}>
                <Sparkles aria-hidden />
                Plan my day
              </Button>
              <Button
                variant="secondary"
                onClick={() => setRunningLateOpen(true)}
              >
                <TimerReset aria-hidden />
                I&apos;m running late
              </Button>
              <Button
                variant="ghost"
                onClick={() => setHistoryOpen(true)}
                aria-label="Open schedule history"
              >
                <History aria-hidden />
                History
                {scheduleHistory.length > 0 ? (
                  <span className="rounded-full bg-surface-muted px-1.5 text-[11px] text-foreground-muted">
                    {scheduleHistory.length}
                  </span>
                ) : null}
              </Button>
              <div className="flex items-center gap-1" role="group" aria-label="Change day">
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={() => setSelectedKey(addDaysToKey(selectedDateKey, -1))}
                  aria-label="Previous day"
                >
                  <ChevronLeft aria-hidden />
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setSelectedKey(todayKey)}
                  disabled={isToday}
                  aria-disabled={isToday}
                >
                  Today
                </Button>
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={() => setSelectedKey(addDaysToKey(selectedDateKey, 1))}
                  aria-label="Next day"
                >
                  <ChevronRight aria-hidden />
                </Button>
                <Input
                  type="date"
                  aria-label="Choose a day"
                  value={selectedDateKey}
                  onChange={(e) => {
                    if (isValidDateKey(e.target.value)) setSelectedKey(e.target.value);
                  }}
                  className="w-40"
                />
              </div>
            </div>

            <p className="mt-4 flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
              <Badge tone="neutral">
                <HardDrive className="size-3.5" aria-hidden />
                Saved on this device
              </Badge>
              <span>
                {stats.total} {stats.total === 1 ? "activity" : "activities"} · {formatDateKeyLong(selectedDateKey)}
              </span>
            </p>
          </div>
          <ProgressOrb
            completionPercent={stats.completionPercent}
            className="hidden w-64 shrink-0 md:block lg:w-72"
          />
        </div>
      </motion.section>

      <OverviewCards stats={stats} />

      <ReminderFocusPanel />

      <CalendarDashboardPanel />

      <GoalsHabitsDashboardPanel />

      <HealthDashboardPanel />

      <MoneyDashboardPanel />

      <FamilyDashboardPanel />

      <BooksDashboardPanel />

      <JournalDashboardPanel />

      <AnalyticsDashboardPanel />

      {carryoverCandidates.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-clay/30 bg-clay-soft/45 px-5 py-4">
          <TimerReset className="size-5 shrink-0 text-clay" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">
              {carryoverCandidates.length} unfinished {carryoverCandidates.length === 1 ? "activity" : "activities"} need{carryoverCandidates.length === 1 ? "s" : ""} a new time
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">
              Review carryover to move the same task records to another day. Deadlines are never changed automatically.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              openCarryover(
                carryoverCandidates.map((task) => task.id),
                "Carry over unfinished activities to a day with availability.",
              )
            }
          >
            Review carryover
          </Button>
        </div>
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <DailyTimeline
            tasks={displayTasks}
            dateKey={selectedDateKey}
            isToday={isToday}
            now={now}
            onOpen={(task) => setSelectedTaskId(task.id)}
            onToggle={(task) => toggleTask(task.id)}
            onAdd={openAdd}
            availability={availability}
            minFreeGap={schedulingPreferences.minFreeGap}
            preferences={schedulingPreferences}
            onMoveRequest={(task, startTime) =>
              openMovePreview(task, startTime, "manual-drag")
            }
            onKeyboardMove={handleKeyboardMove}
            onRunningLate={() => setRunningLateOpen(true)}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <UpcomingCard
            next={nextActivity}
            isPastDay={selectedDateKey < todayKey}
            onOpen={(task) => setSelectedTaskId(task.id)}
          />
          <DailyProgressCard stats={stats} />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <PrioritiesCard
          title={isToday ? "Today's priorities" : "Priorities for this day"}
          tasks={displayTasks}
          overdueIds={overdueIds}
          onToggle={(task) => toggleTask(task.id)}
          onOpen={(task) => setSelectedTaskId(task.id)}
          onAdd={() => openAdd()}
        />
        <DaySections
          tasks={displayTasks}
          onToggle={(task) => toggleTask(task.id)}
          onOpen={(task) => setSelectedTaskId(task.id)}
        />
      </div>

      <RunningLateModal
        open={runningLateOpen}
        onClose={() => setRunningLateOpen(false)}
        dateKey={selectedDateKey}
        isToday={isToday}
        nowMinutes={isToday ? nowMinutes : null}
        tasks={tasks}
        preferences={schedulingPreferences}
        calendarEvents={calendarEvents}
        onApplied={(message) => setToast(message)}
        onCarryoverRequested={handleCarryoverRequested}
      />

      <SchedulePreviewModal
        open={moveProposal !== null}
        onClose={() => setMoveProposal(null)}
        title="Review schedule change"
        description={
          moveProposal
            ? `${moveProposal.summary} Fixed activities are preserved during reflow.`
            : ""
        }
        dateKeys={[
          ...new Set(
            [
              moveProposal?.sourceDateKey,
              moveProposal?.targetDateKey,
            ].filter((value): value is string => Boolean(value)),
          ),
        ]}
        originalTasks={moveProposal?.originalTasks ?? []}
        proposedTasks={moveProposal?.proposedTasks ?? []}
        changes={moveProposal?.changes ?? []}
        unscheduled={moveProposal?.unscheduled ?? []}
        conflicts={moveProposal?.conflicts ?? []}
        canApply={moveProposal?.canApply ?? false}
        applyLabel="Apply changes"
        onApply={applyMoveProposal}
        onRegenerate={() => {
          if (moveProposal) {
            const task = tasks.find(
              (item) => item.id === moveProposal.taskId,
            );
            if (task) {
              openMovePreview(
                task,
                moveProposal.proposedTasks.find(
                  (item) => item.id === task.id,
                )?.startTime ?? task.startTime,
                moveProposal.source === "manual-drag"
                  ? "manual-drag"
                  : "manual-reschedule",
              );
            }
          }
        }}
        onRestore={() => setMoveProposal(null)}
        restoreLabel="Restore previous schedule"
        footerNote="Applying records a restorable entry in schedule history. Fixed activities are never moved automatically during reflow."
      />

      <RescheduleTaskModal
        open={rescheduleTaskId !== null}
        task={rescheduleTask}
        tasks={tasks}
        preferences={schedulingPreferences}
        calendarEvents={calendarEvents}
        onClose={() => setRescheduleTaskId(null)}
        onApplied={(message) => setToast(message)}
      />

      <CarryoverDialog
        open={carryoverState !== null}
        tasks={tasks}
        sourceDate={selectedDateKey}
        taskIds={carryoverState?.taskIds ?? []}
        reason={
          carryoverState?.reason ?? "Carry over unfinished activities."
        }
        preferences={schedulingPreferences}
        calendarEvents={calendarEvents}
        onClose={() => {
          setCarryoverState(null);
          setPendingDelay(null);
        }}
        onApplied={handleCarryoverApplied}
      />

      <ScheduleHistoryModal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        onRestored={(message) => setToast(message)}
      />

      <PlanMyDayModal
        open={planOpen}
        onClose={() => setPlanOpen(false)}
        dateKey={selectedDateKey}
        todayKey={todayKey}
        tasks={tasks}
        nowMinutes={isToday ? nowMinutes : null}
        onApplied={(message) => setToast(message)}
      />

      <TaskFormModal
        open={formState.open}
        onClose={() => setFormState((prev) => ({ ...prev, open: false }))}
        editingTask={formState.editing}
        initialValues={formState.initial}
        todayKey={todayKey}
        onSave={handleSave}
      />

      <TaskDetailsModal
        task={detailsTask}
        overdue={detailsTask ? overdueIds.has(detailsTask.id) : false}
        onClose={() => setSelectedTaskId(null)}
        onEdit={openEdit}
        onToggle={(task) => toggleTask(task.id)}
        onDeleteRequest={(task) => setDeleteTarget(task)}
        onStatusChange={(task, status) => setTaskStatus(task.id, status)}
        onReschedule={(task) => {
          setSelectedTaskId(null);
          setRescheduleTaskId(task.id);
        }}
        onStartFocus={(task) => {
          setSelectedTaskId(null);
          startFocus({ taskId: task.id, phase: "focus" });
          router.push("/focus");
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteTask(deleteTarget.id);
          setDeleteTarget(null);
          setSelectedTaskId(null);
          setToast("Activity deleted");
        }}
        title="Delete this activity?"
        description={
          deleteTarget
            ? `“${deleteTarget.title}” (${formatDateKeyLong(deleteTarget.date)}) will be removed from your timeline.`
            : ""
        }
        confirmLabel="Delete activity"
      />

      <SuccessToast message={toast} onClose={() => setToast(null)} />
    </div>
  );
}
