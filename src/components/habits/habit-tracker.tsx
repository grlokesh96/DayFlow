"use client";

import {
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  History,
  RotateCcw,
  SkipForward,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useCalendarEvents } from "@/lib/calendar/events-store";
import { useGoalsHabitsPreferences } from "@/hooks/use-goals-habits-preferences";
import { useSchedulingPreferences } from "@/hooks/use-scheduling-preferences";
import { useTasks } from "@/hooks/use-tasks";

import { calendarColorMeta } from "@/lib/calendar/config";
import {
  clearHabitEntry,
  saveHabitEntry,
  useHabitEntries,
  useHabits,
} from "@/lib/habits/store";
import {
  computeHabitStats,
  habitDayState,
  habitFrequencyLabel,
  habitTargetLabel,
} from "@/lib/habits/schedule";
import {
  createHabitTask,
  findHabitTask,
  suggestHabitSlot,
} from "@/lib/habits/planner";
import {
  addDaysToKey,
  formatDateKeyLong,
  formatTime,
} from "@/lib/task-utils";
import type { Habit } from "@/types/goals";
import { HabitIcon } from "./habit-icon";

function HabitRow({
  habit,
  date,
  onOpenHistory,
  onNotify,
}: {
  habit: Habit;
  date: string;
  onOpenHistory: (habit: Habit) => void;
  onNotify: (message: string) => void;
}) {
  const entries = useHabitEntries();
  const tasks = useTasks();
  const events = useCalendarEvents();
  const [preferences] = useSchedulingPreferences();
  const [habitPrefs] = useGoalsHabitsPreferences();
  const state = habitDayState(habit, date, entries);
  const stats = computeHabitStats(habit, entries, date, habitPrefs);
  const color = calendarColorMeta(habit.color);
  const [value, setValue] = useState(
    state.entry ? String(state.value) : "",
  );
  const [note, setNote] = useState(state.entry?.note ?? "");
  const [showNote, setShowNote] = useState(Boolean(state.entry?.note));
  const linkedTask = findHabitTask(tasks, habit.id, date);

  const syncKey = `${state.entry?.updatedAt ?? ""}|${date}`;
  const [previousSync, setPreviousSync] = useState(syncKey);
  if (syncKey !== previousSync) {
    setPreviousSync(syncKey);
    setValue(state.entry ? String(state.value) : "");
    setNote(state.entry?.note ?? "");
  }

  const log = (completed?: boolean) => {
    const numeric = Number(value);
    saveHabitEntry(habit, date, {
      value: Number.isFinite(numeric) && numeric >= 0 ? numeric : 0,
      completed,
      skipped: false,
      note,
    });
    onNotify(
      completed === false && habit.trackingType === "boolean"
        ? "Habit marked as not done"
        : "Habit progress saved",
    );
  };

  const skip = () => {
    saveHabitEntry(habit, date, { skipped: true, note });
    onNotify("Habit skipped for this day");
  };

  const schedule = () => {
    const slot = suggestHabitSlot(habit, date, tasks, events, preferences);
    if (!slot) {
      onNotify("No free slot found on this day. Try another date or adjust your availability.");
      return;
    }
    const task = createHabitTask(habit, date, tasks, slot);
    if (!task) {
      onNotify("This habit is already scheduled for this day.");
      return;
    }
    onNotify(
      `Added to planner at ${formatTime(slot.start)}–${formatTime(slot.end)}`,
    );
  };

  return (
    <li className="rounded-lg border border-border bg-surface px-4 py-3">
      <div className="flex flex-wrap items-start gap-3">
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl border ${color.blockClass}`}
        >
          <HabitIcon icon={habit.icon} className={`size-5 ${color.textClass}`} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-foreground">{habit.name}</p>
            {state.completed ? (
              <Badge tone="accent">Done</Badge>
            ) : state.skipped ? (
              <Badge tone="neutral">Skipped</Badge>
            ) : state.partial ? (
              <Badge tone="butter">Partial</Badge>
            ) : null}
            {linkedTask ? <Badge tone="sky">In planner</Badge> : null}
          </div>
          <p className="mt-0.5 text-xs text-foreground-muted">
            {habitFrequencyLabel(habit, habitPrefs.weekStartsOn)} · target {habitTargetLabel(habit)}
            {stats.currentStreak > 0
              ? ` · ${stats.currentStreak} ${stats.streakUnit} streak`
              : ""}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onOpenHistory(habit)}
            aria-label={`Open history for ${habit.name}`}
            className="size-8"
          >
            <History aria-hidden />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={schedule}
            disabled={linkedTask !== null}
          >
            <CalendarPlus aria-hidden />
            {linkedTask ? "Scheduled" : "Add to planner"}
          </Button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {habit.trackingType === "boolean" ? (
          <Button
            variant={state.completed ? "secondary" : "primary"}
            size="sm"
            onClick={() => {
              if (state.completed) {
                clearHabitEntry(habit.id, date);
                onNotify("Completion cleared");
              } else {
                saveHabitEntry(habit, date, {
                  completed: true,
                  value: 1,
                  note,
                });
                onNotify("Habit completed");
              }
            }}
          >
            {state.completed ? (
              <>
                <RotateCcw aria-hidden />
                Undo
              </>
            ) : (
              <>
                <Check aria-hidden />
                Mark complete
              </>
            )}
          </Button>
        ) : (
          <>
            <Input
              type="number"
              min={0}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              className="w-28"
              aria-label={`${habit.name} value for ${date}`}
            />
            <span className="text-xs text-foreground-muted">
              / {habitTargetLabel(habit)}
            </span>
            <Button variant="primary" size="sm" onClick={() => log()}>
              Log progress
            </Button>
            {state.completed ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  clearHabitEntry(habit.id, date);
                  setValue("");
                  onNotify("Completion cleared");
                }}
              >
                <RotateCcw aria-hidden />
                Undo
              </Button>
            ) : null}
          </>
        )}
        {!state.skipped ? (
          <Button variant="ghost" size="sm" onClick={skip}>
            <SkipForward aria-hidden />
            Skip
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              clearHabitEntry(habit.id, date);
              onNotify("Skip cleared");
            }}
          >
            <RotateCcw aria-hidden />
            Clear skip
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowNote((value) => !value)}
        >
          {showNote ? "Hide note" : "Add note"}
        </Button>
      </div>

      {showNote ? (
        <div className="mt-2 flex gap-2">
          <Input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="A short note about today"
            maxLength={500}
            aria-label={`${habit.name} note for ${date}`}
          />
          <Button variant="secondary" size="sm" onClick={() => log()}>
            Save note
          </Button>
        </div>
      ) : null}
    </li>
  );
}

export function HabitTracker({
  date,
  onDateChange,
  onOpenHistory,
  onNotify,
}: {
  date: string;
  onDateChange: (date: string) => void;
  onOpenHistory: (habit: Habit) => void;
  onNotify: (message: string) => void;
}) {
  const habits = useHabits();
  const entries = useHabitEntries();
  const [preferences] = useGoalsHabitsPreferences();

  const scheduled = useMemo(
    () =>
      habits.filter(
        (habit) =>
          habit.status === "active" &&
          (preferences.showCompletedHabits ||
            !habitDayState(habit, date, entries).completed) &&
          habitDayState(habit, date, entries).scheduled,
      ),
    [habits, date, entries, preferences.showCompletedHabits],
  );

  const completed = scheduled.filter(
    (habit) => habitDayState(habit, date, entries).completed,
  ).length;

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Daily habits</CardTitle>
          <CardDescription>
            {formatDateKeyLong(date)} · {completed}/{scheduled.length} complete
          </CardDescription>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="secondary"
            size="icon"
            onClick={() => onDateChange(addDaysToKey(date, -1))}
            aria-label="Previous day"
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Input
            type="date"
            aria-label="Habit date"
            value={date}
            onChange={(event) => {
              if (event.target.value) onDateChange(event.target.value);
            }}
            className="w-40"
          />
          <Button
            variant="secondary"
            size="icon"
            onClick={() => onDateChange(addDaysToKey(date, 1))}
            aria-label="Next day"
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {scheduled.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border-strong/70 bg-surface-muted/35 px-5 py-8 text-center">
            <Flame className="mx-auto size-6 text-foreground-muted" aria-hidden />
            <p className="mt-2 text-sm font-medium text-foreground">
              No habits scheduled for this day
            </p>
            <p className="mt-1 text-xs text-foreground-muted">
              Add a habit or choose another date. Paused and archived habits
              are not shown.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {scheduled.map((habit) => (
              <HabitRow
                key={`${habit.id}-${date}`}
                habit={habit}
                date={date}
                onOpenHistory={onOpenHistory}
                onNotify={onNotify}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
