"use client";

import { ChevronDown, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/config/tasks";
import { NLTaskInput } from "@/components/tasks/nl-task-input";
import { TaskReminderFields } from "@/components/tasks/task-reminder-fields";
import { useCategories } from "@/hooks/use-categories";
import { useGoals } from "@/lib/goals/store";
import { useSchedulingPreferences } from "@/hooks/use-scheduling-preferences";
import { parsedToFormInitial, type ParsedTaskInput } from "@/lib/nlp-parser";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  TIMELINE_END_MINUTES,
  TIMELINE_START_MINUTES,
  formatDurationMinutes,
  formatTime,
  isValidDateKey,
  minutesToTime,
  timeToMinutes,
} from "@/lib/task-utils";
import type {
  DaySectionId,
  DayTask,
  NewTaskInput,
  TaskPriority,
  TaskReminder,
  TaskSchedulingType,
  TaskStatus,
} from "@/types/task";

const TIME_OPTIONS: { value: string; label: string }[] = [];
for (let m = TIMELINE_START_MINUTES; m <= TIMELINE_END_MINUTES; m += 30) {
  const value = minutesToTime(m);
  TIME_OPTIONS.push({ value, label: formatTime(value) });
}

export type TaskFormInitial = Partial<NewTaskInput>;

export function TaskFormModal({
  open,
  onClose,
  editingTask,
  initialValues,
  todayKey = "",
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  editingTask?: DayTask | null;
  initialValues?: TaskFormInitial;
  todayKey?: string;
  onSave: (input: NewTaskInput) => void;
}) {
  const [categories] = useCategories();
  const goals = useGoals();
  const [preferences] = useSchedulingPreferences();
  const source = editingTask ?? initialValues ?? {};
  const signature = `${open}|${editingTask?.id ?? ""}|${source.date ?? ""}|${source.startTime ?? ""}|${source.endTime ?? ""}`;

  const fallbackStart = source.startTime ?? "09:00";
  const fallbackEnd =
    source.endTime ??
    minutesToTime(
      Math.min(
        TIMELINE_END_MINUTES,
        timeToMinutes(fallbackStart) + preferences.preferredTaskDuration,
      ),
    );

  const [prevSignature, setPrevSignature] = useState(signature);
  const [title, setTitle] = useState(source.title ?? "");
  const [description, setDescription] = useState(source.description ?? "");
  const [date, setDate] = useState(source.date ?? "");
  const [startTime, setStartTime] = useState(fallbackStart);
  const [endTime, setEndTime] = useState(fallbackEnd);
  const [category, setCategory] = useState<string>(source.category ?? "personal");
  const [priority, setPriority] = useState<TaskPriority>(source.priority ?? "medium");
  const [status, setStatus] = useState<TaskStatus>(source.status ?? "not-started");
  const [deadline, setDeadline] = useState(source.deadline ?? "");
  const [deadlineTime, setDeadlineTime] = useState(source.deadlineTime ?? "");
  const [schedulingType, setSchedulingType] = useState<TaskSchedulingType>(
    source.schedulingType ?? (editingTask ? "fixed" : preferences.defaultSchedulingType),
  );
  const [preferredTime, setPreferredTime] = useState<DaySectionId | null>(
    source.preferredTime ?? null,
  );
  const [goalId, setGoalId] = useState<string | null>(source.goalId ?? null);
  const [notes, setNotes] = useState(source.notes ?? "");
  const [reminders, setReminders] = useState<TaskReminder[]>(
    source.reminders ?? [],
  );
  const [showNl, setShowNl] = useState(false);
  const [error, setError] = useState("");

  if (signature !== prevSignature) {
    setPrevSignature(signature);
    if (open) {
      setTitle(source.title ?? "");
      setDescription(source.description ?? "");
      setDate(source.date ?? "");
      setStartTime(fallbackStart);
      setEndTime(fallbackEnd);
      setCategory(source.category ?? "personal");
      setPriority(source.priority ?? "medium");
      setStatus(source.status ?? "not-started");
      setDeadline(source.deadline ?? "");
      setDeadlineTime(source.deadlineTime ?? "");
      setSchedulingType(
        source.schedulingType ?? (editingTask ? "fixed" : preferences.defaultSchedulingType),
      );
      setPreferredTime(source.preferredTime ?? null);
      setNotes(source.notes ?? "");
      setReminders(source.reminders ?? []);
      setShowNl(false);
      setError("");
    }
  }

  const applyParsed = (parsed: ParsedTaskInput) => {
    const initial = parsedToFormInitial(parsed, date);
    if (initial.title !== undefined) setTitle(initial.title);
    if (initial.date !== undefined) setDate(initial.date);
    if (parsed.deadline) setDeadline(parsed.deadline);
    if (parsed.deadlineTime) setDeadlineTime(parsed.deadlineTime);
    setSchedulingType(parsed.startTime ? "fixed" : "flexible");
    setPreferredTime(parsed.timePreference);
    if (initial.category && categories.some((c) => c.id === initial.category)) {
      setCategory(initial.category);
    }
    if (initial.priority) setPriority(initial.priority);
    if (initial.startTime) setStartTime(initial.startTime);
    if (initial.endTime) setEndTime(initial.endTime);
    setError("");
    setShowNl(false);
  };

  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => titleRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  const duration = timeToMinutes(endTime) - timeToMinutes(startTime);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError("Give the activity a title.");
      return;
    }
    if (!isValidDateKey(date)) {
      setError("Choose the day for this activity.");
      return;
    }
    if (duration <= 0) {
      setError("End time must be after start time.");
      return;
    }
    if (deadline && !isValidDateKey(deadline)) {
      setError("Choose a valid deadline date, or clear it.");
      return;
    }
    if (deadline && deadline < date) {
      setError("The deadline is before the scheduled day — move one of them.");
      return;
    }
    onSave({
      title: title.trim(),
      description: description.trim(),
      date,
      startTime,
      endTime,
      category,
      priority,
      status,
      deadline: deadline || null,
      deadlineTime: deadline ? deadlineTime || null : null,
      estimatedMinutes: schedulingType === "flexible" ? duration : null,
      schedulingType,
      preferredTime: schedulingType === "flexible" ? preferredTime : null,
      goalId,
      notes: notes.trim(),
      reminders,
      remindersUpdatedAt: reminders.length
        ? new Date().toISOString()
        : null,
      completedAt:
        status === "completed"
          ? (editingTask?.completedAt ?? new Date().toISOString())
          : null,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTask ? "Edit activity" : "Add activity"}
      description="Schedule it on your timeline. Everything is saved on this device."
      className="sm:max-w-xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" form="task-form" type="submit">
            {editingTask ? "Save changes" : "Add activity"}
          </Button>
        </>
      }
    >
      <form id="task-form" onSubmit={handleSubmit} className="flex flex-col gap-4 pb-2" noValidate>
        {todayKey ? (
          <div className="rounded-lg border border-border bg-surface-muted/40 px-4 py-3">
            <button
              type="button"
              aria-expanded={showNl}
              onClick={() => setShowNl((value) => !value)}
              className="flex w-full items-center gap-2 text-left text-sm font-semibold text-foreground"
            >
              <Sparkles className="size-4 text-butter" aria-hidden />
              <span className="flex-1">Type it in plain words instead</span>
              <ChevronDown
                className={cn("size-4 text-foreground-muted transition-transform duration-200", showNl && "rotate-180")}
                aria-hidden
              />
            </button>
            {showNl ? (
              <div className="mt-3">
                <NLTaskInput compact todayKey={todayKey} onApply={applyParsed} />
              </div>
            ) : null}
          </div>
        ) : null}

        <Field label="Title" htmlFor="task-title">
          <Input
            ref={titleRef}
            id="task-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Team meeting"
            maxLength={80}
            aria-invalid={error === "Give the activity a title." || undefined}
          />
        </Field>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="task-description" className="text-sm font-medium text-foreground">
            Description <span className="font-normal text-foreground-muted">(optional)</span>
          </label>
          <textarea
            id="task-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            maxLength={300}
            placeholder="A short summary of this task"
            className={cn(
              "w-full resize-y rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground shadow-paper transition-colors placeholder:text-foreground-muted/70",
              "hover:border-border-strong focus:border-ring focus:outline-none",
            )}
          />
        </div>

        <Field
          label="Linked goal"
          htmlFor="task-goal"
          hint="Optional — task completion contributes to this goal's progress."
        >
          <Select
            id="task-goal"
            value={goalId ?? ""}
            onChange={(event) =>
              setGoalId(event.target.value ? event.target.value : null)
            }
          >
            <option value="">No linked goal</option>
            {goals
              .filter(
                (goal) =>
                  goal.status !== "cancelled" &&
                  (goal.status !== "completed" || goal.id === goalId),
              )
              .map((goal) => (
                <option key={goal.id} value={goal.id}>
                  {goal.title}
                </option>
              ))}
          </Select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" htmlFor="task-date">
            <Input
              id="task-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Category" htmlFor="task-category">
            <Select
              id="task-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start time" htmlFor="task-start">
            <Select id="task-start" value={startTime} onChange={(e) => setStartTime(e.target.value)}>
              {TIME_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="End time" htmlFor="task-end" hint={error === "End time must be after start time." ? undefined : duration > 0 ? `Duration ${formatDurationMinutes(duration)}` : undefined}>
            <Select id="task-end" value={endTime} onChange={(e) => setEndTime(e.target.value)}>
              {TIME_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Scheduling"
            htmlFor="task-scheduling-type"
            hint={
              schedulingType === "fixed"
                ? "Keeps this exact start and end time."
                : "Plan My Day may move it within your availability."
            }
          >
            <Select
              id="task-scheduling-type"
              value={schedulingType}
              onChange={(e) =>
                setSchedulingType(e.target.value as TaskSchedulingType)
              }
            >
              <option value="fixed">Fixed time</option>
              <option value="flexible">Flexible — Plan My Day</option>
            </Select>
          </Field>
          {schedulingType === "flexible" ? (
            <Field label="Preferred time" htmlFor="task-preferred-time">
              <Select
                id="task-preferred-time"
                value={preferredTime ?? ""}
                onChange={(e) =>
                  setPreferredTime(
                    e.target.value ? (e.target.value as DaySectionId) : null,
                  )
                }
              >
                <option value="">Any time</option>
                <option value="morning">Morning</option>
                <option value="afternoon">Afternoon</option>
                <option value="evening">Evening</option>
                <option value="night">Night</option>
              </Select>
            </Field>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Priority" htmlFor="task-priority" hint={category === "focus" ? "Focus sessions count toward your Focus time card." : undefined}>
            <Select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
            >
              {TASK_PRIORITIES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} priority
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status" htmlFor="task-status">
            <Select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
            >
              {TASK_STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Deadline" htmlFor="task-deadline" hint="Optional — the day this needs to be done by.">
          <span className="flex items-center gap-2">
            <Input
              id="task-deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="flex-1"
            />
            {deadline ? (
              <>
                <Input
                  type="time"
                  aria-label="Deadline time (optional)"
                  value={deadlineTime}
                  onChange={(e) => setDeadlineTime(e.target.value)}
                  className="w-32"
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDeadline("");
                    setDeadlineTime("");
                  }}
                >
                  Clear
                </Button>
              </>
            ) : null}
          </span>
        </Field>

        <TaskReminderFields value={reminders} onChange={setReminders} />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="task-notes" className="text-sm font-medium text-foreground">
            Notes <span className="font-normal text-foreground-muted">(optional)</span>
          </label>
          <textarea
            id="task-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="Anything worth remembering for this activity?"
            className={cn(
              "w-full resize-y rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground shadow-paper transition-colors placeholder:text-foreground-muted/70",
              "hover:border-border-strong focus:border-ring focus:outline-none",
            )}
          />
        </div>

        {error ? (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
