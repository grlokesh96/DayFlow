/**
 * DayFlow intelligent daily scheduling engine (Phase 4).
 *
 * The engine is pure TypeScript: no React, no network, no AI. Components
 * call `planDay()` with tasks and preferences and render the resulting
 * proposal; only an explicit Apply action mutates the task store.
 */
export { planDay, summarizeAvailability } from "./scheduler";
export {
  calculateAvailability,
  buildAvailabilityWindows,
  remainingFreeSlots,
} from "./availability";
export {
  DEFAULT_SCHEDULING_PREFERENCES,
  sanitizeSchedulingPreferences,
  loadSchedulingPreferences,
  isWorkingDay,
  nextWorkingDay,
  weekdayOf,
} from "./preferences";
export { rankFlexibleTasks } from "./prioritization";
export { evaluateDeadline } from "./deadline";
export { detectFixedConflicts, capacityConflict } from "./conflicts";
export {
  parseActivityBatch,
  materializeDrafts,
  draftDuration,
} from "./activity-parser";
export {
  intervalsOverlap,
  mergeIntervals,
  subtractIntervals,
  totalMinutes,
  minutesToTime,
  timeToMinutes,
} from "./time";
export type {
  ActivityBatchResult,
} from "./activity-parser";
export type {
  AvailabilitySnapshot,
  ScheduleBlock,
  ScheduledTaskPlan,
  SchedulingConflict,
  SchedulingInput,
  SchedulingPreferences,
  SchedulingResult,
  ScheduleStats,
  TimeInterval,
  UnscheduledTaskPlan,
} from "../../types/scheduling";