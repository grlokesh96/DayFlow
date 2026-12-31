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
  proposeTaskMove,
  proposeQuickMove,
  snapToInterval,
  isFixedForScheduling,
} from "./movement";
export {
  proposeRunningLateAdjustment,
  delayAnchorOptions,
} from "./delay";
export {
  evaluateCarryoverCandidates,
  previewCarryover,
  executeCarryover,
  nextCalendarDay,
  nextWeekDay,
  carryoverDeadlineCount,
} from "./carryover";
export {
  createScheduleBatch,
  readScheduleHistory,
  appendScheduleHistory,
  markScheduleBatchRestored,
  restoreScheduleBatch,
  snapshotTaskSchedule,
} from "./history";
export {
  prepareScheduleApplication,
  diffTaskSchedules,
  withScheduleMarkers,
  mutationsForTasks,
} from "./change-utils";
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
  ScheduleChangeBatch,
  ScheduleChangeSource,
  ScheduleTaskChange,
  TaskMoveProposal,
  TaskMoveRequest,
  TaskScheduleState,
  DelayAdjustmentResult,
  DelayRequest,
  CarryoverOptions,
  CarryoverPreview,
  CarryoverPreviewItem,
} from "../../types/scheduling";