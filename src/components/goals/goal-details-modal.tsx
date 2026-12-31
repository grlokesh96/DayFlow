"use client";

import {
  Check,
  CheckCircle2,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Target,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Progress } from "@/components/ui/progress";
import { useGoalCategories } from "@/hooks/use-goal-categories";
import { useTasks, toggleTask } from "@/hooks/use-tasks";
import {
  GOAL_STATUS_LABELS,
  GOAL_TYPE_LABELS,
  getGoalCategory,
} from "@/config/goals";
import { calendarColorMeta } from "@/lib/calendar/config";
import { computeGoalProgress, linkedTasksForGoal } from "@/lib/goals/progress";
import { setGoalStatus, toggleMilestone } from "@/lib/goals/store";
import { formatDateKeyLong } from "@/lib/task-utils";
import { useGoals } from "@/lib/goals/store";
import type { Goal } from "@/types/goals";

export function GoalDetailsModal({
  goalId,
  onClose,
  onEdit,
  onDelete,
}: {
  goalId: string | null;
  onClose: () => void;
  onEdit: (goal: Goal) => void;
  onDelete: (goal: Goal) => void;
}) {
  const tasks = useTasks();
  const [categories] = useGoalCategories();
  const goal = useGoalsFromStore(goalId);

  if (!goal) {
    return (
      <Modal open={goalId !== null} onClose={onClose} title="Goal">
        <p className="pb-4 text-sm text-foreground-muted">
          This goal is no longer available.
        </p>
      </Modal>
    );
  }

  const category = getGoalCategory(categories, goal.category);
  const color = calendarColorMeta(goal.color);
  const progress = computeGoalProgress(goal, tasks);
  const linked = linkedTasksForGoal(tasks, goal.id);

  return (
    <Modal
      open
      onClose={onClose}
      title={goal.title}
      description={`${category.label} · ${GOAL_TYPE_LABELS[goal.type]} · ${GOAL_STATUS_LABELS[goal.status]}`}
      className="sm:max-w-2xl"
      footer={
        <>
          <Button
            variant="ghost"
            onClick={() => onDelete(goal)}
            className="mr-auto text-danger hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 aria-hidden />
            Delete
          </Button>
          <Button variant="secondary" onClick={() => onEdit(goal)}>
            Edit goal
          </Button>
          {goal.status === "paused" ? (
            <Button variant="secondary" onClick={() => setGoalStatus(goal.id, "in-progress")}>
              <Play aria-hidden />
              Resume
            </Button>
          ) : goal.status !== "completed" ? (
            <Button variant="secondary" onClick={() => setGoalStatus(goal.id, "paused")}>
              <Pause aria-hidden />
              Pause
            </Button>
          ) : null}
          {goal.status === "completed" ? (
            <Button variant="secondary" onClick={() => setGoalStatus(goal.id, "in-progress")}>
              <RotateCcw aria-hidden />
              Reopen
            </Button>
          ) : (
            <Button variant="primary" onClick={() => setGoalStatus(goal.id, "completed")}>
              <Check aria-hidden />
              Complete
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-5 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={color.swatchClass === "bg-accent" ? "accent" : "neutral"}>
            <span className={`size-2 rounded-full ${color.swatchClass}`} aria-hidden />
            {category.label}
          </Badge>
          <Badge tone="neutral">{GOAL_TYPE_LABELS[goal.type]}</Badge>
          <Badge tone={goal.status === "completed" ? "accent" : goal.status === "paused" ? "neutral" : "sky"}>
            {GOAL_STATUS_LABELS[goal.status]}
          </Badge>
          {goal.targetDate ? (
            <Badge tone={goal.targetDate < new Date().toISOString().slice(0, 10) && goal.status !== "completed" ? "clay" : "neutral"}>
              <Flag className="size-3" aria-hidden />
              {formatDateKeyLong(goal.targetDate)}
            </Badge>
          ) : null}
        </div>

        {goal.description ? (
          <p className="text-sm leading-relaxed text-foreground-muted">
            {goal.description}
          </p>
        ) : null}

        <div className="rounded-lg border border-border bg-surface-muted/35 px-4 py-3">
          <Progress
            value={progress.progress}
            label={`${progress.progress}% complete`}
            tone="accent"
            showValue
          />
          <p className="mt-1.5 text-xs text-foreground-muted">
            {goal.progressMode === "manual"
              ? "Manual progress"
              : goal.progressMode === "milestones"
                ? `${progress.completedMilestones} of ${progress.totalMilestones} milestones complete${progress.hasSourceData ? "" : " (no milestones yet — manual fallback)"}`
                : `${progress.completedTasks} of ${progress.totalTasks} linked tasks complete${progress.hasSourceData ? "" : " (no tasks linked — manual fallback)"}`}
          </p>
        </div>

        <section>
          <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <CheckCircle2 className="size-4 text-accent" aria-hidden />
            Milestones ({progress.completedMilestones}/{progress.totalMilestones})
          </h4>
          {goal.milestones.length === 0 ? (
            <p className="mt-2 text-sm text-foreground-muted">
              No milestones. Edit the goal to break it into steps.
            </p>
          ) : (
            <ol className="mt-2 flex flex-col gap-1.5">
              {[...goal.milestones]
                .sort((a, b) => a.order - b.order)
                .map((milestone) => (
                  <li key={milestone.id} className="flex items-start gap-3 rounded-lg border border-border bg-surface px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleMilestone(goal.id, milestone.id, milestone.status !== "completed")}
                      aria-pressed={milestone.status === "completed"}
                      aria-label={`Mark ${milestone.title} ${
                        milestone.status === "completed" ? "not complete" : "complete"
                      }`}
                      className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border ${
                        milestone.status === "completed"
                          ? "border-accent bg-accent text-accent-foreground"
                          : "border-border-strong text-transparent hover:text-accent/60"
                      }`}
                    >
                      <Check className="size-3" aria-hidden />
                    </button>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm font-medium ${
                        milestone.status === "completed"
                          ? "text-foreground-muted line-through"
                          : "text-foreground"
                      }`}>
                        {milestone.title}
                      </span>
                      {milestone.description ? (
                        <span className="mt-0.5 block text-xs text-foreground-muted">
                          {milestone.description}
                        </span>
                      ) : null}
                      {milestone.targetDate ? (
                        <span className="mt-0.5 block text-xs text-foreground-muted">
                          Target {milestone.targetDate}
                          {milestone.completedAt ? ` · completed ${milestone.completedAt.slice(0, 10)}` : ""}
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
            </ol>
          )}
        </section>

        <section>
          <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Target className="size-4 text-accent" aria-hidden />
            Linked tasks ({progress.completedTasks}/{progress.totalTasks})
          </h4>
          {linked.length === 0 ? (
            <p className="mt-2 text-sm text-foreground-muted">
              No tasks linked. Edit the goal to link existing tasks.
            </p>
          ) : (
            <ul className="mt-2 flex flex-col gap-1.5">
              {linked.map((task) => (
                <li key={task.id} className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleTask(task.id)}
                    aria-pressed={task.status === "completed"}
                    aria-label={`Mark ${task.title} ${
                      task.status === "completed" ? "not complete" : "complete"
                    }`}
                    className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${
                      task.status === "completed"
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-border-strong text-transparent hover:text-accent/60"
                    }`}
                  >
                    <Check className="size-3" aria-hidden />
                  </button>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm font-medium ${
                      task.status === "completed"
                        ? "text-foreground-muted line-through"
                        : "text-foreground"
                    }`}>
                      {task.title}
                    </span>
                    <span className="text-xs text-foreground-muted">
                      {task.date} · {task.startTime}–{task.endTime}
                    </span>
                  </span>
                  <Badge tone={task.status === "completed" ? "accent" : "neutral"}>
                    {task.status.replace("-", " ")}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>

        {goal.notes ? (
          <div className="rounded-lg bg-surface-muted/50 px-4 py-3">
            <p className="text-xs font-medium text-foreground-muted">Notes</p>
            <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
              {goal.notes}
            </p>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

function useGoalsFromStore(id: string | null): Goal | null {
  const goals = useGoals();
  return id ? (goals.find((goal) => goal.id === id) ?? null) : null;
}