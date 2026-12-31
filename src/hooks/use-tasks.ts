"use client";

import { useSyncExternalStore } from "react";
import { buildDemoTasks } from "@/lib/demo-tasks";
import { storage, STORAGE_KEYS } from "@/lib/storage";
import {
  formatDateKey,
  newTaskId,
  sanitizeTasks,
} from "@/lib/task-utils";
import type { DayTask, NewTaskInput } from "@/types/task";

/**
 * Single source of truth for DayFlow tasks.
 *
 * A tiny module-level store over the storage utility:
 * - server snapshot is an empty list (no hydration mismatch),
 * - first client load seeds the demo schedule if nothing was ever stored
 *   (an explicitly emptied list is respected),
 * - every mutation persists immediately and notifies subscribers,
 * - other tabs' changes flow in through the storage subscription,
 * - corrupt stored data is sanitized, never fatal.
 */

const EMPTY_TASKS: DayTask[] = [];
const TASKS_KEY = STORAGE_KEYS.tasks;

let cachedTasks: DayTask[] | null = null;
let lastRaw: string | null = null;
const listeners = new Set<() => void>();

function notifyAll() {
  listeners.forEach((listener) => listener());
}

function parseRaw(raw: string | null): DayTask[] {
  if (raw === null) return [];
  try {
    return sanitizeTasks(JSON.parse(raw) as unknown);
  } catch {
    return [];
  }
}

function readStoredRaw(): string | null {
  try {
    return window.localStorage.getItem(TASKS_KEY);
  } catch {
    return null;
  }
}

function ensureInitialized() {
  if (cachedTasks !== null || typeof window === "undefined") return;
  const raw = readStoredRaw();
  if (raw === null) {
    const now = new Date();
    const seed = buildDemoTasks(
      formatDateKey(now),
      now.getHours() * 60 + now.getMinutes(),
    );
    cachedTasks = seed;
    lastRaw = JSON.stringify(seed);
    storage.set(TASKS_KEY, seed);
  } else {
    lastRaw = raw;
    cachedTasks = parseRaw(raw);
  }
}

function handleExternalChange() {
  const raw = readStoredRaw();
  if (raw === lastRaw) return;
  lastRaw = raw;
  cachedTasks = parseRaw(raw);
  notifyAll();
}

function commit(next: DayTask[]) {
  cachedTasks = next;
  lastRaw = JSON.stringify(next);
  storage.set(TASKS_KEY, next);
  notifyAll();
}

function getSnapshot(): DayTask[] {
  return cachedTasks ?? EMPTY_TASKS;
}

function getServerSnapshot(): DayTask[] {
  return EMPTY_TASKS;
}

function subscribe(onStoreChange: () => void): () => void {
  ensureInitialized();
  listeners.add(onStoreChange);
  const unsubscribeStorage = storage.subscribe(TASKS_KEY, handleExternalChange);
  return () => {
    listeners.delete(onStoreChange);
    unsubscribeStorage();
  };
}

export function addTask(input: NewTaskInput): DayTask {
  ensureInitialized();
  const stamp = new Date().toISOString();
  const task: DayTask = {
    ...input,
    id: newTaskId(),
    createdAt: stamp,
    updatedAt: stamp,
  };
  commit([...(cachedTasks ?? []), task]);
  return task;
}

export function updateTask(id: string, patch: Partial<NewTaskInput>): void {
  ensureInitialized();
  const stamp = new Date().toISOString();
  commit(
    (cachedTasks ?? []).map((task) =>
      task.id === id ? { ...task, ...patch, id: task.id, updatedAt: stamp } : task,
    ),
  );
}

export function toggleTask(id: string): void {
  ensureInitialized();
  const stamp = new Date().toISOString();
  commit(
    (cachedTasks ?? []).map((task) =>
      task.id === id ? { ...task, completed: !task.completed, updatedAt: stamp } : task,
    ),
  );
}

export function deleteTask(id: string): void {
  ensureInitialized();
  commit((cachedTasks ?? []).filter((task) => task.id !== id));
}

/** Subscribe the calling component to the whole task list. */
export function useTasks(): DayTask[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
