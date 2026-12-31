import { timeToMinutes } from "@/lib/task-utils";
import type { DayTask, NewTaskInput } from "@/types/task";

/**
 * First-run demonstration schedule (from the Phase 2 brief's example).
 * Seeded once, only when no tasks have ever been stored, for the user's
 * current local day. Blocks already past end time start out completed.
 * Users can edit, complete or delete every entry — deleting all of them
 * stores an empty list, which is respected on later visits.
 */
const DEMO_SPECS: Omit<NewTaskInput, "date" | "status" | "completedAt">[] = [
  { title: "Morning routine", description: "Coffee, daylight and a calm start.", startTime: "06:00", endTime: "06:45", category: "personal", priority: "medium", deadline: null, notes: "" },
  { title: "Exercise", description: "Walk or workout — whatever fits today.", startTime: "07:00", endTime: "08:00", category: "health", priority: "high", deadline: null, notes: "" },
  { title: "Work", description: "", startTime: "09:00", endTime: "12:00", category: "work", priority: "high", deadline: null, notes: "" },
  { title: "Lunch", description: "Away from the screen.", startTime: "12:30", endTime: "13:15", category: "personal", priority: "low", deadline: null, notes: "" },
  { title: "Project work", description: "Deep-work session on the current project.", startTime: "14:00", endTime: "16:00", category: "focus", priority: "high", deadline: null, notes: "" },
  { title: "Gym", description: "", startTime: "17:00", endTime: "18:00", category: "health", priority: "medium", deadline: null, notes: "" },
  { title: "Reading", description: "", startTime: "19:00", endTime: "20:00", category: "learning", priority: "low", deadline: null, notes: "" },
  { title: "Personal time", description: "Wind down, no inputs.", startTime: "21:00", endTime: "22:00", category: "personal", priority: "low", deadline: null, notes: "" },
];

export function buildDemoTasks(dateKey: string, nowMinutes: number | null): DayTask[] {
  const stamp = new Date().toISOString();
  return DEMO_SPECS.map((spec, index) => {
    const completed = nowMinutes !== null && timeToMinutes(spec.endTime) <= nowMinutes;
    return {
      ...spec,
      id: `demo-${dateKey}-${index + 1}`,
      date: dateKey,
      status: completed ? ("completed" as const) : ("not-started" as const),
      completedAt: completed ? stamp : null,
      createdAt: stamp,
      updatedAt: stamp,
    };
  });
}
