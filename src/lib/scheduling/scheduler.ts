import type {
  ScheduleBlock,
  ScheduledTaskPlan,
  SchedulingConflict,
  SchedulingInput,
  SchedulingResult,
  TimeInterval,
  UnscheduledReason,
  UnscheduledTaskPlan,
} from "../../types/scheduling";
import type { DayTask } from "../../types/task";
import {
  formatDurationMinutes,
  formatTime,
  timeToMinutes,
} from "../task-utils";
import {
  buildAvailabilityWindows,
  calculateAvailability,
  lunchInterval,
  remainingFreeSlots,
} from "./availability";
import {
  breakForContinuousWork,
  isNaturalRest,
  makeBreakBlock,
  makeLunchBlock,
  type BreakDecision,
} from "./breaks";
import {
  capacityConflict,
  deadlineConflictFor,
  detectFixedConflicts,
} from "./conflicts";
import {
  formatDeadlineDate,
  type DeadlineEvaluation,
} from "./deadline";
import {
  nextWorkingDay,
  sanitizeSchedulingPreferences,
} from "./preferences";
import {
  rankFlexibleTasks,
  sectionToPeriod,
  sortByStart,
  type RankedTask,
} from "./prioritization";
import { occurrencesOnDate } from "../calendar/recurrence";
import { occurrenceMinutesOnDate } from "../calendar/dates";
import {
  durationOf,
  interval,
  mergeIntervals,
  minutesToTime,
  subtractFromWindows,
  totalMinutes,
} from "./time";

interface SlotState {
  id: string;
  start: number;
  end: number;
  cursor: number;
  continuousWork: number;
  lastWorkEnd: number | null;
}

interface Candidate {
  slot: SlotState;
  start: number;
  end: number;
  score: number;
  reason: string;
  breakBefore: { start: number; decision: BreakDecision } | null;
}

function isFixedTask(task: DayTask): boolean {
  if (task.status === "completed") return true;
  return (task.schedulingType ?? "fixed") === "fixed";
}

function fixedReason(task: DayTask): string {
  if (task.status === "completed") {
    return "Completed activity — its recorded time is preserved.";
  }
  return "Fixed-time activity — kept exactly as requested.";
}

function blockKindFor(task: DayTask): ScheduleBlock["kind"] {
  return isFixedTask(task) ? "fixed-task" : "flexible-task";
}

function slotLabel(start: number): string {
  return formatTime(minutesToTime(start));
}

function preferredWindowFor(
  ranked: RankedTask,
  input: SchedulingInput,
): { starts: number[]; labels: string[] } {
  const starts: number[] = [];
  const labels: string[] = [];
  for (const period of ranked.preferredPeriods) {
    const config = input.preferences.periods[period];
    if (!config.enabled) continue;
    starts.push(timeToMinutes(config.start));
    labels.push(period);
  }
  return { starts, labels };
}

/**
 * Find the best deterministic slot for one flexible task.
 *
 * Scoring favors: the user's preferred period, focus periods, preferred
 * working hours, exact gap fits, and earlier starts. It never returns an
 * overlapping or deadline-crossing placement.
 */
