import type {
  CalendarConflict,
  CalendarEvent,
} from "../../types/calendar";
import type { DayTask } from "../../types/task";
import type { SchedulingPreferences } from "../../types/scheduling";
import { formatTime, timeToMinutes } from "../task-utils";
import { calculateAvailability } from "../scheduling/availability";
import { expandEvents, occurrencesOnDate } from "./recurrence";
import {
  eventSpansDate,
  occurrenceMinutesOnDate,
  overlapMinutes,
} from "./dates";
import { formatTime as formatClock } from "../task-utils";

function timeRangeLabel(
  dateKey: string,
  start: number,
  end: number,
): string {
  return `${dateKey} · ${formatClock(start)}–${formatClock(end)}`;
}

function suggestedSlots(
  tasks: DayTask[],
  events: CalendarEvent[],
  dateKey: string,
  durationMinutes: number,
  preferences: SchedulingPreferences,
): { date: string; start: string; end: string }[] {
  const availability = calculateAvailability(
    tasks,
    dateKey,
    preferences,
    null,
  );
  const busy = [
    ...availability.committed.map((interval) => ({
      start: interval.start,
      end: interval.end,
    })),
    ...occurrencesOnDate(events, dateKey).map((occurrence) => {
      const minutes = occurrenceMinutesOnDate(occurrence, dateKey);
      return { start: minutes.start, end: minutes.end };
    }),
  ];
  const slots: { date: string; start: string; end: string }[] = [];
  for (const window of availability.windows) {
    let cursor = window.start;
    const sorted = busy
      .filter((interval) => interval.start < window.end && interval.end > window.start)
      .sort((a, b) => a.start - b.start);
    for (const interval of sorted) {
      if (interval.start - cursor >= durationMinutes && slots.length < 3) {
        slots.push({
          date: dateKey,
          start: `${String(Math.floor(cursor / 60)).padStart(2, "0")}:${String(cursor % 60).padStart(2, "0")}`,
          end: `${String(Math.floor((cursor + durationMinutes) / 60)).padStart(2, "0")}:${String((cursor + durationMinutes) % 60).padStart(2, "0")}`,
        });
      }
      cursor = Math.max(cursor, interval.end);
    }
    if (window.end - cursor >= durationMinutes && slots.length < 3) {
      slots.push({
        date: dateKey,
        start: `${String(Math.floor(cursor / 60)).padStart(2, "0")}:${String(cursor % 60).padStart(2, "0")}`,
        end: `${String(Math.floor((cursor + durationMinutes) / 60)).padStart(2, "0")}:${String((cursor + durationMinutes) % 60).padStart(2, "0")}`,
      });
    }
    if (slots.length >= 3) break;
  }
  return slots;
}

/**
 * Detect task/event/event conflicts for a date range. Recurring events are
 * expanded for the range; fixed events are never moved, only reported.
 */
