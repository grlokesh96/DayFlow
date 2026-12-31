"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { motion, useReducedMotion } from "framer-motion";
import { Bell, Check, GripVertical, List, Rows3, TimerReset } from "lucide-react";
import { useMemo, useState } from "react";
import { TONE_BLOCK_CLASSES, getCategory, priorityById } from "@/config/tasks";
import { useCategories } from "@/hooks/use-categories";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  TIMELINE_END_MINUTES,
  TIMELINE_START_MINUTES,
  computeTimelineLanes,
  formatDateKeyLong,
  formatDurationMinutes,
  formatTime,
  freeGaps,
  minutesToTime,
  schedulingDurationOf,
  timeToMinutes,
} from "@/lib/task-utils";
import { lunchInterval } from "@/lib/scheduling/availability";
import type {
  AvailabilitySnapshot,
  SchedulingPreferences,
} from "@/types/scheduling";
import type { DayTask, NewTaskInput } from "@/types/task";
import { TaskIndicators } from "@/components/scheduling/task-indicators";
import { activeReminderCount } from "@/lib/reminders/engine";

const HOUR_PX = 54;
const TOTAL_PX = ((TIMELINE_END_MINUTES - TIMELINE_START_MINUTES) / 60) * HOUR_PX;
const HOURS = Array.from(
  { length: (TIMELINE_END_MINUTES - TIMELINE_START_MINUTES) / 60 + 1 },
  (_, i) => TIMELINE_START_MINUTES + i * 60,
);

type TimelineView = "timeline" | "agenda";
type DropState = "valid" | "reflow" | "invalid";

function TimelineDropSlot({
  minutes,
  state,
  active,
}: {
  minutes: number;
  state: DropState;
  active: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `slot-${minutes}`,
    data: { minutes },
  });
  return (
    <div
      ref={setNodeRef}
      aria-hidden
      className={cn(
        "absolute inset-x-0 transition-colors",
        active && state === "valid" && "bg-accent-soft/25",
        active && state === "reflow" && "bg-butter-soft/35",
        active && state === "invalid" && "bg-danger-soft/30",
        active && isOver && state === "valid" && "ring-2 ring-inset ring-accent",
        active && isOver && state === "reflow" && "ring-2 ring-inset ring-butter",
        active && isOver && state === "invalid" && "ring-2 ring-inset ring-danger",
      )}
      style={{
        top: ((minutes - TIMELINE_START_MINUTES) / 60) * HOUR_PX,
        height: HOUR_PX / 2,
        zIndex: 5,
        pointerEvents: active ? "auto" : "none",
      }}
    />
  );
}

function DraggableTaskShell({
  task,
  children,
  className,
  style,
  label,
  onOpen,
  onKeyboardMove,
}: {
  task: DayTask;
  children: React.ReactNode;
  className: string;
  style: React.CSSProperties;
  label: string;
  onOpen: () => void;
  onKeyboardMove: (direction: -1 | 1) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `task-${task.id}`,
    data: { taskId: task.id },
    disabled: task.status === "completed",
  });
  return (
    <motion.div
      ref={setNodeRef}
      className={cn(className, isDragging && "opacity-45")}
      style={style}
    >
      <button
        type="button"
        onClick={onOpen}
        onKeyDown={(event) => {
          if (event.altKey && event.key === "ArrowUp") {
            event.preventDefault();
            onKeyboardMove(-1);
          }
          if (event.altKey && event.key === "ArrowDown") {
            event.preventDefault();
            onKeyboardMove(1);
          }
        }}
        aria-label={label}
        className="absolute inset-0 z-0 h-full w-full text-left"
      >
        {children}
      </button>
      <button
        type="button"
        aria-label={`Drag ${task.title}. Keyboard alternative: Alt plus up or down arrow.`}
        title="Drag to reschedule"
        {...attributes}
        {...listeners}
        className="absolute top-1 right-1 z-20 flex size-6 cursor-grab items-center justify-center rounded-md border border-border/60 bg-surface/85 text-foreground-muted shadow-paper transition hover:text-foreground active:cursor-grabbing"
      >
        <GripVertical className="size-3.5" aria-hidden />
      </button>
    </motion.div>
  );
}

