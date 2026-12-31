import assert from "node:assert/strict";
import {
  DEFAULT_SCHEDULING_PREFERENCES,
  materializeDrafts,
  parseActivityBatch,
  planDay,
} from "../src/lib/scheduling";
import type { DayTask } from "../src/types/task";

const dateKey = "2026-01-05"; // Monday
const example = `Gym at 5 PM for 1 hour.
Read for 30 minutes.
Complete project documentation for 2 hours.
Buy groceries for 45 minutes.
Study Kubernetes for 1 hour.
Attend meeting at 11 AM for 30 minutes.`;

const batch = parseActivityBatch(example, {
  dateKey,
  todayKey: dateKey,
  preferences: DEFAULT_SCHEDULING_PREFERENCES,
});
const { tasks: drafts, ids } = materializeDrafts(batch);
const result = planDay({
  dateKey,
  tasks: drafts,
  preferences: DEFAULT_SCHEDULING_PREFERENCES,
  draftTaskIds: ids,
});

console.log("--- Example schedule ---");
for (const block of result.blocks) {
  console.log(
    `${block.startTime}-${block.endTime} [${block.kind}] ${block.title} — ${block.reason}`,
  );
}
console.log("Unscheduled:", result.unscheduled.map((item) => item.title));
console.log("Conflicts:", result.conflicts.map((item) => item.title));
console.log("Stats:", result.stats);

const fixed = result.scheduled.filter((item) => item.schedulingType === "fixed");
assert.equal(fixed.find((item) => item.title === "Gym")?.startTime, "17:00");
assert.equal(fixed.find((item) => item.title === "Attend meeting")?.startTime, "11:00");
assert.equal(result.unscheduled.length, 0);
assert.ok(
  result.stats.flexibleMinutes >= 30 + 120 + 45 + 60,
  "all flexible durations should be scheduled",
);

// No task blocks may overlap.
const workBlocks = result.blocks.filter(
  (block) => block.kind === "fixed-task" || block.kind === "flexible-task",
);
for (let i = 0; i < workBlocks.length; i += 1) {
  for (let j = i + 1; j < workBlocks.length; j += 1) {
    const a = workBlocks[i];
    const b = workBlocks[j];
    assert.ok(
      a.end <= b.start || b.end <= a.start,
      `overlap: ${a.title} and ${b.title}`,
    );
  }
}

// Deterministic output for identical input.
const again = planDay({
  dateKey,
  tasks: drafts,
  preferences: DEFAULT_SCHEDULING_PREFERENCES,
  draftTaskIds: ids,
});
assert.deepEqual(again.blocks, result.blocks);
assert.deepEqual(again.unscheduled, result.unscheduled);

// Deadline too tight: do not schedule past it.
const deadlineTask: DayTask = {
  id: "deadline-1",
  title: "Project documentation",
  description: "",
  date: dateKey,
  startTime: "09:00",
  endTime: "11:00",
  category: "focus",
  priority: "high",
  status: "not-started",
  deadline: dateKey,
  deadlineTime: "10:00",
  notes: "",
  completedAt: null,
  createdAt: "",
  updatedAt: "",
  schedulingType: "flexible",
};
const deadlineResult = planDay({
  dateKey,
  tasks: [deadlineTask],
  preferences: DEFAULT_SCHEDULING_PREFERENCES,
});
console.log("\n--- Deadline case ---");
console.log(deadlineResult.unscheduled);
assert.equal(deadlineResult.unscheduled[0]?.reasonCode, "deadline-capacity");
assert.equal(
  deadlineResult.scheduled.some((item) => item.taskId === "deadline-1"),
  false,
);

// Fixed overlap is reported and both fixed times are preserved.
const fixedA: DayTask = {
  ...deadlineTask,
  id: "fixed-a",
  title: "Doctor",
  startTime: "14:00",
  endTime: "15:00",
  schedulingType: "fixed",
  deadline: null,
  deadlineTime: null,
};
const fixedB: DayTask = {
  ...fixedA,
  id: "fixed-b",
  title: "Call",
  startTime: "14:30",
  endTime: "15:30",
};
const overlapResult = planDay({
  dateKey,
  tasks: [fixedA, fixedB],
  preferences: DEFAULT_SCHEDULING_PREFERENCES,
});
console.log("\n--- Fixed overlap conflicts ---");
console.log(overlapResult.conflicts.map((item) => item.message));
assert.ok(overlapResult.conflicts.some((item) => item.type === "fixed-overlap"));
assert.equal(
  overlapResult.scheduled.find((item) => item.taskId === "fixed-a")?.startTime,
  "14:00",
);

// Non-working day keeps flexible work pending.
const sunday = planDay({
  dateKey: "2026-01-04",
  tasks: [{ ...deadlineTask, date: "2026-01-04", deadline: null }],
  preferences: DEFAULT_SCHEDULING_PREFERENCES,
});
assert.equal(sunday.unscheduled[0]?.reasonCode, "non-working-day");

// Break insertion after extended focus.
const focusTasks: DayTask[] = [
  { ...deadlineTask, id: "f1", title: "Focus one", startTime: "09:00", endTime: "10:00", deadline: null, deadlineTime: null },
  { ...deadlineTask, id: "f2", title: "Focus two", startTime: "10:00", endTime: "11:00", deadline: null, deadlineTime: null },
  { ...deadlineTask, id: "f3", title: "Focus three", startTime: "11:00", endTime: "12:00", deadline: null, deadlineTime: null },
];
const breakResult = planDay({
  dateKey,
  tasks: focusTasks,
  preferences: DEFAULT_SCHEDULING_PREFERENCES,
});
console.log("\n--- Break case ---");
for (const block of breakResult.blocks) {
  console.log(`${block.startTime}-${block.endTime} [${block.kind}] ${block.title}`);
}
assert.ok(breakResult.blocks.some((block) => block.kind === "break"));

console.log("\nAll scheduling checks passed.");