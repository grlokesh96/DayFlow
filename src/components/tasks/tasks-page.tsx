"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  AlignLeft,
  LayoutGrid,
  List,
  ListTodo,
  Plus,
  Search,
  SearchX,
} from "lucide-react";
import { useMemo, useState } from "react";
import { TASK_PRIORITIES, TASK_STATUSES, getCategory } from "@/config/tasks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/loading-state";
import { motionTransition } from "@/lib/motion";
import { SectionHeader } from "@/components/ui/section-header";
import { Select } from "@/components/ui/select";
import { SuccessToast } from "@/components/ui/toast";
import { TaskDetailsModal } from "@/components/today/task-details-modal";
import { RescheduleTaskModal } from "@/components/scheduling/reschedule-task-modal";
import { TaskFormModal } from "@/components/today/task-form-modal";
import { useCategories } from "@/hooks/use-categories";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useNow } from "@/hooks/use-now";
import { useRouter } from "next/navigation";
import { useFocusTimer } from "@/components/focus/focus-timer-provider";
import { useCalendarEvents } from "@/lib/calendar/events-store";
import { useSchedulingPreferences } from "@/hooks/use-scheduling-preferences";
import {
  addTask,
  deleteTask,
  setTaskStatus,
  toggleTask,
  updateTask,
  useTasks,
} from "@/hooks/use-tasks";
import { parsedToFormInitial } from "@/lib/nlp-parser";
import { STORAGE_KEYS } from "@/lib/storage";
import {
  NEXT_PRIORITY,
  applyTaskFilters,
  groupTasks,
  isOverdueTask,
  presetCounts,
  sortTasksBy,
  type TaskFilterState,
  type TaskGroup,
  type TaskPreset,
  type TaskSort,
  type TaskView,
} from "@/lib/task-filters";
import { cn } from "@/lib/utils";
import { formatDateKey } from "@/lib/task-utils";
import type { DayTask, NewTaskInput } from "@/types/task";
import { CategoriesManager } from "./categories-manager";
import { NLTaskInput } from "./nl-task-input";
import { TaskItem } from "./task-item";

const PRESET_LABELS: Record<TaskPreset, string> = {
  all: "All tasks",
  today: "Today",
  upcoming: "Upcoming",
  overdue: "Overdue",
  completed: "Completed",
  "high-priority": "High priority",
};

const DEFAULT_FILTERS: TaskFilterState = {
  query: "",
  preset: "all",
  priority: "all",
  category: "all",
  status: "all",
  specificDate: null,
};

interface FormState {
  open: boolean;
  editing: DayTask | null;
  initial: Partial<NewTaskInput>;
}

