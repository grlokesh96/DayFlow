"use client";

import {
  ArrowDown,
  ArrowUp,
  Plus,
  Target,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { useGoalCategories } from "@/hooks/use-goal-categories";
import { useTasks, updateTask } from "@/hooks/use-tasks";
import {
  GOAL_COLORS,
  GOAL_STATUS_LABELS,
  GOAL_TYPE_LABELS,
  getGoalCategory,
  newGoalId,
  newMilestoneId,
} from "@/config/goals";
import { computeGoalProgress, moveMilestone } from "@/lib/goals/progress";
import { saveGoal } from "@/lib/goals/store";
import { sanitizeReminders } from "@/lib/reminders/sanitize";
import { TaskReminderFields } from "@/components/tasks/task-reminder-fields";
import type {
  Goal,
  GoalMilestone,
  GoalProgressMode,
  GoalStatus,
  GoalType,
  MilestoneStatus,
} from "@/types/goals";
import type { CalendarEventColor } from "@/types/calendar";
import type { TaskPriority } from "@/types/task";

function todayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function emptyMilestone(order: number): GoalMilestone {
  return {
    id: newMilestoneId(),
    title: "",
    description: "",
    targetDate: null,
    status: "not-started",
    completedAt: null,
    progress: 0,
    order,
    reminders: [],
  };
}

export function GoalFormModal({
  open,
  goal,
  onClose,
  onSaved,
}: {
  open: boolean;
  goal: Goal | null;
  onClose: () => void;
  onSaved: (goal: Goal) => void;
}) {
  const [categories, categoryActions] = useGoalCategories();
  const tasks = useTasks();
  const [newCategory, setNewCategory] = useState("");
  const [error, setError] = useState("");

  const signature = `${open}|${goal?.id ?? ""}`;
  const [previousSignature, setPreviousSignature] = useState(signature);

  const [title, setTitle] = useState(goal?.title ?? "");
  const [description, setDescription] = useState(goal?.description ?? "");
  const [category, setCategory] = useState(goal?.category ?? "personal-development");
  const [type, setType] = useState<GoalType>(goal?.type ?? "long-term");
  const [priority, setPriority] = useState<TaskPriority>(goal?.priority ?? "medium");
  const [startDate, setStartDate] = useState(goal?.startDate ?? todayKey());
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? "");
  const [progress, setProgress] = useState(goal?.progress ?? 0);
  const [progressMode, setProgressMode] = useState<GoalProgressMode>(
    goal?.progressMode ?? "manual",
  );
  const [status, setStatus] = useState<GoalStatus>(goal?.status ?? "not-started");
  const [color, setColor] = useState<CalendarEventColor>(goal?.color ?? "accent");
  const [notes, setNotes] = useState(goal?.notes ?? "");
  const [reminders, setReminders] = useState(goal?.reminders ?? []);
  const [milestones, setMilestones] = useState<GoalMilestone[]>(
    goal?.milestones ?? [],
  );
  const [linkedTaskIds, setLinkedTaskIds] = useState<string[]>([]);

  const currentLinked = useMemo(
    () =>
      goal
        ? tasks
            .filter((task) => task.goalId === goal.id)
            .map((task) => task.id)
        : [],
    [goal, tasks],
  );

  if (signature !== previousSignature) {
    setPreviousSignature(signature);
    if (open) {
      setTitle(goal?.title ?? "");
      setDescription(goal?.description ?? "");
      setCategory(goal?.category ?? "personal-development");
      setType(goal?.type ?? "long-term");
      setPriority(goal?.priority ?? "medium");
      setStartDate(goal?.startDate ?? todayKey());
      setTargetDate(goal?.targetDate ?? "");
      setProgress(goal?.progress ?? 0);
      setProgressMode(goal?.progressMode ?? "manual");
      setStatus(goal?.status ?? "not-started");
      setColor(goal?.color ?? "accent");
      setNotes(goal?.notes ?? "");
      setReminders(goal?.reminders ?? []);
      setMilestones(goal?.milestones ?? []);
      setLinkedTaskIds(
        goal
          ? tasks
              .filter((task) => task.goalId === goal.id)
              .map((task) => task.id)
          : [],
      );
      setNewCategory("");
      setError("");
    }
  }

  const updateMilestone = (
    id: string,
    patch: Partial<GoalMilestone>,
  ) => {
    setMilestones((previous) =>
      previous.map((milestone) =>
        milestone.id === id ? { ...milestone, ...patch } : milestone,
      ),
    );
  };

  const toggleTaskLink = (taskId: string) => {
    setLinkedTaskIds((previous) =>
      previous.includes(taskId)
        ? previous.filter((id) => id !== taskId)
        : [...previous, taskId],
    );
  };

  const save = () => {
    if (!title.trim()) {
      setError("Give the goal a title.");
      return;
    }
    if (targetDate && targetDate < startDate) {
      setError("The target date must be on or after the start date.");
      return;
    }
    const stamp = new Date().toISOString();
    const normalizedMilestones = milestones
      .filter((milestone) => milestone.title.trim())
      .map((milestone, index) => ({
        ...milestone,
        title: milestone.title.trim(),
        order: index,
        progress: Math.min(100, Math.max(0, Math.round(milestone.progress))),
      }));
    const next: Goal = {
      id: goal?.id ?? newGoalId(),
      title: title.trim(),
      description: description.trim(),
      category,
      type,
      priority,
      startDate,
      targetDate: targetDate || null,
      progress: Math.min(100, Math.max(0, Math.round(progress))),
      progressMode,
      status,
      notes: notes.trim(),
      color,
      milestones: normalizedMilestones,
      reminders: sanitizeReminders(reminders),
      createdAt: goal?.createdAt ?? stamp,
      updatedAt: stamp,
      completedAt:
        status === "completed"
          ? (goal?.completedAt ?? stamp)
          : null,
    };

    // Sync task links: unlink removed tasks and link selected ones.
    const selected = new Set(linkedTaskIds);
    for (const taskId of currentLinked) {
      if (!selected.has(taskId)) updateTask(taskId, { goalId: null });
    }
    for (const taskId of selected) {
      updateTask(taskId, { goalId: next.id });
    }

    saveGoal(next);
    onSaved(next);
    onClose();
  };

  const previewGoal: Goal = {
    id: goal?.id ?? "preview",
    title: title || "Goal",
    description,
    category,
    type,
    priority,
    startDate,
    targetDate: targetDate || null,
    progress,
    progressMode,
    status,
    notes,
    color,
    milestones,
    reminders,
    createdAt: "",
    updatedAt: "",
    completedAt: null,
  };
  const preview = computeGoalProgress(previewGoal, tasks);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={goal ? "Edit goal" : "New goal"}
      description="Define the outcome, milestones and linked tasks. Progress stays consistent with the tracking mode you choose."
      className="sm:max-w-3xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save}>
            {goal ? "Save goal" : "Create goal"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5 pb-3">
        <Field label="Goal title" htmlFor="goal-title">
          <Input
            id="goal-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Learn Kubernetes"
            maxLength={160}
          />
        </Field>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="goal-description" className="text-sm font-medium text-foreground">
            Description
          </label>
          <textarea
            id="goal-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            maxLength={2000}
            className="w-full resize-y rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground shadow-paper hover:border-border-strong focus:border-ring focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Category" htmlFor="goal-category">
            <Select id="goal-category" value={category} onChange={(event) => setCategory(event.target.value)}>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Type" htmlFor="goal-type">
            <Select id="goal-type" value={type} onChange={(event) => setType(event.target.value as GoalType)}>
              {Object.entries(GOAL_TYPE_LABELS).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Priority" htmlFor="goal-priority">
            <Select id="goal-priority" value={priority} onChange={(event) => setPriority(event.target.value as TaskPriority)}>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>
          </Field>
          <Field label="Start date" htmlFor="goal-start">
            <Input id="goal-start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </Field>
          <Field label="Target date" htmlFor="goal-target">
            <Input id="goal-target" type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} />
          </Field>
          <Field label="Status" htmlFor="goal-status">
            <Select id="goal-status" value={status} onChange={(event) => setStatus(event.target.value as GoalStatus)}>
              {Object.entries(GOAL_STATUS_LABELS).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <Field label="Create custom category" htmlFor="goal-new-category" className="min-w-52 flex-1">
            <Input
              id="goal-new-category"
              value={newCategory}
              onChange={(event) => setNewCategory(event.target.value)}
              placeholder="Category name"
              maxLength={60}
            />
          </Field>
          <Button
            variant="secondary"
            onClick={() => {
              if (!newCategory.trim()) return;
              const created = categoryActions.addCategory(newCategory, color);
              setCategory(created.id);
              setNewCategory("");
            }}
            disabled={!newCategory.trim()}
          >
            <Plus aria-hidden />
            Add category
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Progress tracking" htmlFor="goal-progress-mode">
            <Select id="goal-progress-mode" value={progressMode} onChange={(event) => setProgressMode(event.target.value as GoalProgressMode)}>
              <option value="manual">Manual progress</option>
              <option value="milestones">From milestones</option>
              <option value="tasks">From linked tasks</option>
            </Select>
          </Field>
          <Field label="Color" htmlFor="goal-color">
            <Select id="goal-color" value={color} onChange={(event) => setColor(event.target.value as CalendarEventColor)}>
              {GOAL_COLORS.map((id) => (
                <option key={id} value={id}>{id}</option>
              ))}
            </Select>
          </Field>
        </div>

        {progressMode === "manual" ? (
          <Field label={`Manual progress · ${progress}%`} htmlFor="goal-progress">
            <input
              id="goal-progress"
              type="range"
              min={0}
              max={100}
              step={1}
              value={progress}
              onChange={(event) => setProgress(Number(event.target.value))}
              className="h-10 w-full accent-[var(--accent)]"
            />
          </Field>
        ) : (
          <p className="rounded-lg border border-border bg-surface-muted/35 px-4 py-3 text-xs text-foreground-muted">
            Displayed progress: <strong className="text-foreground">{preview.progress}%</strong> from {progressMode === "milestones" ? `${preview.completedMilestones}/${preview.totalMilestones} milestones` : `${preview.completedTasks}/${preview.totalTasks} linked tasks`}.
            {!preview.hasSourceData ? " No source data yet — the manual value is used." : ""}
          </p>
        )}

        <section className="rounded-lg border border-border bg-surface-muted/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-foreground">Milestones</h4>
              <p className="text-xs text-foreground-muted">Break the goal into ordered steps.</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setMilestones((previous) => [...previous, emptyMilestone(previous.length)])}
            >
              <Plus aria-hidden />
              Add milestone
            </Button>
          </div>

          {milestones.length === 0 ? (
            <p className="mt-3 rounded-lg border border-dashed border-border-strong/70 bg-surface px-4 py-4 text-xs text-foreground-muted">
              No milestones yet. Add one to track the goal step by step.
            </p>
          ) : (
            <ol className="mt-3 flex flex-col gap-3">
              {milestones.map((milestone, index) => (
                <li key={milestone.id} className="rounded-lg border border-border bg-surface p-3">
                  <div className="flex items-start gap-2">
                    <div className="flex flex-col gap-1 pt-1">
                      <button
                        type="button"
                        aria-label="Move milestone up"
                        disabled={index === 0}
                        onClick={() => setMilestones((previous) => moveMilestone(previous, milestone.id, -1))}
                        className="text-foreground-muted disabled:opacity-30"
                      >
                        <ArrowUp className="size-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        aria-label="Move milestone down"
                        disabled={index === milestones.length - 1}
                        onClick={() => setMilestones((previous) => moveMilestone(previous, milestone.id, 1))}
                        className="text-foreground-muted disabled:opacity-30"
                      >
                        <ArrowDown className="size-3.5" aria-hidden />
                      </button>
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <Input
                        value={milestone.title}
                        onChange={(event) => updateMilestone(milestone.id, { title: event.target.value })}
                        placeholder={`Milestone ${index + 1}`}
                        maxLength={160}
                        aria-label={`Milestone ${index + 1} title`}
                      />
                      <div className="grid gap-2 sm:grid-cols-3">
                        <Input
                          type="date"
                          value={milestone.targetDate ?? ""}
                          onChange={(event) => updateMilestone(milestone.id, { targetDate: event.target.value || null })}
                          aria-label={`Milestone ${index + 1} target date`}
                        />
                        <Select
                          value={milestone.status}
                          onChange={(event) => {
                            const nextStatus = event.target.value as MilestoneStatus;
                            updateMilestone(milestone.id, {
                              status: nextStatus,
                              completedAt: nextStatus === "completed" ? new Date().toISOString() : null,
                              progress: nextStatus === "completed" ? 100 : milestone.progress,
                            });
                          }}
                          aria-label={`Milestone ${index + 1} status`}
                        >
                          <option value="not-started">Not started</option>
                          <option value="in-progress">In progress</option>
                          <option value="completed">Completed</option>
                        </Select>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          value={milestone.progress}
                          onChange={(event) => updateMilestone(milestone.id, { progress: Number(event.target.value) })}
                          aria-label={`Milestone ${index + 1} progress`}
                        />
                      </div>
                      <TaskReminderFields
                        value={milestone.reminders}
                        onChange={(next) => updateMilestone(milestone.id, { reminders: next })}
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setMilestones((previous) => previous.filter((item) => item.id !== milestone.id))}
                      aria-label={`Delete milestone ${index + 1}`}
                      className="text-danger"
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="rounded-lg border border-border bg-surface-muted/30 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-foreground">Linked tasks</h4>
              <p className="text-xs text-foreground-muted">
                Link existing tasks. Completing them updates task-based goal progress.
              </p>
            </div>
            <Badge tone="neutral">{linkedTaskIds.length} linked</Badge>
          </div>
          {tasks.length === 0 ? (
            <p className="mt-3 text-xs text-foreground-muted">
              No tasks yet. Create tasks in the Tasks page and link them here.
            </p>
          ) : (
            <ul className="mt-3 flex max-h-52 flex-col gap-1.5 overflow-y-auto pr-1">
              {tasks
                .filter((task) => task.status !== "cancelled")
                .map((task) => {
                  const checked = linkedTaskIds.includes(task.id);
                  return (
                    <li key={task.id}>
                      <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTaskLink(task.id)}
                          className="size-4 accent-[var(--accent)]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">
                            {task.title}
                          </span>
                          <span className="text-xs text-foreground-muted">
                            {task.date} · {task.startTime} · {task.status}
                          </span>
                        </span>
                        {task.status === "completed" ? (
                          <Badge tone="accent">Done</Badge>
                        ) : null}
                      </label>
                    </li>
                  );
                })}
            </ul>
          )}
        </section>

        <TaskReminderFields value={reminders} onChange={setReminders} />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="goal-notes" className="text-sm font-medium text-foreground">
            Notes
          </label>
          <textarea
            id="goal-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            maxLength={4000}
            className="w-full resize-y rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground shadow-paper hover:border-border-strong focus:border-ring focus:outline-none"
          />
        </div>

        <p className="flex items-center gap-2 text-xs text-foreground-muted">
          <Target className="size-3.5" aria-hidden />
          {getGoalCategory(categories, category).label} · {GOAL_TYPE_LABELS[type]} · {status.replace("-", " ")}
        </p>

        {error ? (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}