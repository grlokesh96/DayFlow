"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useGoalsHabitsPreferences } from "@/hooks/use-goals-habits-preferences";
import {
  clearHabitEntry,
  saveHabitEntry,
  useHabitEntries,
} from "@/lib/habits/store";
import {
  computeHabitStats,
  habitFrequencyLabel,
  habitTargetLabel,
} from "@/lib/habits/schedule";
import { habitHeatmap } from "@/lib/habits/analytics";
import { addMonths, formatMonthLabel, firstOfMonth } from "@/lib/calendar/dates";
import { formatDateKeyLong } from "@/lib/task-utils";

import type { Habit } from "@/types/goals";
import { HabitIcon } from "./habit-icon";

const STATE_CLASSES: Record<string, string> = {
  completed: "bg-accent text-accent-foreground",
  partial: "bg-butter-soft text-butter border border-butter/40",
  missed: "bg-danger-soft text-danger border border-danger/30",
  skipped: "bg-surface-muted text-foreground-muted border border-border",
  "not-scheduled": "bg-transparent text-foreground-muted/50",
};

export function HabitHistoryModal({
  habit,
  onClose,
  onNotify,
}: {
  habit: Habit | null;
  onClose: () => void;
  onNotify: (message: string) => void;
}) {
  const entries = useHabitEntries();
  const [preferences] = useGoalsHabitsPreferences();
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const signature = `${habit?.id ?? ""}`;
  const [previousSignature, setPreviousSignature] = useState(signature);
  if (signature !== previousSignature) {
    setPreviousSignature(signature);
    setSelectedDate(null);
    const now = new Date();
    setMonth(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  }

  const todayKey = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }, []);

  const cells = useMemo(
    () => (habit ? habitHeatmap(habit, entries, month, todayKey) : []),
    [habit, entries, month, todayKey],
  );
  const stats = habit
    ? computeHabitStats(habit, entries, todayKey, preferences)
    : null;
  const selectedEntry = habit
    ? entries.find(
        (entry) =>
          entry.habitId === habit.id && entry.date === selectedDate,
      ) ?? null
    : null;

  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const editorSignature = `${selectedDate ?? ""}|${selectedEntry?.updatedAt ?? ""}`;
  const [previousEditor, setPreviousEditor] = useState(editorSignature);
  if (editorSignature !== previousEditor) {
    setPreviousEditor(editorSignature);
    setValue(selectedEntry ? String(selectedEntry.value) : "");
    setNote(selectedEntry?.note ?? "");
  }

  if (!habit || !stats) return null;

  const firstWeekday = new Date(`${firstOfMonth(month)}T12:00:00`).getDay();
  const leading = (firstWeekday - preferences.weekStartsOn + 7) % 7;
  const blanks = Array.from({ length: leading }, (_, index) => index);
  const selectedState = cells.find((cell) => cell.date === selectedDate);

  return (
    <Modal
      open
      onClose={onClose}
      title={`${habit.name} history`}
      description={`${habitFrequencyLabel(habit, preferences.weekStartsOn)} · target ${habitTargetLabel(habit)}`}
      className="sm:max-w-2xl"
      footer={
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-5 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">
            <HabitIcon icon={habit.icon} className="size-3" />
            {stats.currentStreak} {stats.streakUnit} streak
          </Badge>
          <Badge tone="neutral">Longest {stats.longestStreak}</Badge>
          <Badge tone="sky">{stats.totalCompletedDays} completed days</Badge>
          <Badge tone="butter">{stats.completionPercent}% overall</Badge>
          <Badge tone="lilac">Week {stats.weeklyConsistency}%</Badge>
          <Badge tone="neutral">Month {stats.monthlyConsistency}%</Badge>
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button
            variant="secondary"
            size="icon"
            onClick={() => setMonth(addMonths(month, -1))}
            aria-label="Previous month"
          >
            <ChevronLeft aria-hidden />
          </Button>
          <p className="font-display text-base font-semibold text-foreground">
            {formatMonthLabel(month)}
          </p>
          <Button
            variant="secondary"
            size="icon"
            onClick={() => setMonth(addMonths(month, 1))}
            aria-label="Next month"
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>

        <div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-foreground-muted">
            {["M", "T", "W", "T", "F", "S", "S"].map((label, index) => (
              <span key={`${label}-${index}`}>{label}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {blanks.map((blank) => (
              <span key={`blank-${blank}`} aria-hidden />
            ))}
            {cells.map((cell) => {
              const selected = cell.date === selectedDate;
              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => setSelectedDate(cell.date)}
                  aria-label={`${cell.date}: ${cell.state}`}
                  className={`flex aspect-square items-center justify-center rounded-md text-[11px] font-medium transition-transform duration-150 ease-standard hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none ${
                    STATE_CLASSES[cell.state]
                  } ${selected ? "ring-2 ring-ring ring-offset-1" : ""}`}
                  title={`${cell.date} · ${cell.state}${cell.value ? ` · ${cell.value}` : ""}`}
                >
                  {Number(cell.date.slice(8, 10))}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-foreground-muted">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-accent" aria-hidden /> Completed</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-butter-soft ring-1 ring-butter" aria-hidden /> Partial</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-danger-soft ring-1 ring-danger" aria-hidden /> Missed</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-surface-muted ring-1 ring-border" aria-hidden /> Skipped</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-dashed border-border" aria-hidden /> Not scheduled</span>
          </div>
        </div>

        {selectedDate ? (
          <div className="rounded-lg border border-border bg-surface-muted/35 p-4">
            <p className="text-sm font-medium text-foreground">
              {formatDateKeyLong(selectedDate)}
            </p>
            <p className="mt-0.5 text-xs text-foreground-muted">
              Current: {selectedState?.state ?? "not-scheduled"}
              {selectedEntry?.note ? ` · “${selectedEntry.note}”` : ""}
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {habit.trackingType !== "boolean" ? (
                <Field label={`Value (${habit.unit || "count"})`} htmlFor="history-value">
                  <Input
                    id="history-value"
                    type="number"
                    min={0}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                  />
                </Field>
              ) : null}
              <Field label="Note" htmlFor="history-note">
                <Input
                  id="history-note"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  maxLength={500}
                />
              </Field>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const numeric = Number(value);
                  saveHabitEntry(habit, selectedDate, {
                    value:
                      habit.trackingType === "boolean"
                        ? 1
                        : Number.isFinite(numeric)
                          ? numeric
                          : 0,
                    completed:
                      habit.trackingType === "boolean" ? true : undefined,
                    skipped: false,
                    note,
                  });
                  onNotify("History entry saved");
                }}
              >
                Save entry
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  saveHabitEntry(habit, selectedDate, {
                    skipped: true,
                    note,
                  });
                  onNotify("Marked as skipped");
                }}
              >
                Mark skipped
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  clearHabitEntry(habit.id, selectedDate);
                  setValue("");
                  setNote("");
                  onNotify("History entry cleared");
                }}
              >
                Clear entry
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-foreground-muted">
            Select a historical date to view or update its entry. Unscheduled
            days are not counted as failures.
          </p>
        )}
      </div>
    </Modal>
  );
}
