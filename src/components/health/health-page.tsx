"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, Apple, BedDouble, ChevronLeft, ChevronRight, Droplets, Footprints, HeartPulse, Moon, NotebookPen, Pencil, Plus, Ruler, Search, Target, Trash2, UtensilsCrossed, TrendingUp, Bell, ShieldCheck, Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Field } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { SectionHeader } from "@/components/ui/section-header";
import { SuccessToast } from "@/components/ui/toast";
import { useNow } from "@/hooks/use-now";
import { useHealthPreferences } from "@/hooks/use-health-preferences";
import { useNotificationPreferences } from "@/hooks/use-notification-preferences";
import { useGoals, saveGoal } from "@/lib/goals/store";
import { useHabits, useHabitEntries, saveHabit } from "@/lib/habits/store";
import { computeGoalProgress } from "@/lib/goals/progress";
import { newGoalId, newHabitId } from "@/config/goals";
import { useTasks } from "@/hooks/use-tasks";
import { addDaysToKey, formatDateKey, formatDateKeyLong, formatDurationMinutes, isValidDateKey } from "@/lib/task-utils";
import { ACTIVITY_LABELS, SLEEP_QUALITY_LABELS, WATER_QUICK_AMOUNTS, displayToMl, formatSleepMinutes, formatWater, newHealthId, mlToDisplay } from "@/lib/health/config";
import { dailySummary, rangeAnalytics, sleepDurationMinutes, lastNDays, measurementTrend } from "@/lib/health/analytics";
import { upcomingHealthReminders } from "@/lib/health/reminders";
import { healthActivitiesStore, healthJournalStore, healthMealsStore, healthMeasurementsStore, healthSleepStore, healthWaterStore, useBodyMeasurements, useHealthActivities, useMealRecords, useSleepRecords, useWaterEntries, useWellnessJournal, syncActivityCalendar, syncHabitForActivity, syncHabitForMeal, syncHabitForSleep, syncHabitForWater, removeActivityWithCalendar, clearAllHealthData, readHealthExport } from "@/lib/health/store";
import type { BodyMeasurement, HealthActivity, MealRecord, SleepRecord, WaterEntry, WellnessJournalEntry } from "@/types/health";
import { ActivityForm, JournalForm, MealForm, MeasurementForm, SleepForm, WaterForm } from "./health-forms";

type Tab="overview"|"activity"|"water"|"sleep"|"meals"|"body"|"journal"|"analytics"|"reminders";
type FormState={kind:"activity"|"water"|"sleep"|"meal"|"measurement"|"journal"; editing:HealthActivity|WaterEntry|SleepRecord|MealRecord|BodyMeasurement|WellnessJournalEntry|null}|null;

function Stat({label,value,sub}:{label:string;value:string;sub?:string}){
  return <div className="rounded-lg border border-border bg-surface-muted/40 px-3.5 py-3"><p className="text-[11px] font-medium tracking-wide text-foreground-muted uppercase">{label}</p><p className="mt-1 font-display text-xl font-semibold">{value}</p>{sub?<p className="mt-0.5 text-xs text-foreground-muted">{sub}</p>:null}</div>;
}
function BarChart({title,data,unit}:{title:string;data:{label:string;value:number}[];unit:string}){
  const max=Math.max(...data.map(d=>d.value),1);
  return <div><p className="mb-2 text-sm font-semibold">{title}</p>
    {data.every(d=>d.value===0)?<p className="text-sm text-foreground-muted">No recorded data in this range yet.</p>:
    <svg viewBox={`0 0 ${Math.max(320,data.length*36)} 150`} className="w-full" role="img" aria-label={title}>
      {data.map((d,i)=>{const h=Math.max(2,(d.value/max)*95);const x=8+i*36;return <g key={i}><rect x={x} y={115-h} width={24} height={h} rx={5} fill="var(--accent)" /><text x={x+12} y={132} textAnchor="middle" fontSize="9" fill="var(--foreground-muted)">{d.label}</text><title>{`${d.label}: ${d.value} ${unit}`}</title></g>;})}
    </svg>}</div>;
}

