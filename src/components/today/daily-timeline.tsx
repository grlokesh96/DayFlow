"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Check, List, Rows3 } from "lucide-react";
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
  timeToMinutes,
} from "@/lib/task-utils";
import type { AvailabilitySnapshot } from "@/types/scheduling";
import type { DayTask, NewTaskInput } from "@/types/task";

const HOUR_PX = 54;
const TOTAL_PX = ((TIMELINE_END_MINUTES - TIMELINE_START_MINUTES) / 60) * HOUR_PX;
const HOURS = Array.from(
  { length: (TIMELINE_END_MINUTES - TIMELINE_START_MINUTES) / 60 + 1 },
  (_, i) => TIMELINE_START_MINUTES + i * 60,
);

type TimelineView = "timeline" | "agenda";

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
}) {
  const reduceMotion = useReducedMotion();
  const [categories] = useCategories();
  const [view, setView] = useState<TimelineView>("timeline");

  const visibleTasks = useMemo(
    () => tasks.filter((t) => t.status !== "cancelled"),
    [tasks],
  );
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
                    style={{ top: topFor(gap.start) + 2, height: Math.max(22, height - 4) }}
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
                  <motion.button
                    key={task.id}
                    type="button"
                    onClick={() => onOpen(task)}
                    initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.25, ease: "easeOut" }}
                    title={`${task.title} · ${formatTime(task.startTime)} – ${formatTime(task.endTime)} · ${category.label}`}
                    aria-label={`${task.title}, ${formatTime(task.startTime)} to ${formatTime(task.endTime)}, ${category.label}${task.status === "completed" ? ", completed" : isCurrent ? ", happening now" : ""}`}
                    className={cn(
                      "absolute overflow-hidden rounded-lg border text-left shadow-paper transition hover:shadow-lifted",
                      TONE_BLOCK_CLASSES[category.tone].blockClass,
                      task.status === "completed" && "opacity-75",
                      isCurrent && "ring-2 ring-clay",
                    )}
                    style={{
                      top: topFor(start) + 2,
                      height: height - 4,
                      left: `calc(${(lane.lane / lane.laneCount) * 100}% + 3px)`,
                      width: `calc(${100 / lane.laneCount}% - 6px)`,
                    }}
                  >
                    <span className={cn("absolute inset-y-0 left-0 w-1.5", TONE_BLOCK_CLASSES[category.tone].barClass)} aria-hidden />
                    <span className="relative flex h-full flex-col gap-0.5 py-1.5 pr-2 pl-3">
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
                        </span>
                      ) : null}
                    </span>
                    {task.status === "completed" && height >= 36 ? (
                      <span className="absolute right-1.5 bottom-1.5 flex size-4.5 items-center justify-center rounded-full bg-accent text-accent-foreground">
                        <Check className="size-3" aria-hidden />
                      </span>
                    ) : null}
                  </motion.button>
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
  );
}
