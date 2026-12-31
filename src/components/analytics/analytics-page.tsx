"use client";
import { useMemo, useState } from "react";
import { BarChart3, ChevronDown, ChevronUp, Download, Eye, EyeOff, Printer, RotateCcw, ShieldCheck, TrendingDown, TrendingUp, X } from "lucide-react";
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
import { useTasks } from "@/hooks/use-tasks";
import { useGoals } from "@/lib/goals/store";
import { useHabits, useHabitEntries } from "@/lib/habits/store";
import { useGoalsHabitsPreferences } from "@/hooks/use-goals-habits-preferences";
import { useHealthActivities, useWaterEntries, useSleepRecords, useMealRecords, useBodyMeasurements } from "@/lib/health/store";
import { useMoneyTransactions, useMoneyBudgets, useSavingsGoals, useSavingsContributions, useSubscriptions, useRecurringTransactions, useDebts } from "@/lib/money/store";
import { useMoneyPreferences } from "@/hooks/use-money-preferences";
import { useBooks, useReadingSessions, useReadingGoals } from "@/lib/books/store";
import { useJournalEntries, useMoodRecords, useGratitudeEntries, useReflectionEntries } from "@/lib/journal/store";
import { useFamilyMembers, useFamilyEvents } from "@/lib/family/store";
import { useCalendarEvents } from "@/lib/calendar/events-store";
import { useAnalyticsPreferences } from "@/hooks/use-analytics-preferences";
import { useScheduleHistory } from "@/hooks/use-schedule-history";
import { useCategories } from "@/hooks/use-categories";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { STORAGE_KEYS } from "@/lib/storage";
import { sanitizeFocusSessions } from "@/lib/focus/storage";
import { addDaysToKey, formatDateKey, formatDateKeyLong } from "@/lib/task-utils";
import { formatMoney } from "@/lib/money/config";
import { formatReadingDuration } from "@/lib/books/config";
import { formatSleepMinutes } from "@/lib/health/config";
import { habitHeatmap } from "@/lib/habits/analytics";
import { periodForRange, compareValues } from "@/lib/analytics/ranges";
import { calendarActivity, familySummary, goalsHabitsSummary, healthSummary, journalSummary, moneySummary, productivitySummary, readingSummary, timeSummary } from "@/lib/analytics/engine";
import { generateInsights } from "@/lib/analytics/insights";
import { computeScorecard, overallScore } from "@/lib/analytics/scorecard";
import { downloadText, formatMetricValue, metricsToCsv, type ReportMetric } from "@/lib/analytics/export";
import { ANALYTICS_SECTIONS, SCORE_CATEGORIES } from "@/lib/analytics/sanitize";
import type { AnalyticsRangeKind, AnalyticsSectionId, AnalyticsSnapshot } from "@/types/analytics";
import type { FocusSession } from "@/types/focus";

function Stat({label,value,sub}:{label:string;value:string;sub?:string}){
  return <div className="rounded-lg border border-border bg-surface-muted/40 px-3.5 py-3"><p className="text-[11px] font-medium tracking-wide text-foreground-muted uppercase">{label}</p><p className="mt-1 font-display text-lg font-semibold break-words">{value}</p>{sub?<p className="text-foreground-muted mt-0.5 text-xs">{sub}</p>:null}</div>;
}
function BarChart({title,data,unit}:{title:string;data:{label:string;value:number}[];unit:string}){
  const max=Math.max(...data.map(d=>d.value),1);
  return <div><p className="mb-2 text-sm font-semibold">{title}</p>
  {data.every(d=>d.value===0)?<p className="text-sm text-foreground-muted">No recorded data in this period.</p>:
  <svg viewBox={`0 0 ${Math.max(320,data.length*42)} 150`} className="w-full" role="img" aria-label={title}>{data.map((d,i)=>{const h=Math.max(2,d.value/max*95);const x=8+i*42;return <g key={i}><rect x={x} y={115-h} width={28} height={h} rx={5} fill="var(--sky)"><title>{`${d.label}: ${d.value} ${unit}`}</title></rect><text x={x+14} y={132} textAnchor="middle" fontSize="9" fill="var(--foreground-muted)">{d.label}</text></g>;})}</svg>}</div>;
}
function HBar({label,value,max,display}:{label:string;value:number;max:number;display?:string}){
  return <div className="flex items-center gap-2 text-sm"><span className="w-40 shrink-0 truncate">{label}</span><span className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-muted"><span className="block h-full rounded-full bg-sky" style={{width:`${max?Math.round(value/max*100):0}%`}}/></span><span className="w-20 text-right text-foreground-muted">{display??value}</span></div>;
}
function ChangePill({current,previous,unit}:{current:number|null;previous:number|null;unit?:string}){
  const c=compareValues(current,previous);
  if(c.direction==="na"||c.delta===null)return <Badge tone="neutral">No baseline</Badge>;
  if(c.direction==="stable")return <Badge tone="neutral">Stable (±0{unit?` ${unit}`:""})</Badge>;
  const Icon=c.direction==="up"?TrendingUp:TrendingDown;
  return <Badge tone={c.direction==="up"?"accent":"clay"}><Icon className="size-3.5" aria-hidden/> {c.delta>0?"+":""}{c.delta}{unit?` ${unit}`:""}{c.percent!==null?` (${c.percent>0?"+":""}${c.percent}%)`:""}</Badge>;
}

