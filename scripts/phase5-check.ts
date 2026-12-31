import assert from "node:assert/strict";
import { DEFAULT_SCHEDULING_PREFERENCES } from "../src/lib/scheduling/preferences";
import { proposeTaskMove } from "../src/lib/scheduling/movement";
import { proposeRunningLateAdjustment } from "../src/lib/scheduling/delay";
import { previewCarryover, executeCarryover, evaluateCarryoverCandidates } from "../src/lib/scheduling/carryover";
import { createScheduleBatch, restoreScheduleBatch } from "../src/lib/scheduling/history";
import type { DayTask } from "../src/types/task";

const date = "2026-01-05";
const base = {
  description: "", category: "work", status: "not-started" as const,
  deadline: null, notes: "", completedAt: null, createdAt: "", updatedAt: "",
};
const tasks: DayTask[] = [
  { ...base, id: "a", title: "Project work", date, startTime: "09:00", endTime: "10:00", priority: "high", schedulingType: "flexible", estimatedMinutes: 60 },
  { ...base, id: "b", title: "Meeting", date, startTime: "10:00", endTime: "10:30", priority: "high", schedulingType: "fixed" },
  { ...base, id: "c", title: "Learning", date, startTime: "10:30", endTime: "11:30", priority: "medium", schedulingType: "flexible", estimatedMinutes: 60 },
  { ...base, id: "d", title: "Exercise", date, startTime: "11:30", endTime: "12:00", priority: "low", schedulingType: "flexible", estimatedMinutes: 30 },
];

// Drag/move into flexible work triggers a reflow preview, never a mutation.
const move = proposeTaskMove(tasks, { taskId: "a", dateKey: date, startTime: "10:30", source: "manual-drag" }, DEFAULT_SCHEDULING_PREFERENCES);
assert.equal(move.originalTasks[0].startTime, "09:00");
assert.ok(move.canApply, move.conflicts.map((c) => c.message).join("\n"));
assert.ok(move.affectedTaskIds.includes("c"));
assert.equal(move.proposedTasks.find((t) => t.id === "b")?.startTime, "10:00");
const allProposed = move.proposedTasks.filter((t) => ["a","b","c"].includes(t.id));
for (let i = 0; i < allProposed.length; i++) for (let j = i + 1; j < allProposed.length; j++) {
  const a = allProposed[i], b = allProposed[j];
  assert.ok(a.endTime <= b.startTime || b.endTime <= a.startTime, `overlap ${a.title}/${b.title}`);
}

// Fixed overlap rejects a drop.
const bad = proposeTaskMove(tasks, { taskId: "a", dateKey: date, startTime: "10:00", source: "manual-drag" }, DEFAULT_SCHEDULING_PREFERENCES);
assert.equal(bad.canApply, false);
assert.ok(bad.conflicts.some((c) => c.type === "fixed-overlap"));

// Running late keeps the fixed meeting and shifts flexible work without overlap.
const delay = proposeRunningLateAdjustment(tasks, { dateKey: date, delayMinutes: 30, nowMinutes: 9 * 60 }, DEFAULT_SCHEDULING_PREFERENCES);
assert.equal(delay.proposedTasks.find((t) => t.id === "b")?.startTime, "10:00");
assert.ok(delay.affected.length > 0);
const active = delay.proposedTasks.filter((t) => ["a","b","c","d"].includes(t.id));
for (let i = 0; i < active.length; i++) for (let j = i + 1; j < active.length; j++) {
  const a = active[i], b = active[j];
  assert.ok(a.endTime <= b.startTime || b.endTime <= a.startTime, `delay overlap ${a.title}/${b.title}`);
}

// Carryover updates the same record and preserves lineage/metadata.
const candidates = evaluateCarryoverCandidates(tasks, date, 12 * 60);
assert.ok(candidates.length >= 1);
const preview = previewCarryover(tasks, { taskIds: ["d"], sourceDate: date, targetDate: "2026-01-06", reason: "No time left." }, DEFAULT_SCHEDULING_PREFERENCES);
assert.ok(preview.canApply, JSON.stringify(preview.items));
const carried = executeCarryover(tasks, preview, { taskIds: ["d"], sourceDate: date, targetDate: "2026-01-06", reason: "No time left." });
const carriedTask = carried.tasks.find((t) => t.id === "d")!;
assert.equal(carried.tasks.filter((t) => t.id === "d").length, 1);
assert.equal(carriedTask.date, "2026-01-06");
assert.equal(carriedTask.carryover?.originalDate, date);
assert.equal(carriedTask.carryover?.count, 1);
assert.equal(carriedTask.status, "not-started");
const second = previewCarryover(carried.tasks, { taskIds: ["d"], sourceDate: date, targetDate: "2026-01-07", reason: "Again" }, DEFAULT_SCHEDULING_PREFERENCES);
assert.equal(second.items.length, 0, "stale source date must not carry twice");

// History restores schedule fields, not completion state.
const batch = createScheduleBatch({ source: "manual-drag", reason: "test", dateKey: date, beforeTasks: tasks, afterTasks: move.proposedTasks, taskIds: move.changes.map((c) => c.taskId) });
assert.ok(batch);
const restored = restoreScheduleBatch(batch!, move.proposedTasks);
assert.equal(restored.restoredCount > 0, true);
assert.equal(restored.tasks.find((t) => t.id === "a")?.startTime, "09:00");
console.log("Phase 5 scheduling checks passed.");
