export {
  DEFAULT_GOAL_CATEGORIES,
  DEFAULT_HABIT_CATEGORIES,
  GOAL_COLORS,
  GOAL_STATUS_LABELS,
  GOAL_TYPE_LABELS,
  getGoalCategory,
  iconForHabit,
  newGoalCategoryId,
  newGoalId,
  newHabitId,
  newMilestoneId,
  sanitizeGoalCategories,
} from "../../config/goals";
export {
  computeGoalProgress,
  isGoalActive,
  isGoalCompletedOnTime,
  isGoalOverdue,
  linkedTasksForGoal,
  milestoneCompletion,
  moveMilestone,
} from "./progress";
export {
  computeGoalAnalytics,
  goalDeadlineLabel,
  goalsNeedingAttention,
  recentlyCompletedGoals,
  upcomingMilestones,
} from "./analytics";
export {
  deleteGoal,
  getGoalsSnapshot,
  readGoals,
  saveGoal,
  setGoalProgress,
  setGoalStatus,
  toggleMilestone,
  updateGoalMilestones,
  useGoals,
  writeGoals,
} from "./store";
export { sanitizeGoals } from "./sanitize";
export type {
  Goal,
  GoalAnalytics,
  GoalCategoryDefinition,
  GoalMilestone,
  GoalProgressBreakdown,
  GoalProgressMode,
  GoalStatus,
  GoalType,
  GoalViewFilter,
  MilestoneStatus,
} from "../../types/goals";