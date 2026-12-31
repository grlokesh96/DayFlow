import type {
  ScheduleChangeBatch,
  ScheduleChangeSource,
  ScheduleTaskChange,
} from "../../types/scheduling";
import type { DayTask } from "../../types/task";
import type { TaskScheduleMutation } from "../../hooks/use-tasks";
import { createScheduleBatch } from "./history";

function scheduleChanged(a: DayTask, b: DayTask): boolean {
  return (
    a.date !== b.date ||
    a.startTime !== b.startTime ||
    a.endTime !== b.endTime ||
    (a.estimatedMinutes ?? null) !== (b.estimatedMinutes ?? null)
  );
}

export function diffTaskSchedules(
  beforeTasks: DayTask[],
  afterTasks: DayTask[],
  reasonFor?: (task: DayTask) => string,
): ScheduleTaskChange[] {
  const beforeById = new Map(beforeTasks.map((task) => [task.id, task]));
  const changes: ScheduleTaskChange[] = [];
  for (const after of afterTasks) {
    const before = beforeById.get(after.id);
    if (!before || !scheduleChanged(before, after)) continue;
    changes.push({
      taskId: after.id,
      title: after.title,
      fromDate: before.date,
      fromStart: before.startTime,
      fromEnd: before.endTime,
      toDate: after.date,
      toStart: after.startTime,
      toEnd: after.endTime,
      reason:
        reasonFor?.(after) ??
        (before.date !== after.date
          ? "Moved to another day."
          : "Adjusted on the timeline."),
    });
  }
  return changes;
}

export function withScheduleMarkers(
  tasks: DayTask[],
  changedTaskIds: ReadonlySet<string>,
  source: ScheduleChangeSource,
  reason: string,
  at: string,
  delayMinutes?: number,
): DayTask[] {
  return tasks.map((task) => {
    if (!changedTaskIds.has(task.id)) return task;
    return {
      ...task,
      lastScheduleChange: {
        source,
        at,
        reason,
        delayMinutes:
          delayMinutes !== undefined && delayMinutes > 0
            ? Math.round(delayMinutes)
            : undefined,
      },
    };
  });
}

export function mutationsForTasks(
  tasks: DayTask[],
  taskIds: ReadonlySet<string>,
): TaskScheduleMutation[] {
  return tasks
    .filter((task) => taskIds.has(task.id))
    .map((task) => ({
      id: task.id,
      date: task.date,
      startTime: task.startTime,
      endTime: task.endTime,
      estimatedMinutes: task.estimatedMinutes ?? null,
      status: task.status,
      completedAt: task.completedAt,
      carryover: task.carryover ?? null,
      lastScheduleChange: task.lastScheduleChange ?? null,
    }));
}
/**
 * Prepare an approved proposal for an atomic commit: apply visual markers,
 * build the restorable history batch, and derive store mutations.
 */
export function prepareScheduleApplication(input: {
  beforeTasks: DayTask[];
  proposedTasks: DayTask[];
  changedTaskIds?: Iterable<string>;
  source: ScheduleChangeSource;
  reason: string;
  dateKey: string;
  delayMinutes?: number;
  at?: string;
  markChanges?: boolean;
}): {
  afterTasks: DayTask[];
  batch: ScheduleChangeBatch | null;
  mutations: TaskScheduleMutation[];
} {
  const at = input.at ?? new Date().toISOString();
  const changedIds =
    input.changedTaskIds !== undefined
      ? new Set(input.changedTaskIds)
      : new Set(
          diffTaskSchedules(input.beforeTasks, input.proposedTasks).map(
            (change) => change.taskId,
          ),
        );
  const afterTasks =
    input.markChanges === false
      ? input.proposedTasks
      : withScheduleMarkers(
          input.proposedTasks,
          changedIds,
          input.source,
          input.reason,
          at,
          input.delayMinutes,
        );
  const batch = createScheduleBatch({
    source: input.source,
    reason: input.reason,
    dateKey: input.dateKey,
    beforeTasks: input.beforeTasks,
    afterTasks,
    taskIds: [...changedIds],
    changedAt: at,
  });
  return {
    afterTasks,
    batch,
    mutations: mutationsForTasks(afterTasks, changedIds),
  };
}
