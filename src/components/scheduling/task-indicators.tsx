import { Badge } from "@/components/ui/badge";
import type { BadgeTone } from "@/components/ui/badge";
import type { DayTask } from "@/types/task";

export interface TaskIndicator {
  label: string;
  tone: BadgeTone;
}

export function taskIndicators(task: DayTask): TaskIndicator[] {
  const indicators: TaskIndicator[] = [];
  if (task.carryover && task.carryover.count > 0) {
    indicators.push({
      label:
        task.carryover.count > 1
          ? `Carried over ×${task.carryover.count}`
          : "Carried over",
      tone: "clay",
    });
  }
  const marker = task.lastScheduleChange;
  if (!marker) return indicators;
  if (marker.source === "carryover") {
    return indicators;
  }
  if (marker.source === "running-late") {
    indicators.push({
      label: marker.delayMinutes
        ? `Delayed +${marker.delayMinutes}m`
        : "Delayed",
      tone: "butter",
    });
  } else if (marker.source === "restore") {
    indicators.push({ label: "Restored", tone: "neutral" });
  } else if (marker.source === "manual-drag") {
    indicators.push({ label: "Moved", tone: "lilac" });
  } else if (marker.source === "manual-reschedule") {
    indicators.push({ label: "Rescheduled", tone: "sky" });
  }
  return indicators;
}

export function TaskIndicators({
  task,
  limit,
  className,
}: {
  task: DayTask;
  limit?: number;
  className?: string;
}) {
  const indicators = taskIndicators(task);
  const visible = limit ? indicators.slice(0, limit) : indicators;
  if (visible.length === 0) return null;
  return (
    <>
      {visible.map((indicator) => (
        <Badge
          key={`${indicator.label}-${indicator.tone}`}
          tone={indicator.tone}
          className={className}
        >
          {indicator.label}
        </Badge>
      ))}
    </>
  );
}