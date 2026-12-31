"use client";
import Link from "next/link";
import { BarChart3, Flame } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useNow } from "@/hooks/use-now";
import { useTasks } from "@/hooks/use-tasks";
import { useGoals } from "@/lib/goals/store";
import { useHabits, useHabitEntries } from "@/lib/habits/store";
import { useGoalsHabitsPreferences } from "@/hooks/use-goals-habits-preferences";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { STORAGE_KEYS } from "@/lib/storage";
import { sanitizeFocusSessions } from "@/lib/focus/storage";
import { formatDateKey } from "@/lib/task-utils";
import { computeHabitAnalytics } from "@/lib/habits/analytics";
import { computeGoalAnalytics } from "@/lib/goals/analytics";
import { computeFocusStats } from "@/lib/focus/stats";
import type { FocusSession } from "@/types/focus";

export function AnalyticsDashboardPanel(){
  const now=useNow();const todayKey=now?formatDateKey(now):"";
  const tasks=useTasks();const goals=useGoals();const habits=useHabits();const entries=useHabitEntries();
  const [ghPrefs]=useGoalsHabitsPreferences();
  const [focusRaw]=useLocalStorage<FocusSession[]>(STORAGE_KEYS.focusSessions,[]);
  if(!todayKey)return null;
  if(tasks.length===0&&goals.length===0&&habits.length===0)return null;
  const weekStart=`${todayKey.slice(0,8)}01`;
  const doneThisWeek=tasks.filter(t=>t.status==="completed"&&(t.completedAt?.slice(0,10)??t.date)>=weekStart).length;
  const ga=computeGoalAnalytics(goals,tasks,[],todayKey);
  const ha=computeHabitAnalytics(habits,entries,todayKey,ghPrefs);
  const focus=computeFocusStats(sanitizeFocusSessions(focusRaw),now??new Date());
  return <Card><CardHeader className="flex-row flex-wrap items-start justify-between gap-3"><div><CardTitle className="flex items-center gap-2"><BarChart3 className="size-5 text-sky" aria-hidden/> At a glance</CardTitle><CardDescription>This month&apos;s tasks, habits, goals and focus — in detail on Analytics.</CardDescription></div>
  <Link href="/analytics"><Button variant="secondary" size="sm">Open Analytics</Button></Link></CardHeader>
  <CardContent><div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
    <div><p className="text-foreground-muted">Tasks completed (month)</p><p className="font-display text-xl font-semibold">{doneThisWeek}</p></div>
    <div><p className="text-foreground-muted">Habit consistency today</p><p className="font-display text-xl font-semibold">{ha.todayCompletionPercent}%</p></div>
    <div><p className="text-foreground-muted">Focus today</p><p className="font-display text-xl font-semibold flex items-center gap-1">{focus.todayMinutes}m {focus.todayMinutes>0?<Flame className="size-4 text-clay" aria-hidden/>:null}</p></div>
    <div><p className="text-foreground-muted">Goals completed</p><p className="font-display text-xl font-semibold">{ga.completedGoals}<span className="text-sm text-foreground-muted">/{ga.totalGoals}</span></p></div>
  </div>
  {ga.overdueGoals>0?<p className="mt-2 text-sm"><Badge tone="danger">{ga.overdueGoals} overdue goal{ga.overdueGoals===1?"":"s"}</Badge></p>:null}
  </CardContent></Card>;
}