function findCandidate(
  ranked: RankedTask,
  slots: SlotState[],
  input: SchedulingInput,
  deadline: DeadlineEvaluation,
): { candidate: Candidate | null; availableBeforeDeadline: number } {
  const { preferences } = input;
  const duration = ranked.durationMinutes;
  const { starts: preferredStarts, labels: preferredLabels } =
    preferredWindowFor(ranked, input);
  const workStart = timeToMinutes(preferences.preferredWorkStart);
  const workEnd = timeToMinutes(preferences.preferredWorkEnd);
  const focusPeriods = preferences.focusPeriods;

  let best: Candidate | null = null;
  let availableBeforeDeadline = 0;

  for (const slot of slots) {
    const deadlineEnd =
      deadline.boundaryMinutes === null
        ? slot.end
        : Math.min(slot.end, deadline.boundaryMinutes);
    if (deadlineEnd > slot.cursor) {
      availableBeforeDeadline += deadlineEnd - slot.cursor;
    }
    if (deadlineEnd - slot.cursor < duration) continue;

    const baseCursor = slot.cursor;
    const gapFromLast =
      slot.lastWorkEnd === null ? Number.POSITIVE_INFINITY : baseCursor - slot.lastWorkEnd;
    const rested = isNaturalRest(gapFromLast, preferences);
    const continuousBefore = rested ? 0 : slot.continuousWork;

    let breakBefore: Candidate["breakBefore"] = null;
    let earliest = baseCursor;
    if (
      preferences.autoBreaks &&
      continuousBefore > 0 &&
      continuousBefore + duration > preferences.maxConsecutiveWork
    ) {
      const decision = breakForContinuousWork(continuousBefore, preferences);
      if (decision.durationMinutes > 0) {
        const breakEnd = earliest + decision.durationMinutes;
        if (breakEnd + duration <= deadlineEnd) {
          breakBefore = { start: earliest, decision };
          earliest = breakEnd;
        }
      }
    }

    const candidateStarts = new Set<number>([earliest]);
    for (const preferredStart of preferredStarts) {
      candidateStarts.add(Math.max(earliest, preferredStart));
    }

    for (const start of candidateStarts) {
      const end = start + duration;
      if (start < earliest || end > deadlineEnd) continue;

      const inPreferredPeriod = preferredStarts.some((preferredStart, index) => {
        const period = ranked.preferredPeriods[index];
        const config = period ? preferences.periods[period] : null;
        if (!config) return false;
        return (
          start >= timeToMinutes(config.start) &&
          start < timeToMinutes(config.end) &&
          start >= preferredStart
        );
      });
      const inFocusPeriod =
        ranked.task.category === "focus" &&
        focusPeriods.some((period) => {
          const config = preferences.periods[period];
          return (
            config.enabled &&
            start >= timeToMinutes(config.start) &&
            start < timeToMinutes(config.end)
          );
        });
      const inPreferredWork =
        start >= workStart && start < workEnd && end > workStart;

      let score = 100;
      if (inPreferredPeriod) score += 40;
      if (inFocusPeriod) score += 20;
      if (inPreferredWork) score += 10;
      if (end === deadlineEnd) score += 8;
      if (start === baseCursor) score += 4;

      const remaining = deadlineEnd - end;
      if (remaining > 0 && remaining < preferences.minFreeGap) score -= 14;
      const leading = start - baseCursor;
      if (leading > 0 && leading < preferences.minFreeGap) score -= 6;
      // Gentle preference for earlier placement when scores are otherwise equal.
      score -= (start / (24 * 60)) * 4;

      const reasons: string[] = [];
      if (inPreferredPeriod && preferredLabels.length > 0) {
        reasons.push(`fits your ${preferredLabels.join("/")} preference`);
      }
      if (inFocusPeriod) reasons.push("uses a preferred focus period");
      if (inPreferredWork) reasons.push("inside preferred working hours");
      if (end === deadlineEnd) reasons.push("fits the gap exactly");
      if (reasons.length === 0) reasons.push("earliest suitable opening");

      const candidate: Candidate = {
        slot,
        start,
        end,
        score,
        reason: reasons.join(", "),
        breakBefore,
      };

      if (
        !best ||
        candidate.score > best.score ||
        (candidate.score === best.score &&
          (candidate.start < best.start ||
            (candidate.start === best.start && slot.start < best.slot.start)))
      ) {
        best = candidate;
      }
    }
  }

  return { candidate: best, availableBeforeDeadline };
}

function buildUnscheduled(
  ranked: RankedTask,
  input: SchedulingInput,
  reasonCode: UnscheduledReason,
  reason: string,
  suggestion: string,
): UnscheduledTaskPlan {
  return {
    taskId: ranked.task.id,
    title: ranked.task.title,
    requiredMinutes: ranked.durationMinutes,
    priority: ranked.task.priority,
    deadline: ranked.task.deadline,
    schedulingType: ranked.task.schedulingType ?? input.preferences.defaultSchedulingType,
    isDraft: input.draftTaskIds?.includes(ranked.task.id) ?? false,
    reasonCode,
    reason,
    suggestion,
    suggestedDate: nextWorkingDay(input.dateKey, input.preferences),
  };
}

