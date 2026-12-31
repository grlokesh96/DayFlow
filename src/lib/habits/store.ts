"use client";

import { createCollectionStore } from "../local-store";
import { storage, STORAGE_KEYS } from "../storage";
import { habitEntryId } from "../../config/goals";
import {
  sanitizeHabitEntries,
  sanitizeHabits,
} from "./sanitize";
import type { Habit, HabitEntry } from "../../types/goals";

export const habitsStore = createCollectionStore<Habit>(
  STORAGE_KEYS.habits,
  sanitizeHabits,
  (habit) => habit.id,
);

export const habitEntriesStore = createCollectionStore<HabitEntry>(
  STORAGE_KEYS.habitEntries,
  sanitizeHabitEntries,
  (entry) => entry.id,
);

export function useHabits(): Habit[] {
  return habitsStore.useItems();
}

export function useHabitEntries(): HabitEntry[] {
  return habitEntriesStore.useItems();
}

export function getHabitsSnapshot(): Habit[] {
  return habitsStore.getItems();
}

export function getHabitEntriesSnapshot(): HabitEntry[] {
  return habitEntriesStore.getItems();
}

export function saveHabit(habit: Habit): void {
  const exists = habitsStore.getItems().some((item) => item.id === habit.id);
  if (exists) habitsStore.updateItem(habit.id, habit);
  else habitsStore.addItem(habit);
}

export function deleteHabit(id: string): void {
  habitsStore.removeItem(id);
  // Remove the habit's history records too; no orphan entries.
  habitEntriesStore.setItems(
    habitEntriesStore.getItems().filter((entry) => entry.habitId !== id),
  );
}

/** Upsert a single habit/date record. Idempotent by design. */
export function saveHabitEntry(
  habit: Habit,
  date: string,
  input: { value?: number; completed?: boolean; skipped?: boolean; note?: string },
): HabitEntry {
  const id = habitEntryId(habit.id, date);
  const existing = habitEntriesStore
    .getItems()
    .find((entry) => entry.id === id);
  const skipped = input.skipped ?? existing?.skipped ?? false;
  const value = Math.max(0, input.value ?? existing?.value ?? 0);
  const completed = skipped
    ? false
    : habit.trackingType === "boolean"
      ? (input.completed ?? existing?.completed ?? false)
      : value >= habit.targetValue;
  const entry: HabitEntry = {
    id,
    habitId: habit.id,
    date,
    value: skipped ? value : completed && habit.trackingType === "boolean" ? 1 : value,
    completed,
    skipped,
    note: input.note ?? existing?.note ?? "",
    updatedAt: new Date().toISOString(),
  };
  if (existing) habitEntriesStore.updateItem(id, entry);
  else habitEntriesStore.addItem(entry);
  return entry;
}

export function clearHabitEntry(habitId: string, date: string): void {
  habitEntriesStore.removeItem(habitEntryId(habitId, date));
}

export function writeHabits(habits: Habit[]): void {
  habitsStore.setItems(habits);
}

export function writeHabitEntries(entries: HabitEntry[]): void {
  habitEntriesStore.setItems(entries);
}

export function readHabits(): Habit[] {
  return sanitizeHabits(storage.get<unknown>(STORAGE_KEYS.habits, []));
}

export function readHabitEntries(): HabitEntry[] {
  return sanitizeHabitEntries(
    storage.get<unknown>(STORAGE_KEYS.habitEntries, []),
  );
}