export function AnalyticsPage(){
  const now=useNow();const todayKey=now?formatDateKey(now):"";
  const [range,setRange]=useState<AnalyticsRangeKind>("month");
  const [customFrom,setCustomFrom]=useState("");const [customTo,setCustomTo]=useState("");
  const [activeTab,setActiveTab]=useState<AnalyticsSectionId>("overview");
  const [reportModules,setReportModules]=useState<string[]>(["productivity","goals-habits","health","money","reading","journal","family"]);
  const [includeSensitive,setIncludeSensitive]=useState(false);
  const [confirmExport,setConfirmExport]=useState<null|"csv"|"json">(null);
  const [toast,setToast]=useState<string|null>(null);
  const [habitHeatId,setHabitHeatId]=useState("");

  const tasks=useTasks();const goals=useGoals();const habits=useHabits();const habitEntries=useHabitEntries();
  const [ghPrefs]=useGoalsHabitsPreferences();
  const healthActivities=useHealthActivities();const waterEntries=useWaterEntries();const sleepRecords=useSleepRecords();const meals=useMealRecords();const measurements=useBodyMeasurements();
  const transactions=useMoneyTransactions();const budgets=useMoneyBudgets();const savingsGoals=useSavingsGoals();const savingsContributions=useSavingsContributions();const subscriptions=useSubscriptions();const recurring=useRecurringTransactions();const debts=useDebts();
  const books=useBooks();const readingSessions=useReadingSessions();const readingGoals=useReadingGoals();
  const journalEntries=useJournalEntries();const moods=useMoodRecords();const gratitude=useGratitudeEntries();const reflections=useReflectionEntries();
  const familyMembers=useFamilyMembers();const familyEvents=useFamilyEvents();
  const calendarEvents=useCalendarEvents();
  const [scheduleHistory]=useScheduleHistory();
  const [categories]=useCategories();
  const [moneyPrefs]=useMoneyPreferences();
  const [focusRaw]=useLocalStorage<FocusSession[]>(STORAGE_KEYS.focusSessions,[]);
  const [prefs,setPrefs,resetPrefs]=useAnalyticsPreferences();

  const snapshot:AnalyticsSnapshot=useMemo(()=>({tasks,goals,habits,habitEntries,healthActivities,waterEntries,sleepRecords,meals,measurements,transactions,budgets,savingsGoals,savingsContributions,subscriptions,recurring,debts,books,readingSessions,readingGoals,journalEntries,moods,gratitude,reflections,familyMembers,familyEvents,focusSessions:sanitizeFocusSessions(focusRaw),calendarEvents}),[tasks,goals,habits,habitEntries,healthActivities,waterEntries,sleepRecords,meals,measurements,transactions,budgets,savingsGoals,savingsContributions,subscriptions,recurring,debts,books,readingSessions,readingGoals,journalEntries,moods,gratitude,reflections,familyMembers,familyEvents,focusRaw,calendarEvents]);

  const period=useMemo(()=>todayKey?periodForRange(range,todayKey,customFrom||undefined,customTo||undefined):null,[range,todayKey,customFrom,customTo]);
  const days=period?Math.round((Date.parse(period.end)-Date.parse(period.start))/86400000)+1:30;

  const prod=useMemo(()=>period?productivitySummary(snapshot,period,todayKey,days):null,[snapshot,period,todayKey,days]);
  const prodPrev=useMemo(()=>period?productivitySummary(snapshot,{start:period.prevStart,end:period.prevEnd},todayKey,days):null,[snapshot,period,todayKey,days]);
  const time=useMemo(()=>period?timeSummary(snapshot,period,scheduleHistory.filter(b=>b.dateKey>=period.start&&b.dateKey<=period.end).length,days):null,[snapshot,period,scheduleHistory,days]);
  const gh=useMemo(()=>todayKey?goalsHabitsSummary(snapshot,todayKey,ghPrefs):null,[snapshot,todayKey,ghPrefs]);
  const health=useMemo(()=>period?healthSummary(snapshot,period):null,[snapshot,period]);
  const money=useMemo(()=>period?moneySummary(snapshot,period,moneyPrefs.defaultCurrency):null,[snapshot,period,moneyPrefs.defaultCurrency]);
  const moneyPrev=useMemo(()=>period?moneySummary(snapshot,{start:period.prevStart,end:period.prevEnd},moneyPrefs.defaultCurrency):null,[snapshot,period,moneyPrefs.defaultCurrency]);
  const reading=useMemo(()=>period?readingSummary(snapshot,period,todayKey):null,[snapshot,period,todayKey]);
  const readingPrev=useMemo(()=>period?readingSummary(snapshot,{start:period.prevStart,end:period.prevEnd},todayKey):null,[snapshot,period,todayKey]);
  const journal=useMemo(()=>period?journalSummary(snapshot,period,todayKey):null,[snapshot,period,todayKey]);
  const journalPrev=useMemo(()=>period?journalSummary(snapshot,{start:period.prevStart,end:period.prevEnd},todayKey):null,[snapshot,period,todayKey]);
  const family=useMemo(()=>period?familySummary(snapshot,period,todayKey):null,[snapshot,period,todayKey]);
  const calAct=useMemo(()=>period?calendarActivity(snapshot,period):null,[snapshot,period]);
  const scorecard=useMemo(()=>period?computeScorecard(snapshot,period,todayKey,ghPrefs,days):[],[snapshot,period,todayKey,ghPrefs,days]);
  const includedScores=scorecard.filter(c=>prefs.scorecardCategories.includes(c.id));
  const overall=overallScore(includedScores);
  const insights=useMemo(()=>period?generateInsights(snapshot,period,{start:period.prevStart,end:period.prevEnd},todayKey,moneyPrefs.defaultCurrency).filter(i=>!prefs.dismissedInsightKeys.includes(`${i.key}|${period.start}`)):[],[snapshot,period,todayKey,moneyPrefs.defaultCurrency,prefs.dismissedInsightKeys]);

  const metrics:ReportMetric[]=useMemo(()=>{
    if(!prod||!money||!reading||!journal||!health||!family||!gh)return[];
    const all:ReportMetric[]=[
      {module:"productivity",metric:"Tasks completed",value:prod.completed,unit:"tasks",previous:prodPrev?.completed??null},
      {module:"productivity",metric:"Tasks created",value:prod.created,unit:"tasks",previous:prodPrev?.created??null},
      {module:"productivity",metric:"Focus minutes (recorded)",value:prod.focusMinutes,unit:"min",previous:prodPrev?.focusMinutes??null},
      {module:"goals-habits",metric:"Active goals",value:gh.goals.activeGoals,unit:"goals",previous:null},
      {module:"goals-habits",metric:"Completed goals",value:gh.goals.completedGoals,unit:"goals",previous:null},
      {module:"goals-habits",metric:"Habit completion today (%)",value:gh.habits.todayCompletionPercent,unit:"%",previous:null},
      {module:"health",metric:"Exercise minutes",value:health.range.totalExerciseMinutes,unit:"min",previous:null},
      {module:"health",metric:"Water (ml)",value:health.range.totalWaterMl,unit:"ml",previous:null},
      {module:"health",metric:"Sleep average (min)",value:health.averageSleepMinutes,unit:"min",previous:null},
      {module:"health",metric:"Meals logged",value:health.range.mealCount,unit:"meals",previous:null},
      {module:"money",metric:`Income (${moneyPrefs.defaultCurrency})`,value:money.main.incomeMinor,unit:moneyPrefs.defaultCurrency,previous:moneyPrev?.main.incomeMinor??null},
      {module:"money",metric:`Expenses (${moneyPrefs.defaultCurrency})`,value:money.main.expenseMinor,unit:moneyPrefs.defaultCurrency,previous:moneyPrev?.main.expenseMinor??null},
      {module:"money",metric:"Savings (active goals, minor units)",value:money.savingsMinor,unit:moneyPrefs.defaultCurrency,previous:null},
      {module:"reading",metric:"Books completed",value:reading.completed,unit:"books",previous:readingPrev?.completed??null},
      {module:"reading",metric:"Reading minutes",value:Math.round(reading.readingMs/60000),unit:"min",previous:readingPrev?Math.round(readingPrev.readingMs/60000):null},
      {module:"reading",metric:"Pages read",value:reading.pages,unit:"pages",previous:readingPrev?.pages??null},
      {module:"journal",metric:"Journal entries",value:journal.entries,unit:"entries",previous:journalPrev?.entries??null},
      {module:"journal",metric:"Gratitude records",value:journal.gratitude,unit:"records",previous:journalPrev?.gratitude??null},
      {module:"family",metric:"Household tasks completed",value:family.householdCompleted,unit:"tasks",previous:null},
      {module:"family",metric:"Family events in period",value:family.events,unit:"events",previous:null},
    ];
    return all.filter(m=>reportModules.includes(m.module));
  },[prod,prodPrev,money,moneyPrev,reading,readingPrev,journal,journalPrev,health,family,gh,moneyPrefs.defaultCurrency,reportModules]);

  if(!todayKey||!period||!prod||!time||!gh||!health||!money||!reading||!journal||!family||!calAct)return <p className="text-sm text-foreground-muted">Loading your analytics…</p>;

  const visibleTabs=prefs.sectionOrder.filter(id=>prefs.enabledSections.includes(id));
  const tabLabel=(id:AnalyticsSectionId)=>ANALYTICS_SECTIONS.find(s=>s.id===id)?.label??id;
  const catLabel=(id:string)=>categories.find(c=>c.id===id)?.label??id;
  const heatHabit=habits.find(h=>h.id===habitHeatId)??habits[0];
  const heat=heatHabit?habitHeatmap(heatHabit,habitEntries,period.start.slice(0,7),todayKey):[];
  const allEmpty=snapEmpty(snapshot);

  const doExport=(kind:"csv"|"json")=>{
    if(kind==="csv"){downloadText(metricsToCsv(metrics,period.label,period.start,period.end),`dayflow-analytics-${period.start}-${period.end}.csv`);setToast("Analytics CSV exported");return;}
    const payload:Record<string,unknown>={generatedAt:new Date().toISOString(),period:{label:period.label,start:period.start,end:period.end},metrics:metrics.map(m=>({...m,formatted:formatMetricValue(m)})),scorecard:prefs.scorecardEnabled?includedScores.map(c=>({category:c.label,score:c.score})):undefined,includedSensitive:includeSensitive};
    if(includeSensitive){payload.sensitiveDetail={healthGoals:snapshot.goals.filter(g=>["health","fitness"].includes(g.category)).map(g=>g.title),debts:snapshot.debts.map(d=>({name:d.name,amountMinor:d.outstandingMinor,currency:d.currency})),familyMembers:snapshot.familyMembers.map(m=>m.name)};}
    downloadText(JSON.stringify(payload,null,2),`dayflow-analytics-${period.start}-${period.end}.json`,"application/json");setToast("Analytics JSON exported");
  };

  return <div className="flex flex-col gap-6">
    <SectionHeader title="Analytics & Insights" description="How your recorded life is unfolding — calculated locally from your own records. Nothing here is estimated or sent anywhere." action={
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Analytics period" value={range} onChange={e=>setRange(e.target.value as AnalyticsRangeKind)} className="w-44"><option value="today">Today</option><option value="week">This week</option><option value="month">This month</option><option value="year">This year</option><option value="custom">Custom range</option></Select>
        {range==="custom"?<><Input type="date" aria-label="From date" value={customFrom} onChange={e=>setCustomFrom(e.target.value)} className="w-40" /><Input type="date" aria-label="To date" value={customTo} onChange={e=>setCustomTo(e.target.value)} className="w-40" /></>:null}
      </div>} />
    <p className="text-sm text-foreground-muted">{period.label} · {formatDateKeyLong(period.start)} – {formatDateKeyLong(period.end)} · Previous: {period.prevStart} – {period.prevEnd}</p>
    {allEmpty?<EmptyState icon={BarChart3} title="Not enough recorded data yet" description="Analytics are calculated from modules you use. Add tasks, habits, focus sessions, health, money, reading or journal records and this dashboard will populate — nothing is invented." />:null}

    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Analytics sections">
      {visibleTabs.map(id=><button key={id} type="button" role="tab" aria-selected={activeTab===id} onClick={()=>setActiveTab(id)} className={`h-9 rounded-full px-4 text-sm font-medium ${activeTab===id?"bg-accent text-accent-foreground shadow-paper":"border border-border bg-surface text-foreground-muted hover:text-foreground"}`}>{tabLabel(id)}</button>)}
    </div>

    {activeTab==="overview" && <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        <Stat label="Tasks completed" value={String(prod.completed)} sub={`${prod.completionRate??"—"}% same-period rate`} />
        <Stat label="Tasks pending" value={String(prod.pending)} sub={prod.overdue?`${prod.overdue} overdue`:"none overdue"} />
        <Stat label="Goal progress" value={`${gh.goals.overallProgress}%`} sub={`${gh.goals.completedGoals}/${gh.goals.totalGoals} completed`} />
        <Stat label="Habit consistency" value={`${gh.habits.todayCompletionPercent}%`} sub="today" />
        <Stat label="Focus time" value={`${prod.focusMinutes}m`} sub={`${prod.focusSessions} sessions`} />
        <Stat label="Calendar activity" value={String(calAct.occurrences)} sub="event occurrences" />
        <Stat label={`Health activity`} value={`${health.range.totalExerciseMinutes}m`} sub={`${health.range.daysWithActivity} active days`} />
        <Stat label={`Income (${moneyPrefs.defaultCurrency})`} value={formatMoney(money.main.incomeMinor,moneyPrefs.defaultCurrency)} sub={`Expenses ${formatMoney(money.main.expenseMinor,moneyPrefs.defaultCurrency)}`} />
        <Stat label="Savings progress" value={formatMoney(money.savingsMinor,moneyPrefs.defaultCurrency)} sub="active goals saved" />
        <Stat label="Books completed" value={String(reading.completed)} sub={`${formatReadingDuration(reading.readingMs)} read`} />
        <Stat label="Journal activity" value={String(journal.entries)} sub={`${journal.streak}-day streak`} />
        <Stat label="Family activity" value={String(family.householdCompleted)} sub="household tasks done" />
      </div>
      {prefs.scorecardEnabled&&overall!==null?<Card><CardContent className="pt-5 flex flex-wrap items-center gap-3 text-sm"><span className="font-medium">Life Scorecard overall:</span><span className="font-display text-2xl font-semibold">{overall}</span><span className="text-foreground-muted">/ 100 · average of {includedScores.filter(c=>c.score!==null).length} available indicators (missing data excluded, never scored as zero).</span><Button variant="secondary" size="sm" onClick={()=>setActiveTab("scorecard")}>View scorecard</Button></CardContent></Card>:null}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Tasks completed per day</CardTitle></CardHeader><CardContent><BarChart title="" data={prod.completedPerDay.slice(-14).map(d=>({label:d.date.slice(5),value:d.count}))} unit="tasks" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Top insights</CardTitle></CardHeader><CardContent className="flex flex-col gap-2 text-sm">
          {insights.slice(0,4).map(i=><p key={i.key}><Badge tone="sky">{i.category}</Badge> {i.text}</p>)}
          {insights.length===0?<p className="text-foreground-muted">No observations yet for this period — insights appear as records accumulate.</p>:null}
          <Button variant="secondary" size="sm" className="self-start" onClick={()=>setActiveTab("insights")}>All insights</Button>
        </CardContent></Card>
      </div>
    </>}

    {activeTab==="productivity" && <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Created" value={String(prod.created)} /><Stat label="Completed" value={String(prod.completed)} /><Stat label="Overdue (open, past date)" value={String(prod.overdue)} /><Stat label="Carried forward" value={String(prod.carried)} />
        <Stat label="Completion rate" value={prod.completionRate===null?"—":`${prod.completionRate}%`} sub="same-period tasks completed ÷ created" />
        <Stat label="Scheduled (planned) minutes" value={`${Math.round(prod.scheduledMinutes/60*10)/10}h`} sub="planned, not actual time" />
        <Stat label="Completed scheduled" value={prod.scheduledVsCompletedPercent===null?"—":`${prod.scheduledVsCompletedPercent}%`} sub="of planned task minutes" />
        <Stat label="Recorded focus" value={`${prod.focusMinutes}m`} sub="actual recorded minutes" />
      </div>
      <Card><CardHeader><CardTitle>Daily productivity trend</CardTitle></CardHeader><CardContent><BarChart title="" data={prod.completedPerDay.slice(-21).map(d=>({label:d.date.slice(5),value:d.count}))} unit="tasks" /></CardContent></Card>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card><CardHeader><CardTitle>Status distribution (created in period)</CardTitle></CardHeader><CardContent className="flex flex-col gap-1.5">
          {["completed","not-started","in-progress","cancelled"].map(st=>{const n=snapshot.tasks.filter(t=>t.date>=period.start&&t.date<=period.end&&t.status===st).length;return <HBar key={st} label={st} value={n} max={Math.max(1,...["completed","not-started","in-progress","cancelled"].map(x=>snapshot.tasks.filter(t=>t.date>=period.start&&t.date<=period.end&&t.status===x).length))}/>;})}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>By priority (completed / created)</CardTitle></CardHeader><CardContent className="flex flex-col gap-1.5">
          {prod.byPriority.map(x=><HBar key={x.priority} label={x.priority} value={x.completed} max={Math.max(1,...prod.byPriority.map(y=>y.completed))} display={`${x.completed}/${x.total}`} />)}
          {prod.byPriority.length===0?<p className="text-sm text-foreground-muted">No tasks created in period.</p>:null}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>By category (completed / created)</CardTitle></CardHeader><CardContent className="flex flex-col gap-1.5">
          {prod.byCategory.slice(0,8).map(x=><HBar key={x.category} label={catLabel(x.category)} value={x.completed} max={Math.max(1,...prod.byCategory.map(y=>y.completed))} display={`${x.completed}/${x.total}`} />)}
          {prod.byCategory.length===0?<p className="text-sm text-foreground-muted">No tasks created in period.</p>:null}
        </CardContent></Card>
      </div>
    </div>}

    {activeTab==="time" && <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Scheduled (planned)" value={`${Math.round(time.scheduledMinutes/60*10)/10}h`} sub="sum of task durations" />
        <Stat label="Timeline union" value={`${Math.round(time.unionMinutes/60*10)/10}h`} sub="overlaps counted once" />
        <Stat label="Free time (05–23h window)" value={`${Math.round(time.freeMinutes/60*10)/10}h`} />
        <Stat label="Calendar utilization" value={`${time.utilizationPercent}%`} sub="union ÷ available window" />
        <Stat label="Recorded focus" value={`${time.focusMinutes}m`} sub="actual recorded" />
        <Stat label="Recorded breaks" value={`${time.breakMinutes}m`} sub="actual recorded" />
        <Stat label="Rescheduled (history)" value={String(time.rescheduledCount)} sub="schedule-change batches" />
        <Stat label="Flexible tasks" value={String(time.flexibleTasks)} sub="candidates for scheduling" />
      </div>
      <p className="text-sm text-foreground-muted">Scheduled/planned minutes describe your plans; only focus sessions and reading sessions record actual elapsed time. These are never conflated above.</p>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Daily scheduled vs free (minutes)</CardTitle></CardHeader><CardContent><BarChart title="" data={time.daily.slice(-14).map(d=>({label:d.date.slice(5),value:d.scheduled}))} unit="min scheduled" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Time allocation by category (planned)</CardTitle></CardHeader><CardContent className="flex flex-col gap-1.5">
          {time.byCategory.slice(0,8).map(x=><HBar key={x.category} label={catLabel(x.category)} value={x.minutes} max={Math.max(1,...time.byCategory.map(y=>y.minutes))} display={`${Math.round(x.minutes/60*10)/10}h`} />)}
          {time.byCategory.length===0?<p className="text-sm text-foreground-muted">No scheduled tasks in period.</p>:null}
          <p className="text-sm text-foreground-muted mt-2">Calendar event occurrences in period: {calAct.occurrences}</p>
        </CardContent></Card>
      </div>
    </div>}

    {activeTab==="goals-habits" && <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Total goals" value={String(gh.goals.totalGoals)} /><Stat label="Active goals" value={String(gh.goals.activeGoals)} />
        <Stat label="Completed goals" value={String(gh.goals.completedGoals)} /><Stat label="Overdue goals" value={String(gh.goals.overdueGoals)} />
        <Stat label="Overall goal progress" value={`${gh.goals.overallProgress}%`} sub={`${gh.goals.milestonesCompleted}/${gh.goals.milestonesTotal} milestones`} />
        <Stat label="Habits today" value={`${gh.habits.todayCompletionPercent}%`} sub={`${gh.habits.completedToday}/${gh.habits.scheduledToday} scheduled`} />
        <Stat label="Weekly consistency" value={`${gh.habits.weeklyConsistency}%`} /><Stat label="Monthly consistency" value={`${gh.habits.monthlyConsistency}%`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Goal progress trend (by target month)</CardTitle></CardHeader><CardContent><BarChart title="" data={gh.goals.monthlyTrend.map(m=>({label:m.label,value:m.progress}))} unit="%" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Goal progress by category</CardTitle></CardHeader><CardContent className="flex flex-col gap-1.5">
          {gh.goals.byCategory.map(c=><HBar key={c.category} label={c.label} value={c.averageProgress} max={100} display={`${c.averageProgress}%`} />)}
          {gh.goals.byCategory.length===0?<p className="text-sm text-foreground-muted">No goals yet.</p>:null}
        </CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Habit consistency heatmap</CardTitle><CardDescription>Daily states for the selected habit in the first month of the period.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Field label="Habit" htmlFor="heat-habit"><Select id="heat-habit" value={heatHabit?.id??""} onChange={e=>setHabitHeatId(e.target.value)} className="w-64">{habits.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}</Select></Field>
        {heatHabit?<><div className="flex flex-wrap gap-1">{heat.map(d=><span key={d.date} title={`${d.date}: ${d.state}`} className={`size-4 rounded ${d.state==="completed"?"bg-accent":d.state==="partial"?"bg-accent/40":d.state==="missed"?"bg-clay/50":d.state==="skipped"?"bg-surface-muted border border-border":"bg-surface-muted/40"}`}/>)}</div>
        <p className="text-sm text-foreground-muted">Legend: filled = completed · pale = partial · rust = missed · outline = skipped · faint = not scheduled. {heatHabit.name} streaks and percentages are in the Habits tab of Goals.</p></>:<p className="text-sm text-foreground-muted">No habits yet.</p>}
      </CardContent></Card>
    </div>}

    {activeTab==="health" && <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Exercise duration" value={`${health.range.totalExerciseMinutes}m`} sub={`${health.range.activityCount} activities`} />
        <Stat label="Avg sleep" value={formatSleepMinutes(health.averageSleepMinutes)} sub={`${health.range.sleepSessionCount} sessions`} />
        <Stat label="Water (avg logged day)" value={`${health.range.averageWaterMlPerLoggedDay} ml`} sub={`${health.range.daysWithWater} days logged`} />
        <Stat label="Meals logged" value={String(health.range.mealCount)} />
        <Stat label="Steps (entered)" value={health.stepsDays?String(health.steps):"—"} sub={health.stepsDays?`${health.stepsDays} days with steps`:"none entered"} />
        <Stat label="Measurements" value={String(health.measurements)} sub="records in period" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Exercise trend</CardTitle></CardHeader><CardContent><BarChart title="" data={health.range.daily.slice(-14).map(d=>({label:d.date.slice(5),value:d.exerciseMinutes}))} unit="min" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Water trend (ml/day)</CardTitle></CardHeader><CardContent><BarChart title="" data={health.range.daily.slice(-14).map(d=>({label:d.date.slice(5),value:d.waterMl}))} unit="ml" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Sleep history (min/night)</CardTitle></CardHeader><CardContent><BarChart title="" data={health.range.daily.slice(-14).map(d=>({label:d.date.slice(5),value:d.sleepMinutes??0}))} unit="min" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Nutrition activity (meals/day)</CardTitle></CardHeader><CardContent><BarChart title="" data={health.range.daily.slice(-14).map(d=>({label:d.date.slice(5),value:d.meals}))} unit="meals" /></CardContent></Card>
      </div>
      <p className="text-sm text-foreground-muted">Health habit consistency and targets live in the Health module (water/activity targets you set there). Only recorded values are shown here — no medical interpretation.</p>
    </div>}

    {activeTab==="money" && <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={`Income (${moneyPrefs.defaultCurrency})`} value={formatMoney(money.main.incomeMinor,moneyPrefs.defaultCurrency)} />
        <Stat label="Expenses" value={formatMoney(money.main.expenseMinor,moneyPrefs.defaultCurrency)} />
        <Stat label="Net cash flow" value={formatMoney(money.main.netMinor,moneyPrefs.defaultCurrency)} />
        <Stat label="Savings (active goals)" value={formatMoney(money.savingsMinor,moneyPrefs.defaultCurrency)} />
      </div>
      {money.totals.filter(t=>t.currency!==moneyPrefs.defaultCurrency).length>0?<Card><CardContent className="pt-5 text-sm"><p className="font-medium mb-1">Other currencies (kept separate, never converted):</p>{money.totals.filter(t=>t.currency!==moneyPrefs.defaultCurrency).map(t=><p key={t.currency} className="text-foreground-muted">{t.currency}: income {formatMoney(t.incomeMinor,t.currency)} · expenses {formatMoney(t.expenseMinor,t.currency)} · net {formatMoney(t.netMinor,t.currency)}</p>)}</CardContent></Card>:null}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Budget utilization</CardTitle></CardHeader><CardContent className="flex flex-col gap-2">
          {money.budgetStatuses.map(s=><div key={s.budget.id}><Progress value={s.utilizationPercent} label={`${s.budget.name} — ${formatMoney(s.spentMinor,s.budget.currency)} of ${formatMoney(s.budget.amountMinor,s.budget.currency)}`} tone={s.status==="exceeded"?"danger":s.status==="approaching"?"butter":"accent"} showValue /></div>)}
          {money.budgetStatuses.length===0?<p className="text-sm text-foreground-muted">No active budgets overlapping this period.</p>:null}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Expected vs actual</CardTitle><CardDescription>Recurring/subscriptions are expectations, not transactions.</CardDescription></CardHeader><CardContent className="flex flex-col gap-2 text-sm">
          <p>Active recurring records: <strong>{money.expectedRecurring}</strong> (≈ {formatMoney(money.recurringMonthlyMinor,moneyPrefs.defaultCurrency)}/month normalized)</p>
          <p>Subscriptions: ≈ <strong>{formatMoney(money.subscriptionsMonthlyMinor,moneyPrefs.defaultCurrency)}/month</strong> normalized</p>
          <p>Outstanding debt: {money.totals.length&&snapshot.debts.length?snapshot.debts.map(d=>`${formatMoney(d.outstandingMinor,d.currency)} (${d.currency})`).join(" · "):"none tracked"}</p>
          <p className="text-foreground-muted">Transfers are excluded from income/expense totals; refunds offset expenses, per Money module rules.</p>
        </CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Monthly income vs expenses ({moneyPrefs.defaultCurrency})</CardTitle></CardHeader><CardContent>
        <p className="text-sm text-foreground-muted mb-2">Current period income {formatMoney(money.main.incomeMinor,moneyPrefs.defaultCurrency)} vs previous {formatMoney(moneyPrev?.main.incomeMinor??0,moneyPrefs.defaultCurrency)} · Expenses {formatMoney(money.main.expenseMinor,moneyPrefs.defaultCurrency)} vs {formatMoney(moneyPrev?.main.expenseMinor??0,moneyPrefs.defaultCurrency)} (full monthly series in the Money module Analytics).</p>
        <BarChart title="" data={[{label:"Income",value:money.main.incomeMinor/100},{label:"Prev income",value:(moneyPrev?.main.incomeMinor??0)/100},{label:"Expenses",value:money.main.expenseMinor/100},{label:"Prev expenses",value:(moneyPrev?.main.expenseMinor??0)/100}]} unit={moneyPrefs.defaultCurrency} />
      </CardContent></Card>
    </div>}

    {activeTab==="reading" && <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Books completed" value={String(reading.completed)} /><Stat label="Currently reading" value={String(reading.currentlyReading)} />
        <Stat label="Pages read" value={String(reading.pages)} /><Stat label="Reading time" value={formatReadingDuration(reading.readingMs)} sub={`${reading.streak}-day streak`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Reading activity (last 14 days of period)</CardTitle></CardHeader><CardContent><BarChart title="Minutes per day" data={Array.from({length:Math.min(days,14)},(_,i)=>{const d=addDaysToKey(period.end,-(Math.min(days,14)-1-i));return{label:d.slice(5),value:0};}).map((x,i)=>({...x,value:Math.round(readingMsSeries(snapshot,period,days)[i]/60000)}))} unit="min" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Reading goal progress</CardTitle></CardHeader><CardContent className="flex flex-col gap-2">
          {reading.goalsProgress.map(({goal,current,percent,remaining})=><div key={goal.id}><Progress value={percent} label={`${goal.name}: ${current}/${goal.targetValue} ${goal.unit} · ${remaining} remaining`} tone="butter" showValue /></div>)}
          {reading.goalsProgress.length===0?<p className="text-sm text-foreground-muted">No active reading goals.</p>:null}
        </CardContent></Card>
      </div>
      <p className="text-sm text-foreground-muted">Genre distribution and monthly completed charts are in the Books module Analytics (same underlying records; sessions are counted once, from finished sessions only).</p>
    </div>}

    {activeTab==="journal" && <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Entries in period" value={String(journal.entries)} /><Stat label="Writing streak" value={`${journal.streak} days`} />
        <Stat label="Gratitude records" value={String(journal.gratitude)} /><Stat label="Reflection completion" value={`${journal.reflections.percent}%`} sub={`${journal.reflections.answered}/${journal.reflections.total} answered`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Writing calendar (period days with entries)</CardTitle></CardHeader><CardContent><BarChart title="" data={Array.from({length:Math.min(days,31)},(_,i)=>{const d=addDaysToKey(period.end,-(Math.min(days,31)-1-i));return{label:d.slice(5),value:snapshot.journalEntries.filter(e=>e.date===d).length};})} unit="entries" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Mood distribution (counts only)</CardTitle></CardHeader><CardContent className="flex flex-col gap-1.5">
          {moodDistributionFor(snapshot,period).map(x=><HBar key={x.mood} label={x.mood} value={x.count} max={Math.max(1,...moodDistributionFor(snapshot,period).map(y=>y.count))} />)}
          {moodDistributionFor(snapshot,period).length===0?<p className="text-sm text-foreground-muted">No mood records in period. Journal content is never shown in Analytics.</p>:null}
        </CardContent></Card>
      </div>
    </div>}

    {activeTab==="family" && <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Household tasks completed" value={String(family.householdCompleted)} /><Stat label="Pending responsibilities" value={String(family.householdPending)} />
        <Stat label="Family events (period)" value={String(family.events)} /><Stat label="Upcoming events" value={String(family.upcomingEvents)} />
        <Stat label="Family members" value={String(family.members)} /><Stat label="Household expenses (records)" value={String(family.householdExpenses)} sub="in Money (household-tagged)" />
        <Stat label="Family goals" value={String(family.familyGoals)} /><Stat label="Family goals completed" value={String(family.familyGoalProgress)} />
      </div>
      <Card><CardHeader><CardTitle>Household expense categories</CardTitle><CardDescription>From Money transactions tagged household / linked to a member ({moneyPrefs.defaultCurrency}).</CardDescription></CardHeader><CardContent className="flex flex-col gap-1.5">
        {householdCategoryBreakdown(snapshot,period,moneyPrefs.defaultCurrency).map(x=><HBar key={x.category} label={x.category} value={x.minor/100} max={Math.max(1,...householdCategoryBreakdown(snapshot,period,moneyPrefs.defaultCurrency).map(y=>y.minor/100))} display={formatMoney(x.minor,moneyPrefs.defaultCurrency)} />)}
        {householdCategoryBreakdown(snapshot,period,moneyPrefs.defaultCurrency).length===0?<p className="text-sm text-foreground-muted">No household expenses in period.</p>:null}
      </CardContent></Card>
    </div>}

    {activeTab==="scorecard" && <div className="flex flex-col gap-5">
      {!prefs.scorecardEnabled?<Card><CardContent className="pt-5 text-sm text-foreground-muted">The Life Scorecard is disabled. Enable it in Settings — disabled categories are excluded, never scored as zero.</CardContent></Card>:
      <><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Overall (average of available)" value={overall===null?"—":`${overall}/100`} sub={`${includedScores.filter(c=>c.score!==null).length} indicators with data`} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {scorecard.filter(c=>prefs.scorecardCategories.includes(c.id)).map(c=><Card key={c.id}><CardContent className="pt-5 flex flex-col gap-2">
          <div className="flex items-center justify-between"><p className="font-medium">{c.label}</p>{c.score===null?<Badge tone="neutral">No data</Badge>:<span className="font-display text-xl font-semibold">{c.score}</span>}</div>
          {c.score!==null?<Progress value={c.score} label={c.label} tone="accent" showValue />:null}
          <p className="text-xs text-foreground-muted">{c.explanation}</p>
          <p className="text-xs text-foreground-muted">{c.hasData?"Calculated from your recorded activity.":"Not enough recorded data — excluded from the overall average."}</p>
        </CardContent></Card>)}
      </div>
      <p className="text-sm text-foreground-muted">These are transparent personal indicators you asked to see — not objective measures of life success, and never a ranking of people. Customize included categories in Settings.</p></>}
    </div>}

    {activeTab==="trends" && <Card><CardHeader><CardTitle>Trends & period comparisons</CardTitle><CardDescription>Current period vs the immediately previous period of the same length. Percentages are hidden when the previous period is zero.</CardDescription></CardHeader>
    <CardContent><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="text-foreground-muted"><th className="py-1 pr-3">Metric</th><th className="py-1 pr-3">Current</th><th className="py-1 pr-3">Previous</th><th className="py-1">Change</th></tr></thead>
    <tbody>{trendRows({prod,prodPrev,money,moneyPrev,reading,readingPrev,journal,journalPrev,defaultCurrency:moneyPrefs.defaultCurrency}).map(r=><tr key={r.metric} className="border-t border-border"><td className="py-2 pr-3 font-medium">{r.metric}</td><td className="py-2 pr-3">{r.current===null?"—":r.displayCurrent}</td><td className="py-2 pr-3">{r.previous===null?"—":r.displayPrevious}</td><td className="py-2"><ChangePill current={r.current} previous={r.previous} unit={r.unit}/></td></tr>)}</tbody></table></div></CardContent></Card>}

    {activeTab==="insights" && <div className="flex flex-col gap-3">
      {insights.length===0?<EmptyState icon={BarChart3} title="No insights for this period yet" description="Insights are generated from your records (counts and ranges are shown under each one). They will appear as data accumulates — nothing is invented." />:null}
      {insights.map(i=><Card key={i.key}><CardContent className="pt-5 flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-52"><Badge tone="sky">{i.category}</Badge><p className="mt-1.5 font-medium">{i.text}</p><p className="text-xs text-foreground-muted mt-0.5">{i.support}</p></div>
        <Button variant="ghost" size="sm" onClick={()=>setPrefs(p=>({...p,dismissedInsightKeys:[...p.dismissedInsightKeys,`${i.key}|${period.start}`]}))}><X aria-hidden/> Dismiss</Button>
      </CardContent></Card>)}
      {prefs.dismissedInsightKeys.length?<Button variant="secondary" size="sm" className="self-start" onClick={()=>setPrefs(p=>({...p,dismissedInsightKeys:[]}))}>Restore dismissed insights</Button>:null}
    </div>}

    {activeTab==="reports" && <div className="flex flex-col gap-5">
      <style>{`@media print { body * { visibility: hidden; } #analytics-report, #analytics-report * { visibility: visible; } #analytics-report { position: absolute; inset: 0; } }`}</style>
      <Card><CardHeader><CardTitle>Report builder</CardTitle><CardDescription>Choose modules, preview below, then export. Journal content and detailed health records are never included — only aggregate counts. Sensitive names (health goals, debt names, family members) require explicit confirmation.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">{["productivity","goals-habits","health","money","reading","journal","family"].map(m=><label key={m} className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm capitalize"><input type="checkbox" checked={reportModules.includes(m)} onChange={e=>setReportModules(prev=>e.target.checked?[...prev,m]:prev.filter(x=>x!==m))} className="size-4 accent-[var(--accent)]"/>{m.replace("-"," & ")}</label>)}</div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={includeSensitive} onChange={e=>setIncludeSensitive(e.target.checked)} className="size-4 accent-[var(--accent)]"/> Include sensitive detail in export (names of health goals, debts, family members) — confirmation asked on export</label>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={()=>includeSensitive?setConfirmExport("csv"):doExport("csv")}><Download aria-hidden/> Export CSV</Button>
          <Button variant="secondary" size="sm" onClick={()=>includeSensitive?setConfirmExport("json"):doExport("json")}><Download aria-hidden/> Export JSON</Button>
          <Button variant="primary" size="sm" onClick={()=>window.print()}><Printer aria-hidden/> Print report</Button>
        </div>
      </CardContent></Card>
      <div id="analytics-report" className="rounded-xl border border-border bg-surface p-5 sm:p-6 shadow-paper">
        <h2 className="font-display text-2xl font-semibold">DayFlow Analytics Report</h2>
        <p className="text-sm text-foreground-muted mt-1">{period.label} · {formatDateKeyLong(period.start)} – {formatDateKeyLong(period.end)} · Generated {now?formatDateKeyLong(formatDateKey(now)):""}</p>
        <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="text-foreground-muted border-b border-border"><th className="py-1.5 pr-3">Module</th><th className="py-1.5 pr-3">Metric</th><th className="py-1.5 pr-3">Value</th><th className="py-1.5">Previous period</th></tr></thead>
        <tbody>{metrics.map(m=><tr key={`${m.module}-${m.metric}`} className="border-b border-border/60"><td className="py-1.5 pr-3 capitalize">{m.module}</td><td className="py-1.5 pr-3">{m.metric}</td><td className="py-1.5 pr-3 font-medium">{formatMetricValue(m)}{m.unit&&m.unit.length!==3?` ${m.unit}`:""}</td><td className="py-1.5 text-foreground-muted">{formatMetricValue({...m,value:m.previous})}{m.unit&&m.unit.length!==3&&m.previous!==null?` ${m.unit}`:""}</td></tr>)}
        {metrics.length===0?<tr><td colSpan={4} className="py-3 text-foreground-muted">Select at least one module above.</td></tr>:null}</tbody></table></div>
        {prefs.scorecardEnabled&&overall!==null?<p className="text-sm mt-3">Life Scorecard overall: <strong>{overall}/100</strong> (average of available indicators; methodology shown in the Scorecard tab).</p>:null}
        <p className="text-xs text-foreground-muted mt-3">Aggregates only — no journal content is included. Generated locally; nothing was transmitted.</p>
      </div>
    </div>}

    {activeTab==="settings" && <div className="flex flex-col gap-5">
      <Card><CardHeader><CardTitle>Dashboard customization</CardTitle><CardDescription>Choose sections, reorder them, and restore defaults anytime. Preferences save locally on this device.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-2">
        {prefs.sectionOrder.map((id,idx)=><div key={id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">
          <label className="flex items-center gap-2 flex-1 min-w-44"><input type="checkbox" checked={prefs.enabledSections.includes(id)} disabled={id==="settings"} onChange={e=>setPrefs(p=>({...p,enabledSections:e.target.checked?[...p.enabledSections,id]:p.enabledSections.filter(x=>x!==id)}))} className="size-4 accent-[var(--accent)]"/>{tabLabel(id)}{id==="settings"?" (always available)":""}</label>
          <Button variant="ghost" size="icon" aria-label={`Move ${tabLabel(id)} up`} disabled={idx===0} onClick={()=>setPrefs(p=>{const o=[...p.sectionOrder];const t=o[idx-1];o[idx-1]=o[idx];o[idx]=t;return{...p,sectionOrder:o};})}><ChevronUp aria-hidden/></Button>
          <Button variant="ghost" size="icon" aria-label={`Move ${tabLabel(id)} down`} disabled={idx===prefs.sectionOrder.length-1} onClick={()=>setPrefs(p=>{const o=[...p.sectionOrder];const t=o[idx+1];o[idx+1]=o[idx];o[idx]=t;return{...p,sectionOrder:o};})}><ChevronDown aria-hidden/></Button>
          {prefs.enabledSections.includes(id)?<Eye className="size-4 text-foreground-muted" aria-hidden/>:<EyeOff className="size-4 text-foreground-muted" aria-hidden/>}
        </div>)}
        <Button variant="secondary" size="sm" className="self-start mt-1" onClick={()=>{resetPrefs();setToast("Layout restored to defaults");}}><RotateCcw aria-hidden/> Restore default layout</Button>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Life Scorecard</CardTitle></CardHeader><CardContent className="flex flex-col gap-3">
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={prefs.scorecardEnabled} onChange={e=>setPrefs(p=>({...p,scorecardEnabled:e.target.checked}))} className="size-4 accent-[var(--accent)]"/> Enable Life Scorecard</label>
        <p className="text-sm font-medium">Included categories</p>
        <div className="flex flex-wrap gap-2">{SCORE_CATEGORIES.map(c=><label key={c} className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm capitalize"><input type="checkbox" checked={prefs.scorecardCategories.includes(c)} onChange={e=>setPrefs(p=>({...p,scorecardCategories:e.target.checked?[...p.scorecardCategories,c]:p.scorecardCategories.filter(x=>x!==c)}))} className="size-4 accent-[var(--accent)]"/>{c}</label>)}</div>
        <p className="text-xs text-foreground-muted">Categories with no recorded data are excluded from the overall average — you are never penalized for not using a module.</p>
      </CardContent></Card>
      <Card className="border-border"><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-5" aria-hidden/> Privacy</CardTitle><CardDescription>Analytics combine records from many modules, so they are sensitive in aggregate. Everything is calculated locally: nothing is transmitted, logged, or exposed in URLs. localStorage is not encrypted — anyone with access to this browser profile could read the underlying records. Journal content is never displayed in Analytics (counts only).</CardDescription></CardHeader></Card>
    </div>}

    <ConfirmDialog open={confirmExport!==null} onClose={()=>setConfirmExport(null)} onConfirm={()=>{if(confirmExport)doExport(confirmExport);setConfirmExport(null);}} title="Include sensitive detail?" description="This export will include names of health goals, debt holders/balances and family members. Only continue if you intend to share those names in the file." confirmLabel="Export with sensitive detail" />
    <SuccessToast message={toast} onClose={()=>setToast(null)} />
  </div>;
}

function snapEmpty(s:AnalyticsSnapshot):boolean{
  return s.tasks.length===0&&s.goals.length===0&&s.habits.length===0&&s.healthActivities.length===0&&s.transactions.length===0&&s.books.length===0&&s.journalEntries.length===0&&s.familyMembers.length===0&&s.focusSessions.length===0;
}
function readingMsSeries(snap:AnalyticsSnapshot,period:{start:string;end:string},days:number):number[]{
  const out:number[]=[];
  for(let i=days-1;i>=0;i--){const d=addDaysToKey(period.end,-i);out.push(snap.readingSessions.filter(s=>s.status==="finished").reduce((sum,s)=>{const key=s.startedAt.slice(0,10);return key===d?sum+(Date.parse(s.endedAt??s.startedAt)-Date.parse(s.startedAt)-s.totalPausedMs):sum;},0));}
  return out;
}
function moodDistributionFor(snap:AnalyticsSnapshot,period:{start:string;end:string}){
  const list=snap.moods.filter(m=>m.date>=period.start&&m.date<=period.end);
  const map=new Map<string,number>();for(const m of list)map.set(m.mood,(map.get(m.mood)??0)+1);
  return [...map.entries()].map(([mood,count])=>({mood,count})).sort((a,b)=>b.count-a.count);
}
function householdCategoryBreakdown(snap:AnalyticsSnapshot,period:{start:string;end:string},currency:string){
  const map=new Map<string,number>();
  for(const t of snap.transactions){if(t.kind!=="expense"||t.currency!==currency||t.date<period.start||t.date>period.end)continue;if(!(t.familyMemberId!=null||t.tags.includes("household")))continue;map.set(t.category,(map.get(t.category)??0)+t.amountMinor);}
  return [...map.entries()].map(([category,minor])=>({category,minor})).sort((a,b)=>b.minor-a.minor);
}
function trendRows(a:{prod:ReturnType<typeof productivitySummary>|null;prodPrev:ReturnType<typeof productivitySummary>|null;money:ReturnType<typeof moneySummary>|null;moneyPrev:ReturnType<typeof moneySummary>|null;reading:ReturnType<typeof readingSummary>|null;readingPrev:ReturnType<typeof readingSummary>|null;journal:ReturnType<typeof journalSummary>|null;journalPrev:ReturnType<typeof journalSummary>|null;defaultCurrency:string}){
  const rows=[
    {metric:"Tasks completed",current:a.prod?.completed??null,previous:a.prodPrev?.completed??null,unit:""},
    {metric:"Tasks created",current:a.prod?.created??null,previous:a.prodPrev?.created??null,unit:""},
    {metric:`Income (${a.defaultCurrency})`,current:a.money?.main.incomeMinor??null,previous:a.moneyPrev?.main.incomeMinor??null,unit:a.defaultCurrency,money:true},
    {metric:`Expenses (${a.defaultCurrency})`,current:a.money?.main.expenseMinor??null,previous:a.moneyPrev?.main.expenseMinor??null,unit:a.defaultCurrency,money:true},
    {metric:"Books completed",current:a.reading?.completed??null,previous:a.readingPrev?.completed??null,unit:""},
    {metric:"Reading minutes",current:a.reading?Math.round(a.reading.readingMs/60000):null,previous:a.readingPrev?Math.round(a.readingPrev.readingMs/60000):null,unit:"min"},
    {metric:"Journal entries",current:a.journal?.entries??null,previous:a.journalPrev?.entries??null,unit:""},
    {metric:"Gratitude records",current:a.journal?.gratitude??null,previous:a.journalPrev?.gratitude??null,unit:""},
  ];
  return rows.map(r=>({...r,displayCurrent:r.money&&r.current!==null?formatMoney(r.current,r.unit):String(r.current??"—"),displayPrevious:r.money&&r.previous!==null?formatMoney(r.previous,r.unit):String(r.previous??"—")}));
}
