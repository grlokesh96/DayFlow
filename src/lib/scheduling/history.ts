import { storage, STORAGE_KEYS } from "../storage";
import type {
  ScheduleChangeBatch,
  ScheduleChangeSource,
  ScheduleTaskChange,
  TaskScheduleState,
} from "../../types/scheduling";
import type { DayTask } from "../../types/task";

const MAX_BATCHES = 100;

function historyId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `schedule-${crypto.randomUUID()}`;
  }
  return `schedule-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function snapshotTaskSchedule(task: DayTask): TaskScheduleState {
  return {
    id: task.id,
    date: task.date,
    startTime: task.startTime,
    endTime: task.endTime,
    estimatedMinutes: task.estimatedMinutes ?? null,
    status: task.status,
    completedAt: task.completedAt,
    carryover: task.carryover ?? null,
    lastScheduleChange: task.lastScheduleChange ?? null,
  };
}

function sameSchedule(a: DayTask, b: DayTask): boolean {
  return (
    a.date === b.date &&
    a.startTime === b.startTime &&
    a.endTime === b.endTime &&
    (a.estimatedMinutes ?? null) === (b.estimatedMinutes ?? null)
  );
}

/**
 * Build a restorable batch from before/after task lists. Only tasks whose
 * schedule actually changed are included.
 */
export function createScheduleBatch(input: {
  source: ScheduleChangeSource;
  reason: string;
  dateKey: string;
  beforeTasks: DayTask[];
  afterTasks: DayTask[];
  taskIds?: string[];
  changedAt?: string;
}): ScheduleChangeBatch | null {
  const beforeById = new Map(input.beforeTasks.map((task) => [task.id, task]));
  const afterById = new Map(input.afterTasks.map((task) => [task.id, task]));
  const ids =
    input.taskIds ??
    [...new Set([...beforeById.keys(), ...afterById.keys()])];

  const changes: ScheduleTaskChange[] = [];
  const snapshot: TaskScheduleState[] = [];

  for (const id of ids) {
    const before = beforeById.get(id);
    const after = afterById.get(id);
    if (!before || !after || sameSchedule(before, after)) continue;
    changes.push({
      taskId: id,
      title: after.title,
      fromDate: before.date,
      fromStart: before.startTime,
      fromEnd: before.endTime,
      toDate: after.date,
      toStart: after.startTime,
      toEnd: after.endTime,
      reason: input.reason,
    });
    snapshot.push(snapshotTaskSchedule(before));
  }

  if (changes.length === 0) return null;

  return {
    id: historyId(),
    source: input.source,
    reason: input.reason,
    changedAt: input.changedAt ?? new Date().toISOString(),
    dateKey: input.dateKey,
    changes,
    snapshot,
    restoredAt: null,
  };
}

/** Restore schedule fields on existing records; deleted tasks stay deleted. */
export function restoreTasksFromSnapshot(
  tasks: DayTask[],
  snapshot: TaskScheduleState[],
  restoredAt: string,
): { tasks: DayTask[]; restoredCount: number } {
  const byId = new Map(snapshot.map((state) => [state.id, state]));
  let restoredCount = 0;
  const next = tasks.map((task) => {
    const state = byId.get(task.id);
    if (!state) return task;
    restoredCount += 1;
    return {
      ...task,
      date: state.date,
      startTime: state.startTime,
      endTime: state.endTime,
      estimatedMinutes: state.estimatedMinutes,
      // Schedule restoration never undoes completion or status changes.
      status: task.status,
      completedAt: task.completedAt,
      carryover: state.carryover,
      lastScheduleChange: state.lastScheduleChange,
      updatedAt: restoredAt,
    };
  });
  return { tasks: next, restoredCount };
}

/** Restore the schedule captured by a history batch, with a new audit batch. */
export function restoreScheduleBatch(
  batch: ScheduleChangeBatch,
  currentTasks: DayTask[],
  restoredAt = new Date().toISOString(),
): {
  tasks: DayTask[];
  restoredCount: number;
  restoreBatch: ScheduleChangeBatch | null;
} {
  const restored = restoreTasksFromSnapshot(
    currentTasks,
    batch.snapshot,
    restoredAt,
  );
  const restoreBatch = createScheduleBatch({
    source: "restore",
    reason: `Restored the schedule from before “${batch.reason}”.`,
    dateKey: batch.dateKey,
    beforeTasks: currentTasks,
    afterTasks: restored.tasks,
    taskIds: batch.snapshot.map((state) => state.id),
    changedAt: restoredAt,
  });
  return { ...restored, restoreBatch };
}

export function sanitizeScheduleHistory(
  raw: unknown,
): ScheduleChangeBatch[] {
  if (!Array.isArray(raw)) return [];
  const batches: ScheduleChangeBatch[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const value = entry as Partial<ScheduleChangeBatch>;
    if (
      typeof value.id !== "string" ||
      typeof value.changedAt !== "string" ||
      !Array.isArray(value.changes) ||
      !Array.isArray(value.snapshot)
    ) {
      continue;
    }
    batches.push({
      id: value.id,
      source:
        value.source === "manual-drag" ||
        value.source === "manual-reschedule" ||
        value.source === "running-late" ||
        value.source === "carryover" ||
        value.source === "restore"
          ? value.source
          : "manual-reschedule",
      reason: typeof value.reason === "string" ? value.reason : "Schedule updated",
      changedAt: value.changedAt,
      dateKey: typeof value.dateKey === "string" ? value.dateKey : "",
      changes: value.changes.filter(
        (change): change is ScheduleTaskChange =>
          typeof change === "object" &&
          change !== null &&
          typeof change.taskId === "string",
      ),
      snapshot: value.snapshot.filter(
        (state): state is TaskScheduleState =>
          typeof state === "object" &&
          state !== null &&
          typeof state.id === "string" &&
          typeof state.date === "string" &&
          typeof state.startTime === "string" &&
          typeof state.endTime === "string",
      ),
      restoredAt:
        typeof value.restoredAt === "string" ? value.restoredAt : null,
    });
  }
  return batches.slice(0, MAX_BATCHES);
}

export function readScheduleHistory(): ScheduleChangeBatch[] {
  return sanitizeScheduleHistory(
    storage.get<unknown>(STORAGE_KEYS.scheduleHistory, []),
  );
}

export function appendScheduleHistory(
  batch: ScheduleChangeBatch | null,
): ScheduleChangeBatch[] {
  if (!batch) return readScheduleHistory();
  const next = [batch, ...readScheduleHistory()].slice(0, MAX_BATCHES);
  storage.set(STORAGE_KEYS.scheduleHistory, next);
  return next;
}

export function markScheduleBatchRestored(
  batchId: string,
  restoredAt: string,
): ScheduleChangeBatch[] {
  const next = readScheduleHistory().map((batch) =>
    batch.id === batchId ? { ...batch, restoredAt } : batch,
  );
  storage.set(STORAGE_KEYS.scheduleHistory, next);
  return next;
}

export { MAX_BATCHES as MAX_HISTORY_BATCHES };