export function HealthPage(){
  const now=useNow(); const todayKey=now?formatDateKey(now):"";
  const [selected,setSelected]=useState<string>("");
  const [tab,setTab]=useState<Tab>("overview");
  const [form,setForm]=useState<FormState>(null);
  const [toast,setToast]=useState<string|null>(null);
  const [confirmDelete,setConfirmDelete]=useState<(()=>void)|null>(null);
  const [confirmDeleteLabel,setConfirmDeleteLabel]=useState("");
  const [activityFilter,setActivityFilter]=useState("all");
  const [journalQuery,setJournalQuery]=useState("");
  const [journalDate,setJournalDate]=useState("");
  const [rangeDays,setRangeDays]=useState(7);
  const [goalTitle,setGoalTitle]=useState("");
  const [customReminderLabel,setCustomReminderLabel]=useState("");
  const [customReminderTime,setCustomReminderTime]=useState("09:00");

  const activities=useHealthActivities(); const water=useWaterEntries(); const sleep=useSleepRecords(); const meals=useMealRecords(); const measurements=useBodyMeasurements(); const journal=useWellnessJournal();
  const goals=useGoals(); const habits=useHabits(); const habitEntries=useHabitEntries(); const tasks=useTasks();
  const [prefs,setPrefs]=useHealthPreferences();
  const [notifPrefs]=useNotificationPreferences();

  useEffect(()=>{ if(!todayKey||selected) return; const timer=window.setTimeout(()=>{ const p=new URLSearchParams(window.location.search); const d=p.get("date"); setSelected(d&&isValidDateKey(d)?d:todayKey); const t=p.get("tab"); if(t&&["overview","activity","water","sleep","meals","body","journal","analytics","reminders"].includes(t)) setTab(t as Tab); },0); return ()=>window.clearTimeout(timer); },[todayKey,selected]);

  const date=selected||todayKey;
  const summary=useMemo(()=>date?dailySummary(date,activities,water,sleep,meals,measurements,prefs):null,[date,activities,water,sleep,meals,measurements,prefs]);
  const range=useMemo(()=>{ if(!date)return null; const r=lastNDays(date,rangeDays); return rangeAnalytics(r.start,r.end,activities,water,sleep,meals); },[date,rangeDays,activities,water,sleep,meals]);
  const week=useMemo(()=>{ if(!date)return null; const r=lastNDays(date,7); return rangeAnalytics(r.start,r.end,activities,water,sleep,meals); },[date,activities,water,sleep,meals]);

  const healthGoals=useMemo(()=>goals.filter(g=>["health","fitness"].includes(g.category)||activities.some(a=>a.goalId===g.id)||meals.some(m=>m.goalId===g.id)||sleep.some(s=>s.goalId===g.id)),[goals,activities,meals,sleep]);
  const activeHealthGoals=healthGoals.filter(g=>g.status==="not-started"||g.status==="in-progress");
  const upcomingReminders=useMemo(()=>{ if(!todayKey) return []; return upcomingHealthReminders(prefs,notifPrefs,now??new Date(),todayKey,5); },[prefs,notifPrefs,now,todayKey]);

  if(!date||!summary||!range||!week) return <p className="text-sm text-foreground-muted">Loading your health records…</p>;

  const askDelete=(label:string,fn:()=>void)=>{setConfirmDeleteLabel(label);setConfirmDelete(()=>fn);};
  const quickWater=(ml:number)=>{ const w:WaterEntry={id:newHealthId("water"),date,time:new Date().toTimeString().slice(0,5),amountMl:ml,note:"",habitId:prefs.waterHabitId,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}; healthWaterStore.addItem(w); /* sync after add */ setTimeout(()=>syncHabitForWater(prefs.waterHabitId,date),0); setToast(`Added ${ml} ml water`); };
  const saveActivity=(a:HealthActivity,addCal:boolean)=>{ const exists=healthActivitiesStore.getItems().some(x=>x.id===a.id); if(exists)healthActivitiesStore.updateItem(a.id,a); else healthActivitiesStore.addItem(a); syncActivityCalendar(a,addCal); setTimeout(()=>syncHabitForActivity(a),0); setForm(null); setToast("Activity saved"); };
  const createHealthGoal=()=>{ if(!goalTitle.trim())return; const s=new Date().toISOString(); saveGoal({id:newGoalId(),title:goalTitle.trim(),description:"Health & wellness goal tracked from the Health module.",category:"health",type:"weekly",priority:"medium",startDate:date,targetDate:null,progress:0,progressMode:"manual",status:"in-progress",notes:"",color:"rose",milestones:[],reminders:[],createdAt:s,updatedAt:s,completedAt:null}); setGoalTitle(""); setToast("Health goal created in Goals"); };
  const createPresetHabit=(name:string,icon:string,unit:string,target:number,type:BodyMeasurement["id"] extends never?never:"boolean"|"numeric"|"duration"|"count")=>{
    if(habits.some(h=>h.name.toLowerCase()===name.toLowerCase())){setToast("That habit already exists");return;}
    const s=new Date().toISOString(); saveHabit({id:newHabitId(),name,description:"Created from Health & Wellness",category:"health",icon,color:"rose",trackingType:type,targetValue:target,unit,frequency:{kind:"daily",weekdays:[],weeklyTarget:1,monthDays:[],monthlyTarget:1},preferredTime:null,startDate:date,endDate:null,reminders:[],goalId:null,schedule:null,status:"active",createdAt:s,updatedAt:s}); setToast(`Habit “${name}” created`); };
  const exportHealth=()=>{ const blob=new Blob([JSON.stringify(readHealthExport(),null,2)],{type:"application/json"}); const url=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download="dayflow-health-backup.json"; a.click(); URL.revokeObjectURL(url); setToast("Health backup downloaded"); };
  const fmtMeas=(m:BodyMeasurement)=>{
    const parts:string[]=[];
    if(m.weightKg!==null) parts.push(`${prefs.weightUnit==="lb"?Math.round(m.weightKg*2.20462*10)/10:m.weightKg} ${prefs.weightUnit}`);
    if(m.heightCm!==null) parts.push(`${prefs.lengthUnit==="in"?Math.round(m.heightCm/2.54*10)/10:m.heightCm} ${prefs.lengthUnit}`);
    if(m.waistCm!==null) parts.push(`Waist ${prefs.lengthUnit==="in"?Math.round(m.waistCm/2.54*10)/10:m.waistCm} ${prefs.lengthUnit}`);
    if(m.chestCm!==null) parts.push(`Chest ${prefs.lengthUnit==="in"?Math.round(m.chestCm/2.54*10)/10:m.chestCm} ${prefs.lengthUnit}`);
    if(m.bodyFatPercent!==null) parts.push(`Body fat ${m.bodyFatPercent}% (you entered)`);
    return parts.join(" · ");
  };
  const filteredJournal=journal.filter(j=>(!journalDate||j.date===journalDate)&&(!journalQuery||`${j.reflection} ${j.observations}`.toLowerCase().includes(journalQuery.toLowerCase()))).sort((a,b)=>b.date.localeCompare(a.date));
  const weightTrend=measurementTrend(measurements,"weightKg");

  const tabs:{id:Tab;label:string}[]=[{id:"overview",label:"Overview"},{id:"activity",label:"Activity"},{id:"water",label:"Water"},{id:"sleep",label:"Sleep"},{id:"meals",label:"Meals"},{id:"body",label:"Body"},{id:"journal",label:"Journal"},{id:"analytics",label:"Analytics"},{id:"reminders",label:"Reminders & Goals"}];

  return <div className="flex flex-col gap-6">
    <SectionHeader title="Health & Wellness" description="Your personal wellness journal — stored only on this device, calculated from what you record. Not a medical tool." action={
      <div className="flex flex-wrap items-center gap-1">
        <Button variant="secondary" size="icon" onClick={()=>setSelected(addDaysToKey(date,-1))} aria-label="Previous day"><ChevronLeft aria-hidden/></Button>
        <Button variant="secondary" size="sm" onClick={()=>setSelected(todayKey)} disabled={date===todayKey}>Today</Button>
        <Button variant="secondary" size="icon" onClick={()=>setSelected(addDaysToKey(date,1))} aria-label="Next day"><ChevronRight aria-hidden/></Button>
        <Input type="date" aria-label="Choose health date" value={date} onChange={e=>{if(isValidDateKey(e.target.value))setSelected(e.target.value);}} className="w-40" />
      </div>} />
    <p className="text-sm text-foreground-muted">{formatDateKeyLong(date)} · All figures below come from your own records.</p>

    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
      <Stat label="Water" value={formatWater(summary.waterMl,prefs.waterUnit)} sub={`${summary.waterPercent}% of your ${formatWater(prefs.waterTargetMl,prefs.waterUnit)} target`} />
      <Stat label="Exercise" value={formatDurationMinutes(summary.exerciseMinutes)} sub={`${summary.activityCount} ${summary.activityCount===1?"activity":"activities"}`} />
      <Stat label="Steps (entered)" value={summary.steps===null?"—":String(summary.steps)} sub="Manually entered" />
      <Stat label="Sleep" value={formatSleepMinutes(summary.sleepMinutes)} sub={summary.sleepRecord?`${SLEEP_QUALITY_LABELS[summary.sleepRecord.quality]} · ${summary.sleepRecord.bedTime}–${summary.sleepRecord.wakeTime}`:"No sleep logged"} />
      <Stat label="Meals logged" value={String(summary.meals.length)} />
      <Stat label="Health goals" value={String(activeHealthGoals.length)} sub="Active" />
      <Stat label="Wellness progress" value={`${summary.wellnessProgress}%`} sub="Water · Activity · Sleep · Meals" />
    </div>

    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Health sections">
      {tabs.map(t=><button key={t.id} type="button" role="tab" aria-selected={tab===t.id} onClick={()=>setTab(t.id)} className={`h-9 rounded-full px-4 text-sm font-medium ${tab===t.id?"bg-accent text-accent-foreground shadow-paper":"border border-border bg-surface text-foreground-muted hover:text-foreground"}`}>{t.label}</button>)}
    </div>

    {/* Quick actions */}
    <div className="flex flex-wrap gap-2">
      <Button variant="primary" size="sm" onClick={()=>setForm({kind:"water",editing:null})}><Droplets aria-hidden/> Log Water</Button>
      <Button variant="secondary" size="sm" onClick={()=>setForm({kind:"activity",editing:null})}><Activity aria-hidden/> Add Activity</Button>
      <Button variant="secondary" size="sm" onClick={()=>setForm({kind:"sleep",editing:null})}><BedDouble aria-hidden/> Log Sleep</Button>
      <Button variant="secondary" size="sm" onClick={()=>setForm({kind:"meal",editing:null})}><UtensilsCrossed aria-hidden/> Add Meal</Button>
      <Button variant="secondary" size="sm" onClick={()=>setForm({kind:"measurement",editing:null})}><Ruler aria-hidden/> Record Measurement</Button>
      <Button variant="secondary" size="sm" onClick={()=>setForm({kind:"journal",editing:null})}><NotebookPen aria-hidden/> Journal</Button>
    </div>

    {tab==="overview" && <>
      {activities.length===0&&water.length===0&&sleep.length===0&&meals.length===0?
        <EmptyState icon={HeartPulse} title="No health information yet" description="Log water, an activity, sleep or a meal above and your daily summary will be calculated from those records. Nothing is estimated for you." />:null}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Today&apos;s health summary</CardTitle><CardDescription>Daily wellness progress from your own targets and records.</CardDescription></CardHeader><CardContent className="flex flex-col gap-3">
          <Progress value={summary.waterPercent} label={`Water — ${formatWater(summary.waterMl,prefs.waterUnit)} of ${formatWater(prefs.waterTargetMl,prefs.waterUnit)} (remaining ${formatWater(Math.max(0,prefs.waterTargetMl-summary.waterMl),prefs.waterUnit)})`} tone="sky" showValue />
          <Progress value={prefs.activityTargetMinutes?Math.min(100,summary.exerciseMinutes/prefs.activityTargetMinutes*100):0} label={`Exercise — ${formatDurationMinutes(summary.exerciseMinutes)} of your ${prefs.activityTargetMinutes} min target`} tone="accent" showValue />
          <ul className="text-sm">{summary.wellnessBreakdown.map(b=><li key={b.label} className="flex justify-between py-1"><span>{b.label}</span><Badge tone={b.done?"accent":"neutral"}>{b.done?"Done":"Not yet"}</Badge></li>)}</ul>
          <div className="flex flex-wrap gap-1.5">{WATER_QUICK_AMOUNTS.map(ml=><Button key={ml} variant="secondary" size="sm" onClick={()=>quickWater(ml)}>+ {ml} ml</Button>)}</div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Sleep summary</CardTitle></CardHeader><CardContent>
          {summary.sleepRecord?<div className="text-sm flex flex-col gap-1"><p><strong>{formatSleepMinutes(summary.sleepMinutes)}</strong> recorded ({SLEEP_QUALITY_LABELS[summary.sleepRecord.quality]})</p><p className="text-foreground-muted">Bedtime {summary.sleepRecord.bedTime} · Wake {summary.sleepRecord.wakeTime} · Sleep date {summary.sleepRecord.date} (your entry, not a clinical score)</p></div>:<p className="text-sm text-foreground-muted">No sleep record for this day yet.</p>}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Nutrition overview</CardTitle><CardDescription>Nutrition figures are your entered estimates.</CardDescription></CardHeader><CardContent>
          {summary.meals.length===0?<p className="text-sm text-foreground-muted">No meals logged this day.</p>:<ul className="flex flex-col gap-2 text-sm">{summary.meals.map(m=><li key={m.id} className="flex justify-between"><span>{m.name} <span className="text-foreground-muted">({m.time})</span></span><Badge tone="butter">{m.category}</Badge></li>)}</ul>}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Weekly progress</CardTitle><CardDescription>Last 7 days ending on the selected date.</CardDescription></CardHeader><CardContent className="flex flex-col gap-2">
          <p className="text-sm">Exercise: <strong>{formatDurationMinutes(week.totalExerciseMinutes)}</strong> across {week.daysWithActivity} days · Water logged {week.daysWithWater}/7 days · Average sleep {formatSleepMinutes(week.averageSleepMinutes)} · Meals on {week.daysWithMeals} days</p>
          <BarChart title="Exercise minutes per day" data={week.daily.map(d=>({label:d.date.slice(5),value:d.exerciseMinutes}))} unit="min" />
        </CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Recent health records</CardTitle></CardHeader><CardContent><ul className="flex flex-col gap-2 text-sm">
        {[...activities].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5).map(a=><li key={a.id} className="flex justify-between gap-2"><span>{a.name} — {formatDateKeyLong(a.date)}</span><Badge tone="accent">{ACTIVITY_LABELS[a.category]} · {a.durationMinutes}m</Badge></li>)}
        {[...water].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3).map(w=><li key={w.id} className="flex justify-between"><span>Water — {formatDateKeyLong(w.date)} {w.time}</span><Badge tone="sky">{w.amountMl} ml</Badge></li>)}
        {[...sleep].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3).map(s=><li key={s.id} className="flex justify-between"><span>Sleep — {formatDateKeyLong(s.date)}</span><Badge tone="lilac">{formatSleepMinutes(sleepDurationMinutes(s))} · {SLEEP_QUALITY_LABELS[s.quality]}</Badge></li>)}
        {activities.length===0&&water.length===0&&sleep.length===0?<li className="text-foreground-muted">No records yet.</li>:null}
      </ul></CardContent></Card>
      <Card><CardHeader><CardTitle>Health goals</CardTitle><CardDescription>Reuses your existing Goals — linked activity is shown here.</CardDescription></CardHeader><CardContent className="flex flex-col gap-3">
        {activeHealthGoals.length===0?<p className="text-sm text-foreground-muted">No active health goals. Create one below or in <Link href="/goals" className="underline">Goals</Link> with the Health/Fitness category.</p>:
        activeHealthGoals.slice(0,5).map(g=>{const linked=activities.filter(a=>a.goalId===g.id);return <div key={g.id}><div className="flex justify-between text-sm"><Link href="/goals" className="font-medium underline-offset-2 hover:underline">{g.title}</Link><span className="text-foreground-muted">{computeGoalProgress(g,tasks).progress}%{linked.length?` · ${linked.length} linked ${linked.length===1?"activity":"activities"}`:""}</span></div><Progress value={computeGoalProgress(g,tasks).progress} label={g.title} tone="rose" /></div>;})}
      </CardContent></Card>
    </>}

    {tab==="activity" && <Card><CardHeader className="flex-row flex-wrap items-start justify-between gap-3"><div><CardTitle>Exercise & activity</CardTitle><CardDescription>Manually recorded activities. Calories/steps only if you enter them.</CardDescription></div>
      <Select aria-label="Filter by category" value={activityFilter} onChange={e=>setActivityFilter(e.target.value)} className="w-52"><option value="all">All categories</option>{Object.entries(ACTIVITY_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</Select></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-sm">This day: <strong>{formatDurationMinutes(summary.exerciseMinutes)}</strong> · Last 7 days: <strong>{formatDurationMinutes(week.totalExerciseMinutes)}</strong> ({week.activityCount} activities)</p>
        {activities.filter(a=>activityFilter==="all"||a.category===activityFilter).sort((a,b)=>b.date.localeCompare(a.date)||b.startTime.localeCompare(a.startTime)).map(a=><div key={a.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2.5">
          <div className="min-w-0 flex-1"><p className="text-sm font-medium">{a.name} <Badge tone="accent">{ACTIVITY_LABELS[a.category]}</Badge>{a.calendarEventId?<Badge tone="sky">On calendar</Badge>:null}</p>
          <p className="text-xs text-foreground-muted">{formatDateKeyLong(a.date)} · {a.startTime} · {a.durationMinutes}m · {a.intensity}{a.distance!==null?` · ${a.distance} ${a.distanceUnit}`:""}{a.calories!==null?` · ${a.calories} kcal (you entered)`:""}{a.steps!==null?` · ${a.steps} steps (you entered)`:""}{a.notes?` · ${a.notes}`:""}</p></div>
          <Button variant="ghost" size="icon" onClick={()=>setForm({kind:"activity",editing:a})} aria-label={`Edit ${a.name}`}><Pencil aria-hidden/></Button>
          <Button variant="ghost" size="icon" onClick={()=>askDelete("activity",()=>removeActivityWithCalendar(a.id))} aria-label={`Delete ${a.name}`}><Trash2 aria-hidden/></Button></div>)}
        {activities.length===0?<EmptyState icon={Footprints} title="No activities yet" description="Add a walk, workout or yoga session to start your activity history." />:null}
      </CardContent></Card>}

    {tab==="water" && <Card><CardHeader><CardTitle>Water intake</CardTitle><CardDescription>Your own target — not a generic medical recommendation. Stored in millilitres.</CardDescription></CardHeader><CardContent className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={`Daily target (${prefs.waterUnit})`} htmlFor="wt"><Input id="wt" type="number" min={0} value={mlToDisplay(prefs.waterTargetMl,prefs.waterUnit)} onChange={e=>setPrefs(p=>({...p,waterTargetMl:displayToMl(Number(e.target.value)||0,p.waterUnit)}))} /></Field>
        <Field label="Display unit" htmlFor="wu"><Select id="wu" value={prefs.waterUnit} onChange={e=>setPrefs(p=>({...p,waterUnit:e.target.value as typeof prefs.waterUnit}))}><option value="ml">Millilitres (ml)</option><option value="oz">Fluid ounces (oz)</option><option value="liters">Liters (L)</option></Select></Field>
        <Field label="Activity target (minutes/day)" htmlFor="at"><Input id="at" type="number" min={0} value={prefs.activityTargetMinutes} onChange={e=>setPrefs(p=>({...p,activityTargetMinutes:Number(e.target.value)||0}))} /></Field>
      </div>
      <Progress value={summary.waterPercent} label={`${formatWater(summary.waterMl,prefs.waterUnit)} today · remaining ${formatWater(Math.max(0,prefs.waterTargetMl-summary.waterMl),prefs.waterUnit)}`} tone="sky" showValue />
      <div className="flex flex-wrap gap-2">{WATER_QUICK_AMOUNTS.map(ml=><Button key={ml} variant="secondary" size="sm" onClick={()=>quickWater(ml)}>+ {ml} ml</Button>)}<Button variant="primary" size="sm" onClick={()=>quickWater(250)}>Quick +250 ml</Button></div>
      <Field label="Water habit linked to quick-add" htmlFor="wh"><Select id="wh" value={prefs.waterHabitId??""} onChange={e=>setPrefs(p=>({...p,waterHabitId:e.target.value||null}))}><option value="">None</option>{habits.filter(h=>h.status==="active").map(h=><option key={h.id} value={h.id}>{h.name}</option>)}</Select></Field>
      <div><p className="text-sm font-semibold mb-2">History (weekly / monthly totals)</p>
      <p className="text-sm text-foreground-muted mb-2">Last 7 days: {formatWater(week.totalWaterMl,prefs.waterUnit)} across {week.daysWithWater} days · Last 30 days: {formatWater(rangeAnalytics(lastNDays(date,30).start,date,activities,water,sleep,meals).totalWaterMl,prefs.waterUnit)}</p>
      {water.filter(w=>w.date===date).map(w=><div key={w.id} className="flex items-center gap-2 py-1 text-sm"><span className="flex-1">{w.time} — {w.amountMl} ml{w.note?` · ${w.note}`:""}</span><Button variant="ghost" size="icon" onClick={()=>setForm({kind:"water",editing:w})} aria-label="Edit water entry"><Pencil aria-hidden/></Button><Button variant="ghost" size="icon" onClick={()=>askDelete("water entry",()=>healthWaterStore.removeItem(w.id))} aria-label="Delete water entry"><Trash2 aria-hidden/></Button></div>)}
      {water.filter(w=>w.date===date).length===0?<p className="text-sm text-foreground-muted">No water logged this day.</p>:null}
      </div></CardContent></Card>}

    {tab==="sleep" && <Card><CardHeader><CardTitle>Sleep tracking</CardTitle><CardDescription>Manual entries only. Durations handle bedtimes before midnight.</CardDescription></CardHeader><CardContent className="flex flex-col gap-4">
      <p className="text-sm">Average recorded sleep (last 7 days): <strong>{formatSleepMinutes(week.averageSleepMinutes)}</strong> · Sessions: {week.sleepSessionCount}</p>
      <div className="grid gap-3 sm:grid-cols-2"><Field label="Sleep target (minutes, for your reference)" htmlFor="st"><Input id="st" type="number" min={0} value={prefs.sleepTargetMinutes} onChange={e=>setPrefs(p=>({...p,sleepTargetMinutes:Number(e.target.value)||0}))} /></Field></div>
      <BarChart title="Sleep trend (7 days)" data={week.daily.map(d=>({label:d.date.slice(5),value:d.sleepMinutes??0}))} unit="min" />
      {sleep.sort((a,b)=>b.date.localeCompare(a.date)).map(s=>{const mins=sleepDurationMinutes(s);return <div key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm"><span className="flex-1"><Moon className="inline size-4 mr-1" aria-hidden/><strong>{s.date}</strong> · {s.bedTime} → {s.wakeTime} · <strong>{formatSleepMinutes(mins)}</strong> · {SLEEP_QUALITY_LABELS[s.quality]}{s.notes?` · ${s.notes}`:""}</span><Button variant="ghost" size="icon" onClick={()=>setForm({kind:"sleep",editing:s})} aria-label="Edit sleep"><Pencil aria-hidden/></Button><Button variant="ghost" size="icon" onClick={()=>askDelete("sleep record",()=>healthSleepStore.removeItem(s.id))} aria-label="Delete sleep"><Trash2 aria-hidden/></Button></div>;})}
      {sleep.length===0?<EmptyState icon={BedDouble} title="No sleep records" description="Log bedtime and wake-up time — cross-midnight sessions are calculated correctly." />:null}
    </CardContent></Card>}

    {tab==="meals" && <Card><CardHeader><CardTitle>Nutrition & meals</CardTitle><CardDescription>Manual journal only — no external lookups, nothing invented.</CardDescription></CardHeader><CardContent className="flex flex-col gap-3">
      <p className="text-sm">Today: {summary.meals.length} meals · Last 7 days: {week.mealCount} meals on {week.daysWithMeals}/7 days</p>
      {meals.sort((a,b)=>b.date.localeCompare(a.date)||b.time.localeCompare(a.time)).map(m=><div key={m.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm"><div className="min-w-0 flex-1"><p className="font-medium"><Apple className="inline size-4 mr-1" aria-hidden/>{m.name} <Badge tone="butter">{m.category}</Badge></p><p className="text-xs text-foreground-muted">{m.date} {m.time}{m.foods?` · ${m.foods}`:""}{m.quantity?` · ${m.quantity}`:""}{m.calories!==null?` · ${m.calories} kcal (you entered)`:""}{m.proteinG!==null?` · Protein ${m.proteinG}g`:""}{m.carbsG!==null?` · Carbs ${m.carbsG}g`:""}{m.fatG!==null?` · Fat ${m.fatG}g`:""}</p></div><Button variant="ghost" size="icon" onClick={()=>setForm({kind:"meal",editing:m})} aria-label="Edit meal"><Pencil aria-hidden/></Button><Button variant="ghost" size="icon" onClick={()=>askDelete("meal",()=>healthMealsStore.removeItem(m.id))} aria-label="Delete meal"><Trash2 aria-hidden/></Button></div>)}
      {meals.length===0?<EmptyState icon={UtensilsCrossed} title="No meals logged" description="Add breakfast, lunch, dinner or snacks with your own notes." />:null}
    </CardContent></Card>}

    {tab==="body" && <Card><CardHeader><CardTitle>Body measurements</CardTitle><CardDescription>Private, local-only records. No health status is inferred from any single measurement.</CardDescription></CardHeader><CardContent className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Weight unit" htmlFor="bu"><Select id="bu" value={prefs.weightUnit} onChange={e=>setPrefs(p=>({...p,weightUnit:e.target.value as typeof prefs.weightUnit}))}><option value="kg">Kilograms (kg)</option><option value="lb">Pounds (lb)</option></Select></Field>
        <Field label="Length unit" htmlFor="lu"><Select id="lu" value={prefs.lengthUnit} onChange={e=>setPrefs(p=>({...p,lengthUnit:e.target.value as typeof prefs.lengthUnit}))}><option value="cm">Centimetres (cm)</option><option value="in">Inches (in)</option></Select></Field>
        <Field label="Distance unit" htmlFor="du"><Select id="du" value={prefs.distanceUnit} onChange={e=>setPrefs(p=>({...p,distanceUnit:e.target.value as typeof prefs.distanceUnit}))}><option value="km">Kilometres</option><option value="mi">Miles</option></Select></Field>
      </div>
      {weightTrend.length>=2?<BarChart title={`Weight trend (${weightTrend.length} entries)`} data={weightTrend.slice(-14).map(t=>({label:t.date.slice(5),value:Math.round(t.value)}))} unit={prefs.weightUnit==="lb"?"kg stored":"kg"} />:null}
      {measurements.sort((a,b)=>b.date.localeCompare(a.date)).map(m=><div key={m.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm"><span className="flex-1"><strong>{m.date}</strong> — {fmtMeas(m)}{m.notes?` · ${m.notes}`:""}</span><Button variant="ghost" size="icon" onClick={()=>setForm({kind:"measurement",editing:m})} aria-label="Edit measurement"><Pencil aria-hidden/></Button><Button variant="ghost" size="icon" onClick={()=>askDelete("measurement",()=>healthMeasurementsStore.removeItem(m.id))} aria-label="Delete measurement"><Trash2 aria-hidden/></Button></div>)}
      {measurements.length===0?<EmptyState icon={Ruler} title="No measurements yet" description="Record weight, height, waist, chest or body fat whenever you like." />:null}
    </CardContent></Card>}

    {tab==="journal" && <Card><CardHeader><CardTitle>Wellness journal</CardTitle><CardDescription>Personal reflections only.</CardDescription></CardHeader><CardContent className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2"><span className="relative flex-1 min-w-52"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground-muted" aria-hidden/><Input aria-label="Search journal" value={journalQuery} onChange={e=>setJournalQuery(e.target.value)} placeholder="Search entries…" className="pl-9" /></span><Input type="date" aria-label="Filter journal by date" value={journalDate} onChange={e=>setJournalDate(e.target.value)} className="w-44" /></div>
      {filteredJournal.map(j=><div key={j.id} className="rounded-lg border border-border px-3 py-2.5 text-sm"><div className="flex items-center gap-2"><strong>{j.date}</strong>{j.energyLevel!==null?<Badge tone="butter">Energy {j.energyLevel}/5</Badge>:null}{j.mood!==null?<Badge tone="lilac">Mood {j.mood}/5</Badge>:null}<span className="ml-auto"><Button variant="ghost" size="icon" onClick={()=>setForm({kind:"journal",editing:j})} aria-label="Edit journal entry"><Pencil aria-hidden/></Button><Button variant="ghost" size="icon" onClick={()=>askDelete("journal entry",()=>healthJournalStore.removeItem(j.id))} aria-label="Delete journal entry"><Trash2 aria-hidden/></Button></span></div><p className="mt-1">{j.reflection}</p>{j.observations?<p className="text-foreground-muted mt-1">{j.observations}</p>:null}</div>)}
      {filteredJournal.length===0?<EmptyState icon={NotebookPen} title="No journal entries" description="Write a short reflection on energy, mood or observations." />:null}
    </CardContent></Card>}

    {tab==="analytics" && <Card><CardHeader><CardTitle>Health analytics & reports</CardTitle><CardDescription>Calculated locally from your recorded data only.</CardDescription></CardHeader><CardContent className="flex flex-col gap-5">
      <div className="flex items-center gap-2"><Field label="Range" htmlFor="ar"><Select id="ar" value={String(rangeDays)} onChange={e=>setRangeDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option></Select></Field></div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Exercise total" value={formatDurationMinutes(range.totalExerciseMinutes)} sub={`${range.activityCount} activities · ${range.daysWithActivity} days`} />
        <Stat label="Avg sleep" value={formatSleepMinutes(range.averageSleepMinutes)} sub={`${range.sleepSessionCount} sessions`} />
        <Stat label="Water" value={`${range.totalWaterMl} ml`} sub={`Logged ${range.daysWithWater}/${range.days} days`} />
        <Stat label="Meals logged" value={String(range.mealCount)} sub={`${range.daysWithMeals}/${range.days} days`} />
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <BarChart title={`Daily water (ml) — ${rangeDays}d`} data={range.daily.slice(-14).map(d=>({label:d.date.slice(5),value:d.waterMl}))} unit="ml" />
        <BarChart title={`Daily exercise (min) — ${rangeDays}d`} data={range.daily.slice(-14).map(d=>({label:d.date.slice(5),value:d.exerciseMinutes}))} unit="min" />
        <BarChart title={`Daily sleep (min) — ${rangeDays}d`} data={range.daily.slice(-14).map(d=>({label:d.date.slice(5),value:d.sleepMinutes??0}))} unit="min" />
        <BarChart title={`Meals per day — ${rangeDays}d`} data={range.daily.slice(-14).map(d=>({label:d.date.slice(5),value:d.meals}))} unit="meals" />
      </div>
      <div><p className="text-sm font-semibold mb-2 flex items-center gap-2"><TrendingUp className="size-4" aria-hidden/> Body & goal trends</p>
      {weightTrend.length? <p className="text-sm text-foreground-muted">Weight entries: {weightTrend.map(t=>`${t.date}: ${t.value}kg`).join(" · ")}</p>:<p className="text-sm text-foreground-muted">No weight entries yet.</p>}
      <p className="text-sm text-foreground-muted mt-1">Health goals: {activeHealthGoals.length} active · {healthGoals.filter(g=>g.status==="completed").length} completed</p></div>
    </CardContent></Card>}

    {tab==="reminders" && <div className="flex flex-col gap-5">
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Bell className="size-5" aria-hidden/> Health reminders</CardTitle><CardDescription>Uses your existing notification preferences — including quiet hours and sound settings in <Link href="/settings" className="underline">Settings</Link>. Reminders only run while DayFlow is open in a browser (they cannot reliably run when the browser is completely closed).</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-3">
        {prefs.reminders.map(r=><div key={r.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-3 py-2.5">
          <label className="flex items-center gap-2 text-sm font-medium flex-1 min-w-40"><input type="checkbox" checked={r.enabled} onChange={e=>setPrefs(p=>({...p,reminders:p.reminders.map(x=>x.id===r.id?{...x,enabled:e.target.checked}:x)}))} className="size-4 accent-[var(--accent)]" />{r.label} <Badge tone="neutral">{r.kind}</Badge></label>
          <Input type="time" aria-label={`Reminder time for ${r.label}`} value={r.time} onChange={e=>setPrefs(p=>({...p,reminders:p.reminders.map(x=>x.id===r.id?{...x,time:e.target.value}:x)}))} className="w-32" />
          {r.kind==="custom"?<Button variant="ghost" size="icon" onClick={()=>setPrefs(p=>({...p,reminders:p.reminders.filter(x=>x.id!==r.id)}))} aria-label="Delete reminder"><Trash2 aria-hidden/></Button>:null}
        </div>)}
        <div className="flex flex-wrap gap-2 items-end"><Field label="Custom reminder label" htmlFor="cr-l"><Input id="cr-l" value={customReminderLabel} onChange={e=>setCustomReminderLabel(e.target.value)} placeholder="e.g. Evening stretch" /></Field><Field label="Time" htmlFor="cr-t"><Input id="cr-t" type="time" value={customReminderTime} onChange={e=>setCustomReminderTime(e.target.value)} /></Field>
        <Button variant="secondary" size="sm" onClick={()=>{if(!customReminderLabel.trim())return; setPrefs(p=>({...p,reminders:[...p.reminders,{id:newHealthId("health-reminder"),kind:"custom",label:customReminderLabel.trim(),time:customReminderTime,enabled:true}]})); setCustomReminderLabel("");}}>Add reminder</Button></div>
        <p className="text-sm"><strong>Upcoming (next 72h, respecting quiet hours):</strong> {upcomingReminders.length?upcomingReminders.map(m=>`${m.taskTitle} ${m.taskDate} ${m.taskStartTime}`).join(" · "):"None scheduled / reminders disabled in notification preferences."}</p>
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Target className="size-5" aria-hidden/> Health goals & habits</CardTitle><CardDescription>Existing Goals and Habits are reused — activity, sleep and meal forms can link a record to one, updating the same habit entry for that date (no duplicates).</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2 items-end"><Field label="New health goal title" htmlFor="hg"><Input id="hg" value={goalTitle} onChange={e=>setGoalTitle(e.target.value)} placeholder="Exercise consistently" className="w-64" /></Field><Button variant="primary" size="sm" onClick={createHealthGoal}><Plus aria-hidden/> Create health goal</Button><Link href="/goals"><Button variant="secondary" size="sm">Open Goals</Button></Link></div>
        <ul className="flex flex-col gap-2 text-sm">{activeHealthGoals.map(g=><li key={g.id} className="flex justify-between gap-2 flex-wrap"><span>{g.title}</span><span className="text-foreground-muted">{computeGoalProgress(g,tasks).progress}% · {activities.filter(a=>a.goalId===g.id).length} linked activities · {meals.filter(m=>m.goalId===g.id).length} meals</span></li>)}{activeHealthGoals.length===0?<li className="text-foreground-muted">No active health goals yet.</li>:null}</ul>
        <div><p className="text-sm font-semibold mb-2">Wellness habits</p><div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={()=>createPresetHabit("Morning walk","sun","minutes",20,"duration")}>Morning walk</Button>
          <Button variant="secondary" size="sm" onClick={()=>createPresetHabit("Drink water regularly","droplet","ml",prefs.waterTargetMl,"numeric")}>Drink water</Button>
          <Button variant="secondary" size="sm" onClick={()=>createPresetHabit("Meditation","brain","minutes",10,"duration")}>Meditation</Button>
          <Button variant="secondary" size="sm" onClick={()=>createPresetHabit("Consistent bedtime","moon","",1,"boolean")}>Consistent bedtime</Button>
          <Link href="/goals?tab=habits"><Button variant="secondary" size="sm">Open Habits</Button></Link></div>
        <ul className="mt-3 flex flex-col gap-1 text-sm">{habits.filter(h=>["health","fitness"].includes(h.category)||activities.some(a=>a.habitId===h.id)||h.name.toLowerCase().includes("water")||h.name.toLowerCase().includes("walk")||h.name.toLowerCase().includes("meditat")).slice(0,6).map(h=>{const done=habitEntries.some(e=>e.habitId===h.id&&e.date===date&&e.completed);return <li key={h.id} className="flex justify-between"><span>{h.name}</span><Badge tone={done?"accent":"neutral"}>{done?"Done today":"Today pending"}</Badge></li>;})}</ul></div>
      </CardContent></Card>
      <Card className="border-danger/30"><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-5" aria-hidden/> Privacy & your data</CardTitle><CardDescription>Health records never leave this device and are never sent to external services. They are included in the export below and removed by the delete control.</CardDescription></CardHeader>
      <CardContent className="flex flex-wrap gap-2"><Button variant="secondary" size="sm" onClick={exportHealth}><Download aria-hidden/> Export health backup (JSON)</Button>
      <Button variant="danger" size="sm" onClick={()=>askDelete("ALL health records",()=>{clearAllHealthData();setToast("All health records deleted");})}>Delete all health data</Button></CardContent></Card>
    </div>}

    {form?.kind==="activity" && <ActivityForm initial={form.editing as HealthActivity|null} date={date} other={{habits,goals,prefs}} onClose={()=>setForm(null)} onSave={saveActivity} />}
    {form?.kind==="water" && <WaterForm initial={form.editing as WaterEntry|null} date={date} prefs={prefs} habits={habits} onClose={()=>setForm(null)} onSave={(w)=>{const ex=healthWaterStore.getItems().some(x=>x.id===w.id); if(ex)healthWaterStore.updateItem(w.id,w); else healthWaterStore.addItem(w); setTimeout(()=>syncHabitForWater(w.habitId,w.date),0); setForm(null); setToast("Water saved");}} />}
    {form?.kind==="sleep" && <SleepForm initial={form.editing as SleepRecord|null} date={date} other={{habits,goals}} onClose={()=>setForm(null)} onSave={(s)=>{const ex=healthSleepStore.getItems().some(x=>x.id===s.id); if(ex)healthSleepStore.updateItem(s.id,s); else healthSleepStore.addItem(s); syncHabitForSleep(s); setForm(null); setToast("Sleep saved");}} />}
    {form?.kind==="meal" && <MealForm initial={form.editing as MealRecord|null} date={date} other={{habits,goals}} onClose={()=>setForm(null)} onSave={(m)=>{const ex=healthMealsStore.getItems().some(x=>x.id===m.id); if(ex)healthMealsStore.updateItem(m.id,m); else healthMealsStore.addItem(m); syncHabitForMeal(m); setForm(null); setToast("Meal saved");}} />}
    {form?.kind==="measurement" && <MeasurementForm initial={form.editing as BodyMeasurement|null} date={date} prefs={prefs} onClose={()=>setForm(null)} onSave={(m)=>{const ex=healthMeasurementsStore.getItems().some(x=>x.id===m.id); if(ex)healthMeasurementsStore.updateItem(m.id,m); else healthMeasurementsStore.addItem(m); setForm(null); setToast("Measurement saved");}} />}
    {form?.kind==="journal" && <JournalForm initial={form.editing as WellnessJournalEntry|null} date={date} onClose={()=>setForm(null)} onSave={(j)=>{const ex=healthJournalStore.getItems().some(x=>x.id===j.id); if(ex)healthJournalStore.updateItem(j.id,j); else healthJournalStore.addItem(j); setForm(null); setToast("Journal entry saved");}} />}

    <ConfirmDialog open={confirmDelete!==null} onClose={()=>setConfirmDelete(null)} onConfirm={()=>{confirmDelete?.();setConfirmDelete(null);}} title={`Delete ${confirmDeleteLabel}?`} description="This removes the record from this device. Linked calendar events for activities are removed too." confirmLabel="Delete" />
    <SuccessToast message={toast} onClose={()=>setToast(null)} />
  </div>;
}
