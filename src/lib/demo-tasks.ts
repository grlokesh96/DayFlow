import { timeToMinutes } from "@/lib/task-utils";
import type { DayTask, NewTaskInput } from "@/types/task";

/**
 * First-run demonstration schedule (from the Phase 2 brief's example).
 * Seeded once, only when no tasks have ever been stored, for the user's
 * current local day. Blocks already past end time start out completed.
 * Users can edit, complete or delete every entry — deleting all of them
 * stores an empty list, which is respected on later visits.
 */
const DEMO_SPECS: Omit<NewTaskInput, "date" | "completed">[] = [
  { title: "Morning routine", startTime: "06:00", endTime: "06:45", category: "personal", priority: "medium", notes: "Coffee, daylight and a calm start." },
  { title: "Exercise", startTime: "07:00", endTime: "08:00", category: "health", priority: "high", notes: "Walk or workout — whatever fits today." },
  { title: "Work", startTime: "09:00", endTime: "12:00", category: "work", priority: "high", notes: "" },
  { title: "Lunch", startTime: "12:30", endTime: "13:15", category: "personal", priority: "low", notes: "Away from the screen." },
  { title: "Project work", startTime: "14:00", endTime: "16:00", category: "focus", priority: "high", notes: "Deep-work session on the current project." },
  { title: "Gym", startTime: "17:00", endTime: "18:00", category: "health", priority: "medium", notes: "" },
  { title: "Reading", startTime: "19:00", endTime: "20:00", category: "learning", priority: "low", notes: "" },
  { title: "Personal time", startTime: "21:00", endTime: "22:00", category: "personal", priority: "low", notes: "Wind down, no inputs." },
];

export function buildDemoTasks(dateKey: string, nowMinutes: number | null): DayTask[] {
  const stamp = new Date().toISOString();
  return DEMO_SPECS.map((spec, index) => ({
    ...spec,
    id: `demo-${dateKey}-${index + 1}`,
    date: dateKey,
    completed: nowMinutes !== null && timeToMinutes(spec.endTime) <= nowMinutes,
    createdAt: stamp,
    updatedAt: stamp,
  }));
}
