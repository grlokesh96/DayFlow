"use client";

import { useSyncExternalStore } from "react";
import { buildDemoTasks } from "@/lib/demo-tasks";
import { storage, STORAGE_KEYS } from "@/lib/storage";
import {
  formatDateKey,
  newTaskId,
  sanitizeTasks,
} from "@/lib/task-utils";
import type { DayTask, NewTaskInput, TaskStatus } from "@/types/task";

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
    (cachedTasks ?? []).map((task) => {
      if (task.id !== id) return task;
      const next: DayTask = { ...task, ...patch, id: task.id, updatedAt: stamp };
      if (next.status === "completed") {
        if (!next.completedAt) next.completedAt = stamp;
      } else {
        next.completedAt = null;
      }
      return next;
    }),
  );
}

/** Set completion state with a completion timestamp (dashboard toggle). */
export function setTaskStatus(id: string, status: TaskStatus): void {
  ensureInitialized();
  const stamp = new Date().toISOString();
  commit(
    (cachedTasks ?? []).map((task) => {
      if (task.id !== id) return task;
      return {
        ...task,
        status,
        completedAt: status === "completed" ? stamp : null,
        updatedAt: stamp,
      };
    }),
  );
}

export function toggleTask(id: string): void {
  ensureInitialized();
  const current = (cachedTasks ?? []).find((task) => task.id === id);
  if (!current) return;
  setTaskStatus(id, current.status === "completed" ? "not-started" : "completed");
}

export function deleteTask(id: string): void {
  ensureInitialized();
  commit((cachedTasks ?? []).filter((task) => task.id !== id));
}

export interface TaskScheduleUpdate {
  id: string;
  startTime: string;
  endTime: string;
}

export interface TaskScheduleMutation {
  id: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  estimatedMinutes?: number | null;
  status?: TaskStatus;
  completedAt?: string | null;
  carryover?: DayTask["carryover"];
  lastScheduleChange?: DayTask["lastScheduleChange"];
}

/**
 * Atomically apply approved manual moves, delays, carryovers and restores.
 * Unknown ids are ignored, so a stale proposal never creates duplicate tasks.
 */
export function applyTaskScheduleMutations(
  mutations: TaskScheduleMutation[],
): number {
  ensureInitialized();
  if (mutations.length === 0) return 0;
  const byId = new Map(mutations.map((mutation) => [mutation.id, mutation]));
  const stamp = new Date().toISOString();
  let changed = 0;
  const next = (cachedTasks ?? []).map((task) => {
    const mutation = byId.get(task.id);
    if (!mutation) return task;
    const merged: DayTask = {
      ...task,
      date: mutation.date ?? task.date,
      startTime: mutation.startTime ?? task.startTime,
      endTime: mutation.endTime ?? task.endTime,
      estimatedMinutes:
        mutation.estimatedMinutes === undefined
          ? task.estimatedMinutes
          : mutation.estimatedMinutes,
      status: mutation.status ?? task.status,
      completedAt:
        mutation.completedAt === undefined
          ? task.completedAt
          : mutation.completedAt,
      carryover:
        mutation.carryover === undefined ? task.carryover : mutation.carryover,
      lastScheduleChange:
        mutation.lastScheduleChange === undefined
          ? task.lastScheduleChange
          : mutation.lastScheduleChange,
      updatedAt: stamp,
    };
    const didChange =
      merged.date !== task.date ||
      merged.startTime !== task.startTime ||
      merged.endTime !== task.endTime ||
      merged.status !== task.status ||
      merged.carryover !== task.carryover ||
      merged.lastScheduleChange !== task.lastScheduleChange;
    if (didChange) changed += 1;
    return didChange ? merged : task;
  });
  if (changed > 0) commit(next);
  return changed;
}

/**
 * Apply an approved scheduling proposal in one atomic write.
 * Fixed activities and tasks absent from the proposal are untouched.
 */
export function applyTaskSchedules(updates: TaskScheduleUpdate[]): number {
  ensureInitialized();
  if (updates.length === 0) return 0;
  const byId = new Map(updates.map((update) => [update.id, update]));
  const stamp = new Date().toISOString();
  let changed = 0;
  const next = (cachedTasks ?? []).map((task) => {
    const update = byId.get(task.id);
    if (!update) return task;
    if (
      task.startTime === update.startTime &&
      task.endTime === update.endTime
    ) {
      return task;
    }
    changed += 1;
    return {
      ...task,
      startTime: update.startTime,
      endTime: update.endTime,
      updatedAt: stamp,
    };
  });
  if (changed > 0) commit(next);
  return changed;
}

/** Add several tasks in one write (used when applying quick-entry drafts). */
export function addTasks(inputs: NewTaskInput[]): DayTask[] {
  ensureInitialized();
  const stamp = new Date().toISOString();
  const created = inputs.map((input) => ({
    ...input,
    id: newTaskId(),
    createdAt: stamp,
    updatedAt: stamp,
  }));
  if (created.length > 0) commit([...(cachedTasks ?? []), ...created]);
  return created;
}

/** Read the latest in-memory task list outside React event handlers. */
export function getTasksSnapshot(): DayTask[] {
  ensureInitialized();
  return [...(cachedTasks ?? [])];
}

/** Subscribe the calling component to the whole task list. */
export function useTasks(): DayTask[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