function unscheduledForNoSlot(
  ranked: RankedTask,
  input: SchedulingInput,
  availableBeforeDeadline: number,
  largestRemaining: number,
): UnscheduledTaskPlan {
  const { task, durationMinutes, deadline } = ranked;
  const nextDay = nextWorkingDay(input.dateKey, input.preferences);
  const nextDayLabel = nextDay ? formatDeadlineDate(nextDay) : null;
  const durationLabel = formatDurationMinutes(durationMinutes);

  if (deadline.isSameDay && deadline.boundaryMinutes !== null) {
    return buildUnscheduled(
      ranked,
      input,
      "deadline-capacity",
      `“${task.title}” needs ${durationLabel}, but only ${formatDurationMinutes(Math.max(0, availableBeforeDeadline))} is available before its deadline.`,
      nextDayLabel
        ? `Free up time earlier, split the activity, or plan it on ${nextDayLabel}. DayFlow will not cross the deadline on its own.`
        : "Free up time earlier, split the activity, or adjust the deadline. DayFlow will not cross it automatically.",
    );
  }

  if (largestRemaining <= 0) {
    return buildUnscheduled(
      ranked,
      input,
      "no-availability",
      `“${task.title}” needs ${durationLabel}, but no availability remains on this day.`,
      nextDayLabel
        ? `Try ${nextDayLabel}, shorten another activity, or extend your working hours.`
        : "Try another day, shorten another activity, or extend your working hours.",
    );
  }

  return buildUnscheduled(
    ranked,
    input,
    "insufficient-gap",
    `“${task.title}” needs ${durationLabel}, but the largest remaining opening is ${formatDurationMinutes(largestRemaining)}.`,
    nextDayLabel
      ? `Split the activity, free up ${formatDurationMinutes(Math.max(1, durationMinutes - largestRemaining))}, or plan it on ${nextDayLabel}.`
      : `Split the activity or free up ${formatDurationMinutes(Math.max(1, durationMinutes - largestRemaining))} more time.`,
  );
}

function sortBlocks(blocks: ScheduleBlock[]): ScheduleBlock[] {
  const kindOrder: Record<ScheduleBlock["kind"], number> = {
    lunch: 0,
    break: 1,
    "fixed-task": 2,
    "flexible-task": 3,
    free: 4,
  };
  return [...blocks].sort(
    (a, b) =>
      a.start - b.start ||
      kindOrder[a.kind] - kindOrder[b.kind] ||
      a.title.localeCompare(b.title),
  );
}

/**
 * Deterministic offline daily scheduling engine.
 *
 * Guarantees:
 * - fixed-time activities are never moved;
 * - flexible tasks never overlap each other, fixed activities, lunch or
 *   configured availability;
 * - no task is placed past its deadline;
 * - unscheduled work is reported with a reason and a suggestion;
 * - identical inputs produce identical output.
 */
