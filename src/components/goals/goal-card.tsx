"use client";

import { Check, Flag, Milestone as MilestoneIcon, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ProgressRing } from "@/components/ui/progress-ring";
import { cn } from "@/lib/utils";
import { calendarColorMeta } from "@/lib/calendar/config";
import { GOAL_TYPE_LABELS, getGoalCategory } from "@/config/goals";
import {
  computeGoalProgress,
  isGoalOverdue,
} from "@/lib/goals/progress";
import { goalDeadlineLabel } from "@/lib/goals/analytics";
import { useGoalCategories } from "@/hooks/use-goal-categories";
import { useTasks } from "@/hooks/use-tasks";
import type { DayTask } from "@/types/task";
import type { Goal } from "@/types/goals";

const PRIORITY_TONE = {
  high: "clay",
  medium: "butter",
  low: "sky",
} as const;

export function GoalCard({
  goal,
  onOpen,
  onEdit,
  onToggleStatus,
}: {
  goal: Goal;
  onOpen: (goal: Goal) => void;
  onEdit: (goal: Goal) => void;
  onToggleStatus: (goal: Goal) => void;
}) {
  const tasks = useTasks();
  const [categories] = useGoalCategories();
  const category = getGoalCategory(categories, goal.category);
  const color = calendarColorMeta(goal.color);
  const progress = computeGoalProgress(goal, tasks);
  const deadline = goalDeadlineLabel(goal, new Date().toISOString().slice(0, 10));
  const overdue = isGoalOverdue(goal, new Date().toISOString().slice(0, 10));

  return (
    <Card className="flex h-full flex-col transition-shadow duration-200 ease-standard hover:shadow-lifted">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <span
            className={`flex size-9 shrink-0 items-center justify-center rounded-xl border ${color.blockClass}`}
          >
            <Target className={`size-4.5 ${color.textClass}`} aria-hidden />
          </span>
          <div className="flex flex-wrap justify-end gap-1">
            <Badge tone={PRIORITY_TONE[goal.priority]}>{goal.priority}</Badge>
            <Badge tone={goal.status === "completed" ? "accent" : goal.status === "paused" ? "neutral" : "sky"}>
              {goal.status.replace("-", " ")}
            </Badge>
          </div>
        </div>
        <div className="mt-2 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <CardTitle className="line-clamp-2">{goal.title}</CardTitle>
            <p className="mt-0.5 text-xs text-foreground-muted">
              {category.label} · {GOAL_TYPE_LABELS[goal.type]}
            </p>
          </div>
          <ProgressRing
            value={progress.progress}
            label={`${goal.title} progress`}
            tone={overdue ? "clay" : "accent"}
            size={58}
            strokeWidth={7}
            className="shrink-0"
          >
            <span className="text-sm leading-none font-semibold tabular-nums text-foreground">
              {progress.progress}%
            </span>
          </ProgressRing>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        {goal.description ? (
          <p className="line-clamp-2 text-sm leading-relaxed text-foreground-muted">
            {goal.description}
          </p>
        ) : null}
        <Progress
          value={progress.progress}
          label={`${progress.progress}% complete`}
          tone={overdue ? "clay" : "accent"}
          showValue
        />
        <div className="flex flex-wrap gap-1.5 text-xs text-foreground-muted">
          <span className="flex items-center gap-1">
            <MilestoneIcon className="size-3.5" aria-hidden />
            {progress.completedMilestones}/{progress.totalMilestones} milestones
          </span>
          <span className="flex items-center gap-1">
            <Check className="size-3.5" aria-hidden />
            {progress.completedTasks}/{progress.totalTasks} tasks
          </span>
        </div>
        {progress.totalMilestones > 0 ? (
          <div>
            <div className="flex gap-1" aria-hidden>
              {[...goal.milestones]
                .sort((a, b) => a.order - b.order)
                .map((milestone) => (
                  <span
                    key={milestone.id}
                    title={`${milestone.title} · ${milestone.status.replace("-", " ")}`}
                    className={cn(
                      "h-1.5 min-w-2 flex-1 rounded-full transition-colors duration-200 ease-standard",
                      milestone.status === "completed" && "bg-accent",
                      milestone.status === "in-progress" && "bg-butter",
                      milestone.status === "not-started" && "bg-surface-muted",
                    )}
                  />
                ))}
            </div>
            <p className="sr-only">
              Milestones:{" "}
              {[...goal.milestones]
                .sort((a, b) => a.order - b.order)
                .map((m) => `${m.title} (${m.status.replace("-", " ")})`)
                .join(", ")}
            </p>
          </div>
        ) : null}
        {deadline ? (
          <Badge tone={deadline.tone} className="self-start">
            <Flag className="size-3" aria-hidden />
            {deadline.label}
          </Badge>
        ) : null}
        <div className="mt-auto flex flex-wrap gap-2 pt-2">
          <Button variant="secondary" size="sm" onClick={() => onOpen(goal)}>
            View
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onEdit(goal)}>
            Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onToggleStatus(goal)}>
            {goal.status === "completed"
              ? "Reopen"
              : goal.status === "paused"
                ? "Resume"
                : "Pause"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function GoalListRow({
  goal,
  tasks,
  onOpen,
}: {
  goal: Goal;
  tasks: DayTask[];
  onOpen: (goal: Goal) => void;
}) {
  const [categories] = useGoalCategories();
  const category = getGoalCategory(categories, goal.category);
  const progress = computeGoalProgress(goal, tasks);
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3.5">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">
          {goal.title}
        </span>
        <span className="mt-0.5 block text-xs text-foreground-muted">
          {category.label} · {GOAL_TYPE_LABELS[goal.type]} · {progress.progress}%
        </span>
      </span>
      <div className="w-36">
        <Progress value={progress.progress} label="Goal progress" tone="accent" />
      </div>
      <Badge tone={goal.status === "completed" ? "accent" : goal.status === "paused" ? "neutral" : "sky"}>
        {goal.status.replace("-", " ")}
      </Badge>
      <Button variant="secondary" size="sm" onClick={() => onOpen(goal)}>
        View
      </Button>
    </li>
  );
}