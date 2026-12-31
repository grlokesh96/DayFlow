"use client";

import {
  CheckCircle2,
  Flag,
  NotebookPen,
  Plus,
  Target,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { saveGoal as saveGoalRecord } from "@/lib/goals/store";
import { newGoalId } from "@/config/goals";
import { useTasks } from "@/hooks/use-tasks";
import { useCalendarEvents } from "@/lib/calendar/events-store";
import {
  computeMonthlySummary,
  formatMonthLabel,
  goalsForMonth,
  newMonthlyGoalId,
  readMonthlyGoals,
  readMonthlyReviews,
  reviewForMonth,
  sanitizeMonthlyGoals,
  sanitizeMonthlyReviews,
  writeMonthlyGoals,
  writeMonthlyReviews,
} from "@/lib/calendar";
import { STORAGE_KEYS } from "@/lib/storage";
import type {
  CalendarEvent,
  MonthlyGoal,
  MonthlyGoalStatus,
  MonthlyReview,
} from "@/types/calendar";
import type { DayTask } from "@/types/task";

const GOAL_CATEGORIES = [
  "work",
  "personal",
  "health",
  "learning",
  "family",
  "finance",
  "focus",
];

function StatCard({
  label,
  value,
  tone = "text-foreground",
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface-muted/40 px-3.5 py-3">
      <p className="text-[11px] font-medium tracking-wide text-foreground-muted uppercase">
        {label}
      </p>
      <p className={`mt-1 font-display text-xl font-semibold ${tone}`}>
        {value}
      </p>
    </div>
  );
}

export function MonthlyPlanning({
  month,
  tasks,
  events,
  todayKey,
}: {
  month: string;
  tasks: DayTask[];
  events: CalendarEvent[];
  todayKey: string;
}) {
  const [storedGoals, setStoredGoals] = useLocalStorage<MonthlyGoal[]>(
    STORAGE_KEYS.monthlyGoals,
    [],
  );
  const [storedReviews, setStoredReviews] = useLocalStorage<MonthlyReview[]>(
    STORAGE_KEYS.monthlyReviews,
    [],
  );
  const goals = useMemo(
    () => sanitizeMonthlyGoals(storedGoals),
    [storedGoals],
  );
  const reviews = useMemo(
    () => sanitizeMonthlyReviews(storedReviews),
    [storedReviews],
  );
  const monthGoals = goalsForMonth(goals, month);
  const review = reviewForMonth(reviews, month);
  const summary = useMemo(
    () => computeMonthlySummary(month, tasks, events, todayKey),
    [month, tasks, events, todayKey],
  );

  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<MonthlyGoal | null>(null);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalDescription, setGoalDescription] = useState("");
  const [goalCategory, setGoalCategory] = useState("personal");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalProgress, setGoalProgress] = useState(0);
  const [goalStatus, setGoalStatus] =
    useState<MonthlyGoalStatus>("not-started");

  const [reflection, setReflection] = useState(review?.reflection ?? "");
  const [accomplishments, setAccomplishments] = useState(
    review?.accomplishments ?? "",
  );
  const [notes, setNotes] = useState(review?.notes ?? "");
  const [reviewSaved, setReviewSaved] = useState(false);
  const reviewSignature = `${month}|${review?.updatedAt ?? ""}`;
  const [previousReviewSignature, setPreviousReviewSignature] =
    useState(reviewSignature);
  if (reviewSignature !== previousReviewSignature) {
    setPreviousReviewSignature(reviewSignature);
    setReflection(review?.reflection ?? "");
    setAccomplishments(review?.accomplishments ?? "");
    setNotes(review?.notes ?? "");
    setReviewSaved(false);
  }

  const openGoalForm = (goal: MonthlyGoal | null) => {
    setEditingGoal(goal);
    setGoalTitle(goal?.title ?? "");
    setGoalDescription(goal?.description ?? "");
    setGoalCategory(goal?.category ?? "personal");
    setGoalTarget(goal?.targetDate ?? "");
    setGoalProgress(goal?.progress ?? 0);
    setGoalStatus(goal?.status ?? "not-started");
    setGoalFormOpen(true);
  };

  const saveGoal = () => {
    if (!goalTitle.trim()) return;
    const stamp = new Date().toISOString();
    if (editingGoal) {
      const next = goals.map((goal) =>
        goal.id === editingGoal.id
          ? {
              ...goal,
              title: goalTitle.trim(),
              description: goalDescription.trim(),
              category: goalCategory,
              targetDate: goalTarget || null,
              progress: goalStatus === "completed" ? 100 : goalProgress,
              status: goalStatus,
              goalId: goal.goalId ?? null,
              updatedAt: stamp,
            }
          : goal,
      );
      setStoredGoals(next);
      writeMonthlyGoals(next);
    } else {
      const next = [
        ...goals,
        {
          id: newMonthlyGoalId(),
          month,
          title: goalTitle.trim(),
          description: goalDescription.trim(),
          category: goalCategory,
          targetDate: goalTarget || null,
          progress: goalStatus === "completed" ? 100 : goalProgress,
          status: goalStatus,
          goalId: null,
          createdAt: stamp,
          updatedAt: stamp,
        },
      ];
      setStoredGoals(next);
      writeMonthlyGoals(next);
    }
    setGoalFormOpen(false);
  };

  const removeGoal = (id: string) => {
    const next = goals.filter((goal) => goal.id !== id);
    setStoredGoals(next);
    writeMonthlyGoals(next);
  };

  const saveReview = () => {
    const next = readMonthlyReviews().filter(
      (item) => item.month !== month,
    );
    next.push({
      month,
      reflection: reflection.trim(),
      accomplishments: accomplishments.trim(),
      notes: notes.trim(),
      updatedAt: new Date().toISOString(),
    });
    writeMonthlyReviews(next);
    setStoredReviews(next);
    setReviewSaved(true);
    window.setTimeout(() => setReviewSaved(false), 2000);
  };

  const trackAsGoal = (goal: MonthlyGoal) => {
    if (goal.goalId) return;
    const stamp = new Date().toISOString();
    const fullGoal = {
      id: newGoalId(),
      title: goal.title,
      description: goal.description,
      category: goal.category,
      type: "monthly" as const,
      priority: "medium" as const,
      startDate: `${goal.month}-01`,
      targetDate: goal.targetDate,
      progress: goal.progress,
      progressMode: "manual" as const,
      status:
        goal.status === "completed"
          ? ("completed" as const)
          : goal.status === "in-progress"
            ? ("in-progress" as const)
            : ("not-started" as const),
      notes: "",
      color: "accent" as const,
      milestones: [],
      reminders: [],
      createdAt: stamp,
      updatedAt: stamp,
      completedAt: goal.status === "completed" ? stamp : null,
    };
    saveGoalRecord(fullGoal);
    const next = goals.map((item) =>
      item.id === goal.id ? { ...item, goalId: fullGoal.id } : item,
    );
    setStoredGoals(next);
    writeMonthlyGoals(next);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-foreground">
            Monthly planning · {formatMonthLabel(month)}
          </h2>
          <p className="mt-1 text-sm text-foreground-muted">
            Review the month, set objectives and capture a short reflection.
          </p>
        </div>
        <Badge tone="accent">Saved on this device</Badge>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        <StatCard label="Planned" value={String(summary.totalTasks)} />
        <StatCard label="Done" value={String(summary.completedTasks)} tone="text-accent" />
        <StatCard label="Pending" value={String(summary.pendingTasks)} tone="text-sky" />
        <StatCard label="Overdue" value={String(summary.overdueTasks)} tone={summary.overdueTasks > 0 ? "text-clay" : "text-foreground"} />
        <StatCard label="Events" value={String(summary.eventCount)} />
        <StatCard label="Deadlines" value={String(summary.deadlineCount)} />
        <StatCard label="Focus" value={`${summary.focusMinutes}m`} tone="text-lilac" />
        <StatCard label="Complete" value={`${summary.completionPercent}%`} />
      </div>

      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Target className="size-4.5 text-accent" aria-hidden />
              Monthly goals
            </CardTitle>
            <CardDescription>
              The same monthly goals appear on the Goals page, so there is one
              shared objective list.
            </CardDescription>
          </div>
          <Button variant="primary" size="sm" onClick={() => openGoalForm(null)}>
            <Plus aria-hidden />
            Add goal
          </Button>
        </CardHeader>
        <CardContent>
          {monthGoals.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border-strong/70 bg-surface-muted/40 px-5 py-8 text-center text-sm text-foreground-muted">
              No goals for this month yet. Add an objective like “Read two
              books” or “Exercise consistently”.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {monthGoals.map((goal) => (
                <li key={goal.id} className="rounded-lg border border-border bg-surface px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-foreground">{goal.title}</p>
                        <Badge tone={goal.status === "completed" ? "accent" : goal.status === "in-progress" ? "sky" : "neutral"}>
                          {goal.status.replace("-", " ")}
                        </Badge>
                        {goal.targetDate ? (
                          <Badge tone="neutral">
                            <Flag className="size-3" aria-hidden />
                            {goal.targetDate}
                          </Badge>
                        ) : null}
                      </div>
                      {goal.description ? (
                        <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                          {goal.description}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {goal.goalId ? (
                        <Badge tone="accent">Tracked in Goals</Badge>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => trackAsGoal(goal)}
                        >
                          Track as goal
                        </Button>
                      )}
                      <Button variant="secondary" size="sm" onClick={() => openGoalForm(goal)}>
                        Edit
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => removeGoal(goal.id)} aria-label={`Delete ${goal.title}`} className="text-danger">
                        <Trash2 aria-hidden />
                      </Button>
                    </div>
                  </div>
                  <Progress value={goal.progress} label="Progress" tone="accent" showValue className="mt-3" />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <NotebookPen className="size-4.5 text-accent" aria-hidden />
            Monthly review
          </CardTitle>
          <CardDescription>
            What was planned, what happened, and what you want to remember.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-surface-muted/35 px-4 py-3">
              <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                <CheckCircle2 className="size-4 text-accent" aria-hidden />
                What was completed
              </p>
              <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                {summary.completedTasks} of {summary.totalTasks} planned tasks
                completed ({summary.completionPercent}%). {summary.focusMinutes}{" "}
                focus minutes across {summary.focusSessions} sessions.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface-muted/35 px-4 py-3">
              <p className="text-sm font-medium text-foreground">What remains</p>
              <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                {summary.pendingTasks} pending · {summary.overdueTasks} overdue
                · {summary.deadlineCount} deadlines this month.
              </p>
            </div>
          </div>

          <Field label="Important accomplishments" htmlFor="monthly-accomplishments">
            <textarea
              id="monthly-accomplishments"
              value={accomplishments}
              onChange={(e) => setAccomplishments(e.target.value)}
              rows={3}
              maxLength={4000}
              placeholder="What went well this month?"
              className="w-full resize-y rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground shadow-paper hover:border-border-strong focus:border-ring focus:outline-none"
            />
          </Field>
          <Field label="Monthly reflection" htmlFor="monthly-reflection">
            <textarea
              id="monthly-reflection"
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              rows={3}
              maxLength={4000}
              placeholder="What did you learn? What would you change next month?"
              className="w-full resize-y rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground shadow-paper hover:border-border-strong focus:border-ring focus:outline-none"
            />
          </Field>
          <Field label="Personal notes" htmlFor="monthly-notes">
            <textarea
              id="monthly-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={4000}
              className="w-full resize-y rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground shadow-paper hover:border-border-strong focus:border-ring focus:outline-none"
            />
          </Field>
          <div className="flex items-center gap-3">
            <Button variant="primary" onClick={saveReview}>
              Save review
            </Button>
            <span aria-live="polite" className="text-sm text-accent">
              {reviewSaved ? "Review saved on this device" : ""}
            </span>
          </div>
        </CardContent>
      </Card>

      <Modal
        open={goalFormOpen}
        onClose={() => setGoalFormOpen(false)}
        title={editingGoal ? "Edit monthly goal" : "New monthly goal"}
        description={`An objective for ${formatMonthLabel(month)}.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setGoalFormOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={saveGoal} disabled={!goalTitle.trim()}>
              {editingGoal ? "Save goal" : "Add goal"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4 pb-3">
          <Field label="Goal title" htmlFor="goal-title">
            <Input id="goal-title" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="e.g. Exercise consistently" maxLength={160} />
          </Field>
          <Field label="Description" htmlFor="goal-description">
            <textarea
              id="goal-description"
              value={goalDescription}
              onChange={(e) => setGoalDescription(e.target.value)}
              rows={3}
              maxLength={1000}
              className="w-full resize-y rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground shadow-paper"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="goal-category">
              <Select id="goal-category" value={goalCategory} onChange={(e) => setGoalCategory(e.target.value)}>
                {GOAL_CATEGORIES.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </Select>
            </Field>
            <Field label="Target date" htmlFor="goal-target">
              <Input id="goal-target" type="date" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Status" htmlFor="goal-status">
              <Select id="goal-status" value={goalStatus} onChange={(e) => setGoalStatus(e.target.value as MonthlyGoalStatus)}>
                <option value="not-started">Not started</option>
                <option value="in-progress">In progress</option>
                <option value="completed">Completed</option>
              </Select>
            </Field>
            <Field label={`Progress · ${goalProgress}%`} htmlFor="goal-progress">
              <input
                id="goal-progress"
                type="range"
                min={0}
                max={100}
                step={5}
                value={goalProgress}
                onChange={(e) => setGoalProgress(Number(e.target.value))}
                className="h-10 w-full accent-[var(--accent)]"
              />
            </Field>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function MonthlyGoalsPage() {
  const tasks = useTasks();
  const events = useCalendarEvents();
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const todayKey = `${month}-${String(now.getDate()).padStart(2, "0")}`;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
          Goals
        </h1>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-foreground-muted">
          Monthly objectives and reviews, shared with the calendar&apos;s
          monthly planning view.
        </p>
      </div>
      <MonthlyPlanning
        month={month}
        tasks={tasks}
        events={events}
        todayKey={todayKey}
      />
    </div>
  );
}

export function useMonthlyGoalsForMonth(month: string) {
  const [stored] = useLocalStorage<MonthlyGoal[]>(
    STORAGE_KEYS.monthlyGoals,
    [],
  );
  const goals = useMemo(
    () => sanitizeMonthlyGoals(stored),
    [stored],
  );
  return goalsForMonth(goals, month);
}

/** Small helper used by the Goals page and tests. */
export function readGoalsForMonth(month: string): MonthlyGoal[] {
  return goalsForMonth(
    sanitizeMonthlyGoals(readMonthlyGoals()),
    month,
  );
}

export function reviewForMonthFromStorage(month: string) {
  return reviewForMonth(readMonthlyReviews(), month);
}