export function TasksPage() {
  const reduceMotion = useReducedMotion();
  const now = useNow();
  const tasks = useTasks();
  const [categories, categoryActions] = useCategories();

  const [filters, setFilters] = useState<TaskFilterState>(DEFAULT_FILTERS);
  const [view, setView] = useLocalStorage<TaskView>(STORAGE_KEYS.tasksView, "list");
  const [sort, setSort] = useLocalStorage<TaskSort>(STORAGE_KEYS.tasksSort, "scheduled");
  const [group, setGroup] = useLocalStorage<TaskGroup>(STORAGE_KEYS.tasksGroup, "none");

  const [formState, setFormState] = useState<FormState>({ open: false, editing: null, initial: {} });
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [rescheduleTaskId, setRescheduleTaskId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DayTask | null>(null);
  const [schedulingPreferences] = useSchedulingPreferences();
  const { startFocus } = useFocusTimer();
  const calendarEvents = useCalendarEvents();
  const router = useRouter();
  const [toast, setToast] = useState<string | null>(null);

  const todayKey = now ? formatDateKey(now) : "";
  const nowMinutes = now ? now.getHours() * 60 + now.getMinutes() : null;

  const filterContext = useMemo(
    () => ({
      todayKey,
      nowMinutes,
      categoryLabel: (id: string) => getCategory(categories, id).label,
    }),
    [todayKey, nowMinutes, categories],
  );

  const counts = useMemo(
    () =>
      todayKey
        ? {
            total: tasks.filter((t) => t.status !== "cancelled").length,
            completed: tasks.filter((t) => t.status === "completed").length,
            pending: tasks.filter(
              (t) => t.status === "not-started" || t.status === "in-progress",
            ).length,
            presets: presetCounts(tasks, filterContext),
          }
        : null,
    [tasks, todayKey, filterContext],
  );

  const visibleTasks = useMemo(() => {
    if (!todayKey) return [];
    const filtered = applyTaskFilters(tasks, filters, filterContext);
    return sortTasksBy(filtered, sort);
  }, [tasks, filters, filterContext, sort, todayKey]);

  const groups = useMemo(
    () => groupTasks(visibleTasks, group, categories),
    [visibleTasks, group, categories],
  );

  const detailsTask = selectedTaskId
    ? (tasks.find((t) => t.id === selectedTaskId) ?? null)
    : null;

  const hasActiveFilters =
    filters.query.trim() !== "" ||
    filters.preset !== "all" ||
    filters.priority !== "all" ||
    filters.category !== "all" ||
    filters.status !== "all" ||
    filters.specificDate !== null;

  const clearFilters = () => setFilters(DEFAULT_FILTERS);

  if (!todayKey || !counts) {
    return <LoadingState label="Loading your tasks" />;
  }

  const openAdd = (initial: Partial<NewTaskInput> = {}) => {
    setSelectedTaskId(null);
    setFormState({ open: true, editing: null, initial: { date: todayKey, ...initial } });
  };
  const openEdit = (task: DayTask) => {
    setSelectedTaskId(null);
    setFormState({ open: true, editing: task, initial: {} });
  };
  const handleSave = (input: NewTaskInput) => {
    if (formState.editing) {
      updateTask(formState.editing.id, input);
      setToast("Task updated");
    } else {
      addTask(input);
      setToast("Task added");
    }
    setFormState((prev) => ({ ...prev, open: false }));
  };

  const cyclePriority = (task: DayTask) => {
    updateTask(task.id, { priority: NEXT_PRIORITY[task.priority] });
  };

  const renderItems = (groupTasksList: DayTask[]) => {
    const itemProps = {
      categories,
      onOpen: (task: DayTask) => setSelectedTaskId(task.id),
      onToggle: (task: DayTask) => toggleTask(task.id),
      onCyclePriority: cyclePriority,
      overdueFor: (task: DayTask) => isOverdueTask(task, todayKey, nowMinutes),
    };
    if (view === "grid") {
      return (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {groupTasksList.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              view="grid"
              overdue={itemProps.overdueFor(task)}
              categories={itemProps.categories}
              onOpen={itemProps.onOpen}
              onToggle={itemProps.onToggle}
              onCyclePriority={itemProps.onCyclePriority}
            />
          ))}
        </ul>
      );
    }
    return (
      <Card className={cn(view === "compact" && "py-1")}>
        <ul className={cn("divide-y divide-border/70", view === "compact" && "divide-border/50")}>
          {groupTasksList.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              view={view}
              overdue={itemProps.overdueFor(task)}
              categories={itemProps.categories}
              onOpen={itemProps.onOpen}
              onToggle={itemProps.onToggle}
              onCyclePriority={itemProps.onCyclePriority}
            />
          ))}
        </ul>
      </Card>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Tasks"
        description="Capture, organize and finish what matters — everything here feeds your Today dashboard and timeline."
        action={
          <Button variant="primary" onClick={() => openAdd()}>
            <Plus aria-hidden />
            Add task
          </Button>
        }
      />

      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={motionTransition("entrance", reduceMotion)}
        className="paper-stack rounded-xl border border-border bg-surface p-5 sm:p-6"
      >
        <NLTaskInput
          todayKey={todayKey}
          onApply={(parsed) =>
            openAdd(parsedToFormInitial(parsed, todayKey))
          }
        />
      </motion.div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-foreground-muted">
        <span>
          <strong className="font-semibold text-foreground">{counts.total}</strong> total
        </span>
        <span>
          <strong className="font-semibold text-foreground">{counts.completed}</strong> completed
        </span>
        <span>
          <strong className="font-semibold text-foreground">{counts.pending}</strong> pending
        </span>
        {counts.presets.overdue > 0 ? (
          <Badge tone="danger">{counts.presets.overdue} overdue</Badge>
        ) : null}
      </div>

      <Card className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Task filters">
          {(Object.keys(PRESET_LABELS) as TaskPreset[]).map((preset) => (
            <button
              key={preset}
              type="button"
              aria-pressed={filters.preset === preset}
              onClick={() => setFilters((prev) => ({ ...prev, preset }))}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors",
                filters.preset === preset
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border bg-surface text-foreground-muted hover:border-border-strong hover:text-foreground",
              )}
            >
              {PRESET_LABELS[preset]}
              <span className={cn(
                "rounded-full px-1.5 text-[11px] font-semibold",
                filters.preset === preset ? "bg-surface text-accent" : "bg-surface-muted text-foreground-muted",
              )}>
                {counts.presets[preset]}
              </span>
            </button>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-foreground-muted" aria-hidden />
            <Input
              type="search"
              value={filters.query}
              onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
              placeholder="Search title, description, notes…"
              aria-label="Search tasks"
              className="pl-10"
            />
          </div>
          <Select
            aria-label="Filter by priority"
            value={filters.priority}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, priority: e.target.value as TaskFilterState["priority"] }))
            }
          >
            <option value="all">All priorities</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} priority
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => setFilters((prev) => ({ ...prev, category: e.target.value }))}
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, status: e.target.value as TaskFilterState["status"] }))
            }
          >
            <option value="all">All statuses</option>
            {TASK_STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </Select>
          <Input
            type="date"
            aria-label="Filter by a specific day"
            value={filters.specificDate ?? ""}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, specificDate: e.target.value || null }))
            }
            className="md:w-40"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <p aria-live="polite" className="text-sm text-foreground-muted">
            {visibleTasks.length} {visibleTasks.length === 1 ? "task" : "tasks"} shown
          </p>
          {hasActiveFilters ? (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : null}
          <span className="flex-1" />
          <label className="flex items-center gap-2 text-xs font-medium text-foreground-muted">
            Sort
            <Select
              aria-label="Sort tasks"
              value={sort}
              onChange={(e) => setSort(e.target.value as TaskSort)}
              className="h-9 w-36 text-xs"
            >
              <option value="scheduled">Scheduled time</option>
              <option value="priority">Priority</option>
              <option value="deadline">Deadline</option>
              <option value="created">Creation date</option>
              <option value="alphabetical">Alphabetical</option>
            </Select>
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-foreground-muted">
            Group
            <Select
              aria-label="Group tasks"
              value={group}
              onChange={(e) => setGroup(e.target.value as TaskGroup)}
              className="h-9 w-36 text-xs"
            >
              <option value="none">No grouping</option>
              <option value="category">By category</option>
              <option value="date">By date</option>
              <option value="status">By status</option>
            </Select>
          </label>
          <div className="flex rounded-full border border-border bg-surface-muted/60 p-1" role="group" aria-label="Task view">
            {(
              [
                { id: "list" as TaskView, label: "List view", Icon: List },
                { id: "grid" as TaskView, label: "Grid view", Icon: LayoutGrid },
                { id: "compact" as TaskView, label: "Compact view", Icon: AlignLeft },
              ]
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                aria-label={label}
                title={label}
                onClick={() => setView(id)}
                className={cn(
                  "flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors",
                  view === id ? "bg-surface text-foreground shadow-paper" : "text-foreground-muted hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">{label.replace(" view", "")}</span>
              </button>
            ))}
          </div>
        </div>
      </Card>

      {tasks.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title="No tasks yet"
          description="Add your first task with the button above, or describe it in plain words — “Gym at 5 PM for one hour” works nicely."
          action={
            <Button variant="primary" size="sm" onClick={() => openAdd()}>
              <Plus aria-hidden />
              Add your first task
            </Button>
          }
          className="bg-surface shadow-paper"
        />
      ) : visibleTasks.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No tasks match those filters"
          description="Try a different search term, or clear the filters to see everything again."
          action={
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          }
          className="bg-surface shadow-paper"
        />
      ) : group === "none" ? (
        renderItems(visibleTasks)
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map((section) => (
            <section key={section.key} aria-label={section.label} className="flex flex-col gap-3">
              <div className="flex items-baseline gap-2.5 px-1">
                <h3 className="font-display text-lg font-semibold text-foreground">{section.label}</h3>
                <Badge tone="neutral">
                  {section.tasks.length} {section.tasks.length === 1 ? "task" : "tasks"}
                </Badge>
              </div>
              {renderItems(section.tasks)}
            </section>
          ))}
        </div>
      )}

      <CategoriesManager
        categories={categories}
        actions={categoryActions}
        tasks={tasks}
        onChanged={setToast}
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
        overdue={detailsTask ? isOverdueTask(detailsTask, todayKey, nowMinutes) : false}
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

      <RescheduleTaskModal
        open={rescheduleTaskId !== null}
        task={
          rescheduleTaskId
            ? (tasks.find((task) => task.id === rescheduleTaskId) ?? null)
            : null
        }
        tasks={tasks}
        preferences={schedulingPreferences}
        calendarEvents={calendarEvents}
        onClose={() => setRescheduleTaskId(null)}
        onApplied={(message) => setToast(message)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteTask(deleteTarget.id);
          setDeleteTarget(null);
          setSelectedTaskId(null);
          setToast("Task deleted");
        }}
        title="Delete this task?"
        description={
          deleteTarget
            ? `“${deleteTarget.title}” will be removed from your tasks, dashboard and timeline.`
            : ""
        }
        confirmLabel="Delete task"
      />

      <SuccessToast message={toast} onClose={() => setToast(null)} />
    </div>
  );
}