export function detectCalendarConflicts(
  events: CalendarEvent[],
  tasks: DayTask[],
  dateKeys: string[],
  preferences: SchedulingPreferences,
): CalendarConflict[] {
  const conflicts: CalendarConflict[] = [];
  const rangeStart = dateKeys[0];
  const rangeEnd = dateKeys[dateKeys.length - 1];
  if (!rangeStart || !rangeEnd) return conflicts;

  const occurrences = expandEvents(events, rangeStart, rangeEnd);
  const eventById = new Map(events.map((event) => [event.id, event]));

  for (const dateKey of dateKeys) {
    const dayTasks = tasks.filter(
      (task) => task.date === dateKey && task.status !== "cancelled",
    );
    const dayOccurrences = occurrences.filter(
      (occurrence) =>
        occurrence.startDate <= dateKey && occurrence.endDate >= dateKey,
    );
    const busyEvents = dayOccurrences.map((occurrence) => ({
      occurrence,
      ...occurrenceMinutesOnDate(occurrence, dateKey),
    }));

    // Task × event
    for (const task of dayTasks) {
      const taskStart = timeToMinutes(task.startTime);
      const taskEnd = timeToMinutes(task.endTime);
      for (const item of busyEvents) {
        if (!overlapMinutes(taskStart, taskEnd, item.start, item.end)) continue;
        const event = eventById.get(item.occurrence.eventId);
        if (!event) continue;
        const fixed = (task.schedulingType ?? "fixed") === "fixed";
        conflicts.push({
          id: `task-event:${dateKey}:${task.id}:${item.occurrence.id}`,
          type: "task-event-overlap",
          severity: fixed ? "error" : "warning",
          title: "Task overlaps a calendar event",
          message: `“${task.title}” (${formatTime(task.startTime)}–${formatTime(task.endTime)}) overlaps “${item.occurrence.title}” (${item.occurrence.allDay ? "all day" : `${formatTime(item.start)}–${formatTime(item.end)}`}).`,
          suggestion: fixed
            ? "The fixed activity and event are both preserved. Move one explicitly if this is not intentional."
            : "Reschedule the task, move the event, or use Plan My Day to find a free slot.",
          timeRange: timeRangeLabel(dateKey, taskStart, taskEnd),
          eventIds: [event.id],
          taskIds: [task.id],
          suggestedSlots: suggestedSlots(
            tasks,
            events,
            dateKey,
            timeToMinutes(task.endTime) - timeToMinutes(task.startTime),
            preferences,
          ),
        });
      }
    }

    // Event × event
    for (let i = 0; i < busyEvents.length; i += 1) {
      for (let j = i + 1; j < busyEvents.length; j += 1) {
        const a = busyEvents[i];
        const b = busyEvents[j];
        if (!overlapMinutes(a.start, a.end, b.start, b.end)) continue;
        conflicts.push({
          id: `event-event:${dateKey}:${a.occurrence.id}:${b.occurrence.id}`,
          type: "event-event-overlap",
          severity: "warning",
          title: "Calendar events overlap",
          message: `“${a.occurrence.title}” overlaps “${b.occurrence.title}” on ${dateKey}.`,
          suggestion:
            "Both events are preserved. Choose which one to move or edit; DayFlow never overwrites an event.",
          timeRange: timeRangeLabel(
            dateKey,
            Math.min(a.start, b.start),
            Math.max(a.end, b.end),
          ),
          eventIds: [a.occurrence.eventId, b.occurrence.eventId],
          taskIds: [],
          suggestedSlots: [],
        });
      }
    }

    // Fixed events outside configured availability (informational).
    for (const item of busyEvents) {
      if (item.occurrence.allDay) continue;
      const event = eventById.get(item.occurrence.eventId);
      if (!event) continue;
      const availability = calculateAvailability(
        tasks,
        dateKey,
        preferences,
        null,
      );
      if (!availability.isWorkingDay) continue;
      const within = availability.windows.some(
        (window) =>
          item.start >= window.start && item.end <= window.end,
      );
      if (!within) {
        conflicts.push({
          id: `outside:${dateKey}:${item.occurrence.id}`,
          type: "outside-availability",
          severity: "warning",
          title: "Appointment outside working hours",
          message: `“${item.occurrence.title}” is outside your configured availability on ${dateKey}.`,
          suggestion:
            "The event is preserved. Update your availability or move the event if this was unintended.",
          timeRange: timeRangeLabel(dateKey, item.start, item.end),
          eventIds: [event.id],
          taskIds: [],
          suggestedSlots: [],
        });
      }
    }
  }

  return conflicts;
}

/** Validate an event draft before save, with alternative slots. */
export function validateEventDraft(
  events: CalendarEvent[],
  tasks: DayTask[],
  draft: {
    id?: string;
    title: string;
    startDate: string;
    startTime: string;
    endDate: string;
    endTime: string;
    allDay: boolean;
  },
  preferences: SchedulingPreferences,
): CalendarConflict[] {
  if (
    !draft.allDay &&
    draft.startDate === draft.endDate &&
    draft.endTime <= draft.startTime
  ) {
    return [
      {
        id: "invalid-duration",
        type: "invalid-event",
        severity: "error",
        title: "Invalid event time",
        message: "The event ends before it starts.",
        suggestion: "Choose an end time after the start time.",
        timeRange: `${draft.startDate} · ${formatTime(draft.startTime)}–${formatTime(draft.endTime)}`,
        eventIds: draft.id ? [draft.id] : [],
        taskIds: [],
        suggestedSlots: [],
      },
    ];
  }

  const synthetic: CalendarEvent = {
    id: draft.id ?? "draft",
    title: draft.title,
    description: "",
    category: "other",
    startDate: draft.startDate,
    startTime: draft.startTime,
    endDate: draft.endDate,
    endTime: draft.endTime,
    location: "",
    color: "neutral",
    allDay: draft.allDay,
    recurrence: null,
    exceptions: [],
    overrides: {},
    reminders: [],
    notes: "",
    createdAt: "",
    updatedAt: "",
  };
  const otherEvents = events.filter((event) => event.id !== draft.id);
  return detectCalendarConflicts(
    [synthetic, ...otherEvents],
    tasks,
    [draft.startDate],
    preferences,
  ).filter((conflict) => conflict.eventIds.includes(synthetic.id));
}

/** Used by monthly/daily summaries to count conflicts. */
export function conflictCountForRange(
  events: CalendarEvent[],
  tasks: DayTask[],
  dateKeys: string[],
  preferences: SchedulingPreferences,
): number {
  return detectCalendarConflicts(events, tasks, dateKeys, preferences).length;
}

export function eventsOnDate(events: CalendarEvent[], dateKey: string) {
  return expandEvents(events, dateKey, dateKey);
}

export function taskOverlapsEvent(
  task: DayTask,
  event: CalendarEvent,
): boolean {
  if (!eventSpansDate(event, task.date)) return false;
  const taskStart = timeToMinutes(task.startTime);
  const taskEnd = timeToMinutes(task.endTime);
  const occurrence = occurrencesOnDate([event], task.date)[0];
  if (!occurrence) return false;
  const minutes = occurrenceMinutesOnDate(occurrence, task.date);
  return overlapMinutes(taskStart, taskEnd, minutes.start, minutes.end);
}

export { timeRangeLabel };