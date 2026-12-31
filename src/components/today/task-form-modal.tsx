"use client";

import { useEffect, useRef, useState } from "react";
import { TASK_CATEGORIES, TASK_PRIORITIES } from "@/config/tasks";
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
import type { DayTask, NewTaskInput, TaskPriority } from "@/types/task";
import type { TaskCategoryId } from "@/types/task";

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
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  editingTask?: DayTask | null;
  initialValues?: TaskFormInitial;
  onSave: (input: NewTaskInput) => void;
}) {
  const source = editingTask ?? initialValues ?? {};
  const signature = `${open}|${editingTask?.id ?? ""}|${source.date ?? ""}|${source.startTime ?? ""}|${source.endTime ?? ""}`;

  const [prevSignature, setPrevSignature] = useState(signature);
  const [title, setTitle] = useState(source.title ?? "");
  const [date, setDate] = useState(source.date ?? "");
  const [startTime, setStartTime] = useState(source.startTime ?? "09:00");
  const [endTime, setEndTime] = useState(source.endTime ?? "10:00");
  const [category, setCategory] = useState<TaskCategoryId>(source.category ?? "personal");
  const [priority, setPriority] = useState<TaskPriority>(source.priority ?? "medium");
  const [notes, setNotes] = useState(source.notes ?? "");
  const [error, setError] = useState("");

  if (signature !== prevSignature) {
    setPrevSignature(signature);
    if (open) {
      setTitle(source.title ?? "");
      setDate(source.date ?? "");
      setStartTime(source.startTime ?? "09:00");
      setEndTime(source.endTime ?? "10:00");
      setCategory(source.category ?? "personal");
      setPriority(source.priority ?? "medium");
      setNotes(source.notes ?? "");
      setError("");
    }
  }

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
    onSave({
      title: title.trim(),
      date,
      startTime,
      endTime,
      category,
      priority,
      notes: notes.trim(),
      completed: editingTask?.completed ?? false,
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
              onChange={(e) => setCategory(e.target.value as TaskCategoryId)}
            >
              {TASK_CATEGORIES.map((c) => (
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
