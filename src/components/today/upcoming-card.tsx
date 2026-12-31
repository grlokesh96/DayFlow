"use client";

import { CalendarClock } from "lucide-react";
import { categoryById, priorityById } from "@/config/tasks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  formatDurationMinutes,
  formatTime,
  type NextActivity,
} from "@/lib/task-utils";
import { cn } from "@/lib/utils";
import type { DayTask } from "@/types/task";

export function UpcomingCard({
  next,
  isPastDay,
  onOpen,
}: {
  next: NextActivity | null;
  isPastDay: boolean;
  onOpen: (task: DayTask) => void;
}) {
  const category = next ? categoryById(next.task.category) : null;
  const priority = next ? priorityById(next.task.priority) : null;
  const CategoryIcon = category?.icon;

  const heading =
    next?.state === "current"
      ? "Happening now"
      : next?.state === "future-day"
        ? "First activity that day"
        : "Up next";

  const countdown = !next
    ? ""
    : next.state === "current"
      ? `Ends in ${formatDurationMinutes(next.minutesUntil)}`
      : next.state === "upcoming"
        ? `Starts in ${formatDurationMinutes(next.minutesUntil)}`
        : `At ${formatTime(next.task.startTime)}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upcoming activity</CardTitle>
        <p className="text-sm text-foreground-muted">
          {next ? (
            <>
              {heading} · <span className="font-medium text-foreground">{countdown}</span>
            </>
          ) : (
            "The next thing on your timeline"
          )}
        </p>
      </CardHeader>
      <CardContent>
        {next && category && priority && CategoryIcon ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-3.5">
              <span
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-full",
                  category.badgeTone === "accent" && "bg-accent-soft text-accent",
                  category.badgeTone === "sky" && "bg-sky-soft text-sky",
                  category.badgeTone === "butter" && "bg-butter-soft text-butter",
                  category.badgeTone === "lilac" && "bg-lilac-soft text-lilac",
                  category.badgeTone === "clay" && "bg-clay-soft text-clay",
                  category.badgeTone === "rose" && "bg-rose-soft text-rose",
                  category.badgeTone === "neutral" && "bg-surface-muted text-foreground-muted",
                  category.badgeTone === "danger" && "bg-danger-soft text-danger",
                )}
              >
                <CategoryIcon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-xl leading-snug font-semibold text-foreground">
                  {next.task.title}
                </h3>
                <p className="mt-0.5 text-sm text-foreground-muted">
                  {formatTime(next.task.startTime)} – {formatTime(next.task.endTime)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={category.badgeTone}>{category.label}</Badge>
              <Badge tone={priority.badgeTone}>{priority.label} priority</Badge>
              {next.state === "current" ? <Badge tone="clay">Now</Badge> : null}
            </div>
            <Button variant="secondary" size="sm" onClick={() => onOpen(next.task)} className="self-start">
              View details
            </Button>
          </div>
        ) : (
          <EmptyState
            icon={CalendarClock}
            title={isPastDay ? "That day has passed" : "Nothing else scheduled"}
            description={
              isPastDay
                ? "Upcoming activities only apply to today and future days."
                : "Add an activity to your timeline and it will appear here as the day unfolds."
            }
          />
        )}
      </CardContent>
    </Card>
  );
}
