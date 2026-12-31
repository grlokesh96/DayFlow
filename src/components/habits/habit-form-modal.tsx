"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { useGoalCategories } from "@/hooks/use-goal-categories";
import { useGoals } from "@/lib/goals/store";
import {
  GOAL_COLORS,
  HABIT_ICONS,
  newHabitId,
} from "@/config/goals";
import { saveHabit } from "@/lib/habits/store";
import { sanitizeReminders } from "@/lib/reminders/sanitize";
import { TaskReminderFields } from "@/components/tasks/task-reminder-fields";
import { HabitIcon } from "./habit-icon";
import { WEEKDAY_LABELS } from "@/lib/calendar/config";
import type {
  Habit,
  HabitFrequency,
  HabitFrequencyKind,
  HabitStatus,
  HabitTrackingType,
} from "@/types/goals";
import type { CalendarEventColor } from "@/types/calendar";

function todayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

const DEFAULT_FREQUENCY: HabitFrequency = {
  kind: "daily",
  weekdays: [1, 2, 3, 4, 5],
  weeklyTarget: 3,
  monthDays: [1],
  monthlyTarget: 4,
};

export function HabitFormModal({
  open,
  habit,
  onClose,
  onSaved,
}: {
  open: boolean;
  habit: Habit | null;
  onClose: () => void;
  onSaved: (habit: Habit) => void;
}) {
  const [categories] = useGoalCategories();
  const goals = useGoals();
  const [error, setError] = useState("");

  const signature = `${open}|${habit?.id ?? ""}`;
  const [previousSignature, setPreviousSignature] = useState(signature);

  const [name, setName] = useState(habit?.name ?? "");
  const [description, setDescription] = useState(habit?.description ?? "");
  const [category, setCategory] = useState(habit?.category ?? "health");
  const [icon, setIcon] = useState(habit?.icon ?? "sparkles");
  const [color, setColor] = useState<CalendarEventColor>(habit?.color ?? "accent");
  const [trackingType, setTrackingType] = useState<HabitTrackingType>(
    habit?.trackingType ?? "boolean",
  );
  const [targetValue, setTargetValue] = useState(habit?.targetValue ?? 1);
  const [unit, setUnit] = useState(habit?.unit ?? "");
  const [frequency, setFrequency] = useState<HabitFrequency>(
    habit?.frequency ?? DEFAULT_FREQUENCY,
  );
  const [preferredTime, setPreferredTime] = useState(habit?.preferredTime ?? "");
  const [startDate, setStartDate] = useState(habit?.startDate ?? todayKey());
  const [endDate, setEndDate] = useState(habit?.endDate ?? "");
  const [goalId, setGoalId] = useState<string | null>(habit?.goalId ?? null);
  const [status, setStatus] = useState<HabitStatus>(habit?.status ?? "active");
  const [reminders, setReminders] = useState(habit?.reminders ?? []);
  const [scheduleEnabled, setScheduleEnabled] = useState(
    habit?.schedule !== null && habit?.schedule !== undefined,
  );
  const [scheduleStart, setScheduleStart] = useState(
    habit?.schedule?.startTime ?? "07:00",
  );
  const [scheduleEnd, setScheduleEnd] = useState(
    habit?.schedule?.endTime ?? "07:30",
  );

  if (signature !== previousSignature) {
    setPreviousSignature(signature);
    if (open) {
      setName(habit?.name ?? "");
      setDescription(habit?.description ?? "");
      setCategory(habit?.category ?? "health");
      setIcon(habit?.icon ?? "sparkles");
      setColor(habit?.color ?? "accent");
      setTrackingType(habit?.trackingType ?? "boolean");
      setTargetValue(habit?.targetValue ?? 1);
      setUnit(habit?.unit ?? "");
      setFrequency(habit?.frequency ?? DEFAULT_FREQUENCY);
      setPreferredTime(habit?.preferredTime ?? "");
      setStartDate(habit?.startDate ?? todayKey());
      setEndDate(habit?.endDate ?? "");
      setGoalId(habit?.goalId ?? null);
      setStatus(habit?.status ?? "active");
      setReminders(habit?.reminders ?? []);
      setScheduleEnabled(habit?.schedule !== null && habit?.schedule !== undefined);
      setScheduleStart(habit?.schedule?.startTime ?? "07:00");
      setScheduleEnd(habit?.schedule?.endTime ?? "07:30");
      setError("");
    }
  }

  const save = () => {
    if (!name.trim()) {
      setError("Give the habit a name.");
      return;
    }
    if (endDate && endDate < startDate) {
      setError("The end date must be on or after the start date.");
      return;
    }
    if (scheduleEnabled && scheduleEnd <= scheduleStart) {
      setError("The planner block must end after it starts.");
      return;
    }
    const stamp = new Date().toISOString();
    const next: Habit = {
      id: habit?.id ?? newHabitId(),
      name: name.trim(),
      description: description.trim(),
      category,
      icon,
      color,
      trackingType,
      targetValue: trackingType === "boolean" ? 1 : Math.max(1, targetValue),
      unit:
        trackingType === "boolean"
          ? ""
          : unit.trim() ||
            (trackingType === "duration" ? "minutes" : "times"),
      frequency,
      preferredTime: preferredTime || null,
      startDate,
      endDate: endDate || null,
      reminders: sanitizeReminders(reminders),
      goalId,
      schedule: scheduleEnabled
        ? { startTime: scheduleStart, endTime: scheduleEnd }
        : null,
      status,
      createdAt: habit?.createdAt ?? stamp,
      updatedAt: stamp,
    };
    saveHabit(next);
    onSaved(next);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={habit ? "Edit habit" : "New habit"}
      description="Define the frequency, target and optional planner block. History is kept separately per day."
      className="sm:max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save}>
            {habit ? "Save habit" : "Create habit"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5 pb-3">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <HabitIcon icon={icon} className="size-5" />
          </span>
          <Field label="Habit name" htmlFor="habit-name" className="flex-1">
            <Input
              id="habit-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Read for 30 minutes"
              maxLength={120}
            />
          </Field>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="habit-description" className="text-sm font-medium text-foreground">
            Description
          </label>
          <textarea
            id="habit-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            maxLength={1000}
            className="w-full resize-y rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground shadow-paper hover:border-border-strong focus:border-ring focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" htmlFor="habit-category">
            <Select id="habit-category" value={category} onChange={(event) => setCategory(event.target.value)}>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Icon" htmlFor="habit-icon">
            <Select id="habit-icon" value={icon} onChange={(event) => setIcon(event.target.value)}>
              {Object.keys(HABIT_ICONS).map((id) => (
                <option key={id} value={id}>{id}</option>
              ))}
            </Select>
          </Field>
          <Field label="Color" htmlFor="habit-color">
            <Select id="habit-color" value={color} onChange={(event) => setColor(event.target.value as CalendarEventColor)}>
              {GOAL_COLORS.map((id) => (
                <option key={id} value={id}>{id}</option>
              ))}
            </Select>
          </Field>
          <Field label="Status" htmlFor="habit-status">
            <Select id="habit-status" value={status} onChange={(event) => setStatus(event.target.value as HabitStatus)}>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="archived">Archived</option>
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Tracking type" htmlFor="habit-tracking">
            <Select id="habit-tracking" value={trackingType} onChange={(event) => setTrackingType(event.target.value as HabitTrackingType)}>
              <option value="boolean">Yes / no</option>
              <option value="numeric">Numeric</option>
              <option value="duration">Duration</option>
              <option value="count">Count</option>
            </Select>
          </Field>
          {trackingType !== "boolean" ? (
            <>
              <Field label="Daily target" htmlFor="habit-target">
                <Input
                  id="habit-target"
                  type="number"
                  min={1}
                  max={100000}
                  value={targetValue}
                  onChange={(event) => setTargetValue(Math.max(1, Number(event.target.value)))}
                />
              </Field>
              <Field label="Unit" htmlFor="habit-unit">
                <Input
                  id="habit-unit"
                  value={unit}
                  onChange={(event) => setUnit(event.target.value)}
                  placeholder={trackingType === "duration" ? "minutes" : "times"}
                  maxLength={24}
                />
              </Field>
            </>
          ) : null}
        </div>

        <div className="rounded-lg border border-border bg-surface-muted/30 p-4">
          <p className="text-sm font-semibold text-foreground">Frequency</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Repeats" htmlFor="habit-frequency">
              <Select
                id="habit-frequency"
                value={frequency.kind}
                onChange={(event) => setFrequency({ ...frequency, kind: event.target.value as HabitFrequencyKind })}
              >
                <option value="daily">Every day</option>
                <option value="weekdays">Selected weekdays</option>
                <option value="weekly-target">Times per week</option>
                <option value="month-days">Specific days of month</option>
                <option value="monthly-target">Times per month</option>
              </Select>
            </Field>
            {frequency.kind === "weekly-target" ? (
              <Field label="Times per week" htmlFor="habit-weekly-target">
                <Input id="habit-weekly-target" type="number" min={1} max={7} value={frequency.weeklyTarget} onChange={(event) => setFrequency({ ...frequency, weeklyTarget: Math.min(7, Math.max(1, Number(event.target.value))) })} />
              </Field>
            ) : null}
            {frequency.kind === "monthly-target" ? (
              <Field label="Times per month" htmlFor="habit-monthly-target">
                <Input id="habit-monthly-target" type="number" min={1} max={31} value={frequency.monthlyTarget} onChange={(event) => setFrequency({ ...frequency, monthlyTarget: Math.min(31, Math.max(1, Number(event.target.value))) })} />
              </Field>
            ) : null}
            {frequency.kind === "month-days" ? (
              <Field label="Days of month" htmlFor="habit-month-days">
                <Input
                  id="habit-month-days"
                  value={frequency.monthDays.join(",")}
                  onChange={(event) =>
                    setFrequency({
                      ...frequency,
                      monthDays: event.target.value
                        .split(",")
                        .map((value) => Number(value.trim()))
                        .filter((value) => Number.isInteger(value) && value >= 1 && value <= 31),
                    })
                  }
                  placeholder="1, 15"
                />
              </Field>
            ) : null}
          </div>
          {frequency.kind === "weekdays" ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {WEEKDAY_LABELS.map((label, index) => {
                const selected = frequency.weekdays.includes(index);
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setFrequency({
                        ...frequency,
                        weekdays: selected
                          ? frequency.weekdays.filter((day) => day !== index)
                          : [...frequency.weekdays, index],
                      })
                    }
                    className={`h-8 min-w-10 rounded-full border px-2 text-xs font-medium ${
                      selected
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border bg-surface text-foreground-muted"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Start date" htmlFor="habit-start">
            <Input id="habit-start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </Field>
          <Field label="End date (optional)" htmlFor="habit-end">
            <Input id="habit-end" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
          </Field>
          <Field label="Preferred time" htmlFor="habit-preferred-time">
            <Input id="habit-preferred-time" type="time" value={preferredTime} onChange={(event) => setPreferredTime(event.target.value)} />
          </Field>
        </div>

        <Field label="Associated goal" htmlFor="habit-goal">
          <Select id="habit-goal" value={goalId ?? ""} onChange={(event) => setGoalId(event.target.value || null)}>
            <option value="">No linked goal</option>
            {goals
              .filter((goal) => goal.status !== "cancelled")
              .map((goal) => (
                <option key={goal.id} value={goal.id}>{goal.title}</option>
              ))}
          </Select>
        </Field>

        <div className="rounded-lg border border-border bg-surface-muted/30 p-4">
          <label className="flex items-center justify-between gap-4">
            <span>
              <span className="block text-sm font-medium text-foreground">
                Schedule in daily planner
              </span>
              <span className="mt-0.5 block text-xs text-foreground-muted">
                Use a preferred block. You can also add it to a day from the tracker.
              </span>
            </span>
            <input
              type="checkbox"
              checked={scheduleEnabled}
              onChange={(event) => setScheduleEnabled(event.target.checked)}
              className="size-4 accent-[var(--accent)]"
            />
          </label>
          {scheduleEnabled ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Block starts" htmlFor="habit-schedule-start">
                <Input id="habit-schedule-start" type="time" value={scheduleStart} onChange={(event) => setScheduleStart(event.target.value)} />
              </Field>
              <Field label="Block ends" htmlFor="habit-schedule-end">
                <Input id="habit-schedule-end" type="time" value={scheduleEnd} onChange={(event) => setScheduleEnd(event.target.value)} />
              </Field>
            </div>
          ) : null}
        </div>

        <TaskReminderFields value={reminders} onChange={setReminders} />

        {error ? (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export function HabitFormButton({
  onClick,
  label = "Add habit",
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <Button variant="primary" onClick={onClick}>
      <Plus aria-hidden />
      {label}
    </Button>
  );
}
