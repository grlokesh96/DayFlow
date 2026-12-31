"use client";
import Link from "next/link";
import { Activity, BedDouble, Droplets, HeartPulse, Plus, Ruler, Target, UtensilsCrossed } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useNow } from "@/hooks/use-now";
import { useHealthPreferences } from "@/hooks/use-health-preferences";
import { useGoals } from "@/lib/goals/store";
import { useHabits, useHabitEntries } from "@/lib/habits/store";
import { useCalendarEvents } from "@/lib/calendar/events-store";
import { computeGoalProgress } from "@/lib/goals/progress";
import { useTasks } from "@/hooks/use-tasks";
import { formatDateKey, formatDurationMinutes } from "@/lib/task-utils";
import { formatSleepMinutes, formatWater, newHealthId } from "@/lib/health/config";
import { dailySummary, sleepDurationMinutes } from "@/lib/health/analytics";
import { healthWaterStore, useHealthActivities, useMealRecords, useSleepRecords, useWaterEntries } from "@/lib/health/store";
import { useBodyMeasurements } from "@/lib/health/store";
import { syncHabitForWater } from "@/lib/health/store";

export function HealthDashboardPanel(){
  const now=useNow(); const todayKey=now?formatDateKey(now):"";
  const activities=useHealthActivities(); const water=useWaterEntries(); const sleep=useSleepRecords(); const meals=useMealRecords(); const measurements=useBodyMeasurements();
  const [prefs]=useHealthPreferences();
  const goals=useGoals(); const tasks=useTasks(); const habits=useHabits(); const entries=useHabitEntries(); const events=useCalendarEvents();
  if(!todayKey) return null;
  const summary=dailySummary(todayKey,activities,water,sleep,meals,measurements,prefs);
  const healthGoals=goals.filter(g=>["health","fitness"].includes(g.category)&&(g.status==="in-progress"||g.status==="not-started"));
  const todayHabits=habits.filter(h=>h.status==="active"&&(activities.some(a=>a.habitId===h.id)||["health","fitness"].includes(h.category)));
  const upcoming=[...events.filter(e=>e.category==="health"&&e.startDate>=todayKey).sort((a,b)=>a.startDate.localeCompare(b.startDate)||a.startTime.localeCompare(b.startTime)).slice(0,3).map(e=>({label:e.title,date:e.startDate,time:e.startTime})),
    ...activities.filter(a=>a.date>todayKey).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,2).map(a=>({label:a.name,date:a.date,time:a.startTime}))].slice(0,3);
  const lastSleep=[...sleep].sort((a,b)=>b.date.localeCompare(a.date))[0];
  const quick=()=>{const w={id:newHealthId("water"),date:todayKey,time:new Date().toTimeString().slice(0,5),amountMl:250,note:"",habitId:prefs.waterHabitId,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}; healthWaterStore.addItem(w); setTimeout(()=>syncHabitForWater(prefs.waterHabitId,todayKey),0);};
  return <Card><CardHeader className="flex-row flex-wrap items-start justify-between gap-3"><div><CardTitle className="flex items-center gap-2"><HeartPulse className="size-5 text-rose" aria-hidden/> Health & Wellness</CardTitle><CardDescription>Today&apos;s exercise, water, sleep and linked goals — from your Health records.</CardDescription></div>
    <Link href={`/health?date=${todayKey}`}><Button variant="secondary" size="sm">Open Health</Button></Link></CardHeader>
  <CardContent className="flex flex-col gap-4">
    <div className="grid gap-4 sm:grid-cols-3">
      <div className="text-sm"><p className="flex items-center gap-1.5 font-medium"><Activity className="size-4 text-accent" aria-hidden/> Exercise today</p><p className="mt-1 font-display text-xl">{formatDurationMinutes(summary.exerciseMinutes)}</p><p className="text-foreground-muted">{summary.activityCount} {summary.activityCount===1?"activity":"activities"}</p></div>
      <div className="text-sm"><p className="flex items-center gap-1.5 font-medium"><BedDouble className="size-4 text-lilac" aria-hidden/> Sleep</p>{lastSleep?<><p className="mt-1 font-display text-xl">{formatSleepMinutes(sleepDurationMinutes(lastSleep))}</p><p className="text-foreground-muted">{lastSleep.date} · {lastSleep.bedTime}–{lastSleep.wakeTime}</p></>:<p className="text-foreground-muted mt-2">No sleep logged yet.</p>}</div>
      <div><Progress value={summary.waterPercent} label={`Water ${formatWater(summary.waterMl,prefs.waterUnit)} / ${formatWater(prefs.waterTargetMl,prefs.waterUnit)}`} tone="sky" showValue /></div>
    </div>
    <div className="grid gap-4 sm:grid-cols-3 text-sm">
      <div><p className="font-medium mb-1.5">Today&apos;s wellness habits</p>{todayHabits.length===0?<p className="text-foreground-muted">Link a habit from an activity, meal or sleep record in Health.</p>:<ul className="flex flex-col gap-1">{todayHabits.slice(0,4).map(h=>{const done=entries.some(e=>e.habitId===h.id&&e.date===todayKey&&e.completed);return <li key={h.id} className="flex justify-between gap-2"><span>{h.name}</span><Badge tone={done?"accent":"neutral"}>{done?"Done":"Pending"}</Badge></li>;})}</ul>}</div>
      <div><p className="font-medium mb-1.5">Upcoming health activities</p>{upcoming.length===0?<p className="text-foreground-muted">Nothing scheduled.</p>:<ul className="flex flex-col gap-1">{upcoming.map((u,i)=><li key={i}>{u.label} · {u.date} {u.time}</li>)}</ul>}</div>
      <div><p className="font-medium mb-1.5 flex items-center gap-1"><Target className="size-4" aria-hidden/> Health goal progress</p>{healthGoals.length===0?<p className="text-foreground-muted">No active health goals.</p>:healthGoals.slice(0,3).map(g=><div key={g.id} className="mb-2"><Progress value={computeGoalProgress(g,tasks).progress} label={g.title} tone="rose" showValue /></div>)}</div>
    </div>
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" size="sm" onClick={quick}><Droplets aria-hidden/> Log Water</Button>
      <Link href={`/health?date=${todayKey}&tab=activity`}><Button variant="secondary" size="sm"><Plus aria-hidden/> Add Activity</Button></Link>
      <Link href={`/health?date=${todayKey}&tab=sleep`}><Button variant="secondary" size="sm"><BedDouble aria-hidden/> Log Sleep</Button></Link>
      <Link href={`/health?date=${todayKey}&tab=meals`}><Button variant="secondary" size="sm"><UtensilsCrossed aria-hidden/> Add Meal</Button></Link>
      <Link href={`/health?date=${todayKey}&tab=body`}><Button variant="secondary" size="sm"><Ruler aria-hidden/> Record Measurement</Button></Link>
    </div>
  </CardContent></Card>;
}