export function DailyTimeline({
  tasks,
  dateKey,
  isToday,
  now,
  onOpen,
  onToggle,
  onAdd,
  availability = null,
  minFreeGap = 15,
  preferences,
  onMoveRequest,
  onKeyboardMove,
  onRunningLate,
}: {
  tasks: DayTask[];
  dateKey: string;
  isToday: boolean;
  now: Date | null;
  onOpen: (task: DayTask) => void;
  onToggle: (task: DayTask) => void;
  onAdd: (initial: Partial<NewTaskInput>) => void;
  availability?: AvailabilitySnapshot | null;
  minFreeGap?: number;
  preferences: SchedulingPreferences;
  onMoveRequest: (task: DayTask, startTime: string) => void;
  onKeyboardMove: (task: DayTask, direction: -1 | 1) => void;
  onRunningLate?: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const [categories] = useCategories();
  const [view, setView] = useState<TimelineView>("timeline");
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [overMinutes, setOverMinutes] = useState<number | null>(null);
  const visibleTasks = useMemo(
    () => tasks.filter((t) => t.status !== "cancelled"),
    [tasks],
  );
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
    useSensor(KeyboardSensor),
  );
  const snapInterval = preferences.snapInterval === 30 ? 30 : 15;
  const dropMinutes = useMemo(() => {
    const values: number[] = [];
    for (
      let minute = TIMELINE_START_MINUTES;
      minute < TIMELINE_END_MINUTES;
      minute += snapInterval
    ) {
      values.push(minute);
    }
    return values;
  }, [snapInterval]);
  const dropStateFor = (
    task: DayTask,
    start: number,
  ): DropState => {
    const duration = schedulingDurationOf(task);
    const end = start + duration;
    if (start < TIMELINE_START_MINUTES || end > TIMELINE_END_MINUTES) {
      return "invalid";
    }
    if (!preferences.allowOutsideAvailability) {
      const dayStart = timeToMinutes(preferences.dayStart);
      const dayEnd = timeToMinutes(preferences.dayEnd);
      if (start < dayStart || end > dayEnd) return "invalid";
      const lunch = lunchInterval(preferences);
      if (lunch && start < lunch.end && end > lunch.start) return "invalid";
      const withinWindow = availability?.windows.some(
        (window) => start >= window.start && end <= window.end,
      );
      if (!withinWindow) return "invalid";
    }
    const otherTasks = visibleTasks.filter(
      (item) => item.id !== task.id && item.status !== "cancelled",
    );
    let flexibleOverlap = false;
    for (const other of otherTasks) {
      const otherStart = timeToMinutes(other.startTime);
      const otherEnd = timeToMinutes(other.endTime);
      if (start < otherEnd && end > otherStart) {
        const fixed =
          other.status === "completed" ||
          (other.schedulingType ?? "fixed") === "fixed";
        if (fixed) return "invalid";
        flexibleOverlap = true;
      }
    }
    return flexibleOverlap ? "reflow" : "valid";
  };

  const handleDragStart = (event: DragStartEvent) => {
    const taskId = event.active.data.current?.taskId as string | undefined;
    setActiveTaskId(taskId ?? null);
  };
  const handleDragOver = (event: DragOverEvent) => {
    const minutes = event.over?.data.current?.minutes as number | undefined;
    setOverMinutes(minutes ?? null);
  };
  const handleDragEnd = (event: DragEndEvent) => {
    const task =
      visibleTasks.find(
        (item) => item.id === event.active.data.current?.taskId,
      ) ?? null;
    const minutes = event.over?.data.current?.minutes as number | undefined;
    setActiveTaskId(null);
    setOverMinutes(null);
    if (!task || minutes === undefined) return;
    onMoveRequest(task, minutesToTime(minutes));
  };

  const activeTask =
    visibleTasks.find((task) => task.id === activeTaskId) ?? null;
  const lanes = useMemo(() => computeTimelineLanes(visibleTasks), [visibleTasks]);
  const gaps = useMemo(() => freeGaps(tasks), [tasks]);

  const nowMinutes = now ? now.getHours() * 60 + now.getMinutes() : null;
  const nowInWindow =
    isToday && nowMinutes !== null && nowMinutes >= TIMELINE_START_MINUTES && nowMinutes < TIMELINE_END_MINUTES;

  const scrollToNow = () => {
    document.getElementById("timeline-now-indicator")?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "center",
    });
  };

  const topFor = (minutes: number) => ((minutes - TIMELINE_START_MINUTES) / 60) * HOUR_PX;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={() => {
        setActiveTaskId(null);
        setOverMinutes(null);
      }}
    >
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Daily timeline</CardTitle>
          <p className="mt-1 text-sm text-foreground-muted">{formatDateKeyLong(dateKey)}</p>
          {availability ? (
            <p className="mt-1 text-xs text-foreground-muted">
              {availability.isWorkingDay
                ? `${formatDurationMinutes(availability.totalFreeMinutes)} free inside your working hours`
                : "Not a configured working day"}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {nowInWindow ? (
            <Button variant="ghost" size="sm" onClick={scrollToNow} className="text-clay hover:bg-clay-soft hover:text-clay">
              Now
            </Button>
          ) : null}
          {onRunningLate ? (
            <Button variant="secondary" size="sm" onClick={onRunningLate}>
              <TimerReset aria-hidden />
              I&apos;m running late
            </Button>
          ) : null}
          <div className="flex rounded-full border border-border bg-surface-muted/60 p-1" role="group" aria-label="Timeline view">
            <button
              type="button"
              aria-pressed={view === "timeline"}
              onClick={() => setView("timeline")}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors",
                view === "timeline" ? "bg-surface text-foreground shadow-paper" : "text-foreground-muted hover:text-foreground",
              )}
            >
              <Rows3 className="size-3.5" aria-hidden />
              Timeline
            </button>
            <button
              type="button"
              aria-pressed={view === "agenda"}
              onClick={() => setView("agenda")}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors",
                view === "agenda" ? "bg-surface text-foreground shadow-paper" : "text-foreground-muted hover:text-foreground",
              )}
            >
              <List className="size-3.5" aria-hidden />
              Agenda
            </button>
          </div>
          <Button variant="primary" size="sm" onClick={() => onAdd({ date: dateKey })}>
            Add activity
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-foreground-muted" aria-label="Legend">
          <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-accent" aria-hidden /> Completed</li>
          <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-sky" aria-hidden /> Scheduled</li>
          <li className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-clay" aria-hidden /> Happening now</li>
          <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-dashed border-accent bg-accent-soft/50" aria-hidden /> Available in your hours</li>
          <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-dashed border-border-strong" aria-hidden /> Free time — tap to add</li>
          <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-butter-soft ring-1 ring-butter" aria-hidden /> Drop needs reflow</li>
          <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-danger-soft ring-1 ring-danger" aria-hidden /> Invalid drop</li>
          <li className="flex items-center gap-1.5"><GripVertical className="size-3" aria-hidden /> Drag the handle · Alt + ↑/↓</li>
        </ul>

        {view === "agenda" ? (
          visibleTasks.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border-strong/70 bg-surface-muted/40 px-5 py-8 text-center text-sm text-foreground-muted">
              Nothing scheduled on {formatDateKeyLong(dateKey)}. Add an activity to start the day.
            </p>
          ) : (
            <ol className="flex flex-col">
              {visibleTasks.map((task) => {
                const category = getCategory(categories, task.category);
                const isCurrent = isToday && nowMinutes !== null && timeToMinutes(task.startTime) <= nowMinutes && nowMinutes < timeToMinutes(task.endTime);
                return (
                  <li key={task.id} className="flex items-center gap-3 border-b border-border/70 py-3 last:border-b-0">
                    <div className="w-[4.5rem] shrink-0 text-right">
                      <p className="text-sm font-semibold text-foreground">{formatTime(task.startTime)}</p>
                      <p className="text-xs text-foreground-muted">{formatTime(task.endTime)}</p>
                    </div>
                    <span className={cn("h-9 w-1.5 shrink-0 rounded-full", TONE_BLOCK_CLASSES[category.tone].barClass)} aria-hidden />
                    <button type="button" onClick={() => onOpen(task)} className="min-w-0 flex-1 text-left" aria-label={`View details for ${task.title}`}>
                      <span className={cn("block truncate text-sm font-medium", task.status === "completed" ? "text-foreground-muted line-through" : "text-foreground")}>
                        {task.title}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <Badge tone={category.tone}>{category.label}</Badge>
                        <Badge tone={priorityById(task.priority).badgeTone}>{priorityById(task.priority).label}</Badge>
                        {isCurrent && task.status !== "completed" ? <Badge tone="clay">Now</Badge> : null}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggle(task)}
                      aria-pressed={task.status === "completed"}
                      aria-label={task.status === "completed" ? `Mark ${task.title} as not done` : `Mark ${task.title} complete`}
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors",
                        task.status === "completed"
                          ? "border-accent bg-accent text-accent-foreground"
                          : "border-border-strong bg-surface text-transparent hover:border-accent hover:text-accent/60",
                      )}
                    >
                      <Check className="size-4" aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ol>
          )
        ) : (
          <div className="flex" role="group" aria-label={`Timeline for ${formatDateKeyLong(dateKey)}`}>
            <div className="relative w-12 shrink-0 sm:w-16" style={{ height: TOTAL_PX }} aria-hidden>
              {HOURS.map((hour, index) => (
                <span
                  key={hour}
                  className="absolute right-2 text-[11px] font-medium whitespace-nowrap text-foreground-muted sm:right-3"
                  style={{
                    top: index * HOUR_PX,
                    transform: index === 0 ? "translateY(0)" : index === HOURS.length - 1 ? "translateY(-100%)" : "translateY(-50%)",
                  }}
                >
                  {formatTime(hour)}
                </span>
              ))}
            </div>

            <div className="relative min-w-0 flex-1" style={{ height: TOTAL_PX }}>
              {HOURS.map((hour, index) => (
                <div key={hour} aria-hidden>
                  <div className="absolute inset-x-0 border-t border-border/80" style={{ top: index * HOUR_PX }} />
                  {index < HOURS.length - 1 ? (
                    <div className="absolute inset-x-0 border-t border-dashed border-border/40" style={{ top: index * HOUR_PX + HOUR_PX / 2 }} />
                  ) : null}
                  {index % 2 === 1 && index < HOURS.length - 1 ? (
                    <div className="absolute inset-x-0 bg-surface-muted/25" style={{ top: index * HOUR_PX, height: HOUR_PX }} />
                  ) : null}
                </div>
              ))}

              {dropMinutes.map((minutes) => (
                <TimelineDropSlot
                  key={`drop-${minutes}`}
                  minutes={minutes}
                  state={
                    activeTask ? dropStateFor(activeTask, minutes) : "valid"
                  }
                  active={activeTask !== null}
                />
              ))}

              {activeTask && overMinutes !== null ? (
                <div
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute right-1 left-1 z-20 rounded-lg border-2 border-dashed px-3 py-1.5 text-xs font-medium shadow-paper",
                    dropStateFor(activeTask, overMinutes) === "invalid"
                      ? "border-danger bg-danger-soft/80 text-danger"
                      : dropStateFor(activeTask, overMinutes) === "reflow"
                        ? "border-butter bg-butter-soft/85 text-butter"
                        : "border-accent bg-accent-soft/85 text-accent",
                  )}
                  style={{
                    top: topFor(overMinutes) + 2,
                    height: Math.max(
                      24,
                      (schedulingDurationOf(activeTask) / 60) * HOUR_PX - 4,
                    ),
                  }}
                >
                  {formatTime(overMinutes)}–
                  {formatTime(overMinutes + schedulingDurationOf(activeTask))}
                  {dropStateFor(activeTask, overMinutes) === "invalid"
                    ? " · Invalid"
                    : dropStateFor(activeTask, overMinutes) === "reflow"
                      ? " · Reflow needed"
                      : " · Drop to review"}
                </div>
              ) : null}

              {gaps.map((gap) => {
                const height = ((gap.end - gap.start) / 60) * HOUR_PX;
                const isAvailable =
                  availability?.isWorkingDay === true &&
                  gap.end - gap.start >= minFreeGap &&
                  availability.windows.some(
                    (window) =>
                      gap.start >= window.start && gap.end <= window.end,
                  );
                return (
                  <button
                    key={`${gap.start}-${gap.end}`}
                    type="button"
                    onClick={() =>
                      onAdd({
                        date: dateKey,
                        startTime: `${String(Math.floor(gap.start / 60)).padStart(2, "0")}:${String(gap.start % 60).padStart(2, "0")}`,
                        endTime: `${String(Math.floor(Math.min(gap.end, gap.start + 60) / 60)).padStart(2, "0")}:${String(Math.min(gap.end, gap.start + 60) % 60).padStart(2, "0")}`,
                      })
                    }
                    aria-label={`${isAvailable ? "Available time" : "Free time"} from ${formatTime(gap.start)} to ${formatTime(gap.end)}. Add an activity.`}
                    className={cn(
                      "group absolute right-1 left-1 flex items-start justify-start rounded-lg border border-dashed px-2.5 pt-1.5 text-left text-xs transition-colors",
                      isAvailable
                        ? "border-accent/60 bg-accent-soft/25 text-accent hover:bg-accent-soft/60"
                        : "border-border-strong/70 text-foreground-muted hover:border-accent hover:bg-accent-soft/50 hover:text-accent",
                    )}
                    style={{
                      top: topFor(gap.start) + 2,
                      height: Math.max(22, height - 4),
                      pointerEvents: activeTask ? "none" : "auto",
                    }}
                  >
                    {height >= 34 ? (
                      <span>
                        {isAvailable ? "Available" : "Free"} · {formatDurationMinutes(gap.end - gap.start)}
                      </span>
                    ) : (
                      <span aria-hidden>+</span>
                    )}
                  </button>
                );
              })}

              {visibleTasks.map((task) => {
                const lane = lanes.get(task.id) ?? { lane: 0, laneCount: 1 };
                const start = timeToMinutes(task.startTime);
                const end = timeToMinutes(task.endTime);
                const height = Math.max(24, ((end - start) / 60) * HOUR_PX);
                const category = getCategory(categories, task.category);
                const isCurrent =
                  isToday && nowMinutes !== null && start <= nowMinutes && nowMinutes < end && task.status !== "completed";
                return (
                  <DraggableTaskShell
                    key={task.id}
                    task={task}
                    label={`${task.title}, ${formatTime(task.startTime)} to ${formatTime(task.endTime)}, ${category.label}${task.status === "completed" ? ", completed" : isCurrent ? ", happening now" : ""}. Press Alt plus up or down to reschedule.`}
                    onOpen={() => onOpen(task)}
                    onKeyboardMove={(direction) => onKeyboardMove(task, direction)}
                    className={cn(
                      "absolute overflow-hidden rounded-lg border text-left shadow-paper transition hover:shadow-lifted",
                      TONE_BLOCK_CLASSES[category.tone].blockClass,
                      task.status === "completed" && "opacity-75",
                      isCurrent && "ring-2 ring-clay",
                      task.carryover && "ring-1 ring-clay/60",
                      task.lastScheduleChange?.source === "running-late" &&
                        "ring-1 ring-butter/70",
                    )}
                    style={{
                      top: topFor(start) + 2,
                      height: height - 4,
                      left: `calc(${(lane.lane / lane.laneCount) * 100}% + 3px)`,
                      width: `calc(${100 / lane.laneCount}% - 6px)`,
                    }}
                  >
                    <span className={cn("absolute inset-y-0 left-0 w-1.5", TONE_BLOCK_CLASSES[category.tone].barClass)} aria-hidden />
                    <span className="relative flex h-full flex-col gap-0.5 py-1.5 pr-8 pl-3">
                      <span
                        className={cn(
                          "truncate text-[13px] leading-tight font-semibold text-foreground",
                          task.status === "completed" && "line-through decoration-foreground-muted",
                        )}
                      >
                        {task.title}
                      </span>
                      {height >= 42 ? (
                        <span className="truncate text-[11px] text-foreground-muted">
                          {formatTime(task.startTime)} – {formatTime(task.endTime)}
                        </span>
                      ) : null}
                      {height >= 64 ? (
                        <span className={cn("mt-auto flex items-center gap-1 text-[11px] font-medium", TONE_BLOCK_CLASSES[category.tone].textClass)}>
                          <span className={cn("size-1.5 rounded-full", TONE_BLOCK_CLASSES[category.tone].barClass)} aria-hidden />
                          {category.label}
                          {isCurrent ? " · Now" : ""}
                          {activeReminderCount(task) > 0 ? (
                            <Bell className="ml-auto size-3" aria-label="Reminder set" />
                          ) : null}
                        </span>
                      ) : null}
                      {height >= 92 ? (
                        <span className="flex flex-wrap gap-1">
                          <TaskIndicators task={task} limit={1} />
                        </span>
                      ) : null}
                    </span>
                    {task.status === "completed" && height >= 36 ? (
                      <span className="absolute right-1.5 bottom-1.5 flex size-4.5 items-center justify-center rounded-full bg-accent text-accent-foreground">
                        <Check className="size-3" aria-hidden />
                      </span>
                    ) : null}
                  </DraggableTaskShell>
                );
              })}

              {nowInWindow && nowMinutes !== null ? (
                <div
                  id="timeline-now-indicator"
                  className="pointer-events-none absolute inset-x-0 z-10"
                  style={{ top: topFor(nowMinutes) }}
                  aria-hidden
                >
                  <div className="relative border-t-2 border-clay">
                    <span className="absolute top-1/2 left-0 size-2.5 -translate-y-1/2 rounded-full border-2 border-clay bg-surface" />
                    <span className="absolute top-1/2 right-1 -translate-y-1/2 rounded-full bg-clay px-2 py-0.5 text-[10px] font-bold text-surface-raised shadow-paper">
                      {formatTime(nowMinutes)}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
    <DragOverlay dropAnimation={null}>
      {activeTask ? (
        <div className="w-56 rounded-lg border border-accent bg-surface px-3 py-2 shadow-lifted">
          <p className="truncate text-sm font-semibold text-foreground">
            {activeTask.title}
          </p>
          <p className="mt-0.5 text-xs text-foreground-muted">
            {overMinutes !== null
              ? `${formatTime(overMinutes)}–${formatTime(overMinutes + schedulingDurationOf(activeTask))}`
              : `${formatTime(activeTask.startTime)}–${formatTime(activeTask.endTime)}`}
            {" · "}
            {formatDurationMinutes(schedulingDurationOf(activeTask))}
          </p>
          {overMinutes !== null ? (
            <p className="mt-0.5 text-[11px] font-medium text-accent">
              {dropStateFor(activeTask, overMinutes) === "invalid"
                ? "Invalid destination"
                : dropStateFor(activeTask, overMinutes) === "reflow"
                  ? "Drop to review reflow"
                  : "Valid destination"}
            </p>
          ) : null}
        </div>
      ) : null}
    </DragOverlay>
    </DndContext>
  );
}
