"use client";

import {
  CalendarDays,
  Check,
  Flame,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { SectionHeader } from "@/components/ui/section-header";
import { Select } from "@/components/ui/select";
import { SuccessToast } from "@/components/ui/toast";
import { useNow } from "@/hooks/use-now";
import { useGoalCategories } from "@/hooks/use-goal-categories";
import { useGoalsHabitsPreferences } from "@/hooks/use-goals-habits-preferences";
import { updateTask, useTasks } from "@/hooks/use-tasks";
import { useCalendarEvents } from "@/lib/calendar/events-store";
import {
  getGoalCategory,
} from "@/config/goals";
import {
  computeGoalAnalytics,
  goalDeadlineLabel,
  recentlyCompletedGoals,
  upcomingMilestones,
} from "@/lib/goals/analytics";
import { computeGoalProgress, isGoalOverdue } from "@/lib/goals/progress";
import {
  deleteGoal,
  setGoalStatus,
  useGoals,
} from "@/lib/goals/store";
import {
  deleteHabit,
  saveHabit,
  useHabitEntries,
  useHabits,
} from "@/lib/habits/store";
import {
  computeHabitAnalytics,
  computeHabitStats,
  habitDayState,
  habitFrequencyLabel,
  habitTargetLabel,
} from "@/lib/habits";
import { saveHabitEntry } from "@/lib/habits/store";
import { formatDateKey, formatDateKeyLong } from "@/lib/task-utils";
import type {
  Goal,
  GoalViewFilter,
  Habit,
} from "@/types/goals";
import { GoalFormModal } from "./goal-form-modal";
import { GoalDetailsModal } from "./goal-details-modal";
import { GoalCard, GoalListRow } from "./goal-card";
import { GoalAnalyticsPanel } from "./goal-analytics";
import { HabitFormModal } from "@/components/habits/habit-form-modal";
import { HabitTracker } from "@/components/habits/habit-tracker";
import { HabitHistoryModal } from "@/components/habits/habit-history-modal";
import { HabitAnalyticsPanel } from "@/components/habits/habit-analytics";
import { HabitIcon } from "@/components/habits/habit-icon";
import { MonthlyPlanning } from "@/components/calendar/monthly-planning";

type GoalsTab = "overview" | "goals" | "habits" | "analytics" | "monthly";

const TAB_LABELS: Record<GoalsTab, string> = {
  overview: "Overview",
  goals: "Goals",
  habits: "Habits",
  analytics: "Analytics",
  monthly: "Monthly plan",
};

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

export function GoalsPage() {
  const now = useNow();
  const todayKey = now ? formatDateKey(now) : "";
  const tasks = useTasks();
  const events = useCalendarEvents();
  const goals = useGoals();
  const habits = useHabits();
  const entries = useHabitEntries();
  const [categories] = useGoalCategories();
  const [preferences, setPreferences] = useGoalsHabitsPreferences();

  const [tab, setTab] = useState<GoalsTab>("overview");
  const [goalView, setGoalView] = useState<"grid" | "list">("grid");
  const [goalFilter, setGoalFilter] = useState<GoalViewFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [goalSearch, setGoalSearch] = useState("");
  const [habitDate, setHabitDate] = useState(todayKey);
  const [toast, setToast] = useState<string | null>(null);

  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [detailsGoalId, setDetailsGoalId] = useState<string | null>(null);
  const [deleteGoalTarget, setDeleteGoalTarget] = useState<Goal | null>(null);

  const [habitFormOpen, setHabitFormOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [historyHabit, setHistoryHabit] = useState<Habit | null>(null);
  const [deleteHabitTarget, setDeleteHabitTarget] = useState<Habit | null>(null);

  // Deep links from reminders/search: ?goal=, ?habit=, ?tab=
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const goalId = params.get("goal");
    const habitId = params.get("habit");
    const tabParam = params.get("tab") as GoalsTab | null;
    if (goalId || habitId || tabParam) {
      window.history.replaceState({}, "", "/goals");
    }
    const timer = window.setTimeout(() => {
      if (tabParam && TAB_LABELS[tabParam]) setTab(tabParam);
      if (goalId) {
        setTab("goals");
        setDetailsGoalId(goalId);
      }
      if (habitId) {
        setTab("habits");
        const habit = habits.find((item) => item.id === habitId);
        if (habit) setHistoryHabit(habit);
      }
    }, 0);
    const onOpen = (event: Event) => {
      const detail = (
        event as CustomEvent<{ kind: "goal" | "habit"; id: string }>
      ).detail;
      if (detail.kind === "goal") {
        setTab("goals");
        setDetailsGoalId(detail.id);
      } else {
        setTab("habits");
        const habit = habits.find((item) => item.id === detail.id);
        if (habit) setHistoryHabit(habit);
      }
    };
    window.addEventListener("dayflow:open-goal-habit", onOpen);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("dayflow:open-goal-habit", onOpen);
    };
  }, [habits]);

  const analytics = useMemo(
    () =>
      todayKey
        ? computeGoalAnalytics(goals, tasks, categories, todayKey)
        : null,
    [goals, tasks, categories, todayKey],
  );
  const habitAnalytics = useMemo(
    () =>
      todayKey
        ? computeHabitAnalytics(habits, entries, todayKey, preferences)
        : null,
    [habits, entries, todayKey, preferences],
  );

  const filteredGoals = useMemo(() => {
    const query = goalSearch.trim().toLowerCase();
    return goals.filter((goal) => {
      if (
        goalFilter === "active" &&
        goal.status !== "not-started" &&
        goal.status !== "in-progress"
      ) {
        return false;
      }
      if (goalFilter === "completed" && goal.status !== "completed") return false;
      if (goalFilter === "paused" && goal.status !== "paused") return false;
      if (goalFilter === "overdue" && !isGoalOverdue(goal, todayKey)) return false;
      if (categoryFilter !== "all" && goal.category !== categoryFilter) return false;
      if (query) {
        const categoryLabel = getGoalCategory(categories, goal.category).label;
        const haystack = [
          goal.title,
          goal.description,
          goal.notes,
          categoryLabel,
          ...goal.milestones.map((milestone) => milestone.title),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [goals, goalFilter, categoryFilter, goalSearch, categories, todayKey]);

  const activeGoals = goals.filter(
    (goal) => goal.status === "not-started" || goal.status === "in-progress",
  );
  const milestones = todayKey ? upcomingMilestones(goals, todayKey, 5) : [];
  const recentCompleted = recentlyCompletedGoals(goals, 4);
  const todaysHabits = todayKey
    ? habits.filter(
        (habit) => habitDayState(habit, todayKey, entries).scheduled,
      )
    : [];
  const todaysHabitsDone = todaysHabits.filter(
    (habit) => habitDayState(habit, todayKey, entries).completed,
  ).length;
  const bestCurrentStreak = todayKey
    ? Math.max(
        0,
        ...habits.map(
          (habit) =>
            computeHabitStats(habit, entries, todayKey, preferences)
              .currentStreak,
        ),
      )
    : 0;

  const openNewGoal = () => {
    setEditingGoal(null);
    setGoalFormOpen(true);
  };
  const openEditGoal = (goal: Goal) => {
    setDetailsGoalId(null);
    setEditingGoal(goal);
    setGoalFormOpen(true);
  };

  const toggleGoalStatus = (goal: Goal) => {
    if (goal.status === "completed") {
      setGoalStatus(goal.id, "in-progress");
      setToast("Goal reopened");
    } else if (goal.status === "paused") {
      setGoalStatus(goal.id, "in-progress");
      setToast("Goal resumed");
    } else {
      setGoalStatus(goal.id, "paused");
      setToast("Goal paused");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Goals & habits"
        description="Set meaningful goals, break them into milestones, link tasks, and build consistent habits — all offline."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setTab("monthly")}>
              <CalendarDays aria-hidden />
              Monthly plan
            </Button>
            <Button variant="secondary" onClick={() => setHabitFormOpen(true)}>
              <Flame aria-hidden />
              Add habit
            </Button>
            <Button variant="primary" onClick={openNewGoal}>
              <Plus aria-hidden />
              Add goal
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-1 rounded-full border border-border bg-surface-muted/60 p-1" role="tablist" aria-label="Goals sections">
        {(Object.keys(TAB_LABELS) as GoalsTab[]).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`h-9 rounded-full px-4 text-sm font-medium transition-colors ${
              tab === id
                ? "bg-surface text-foreground shadow-paper"
                : "text-foreground-muted hover:text-foreground"
            }`}
          >
            {TAB_LABELS[id]}
          </button>
        ))}
      </div>

      {tab === "overview" && analytics && habitAnalytics ? (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
            <StatCard label="Goals" value={String(analytics.totalGoals)} />
            <StatCard label="Active" value={String(analytics.activeGoals)} tone="text-sky" />
            <StatCard label="Completed" value={String(analytics.completedGoals)} tone="text-accent" />
            <StatCard label="Overdue" value={String(analytics.overdueGoals)} tone={analytics.overdueGoals > 0 ? "text-clay" : "text-foreground"} />
            <StatCard label="Progress" value={`${analytics.overallProgress}%`} />
            <StatCard label="Habits today" value={`${todaysHabitsDone}/${todaysHabits.length}`} tone="text-accent" />
            <StatCard label="Habit rate" value={`${habitAnalytics.todayCompletionPercent}%`} />
            <StatCard label="Best streak" value={String(bestCurrentStreak)} tone="text-lilac" />
          </div>

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <Card>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>Active goals</CardTitle>
                  <CardDescription>
                    {activeGoals.length} in progress · {analytics.overallProgress}% average progress
                  </CardDescription>
                </div>
                <Button variant="secondary" size="sm" onClick={() => setTab("goals")}>
                  View all
                </Button>
              </CardHeader>
              <CardContent>
                {activeGoals.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border-strong/70 bg-surface-muted/35 px-5 py-8 text-center text-sm text-foreground-muted">
                    No active goals. Create one to start tracking milestones and linked tasks.
                  </p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {activeGoals.slice(0, 4).map((goal) => (
                      <GoalCard
                        key={goal.id}
                        goal={goal}
                        onOpen={(item) => setDetailsGoalId(item.id)}
                        onEdit={openEditGoal}
                        onToggleStatus={toggleGoalStatus}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="flex flex-col gap-5">
              <Card>
                <CardHeader>
                  <CardTitle>Today&apos;s habits</CardTitle>
                  <CardDescription>
                    {todaysHabitsDone} of {todaysHabits.length} scheduled habits complete
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {todaysHabits.length === 0 ? (
                    <p className="text-sm text-foreground-muted">
                      No habits scheduled today.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {todaysHabits.map((habit) => {
                        const state = habitDayState(habit, todayKey, entries);
                        return (
                          <li key={habit.id} className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2">
                            <HabitIcon icon={habit.icon} className="size-4 shrink-0 text-accent" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium text-foreground">
                                {habit.name}
                              </span>
                              <span className="text-xs text-foreground-muted">
                                {habitTargetLabel(habit)}
                              </span>
                            </span>
                            <Button
                              variant={state.completed ? "secondary" : "primary"}
                              size="sm"
                              onClick={() => {
                                if (state.completed) {
                                  saveHabitEntry(habit, todayKey, {
                                    completed: false,
                                    value: 0,
                                  });
                                  setToast("Habit completion cleared");
                                } else {
                                  saveHabitEntry(habit, todayKey, {
                                    completed: true,
                                    value: habit.targetValue,
                                  });
                                  setToast("Habit completed");
                                }
                              }}
                            >
                              <Check aria-hidden />
                              {state.completed ? "Done" : "Complete"}
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Upcoming milestones</CardTitle>
                  <CardDescription>
                    Next steps across active goals
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {milestones.length === 0 ? (
                    <p className="text-sm text-foreground-muted">
                      No upcoming milestone deadlines.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {milestones.map(({ goal, milestone, daysUntil }) => (
                        <li key={milestone.id} className="rounded-lg border border-border bg-surface px-3 py-2">
                          <p className="text-sm font-medium text-foreground">
                            {milestone.title}
                          </p>
                          <p className="mt-0.5 text-xs text-foreground-muted">
                            {goal.title} · {daysUntil === 0 ? "today" : `in ${daysUntil} days`}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

          {recentCompleted.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Recently completed goals</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-wrap gap-2">
                  {recentCompleted.map((goal) => (
                    <li key={goal.id}>
                      <Badge tone="accent">
                        <Check className="size-3" aria-hidden />
                        {goal.title}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {tab === "goals" ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-52 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-foreground-muted" aria-hidden />
              <Input
                type="search"
                value={goalSearch}
                onChange={(event) => setGoalSearch(event.target.value)}
                placeholder="Search goals, descriptions, milestones"
                className="pl-9"
                aria-label="Search goals"
              />
            </div>
            <Select
              aria-label="Filter goals by status"
              value={goalFilter}
              onChange={(event) => setGoalFilter(event.target.value as GoalViewFilter)}
              className="w-40"
            >
              <option value="all">All goals</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="paused">Paused</option>
              <option value="overdue">Overdue</option>
            </Select>
            <Select
              aria-label="Filter goals by category"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className="w-44"
            >
              <option value="all">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.label}
                </option>
              ))}
            </Select>
            <div className="flex rounded-full border border-border bg-surface-muted/60 p-1" role="group" aria-label="Goal layout">
              <button
                type="button"
                aria-pressed={goalView === "grid"}
                onClick={() => setGoalView("grid")}
                className={`flex h-7 items-center gap-1 rounded-full px-3 text-xs font-medium ${
                  goalView === "grid" ? "bg-surface text-foreground shadow-paper" : "text-foreground-muted"
                }`}
              >
                <LayoutGrid className="size-3.5" aria-hidden />
                Grid
              </button>
              <button
                type="button"
                aria-pressed={goalView === "list"}
                onClick={() => setGoalView("list")}
                className={`flex h-7 items-center gap-1 rounded-full px-3 text-xs font-medium ${
                  goalView === "list" ? "bg-surface text-foreground shadow-paper" : "text-foreground-muted"
                }`}
              >
                <List className="size-3.5" aria-hidden />
                List
              </button>
            </div>
            <Button variant="primary" size="sm" onClick={openNewGoal}>
              <Plus aria-hidden />
              Add goal
            </Button>
          </div>

          {filteredGoals.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border-strong/70 bg-surface-muted/35 px-5 py-10 text-center text-sm text-foreground-muted">
              No goals match these filters. Create a goal or reset the filters.
            </p>
          ) : goalView === "grid" ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredGoals.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  onOpen={(item) => setDetailsGoalId(item.id)}
                  onEdit={openEditGoal}
                  onToggleStatus={toggleGoalStatus}
                />
              ))}
            </div>
          ) : (
            <Card>
              <ul className="divide-y divide-border/70">
                {filteredGoals.map((goal) => (
                  <GoalListRow
                    key={goal.id}
                    goal={goal}
                    tasks={tasks}
                    onOpen={(item) => setDetailsGoalId(item.id)}
                  />
                ))}
              </ul>
            </Card>
          )}
        </div>
      ) : null}

      {tab === "habits" ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-foreground">
                Habit tracker
              </h2>
              <p className="mt-1 text-sm text-foreground-muted">
                Complete, skip, or log partial progress. Frequency determines
                which days count.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="Skipped day streak rule"
                value={preferences.skippedDayRule}
                onChange={(event) =>
                  setPreferences((previous) => ({
                    ...previous,
                    skippedDayRule: event.target.value as typeof previous.skippedDayRule,
                  }))
                }
                className="w-44"
              >
                <option value="preserve">Skips preserve streak</option>
                <option value="break">Skips break streak</option>
                <option value="count">Skips count as done</option>
              </Select>
              <Button variant="secondary" onClick={() => setHabitFormOpen(true)}>
                <Plus aria-hidden />
                Add habit
              </Button>
            </div>
          </div>

          <HabitTracker
            date={habitDate || todayKey}
            onDateChange={setHabitDate}
            onOpenHistory={setHistoryHabit}
            onNotify={setToast}
          />

          <Card>
            <CardHeader>
              <CardTitle>All habits</CardTitle>
              <CardDescription>
                Edit frequency, target, reminders and planner blocks.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {habits.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border-strong/70 bg-surface-muted/35 px-5 py-8 text-center text-sm text-foreground-muted">
                  No habits yet. Create one to start building consistency.
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-border/70">
                  {habits.map((habit) => {
                    const state = habitDayState(
                      habit,
                      habitDate || todayKey,
                      entries,
                    );
                    return (
                      <li key={habit.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-1">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                          <HabitIcon icon={habit.icon} className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-foreground">
                              {habit.name}
                            </span>
                            <Badge tone={habit.status === "active" ? "accent" : "neutral"}>
                              {habit.status}
                            </Badge>
                            {state.completed ? <Badge tone="accent">Done today</Badge> : null}
                          </span>
                          <span className="mt-0.5 block text-xs text-foreground-muted">
                            {habitFrequencyLabel(habit, preferences.weekStartsOn)} · {habitTargetLabel(habit)}
                            {habit.goalId ? " · linked to a goal" : ""}
                          </span>
                        </span>
                        <Button variant="secondary" size="sm" onClick={() => setHistoryHabit(habit)}>
                          History
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setEditingHabit(habit);
                            setHabitFormOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            saveHabit({
                              ...habit,
                              status:
                                habit.status === "paused" ? "active" : "paused",
                              updatedAt: new Date().toISOString(),
                            });
                            setToast(
                              habit.status === "paused"
                                ? "Habit resumed"
                                : "Habit paused",
                            );
                          }}
                        >
                          {habit.status === "paused" ? "Resume" : "Pause"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteHabitTarget(habit)}
                          className="text-danger"
                          aria-label={`Delete ${habit.name}`}
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === "analytics" ? (
        <div className="flex flex-col gap-6">
          <GoalAnalyticsPanel />
          <HabitAnalyticsPanel />
        </div>
      ) : null}

      {tab === "monthly" && todayKey ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-foreground">
                Monthly plan
              </h2>
              <p className="mt-1 text-sm text-foreground-muted">
                Monthly objectives and reviews shared with the Calendar page.
              </p>
            </div>
            <Badge tone="neutral">
              {formatDateKeyLong(todayKey)}
            </Badge>
          </div>
          <MonthlyPlanning
            month={todayKey.slice(0, 7)}
            tasks={tasks}
            events={events}
            todayKey={todayKey}
          />
        </div>
      ) : null}

      <GoalFormModal
        open={goalFormOpen}
        goal={editingGoal}
        onClose={() => setGoalFormOpen(false)}
        onSaved={(goal) => setToast(editingGoal ? "Goal updated" : `Goal “${goal.title}” created`)}
      />

      <GoalDetailsModal
        goalId={detailsGoalId}
        onClose={() => setDetailsGoalId(null)}
        onEdit={openEditGoal}
        onDelete={(goal) => {
          setDetailsGoalId(null);
          setDeleteGoalTarget(goal);
        }}
      />

      <HabitFormModal
        open={habitFormOpen}
        habit={editingHabit}
        onClose={() => setHabitFormOpen(false)}
        onSaved={(habit) =>
          setToast(editingHabit ? "Habit updated" : `Habit “${habit.name}” created`)
        }
      />

      <HabitHistoryModal
        habit={historyHabit}
        onClose={() => setHistoryHabit(null)}
        onNotify={setToast}
      />

      <ConfirmDialog
        open={deleteGoalTarget !== null}
        onClose={() => setDeleteGoalTarget(null)}
        onConfirm={() => {
          if (deleteGoalTarget) {
            deleteGoal(deleteGoalTarget.id);
            for (const task of tasks) {
              if (task.goalId === deleteGoalTarget.id) {
                // Unlink tasks without deleting them.
                updateTask(task.id, { goalId: null });
              }
            }
            setToast("Goal deleted");
          }
          setDeleteGoalTarget(null);
        }}
        title="Delete this goal?"
        description={
          deleteGoalTarget
            ? `“${deleteGoalTarget.title}” will be removed. Linked tasks stay in your task list.`
            : ""
        }
        confirmLabel="Delete goal"
      />

      <ConfirmDialog
        open={deleteHabitTarget !== null}
        onClose={() => setDeleteHabitTarget(null)}
        onConfirm={() => {
          if (deleteHabitTarget) {
            deleteHabit(deleteHabitTarget.id);
            setToast("Habit and its history were deleted");
          }
          setDeleteHabitTarget(null);
        }}
        title="Delete this habit?"
        description={
          deleteHabitTarget
            ? `“${deleteHabitTarget.name}” and all of its completion history will be removed.`
            : ""
        }
        confirmLabel="Delete habit"
      />

      <SuccessToast message={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export function GoalSummaryBadge({ goal }: { goal: Goal }) {
  const tasks = useTasks();
  const progress = computeGoalProgress(goal, tasks);
  const deadline = goalDeadlineLabel(goal, new Date().toISOString().slice(0, 10));
  return (
    <Badge tone={deadline?.tone ?? "neutral"}>
      {goal.title} · {progress.progress}%
    </Badge>
  );
}

export function HabitStatusBadge({ habit }: { habit: Habit }) {
  return (
    <Badge tone={habit.status === "active" ? "accent" : "neutral"}>
      {habit.status}
    </Badge>
  );
}