export function planDay(rawInput: SchedulingInput): SchedulingResult {
  const preferences = sanitizeSchedulingPreferences(rawInput.preferences);
  const input: SchedulingInput = { ...rawInput, preferences };
  const { dateKey, tasks } = input;
  const draftIds = new Set(input.draftTaskIds ?? []);

  const activeTasks = tasks.filter(
    (task) => task.date === dateKey && task.status !== "cancelled",
  );
  const fixedTasks = activeTasks.filter(isFixedTask);
  const flexibleTasks = activeTasks.filter((task) => !isFixedTask(task));

  const windows = buildAvailabilityWindows(
    preferences,
    dateKey,
    input.nowMinutes,
  );
  const availability = calculateAvailability(
    tasks,
    dateKey,
    preferences,
    input.nowMinutes,
    input.calendarEvents ?? [],
  );
  const lunch = lunchInterval(preferences);

  const conflicts: SchedulingConflict[] = [];
  const warnings: string[] = [];

  if (!availability.isWorkingDay) {
    conflicts.push({
      id: `non-working-day:${dateKey}`,
      type: "non-working-day",
      severity: "warning",
      title: "Not a configured working day",
      message: `${formatDeadlineDate(dateKey)} is outside your working days. Fixed activities are preserved, but flexible work was left unscheduled.`,
      suggestion:
        "Choose a working day or enable this weekday in Scheduling Settings. DayFlow does not move work to another day automatically.",
      taskIds: [],
    });
  }

  conflicts.push(
    ...detectFixedConflicts(fixedTasks, dateKey, preferences, availability),
  );

  // Fixed activities reserve their exact intervals. Flexible placeholders do
  // not block the engine — those activities are precisely what it re-plans.
  const fixedIntervals: TimeInterval[] = [];
  for (const task of fixedTasks) {
    const start = timeToMinutes(task.startTime);
    const end = timeToMinutes(task.endTime);
    const value = interval(start, end);
    if (value) fixedIntervals.push(value);
  }
  const calendarEvents = input.calendarEvents ?? [];
  const eventBlocks: ScheduleBlock[] = [];
  for (const occurrence of occurrencesOnDate(calendarEvents, dateKey)) {
    const minutes = occurrenceMinutesOnDate(occurrence, dateKey);
    fixedIntervals.push({ start: minutes.start, end: minutes.end });
    eventBlocks.push({
      id: `event:${occurrence.id}`,
      kind: "fixed-task",
      title: occurrence.title,
      start: minutes.start,
      end: minutes.end,
      startTime: minutesToTime(minutes.start),
      endTime: minutesToTime(minutes.end),
      category: occurrence.category,
      reason: occurrence.isRecurring
        ? "Recurring calendar appointment — reserved and never moved."
        : "Fixed calendar appointment — reserved and never moved.",
    });
  }
  const reserved = mergeIntervals(fixedIntervals);
  const planningWindows = subtractFromWindows(windows, reserved);

  const slots: SlotState[] = planningWindows.map((window, index) => ({
    id: `slot-${index}`,
    start: window.start,
    end: window.end,
    cursor: window.start,
    continuousWork: 0,
    lastWorkEnd: null,
  }));

  const ranked = rankFlexibleTasks(flexibleTasks, dateKey, preferences);
  const scheduled: ScheduledTaskPlan[] = [];
  const unscheduled: UnscheduledTaskPlan[] = [];
  const blocks: ScheduleBlock[] = [];
  const breakIntervals: TimeInterval[] = [];

  // Fixed activities are part of the proposed schedule exactly as entered.
  for (const task of fixedTasks) {
    const start = timeToMinutes(task.startTime);
    const end = timeToMinutes(task.endTime);
    if (end <= start) continue;
    const reason = fixedReason(task);
    blocks.push({
      id: `fixed:${task.id}`,
      kind: blockKindFor(task),
      title: task.title,
      start,
      end,
      startTime: task.startTime,
      endTime: task.endTime,
      taskId: task.id,
      category: task.category,
      priority: task.priority,
      schedulingType: "fixed",
      isDraft: draftIds.has(task.id),
      reason,
    });
    scheduled.push({
      taskId: task.id,
      title: task.title,
      start,
      end,
      startTime: task.startTime,
      endTime: task.endTime,
      durationMinutes: end - start,
      category: task.category,
      priority: task.priority,
      schedulingType: "fixed",
      isDraft: draftIds.has(task.id),
      changed: false,
      reason,
      preferredTime: task.preferredTime ?? null,
    });
  }

  // Calendar appointments are fixed commitments in the proposed schedule.
  blocks.push(...eventBlocks);

  // Lunch is protected availability, shown in the review timeline.
  if (
    lunch &&
    availability.isWorkingDay &&
    lunch.start >= timeToMinutes(preferences.dayStart) &&
    lunch.end <= timeToMinutes(preferences.dayEnd)
  ) {
    blocks.push(makeLunchBlock(dateKey, lunch.start, lunch.end));
  }

  const fixedMinutes = totalMinutes(reserved);
  const capacityWarning = capacityConflict(
    fixedMinutes + totalMinutes(
      ranked.map((item) => ({
        start: 0,
        end: item.durationMinutes,
      })),
    ),
    totalMinutes(windows),
  );
  if (capacityWarning) conflicts.push(capacityWarning);

  let allocatedTaskMinutes = fixedMinutes;

  for (const item of ranked) {
    const { task, durationMinutes } = item;

    if (durationMinutes <= 0) {
      unscheduled.push(
        buildUnscheduled(
          item,
          input,
          "invalid-duration",
          `“${task.title}” has no usable duration.`,
          "Edit the activity and give it a start and end time, or add a duration in Plan My Day.",
        ),
      );
      continue;
    }

    if (item.deadline.isPast) {
      unscheduled.push(
        buildUnscheduled(
          item,
          input,
          "past-deadline",
          `“${task.title}” was due ${task.deadline}, before this planning day.`,
          "Move it to an earlier day or update the deadline. DayFlow will not schedule work after its deadline.",
        ),
      );
      conflicts.push({
        id: `deadline-passed:${task.id}`,
        type: "deadline-passed",
        severity: "error",
        title: "Deadline has already passed",
        message: `“${task.title}” is still pending, but its deadline was ${task.deadline}.`,
        suggestion:
          "Update the deadline or reschedule the activity. DayFlow will not move it automatically.",
        taskIds: [task.id],
      });
      continue;
    }

    if (!availability.isWorkingDay) {
      unscheduled.push(
        buildUnscheduled(
          item,
          input,
          "non-working-day",
          `“${task.title}” was not scheduled because ${formatDeadlineDate(dateKey)} is not a working day.`,
          "Pick another day or enable this weekday in Scheduling Settings.",
        ),
      );
      continue;
    }

    if (allocatedTaskMinutes + durationMinutes > preferences.maxDailyWorkload) {
      unscheduled.push(
        buildUnscheduled(
          item,
          input,
          "daily-workload",
          `“${task.title}” would push the day past your ${formatDurationMinutes(preferences.maxDailyWorkload)} maximum workload.`,
          "Leave it pending, raise the limit, or move it to another day.",
        ),
      );
      continue;
    }

    if (durationMinutes > preferences.maxConsecutiveWork) {
      conflicts.push({
        id: `task-too-long:${task.id}`,
        type: "task-too-long",
        severity: "warning",
        title: "Activity is longer than your focus limit",
        message: `“${task.title}” is ${formatDurationMinutes(durationMinutes)}, longer than your ${formatDurationMinutes(preferences.maxConsecutiveWork)} maximum consecutive work setting. Its full duration was kept.`,
        suggestion:
          "Consider splitting it into two sessions or adding a break manually.",
        taskIds: [task.id],
      });
    }

    const { candidate, availableBeforeDeadline } = findCandidate(
      item,
      slots,
      input,
      item.deadline,
    );

    if (!candidate) {
      const largestRemaining = slots.reduce(
        (largest, slot) => Math.max(largest, slot.end - slot.cursor),
        0,
      );
      const plan = unscheduledForNoSlot(
        item,
        input,
        availableBeforeDeadline,
        largestRemaining,
      );
      unscheduled.push(plan);
      if (plan.reasonCode === "deadline-capacity") {
        conflicts.push(
          deadlineConflictFor(
            task,
            availableBeforeDeadline,
            durationMinutes,
          ),
        );
      }
      continue;
    }

    if (candidate.breakBefore) {
      const { start, decision } = candidate.breakBefore;
      const breakBlock = makeBreakBlock(
        dateKey,
        start,
        decision.durationMinutes,
        decision,
      );
      blocks.push(breakBlock);
      breakIntervals.push({ start: breakBlock.start, end: breakBlock.end });
    }

    candidate.slot.cursor = candidate.end + preferences.bufferMinutes;
    candidate.slot.continuousWork =
      (isNaturalRest(
        candidate.slot.lastWorkEnd === null
          ? Number.POSITIVE_INFINITY
          : candidate.start - candidate.slot.lastWorkEnd,
        preferences,
      )
        ? 0
        : candidate.slot.continuousWork) + durationMinutes;
    candidate.slot.lastWorkEnd = candidate.end;

    const reason = `${item.reason}. ${candidate.reason.charAt(0).toUpperCase()}${candidate.reason.slice(1)} at ${slotLabel(candidate.start)}.`;
    blocks.push({
      id: `flex:${task.id}`,
      kind: "flexible-task",
      title: task.title,
      start: candidate.start,
      end: candidate.end,
      startTime: minutesToTime(candidate.start),
      endTime: minutesToTime(candidate.end),
      taskId: task.id,
      category: task.category,
      priority: task.priority,
      schedulingType: "flexible",
      isDraft: draftIds.has(task.id),
      reason,
    });
    scheduled.push({
      taskId: task.id,
      title: task.title,
      start: candidate.start,
      end: candidate.end,
      startTime: minutesToTime(candidate.start),
      endTime: minutesToTime(candidate.end),
      durationMinutes,
      category: task.category,
      priority: task.priority,
      schedulingType: "flexible",
      isDraft: draftIds.has(task.id),
      changed:
        task.startTime !== minutesToTime(candidate.start) ||
        task.endTime !== minutesToTime(candidate.end),
      reason,
      preferredTime: item.preferredTime,
    });
    allocatedTaskMinutes += durationMinutes;
  }

  const breakMinutes = totalMinutes(breakIntervals);
  const flexibleMinutes = scheduled
    .filter((item) => item.schedulingType === "flexible")
    .reduce((sum, item) => sum + item.durationMinutes, 0);
  const scheduledFixedMinutes = scheduled
    .filter((item) => item.schedulingType === "fixed")
    .reduce((sum, item) => sum + item.durationMinutes, 0);
  const totalAllocatedMinutes = scheduledFixedMinutes + flexibleMinutes;

  const occupied = [
    ...reserved,
    ...scheduled
      .filter((item) => item.schedulingType === "flexible")
      .map((item) => ({ start: item.start, end: item.end })),
    ...breakIntervals,
  ];
  const freeSlots = remainingFreeSlots(
    windows,
    occupied,
    preferences.minFreeGap,
  );
  const availableMinutes = totalMinutes(windows);
  const remainingFreeMinutes = totalMinutes(freeSlots);

  const stats = {
    totalTasksConsidered: activeTasks.length,
    scheduledTaskCount:
      scheduled.filter((item) => item.schedulingType === "fixed").length +
      scheduled.filter((item) => item.schedulingType === "flexible").length,
    unscheduledTaskCount: unscheduled.length,
    fixedTaskCount: fixedTasks.length,
    flexibleTaskCount: flexibleTasks.length,
    totalAllocatedMinutes,
    availableMinutes,
    remainingFreeMinutes,
    fixedMinutes: scheduledFixedMinutes,
    flexibleMinutes,
    breakMinutes,
    conflictCount: conflicts.length,
    utilizationPercent:
      availableMinutes === 0
        ? 0
        : Math.min(
            100,
            Math.round((totalAllocatedMinutes / availableMinutes) * 100),
          ),
  };

  return {
    dateKey,
    blocks: sortBlocks(blocks),
    scheduled: sortByStart(scheduled),
    unscheduled,
    conflicts,
    freeSlots,
    availability,
    stats,
    warnings,
  };
}

/** Convenience helper used by tests and the settings preview. */
export function summarizeAvailability(
  windows: TimeInterval[],
): { start: string; end: string; minutes: number }[] {
  return windows.map((window) => ({
    start: minutesToTime(window.start),
    end: minutesToTime(window.end),
    minutes: durationOf(window),
  }));
}

export { sectionToPeriod };