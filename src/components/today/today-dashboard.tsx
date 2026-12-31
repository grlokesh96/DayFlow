"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  HardDrive,
  Plus,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/loading-state";
import { useNow } from "@/hooks/use-now";
import { useSchedulingPreferences } from "@/hooks/use-scheduling-preferences";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { addTask, deleteTask, setTaskStatus, toggleTask, updateTask, useTasks } from "@/hooks/use-tasks";
import { SuccessToast } from "@/components/ui/toast";
import { formatFullDate, greetingForHour } from "@/lib/date";
import { STORAGE_KEYS } from "@/lib/storage";
import {
  addDaysToKey,
  computeDayStats,
  formatDateKey,
  formatDateKeyLong,
  getNextActivity,
  isOpenTask,
  isValidDateKey,
  parseDateKey,
  tasksForDate,
  timeToMinutes,
  type DayStats,
} from "@/lib/task-utils";
import { PlanMyDayModal } from "@/components/scheduling/plan-my-day-modal";
import { calculateAvailability } from "@/lib/scheduling";
import { DEFAULT_PROFILE, type UserProfile } from "@/types/profile";
import type { DayTask, NewTaskInput } from "@/types/task";
import { DailyProgressCard } from "./daily-progress-card";
import { DailyTimeline } from "./daily-timeline";
import { DaySections } from "./day-sections";
import { OverviewCards } from "./overview-cards";
import { PaperSunrise } from "./paper-sunrise";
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
  const [profile] = useLocalStorage<UserProfile>(STORAGE_KEYS.profile, DEFAULT_PROFILE);
  const [schedulingPreferences] = useSchedulingPreferences();

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [formState, setFormState] = useState<FormState>({ open: false, editing: null, initial: {} });
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DayTask | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [planOpen, setPlanOpen] = useState(false);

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
          )
        : null,
    [tasks, selectedDateKey, schedulingPreferences, isToday, nowMinutes],
  );
  const overdueIds = useMemo(() => {
    const ids = new Set<string>();
    if (!todayKey || !selectedDateKey) return ids;
    for (const task of dayTasks) {
      if (!isOpenTask(task)) continue;
      if (selectedDateKey < todayKey) ids.add(task.id);
      else if (isToday && nowMinutes !== null && timeToMinutes(task.endTime) <= nowMinutes) {
        ids.add(task.id);
      }
    }
    return ids;
  }, [dayTasks, selectedDateKey, todayKey, isToday, nowMinutes]);

  const detailsTask = selectedTaskId ? (tasks.find((t) => t.id === selectedTaskId) ?? null) : null;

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

  return (
    <div className="flex flex-col gap-6">
      <motion.section
        aria-labelledby="today-heading"
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.45, ease: "easeOut" }}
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
              className="mt-2 font-display text-3xl leading-tight font-semibold text-foreground sm:text-4xl"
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
          <PaperSunrise className="hidden w-64 shrink-0 md:block lg:w-72" />
        </div>
      </motion.section>

      <OverviewCards stats={stats} />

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

      <div className="grid items-start gap-5 lg:grid-cols-2">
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
