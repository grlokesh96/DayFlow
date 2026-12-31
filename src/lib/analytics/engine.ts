import { addDaysToKey, formatDateKey, timeToMinutes, durationOf, isOpenTask } from "../task-utils";
import { expandEvents } from "../calendar/recurrence";
import { computeGoalAnalytics } from "../goals/analytics";
import { computeHabitAnalytics } from "../habits/analytics";
import { computeGoalProgress } from "../goals/progress";
import { computeFocusStats } from "../focus/stats";
import { rangeAnalytics as healthRange, sleepDurationMinutes } from "../health/analytics";
import { balanceFor, budgetStatus, monthlyNormalizedMinor, savingsProgress, subscriptionMonthlyMinor, totalForCurrency, totalsForRange } from "../money/analytics";
import { booksCompletedInRange, pagesInRange, readingGoalProgress, readingMsInRange, readingStreak } from "../books/analytics";
import { consistencyPercent, reflectionCompletion, writingStreak } from "../journal/analytics";
import { isHouseholdTask } from "../family/analytics";
import type { AnalyticsPeriod, AnalyticsSnapshot } from "../../types/analytics";
import type { GoalsHabitsPreferences } from "../../types/goals";
import { inPeriod } from "./ranges";

function dateOfIso(iso:string|null|undefined):string{ if(!iso)return""; const d=new Date(iso); return Number.isNaN(d.getTime())?"":formatDateKey(d); }
export function taskCompletedDate(t:{completedAt:string|null;date:string;status:string}):string{
  return dateOfIso(t.completedAt)||t.date;
}

export interface ProductivitySummary{
  created:number; completed:number; pending:number; overdue:number; carried:number;
  completionRate:number|null; completedPerDay:{date:string;count:number}[];
  byPriority:{priority:string;completed:number;total:number}[]; byCategory:{category:string;completed:number;total:number}[];
  scheduledMinutes:number; completedScheduledMinutes:number; scheduledVsCompletedPercent:number|null;
  focusMinutes:number; breakMinutes:number; focusSessions:number;
}
export function productivitySummary(snap:AnalyticsSnapshot,p:Pick<AnalyticsPeriod,"start"|"end">,todayKey:string,days:number):ProductivitySummary{
  const created=snap.tasks.filter(t=>inPeriod(dateOfIso(t.createdAt)||t.date,p.start,p.end));
  const completed=snap.tasks.filter(t=>t.status==="completed"&&inPeriod(taskCompletedDate(t),p.start,p.end));
  const overdue=snap.tasks.filter(t=>isOpenTask(t)&&t.date<todayKey);
  const carried=snap.tasks.filter(t=>(t.carryover&&inPeriod(t.carryover.lastCarriedFromDate,p.start,p.end))||(t.lastScheduleChange?.source==="carryover"&&inPeriod(dateOfIso(t.lastScheduleChange.at),p.start,p.end)));
  const completedSet=new Set(completed.map(t=>t.id));
  const rate=created.length?Math.round(completed.filter(t=>created.some(c=>c.id===t.id)).length/Math.max(1,created.filter(t=>completedSet.has(t.id)).length||created.length)*100):null;
  // Transparent rate: completed-in-period ÷ tasks created in period (same-day completions of older tasks are reported separately as `completed`).
  const samePeriodCompleted=created.filter(t=>completedSet.has(t.id)).length;
  const completionRate=created.length?Math.round(samePeriodCompleted/created.length*100):null;
  void rate;
  const completedPerDay:{date:string;count:number}[]=[];
  for(let i=days-1;i>=0;i--){const d=addDaysToKey(p.end,-i);completedPerDay.push({date:d,count:completed.filter(t=>taskCompletedDate(t)===d).length});}
  const group=(list:typeof snap.tasks,key:(t:typeof snap.tasks[number])=>string):{id:string;completed:number;total:number}[]=>{
    const map=new Map<string,{completed:number;total:number}>();
    for(const t of list){const k=key(t);const cur=map.get(k)??{completed:0,total:0};cur.total++;map.set(k,cur);}
    for(const t of completed){const k=key(t);const cur=map.get(k)??{completed:0,total:0};cur.completed++;map.set(k,cur);}
    return [...map.entries()].map(([id,v])=>({id,completed:v.completed,total:v.total}));
  };
  const scheduledMinutes=snap.tasks.filter(t=>inPeriod(t.date,p.start,p.end)&&t.status!=="cancelled").reduce((s,t)=>s+durationOf(t),0);
  const completedScheduledMinutes=snap.tasks.filter(t=>inPeriod(t.date,p.start,p.end)&&t.status==="completed").reduce((s,t)=>s+durationOf(t),0);
  const focusIn=snap.focusSessions.filter(s=>inPeriod(dateOfIso(s.endedAt),p.start,p.end));
  const focusMinutes=focusIn.filter(s=>s.phase==="focus"||s.phase==="custom-focus").reduce((s,x)=>s+x.actualMinutes,0);
  const breakMinutes=focusIn.filter(s=>s.phase.includes("break")).reduce((s,x)=>s+x.actualMinutes,0);
  return{created:created.length,completed:completed.length,pending:snap.tasks.filter(t=>isOpenTask(t)).length,overdue:overdue.length,carried:carried.length,completionRate,completedPerDay,byPriority:group(created,t=>t.priority).map(x=>({priority:x.id,completed:x.completed,total:x.total})),byCategory:group(created,t=>t.category).map(x=>({category:x.id,completed:x.completed,total:x.total})),scheduledMinutes,completedScheduledMinutes,scheduledVsCompletedPercent:scheduledMinutes?Math.round(completedScheduledMinutes/scheduledMinutes*100):null,focusMinutes,breakMinutes,focusSessions:focusIn.filter(s=>s.phase==="focus"||s.phase==="custom-focus").length};
}

export interface TimeSummary{
  scheduledMinutes:number; unionMinutes:number; freeMinutes:number; utilizationPercent:number;
  completedScheduledMinutes:number; rescheduledCount:number; flexibleTasks:number;
  focusMinutes:number; breakMinutes:number; byCategory:{category:string;minutes:number}[];
  daily:{date:string;scheduled:number;free:number}[];
}
export function timeSummary(snap:AnalyticsSnapshot,p:Pick<AnalyticsPeriod,"start"|"end">,rescheduleCount:number,days:number):TimeSummary{
  const inRange=snap.tasks.filter(t=>inPeriod(t.date,p.start,p.end)&&t.status!=="cancelled");
  const scheduledMinutes=inRange.reduce((s,t)=>s+durationOf(t),0);
  // Union of scheduled intervals per day within 05:00–23:00 window (planned time, NOT actual time spent).
  let unionMinutes=0;const daily:TimeSummary["daily"]=[];
  for(let i=days-1;i>=0;i--){
    const d=addDaysToKey(p.end,-i);
    const intervals=snap.tasks.filter(t=>t.date===d&&t.status!=="cancelled").map(t=>({s:Math.max(300,timeToMinutes(t.startTime)),e:Math.min(1380,timeToMinutes(t.endTime))})).filter(x=>x.e>x.s).sort((a,b)=>a.s-b.s);
    let merged=0;let curS=-1,curE=-1;
    for(const iv of intervals){if(iv.s>curE){if(curE>curS)merged+=curE-curS;curS=iv.s;curE=iv.e;}else curE=Math.max(curE,iv.e);}
    if(curE>curS)merged+=curE-curS;
    unionMinutes+=merged;daily.push({date:d,scheduled:merged,free:Math.max(0,1080-merged)});
  }
  const focusIn=snap.focusSessions.filter(s=>inPeriod(dateOfIso(s.endedAt),p.start,p.end));
  const byCat=new Map<string,number>();
  for(const t of inRange)byCat.set(t.category,(byCat.get(t.category)??0)+durationOf(t));
  return{scheduledMinutes,unionMinutes,freeMinutes:Math.max(0,days*1080-unionMinutes),utilizationPercent:days?Math.min(100,Math.round(unionMinutes/(days*1080)*100)):0,completedScheduledMinutes:inRange.filter(t=>t.status==="completed").reduce((s,t)=>s+durationOf(t),0),rescheduledCount:flexibleReschedules(rescheduleCount),flexibleTasks:inRange.filter(t=>t.schedulingType==="flexible").length,focusMinutes:focusIn.filter(s=>s.phase==="focus"||s.phase==="custom-focus").reduce((s,x)=>s+x.actualMinutes,0),breakMinutes:focusIn.filter(s=>s.phase.includes("break")).reduce((s,x)=>s+x.actualMinutes,0),byCategory:[...byCat.entries()].map(([category,minutes])=>({category,minutes})).sort((a,b)=>b.minutes-a.minutes),daily};
}
function flexibleReschedules(n:number){return Math.max(0,n);}

export function goalsHabitsSummary(snap:AnalyticsSnapshot,todayKey:string,prefs:GoalsHabitsPreferences){
  const ga=computeGoalAnalytics(snap.goals,snap.tasks,[],todayKey);
  const ha=computeHabitAnalytics(snap.habits,snap.habitEntries,todayKey,prefs);
  return{goals:ga,habits:ha};
}
export function healthSummary(snap:AnalyticsSnapshot,p:Pick<AnalyticsPeriod,"start"|"end">){
  const r=healthRange(p.start,p.end,snap.healthActivities,snap.waterEntries,snap.sleepRecords,snap.meals);
  const steps=snap.healthActivities.filter(a=>inPeriod(a.date,p.start,p.end)&&a.steps!==null).reduce((s,a)=>s+(a.steps??0),0);
  const stepsDays=new Set(snap.healthActivities.filter(a=>inPeriod(a.date,p.start,p.end)&&a.steps!==null).map(a=>a.date)).size;
  const sleepMins=snap.sleepRecords.filter(s=>inPeriod(s.date,p.start,p.end)).map(sleepDurationMinutes);
  return{range:r,steps,stepsDays,averageSleepMinutes:sleepMins.length?Math.round(sleepMins.reduce((a,b)=>a+b,0)/sleepMins.length):null,measurements:snap.measurements.filter(m=>inPeriod(m.date,p.start,p.end)).length,exerciseDays:r.daysWithActivity};
}
export function moneySummary(snap:AnalyticsSnapshot,p:Pick<AnalyticsPeriod,"start"|"end">,defaultCurrency:string){
  const totals=totalsForRange(snap.transactions,p.start,p.end);
  const main=totalForCurrency(totals,defaultCurrency);
  const budgetsActive=snap.budgets.filter(b=>b.status==="active"&&b.currency===defaultCurrency&&b.startDate<=p.end&&b.endDate>=p.start);
  const budgetStatuses=budgetsActive.map(b=>budgetStatus(b,snap.transactions));
  const recurringMonthly=snap.recurring.filter(r=>r.status==="active"&&r.kind==="expense"&&r.currency===defaultCurrency).reduce((s,r)=>s+monthlyNormalizedMinor(r.amountMinor,r.frequency,r.intervalCount),0);
  const subsMonthly=snap.subscriptions.filter(s=>s.status==="active"&&s.currency===defaultCurrency).reduce((s,x)=>s+subscriptionMonthlyMinor(x),0);
  const savingsMinor=snap.savingsGoals.filter(g=>g.currency===defaultCurrency&&g.status==="active").reduce((s,g)=>s+savingsProgress(g,snap.savingsContributions).currentMinor,0);
  return{totals,main,balance:balanceFor(snap.transactions,defaultCurrency,p.end),budgetStatuses,recurringMonthlyMinor:recurringMonthly,subscriptionsMonthlyMinor:subsMonthly,savingsMinor,expectedRecurring:snap.recurring.filter(r=>r.status==="active").length,debtCurrencies:[...new Set(snap.debts.map(d=>d.currency))],outstandingByCurrency:0};
}
export function readingSummary(snap:AnalyticsSnapshot,p:Pick<AnalyticsPeriod,"start"|"end">,todayKey:string){
  const goalsProgress=snap.readingGoals.filter(g=>g.status==="active").map(g=>({goal:g,...readingGoalProgress(g,snap.books,snap.readingSessions)}));
  return{completed:booksCompletedInRange(snap.books,p.start,p.end),currentlyReading:snap.books.filter(b=>b.status==="currently-reading").length,pages:pagesInRange(snap.readingSessions,snap.books,p.start,p.end),readingMs:readingMsInRange(snap.readingSessions,p.start,p.end),streak:readingStreak(snap.readingSessions,todayKey),goalsProgress,sessionsFinished:snap.readingSessions.filter(s=>s.status==="finished"&&inPeriod(dateOfIso(s.startedAt),p.start,p.end)).length};
}
export function journalSummary(snap:AnalyticsSnapshot,p:Pick<AnalyticsPeriod,"start"|"end">,todayKey:string){
  const inRange=snap.journalEntries.filter(e=>inPeriod(e.date,p.start,p.end));
  return{entries:inRange.length,total:snap.journalEntries.length,streak:writingStreak(snap.journalEntries,todayKey),consistency:consistencyPercent(snap.journalEntries,p.end,Math.max(1,Math.round((parseDateKey0(p.end)-parseDateKey0(p.start))/86400000)+1)),gratitude:snap.gratitude.filter(g=>inPeriod(g.date,p.start,p.end)).length,reflections:reflectionCompletion(snap.reflections,p.start,p.end),moods:snap.moods.filter(m=>inPeriod(m.date,p.start,p.end)).length,favourites:snap.journalEntries.filter(e=>e.favourite).length};
}
function parseDateKey0(k:string){const[y,m,d]=k.split("-").map(Number);return new Date(y??2000,(m??1)-1,d??1,12).getTime();}
export function familySummary(snap:AnalyticsSnapshot,p:Pick<AnalyticsPeriod,"start"|"end">,todayKey:string){
  const household=snap.tasks.filter(isHouseholdTask);
  const completed=household.filter(t=>t.status==="completed"&&inPeriod(taskCompletedDate(t),p.start,p.end));
  const events=snap.familyEvents.filter(e=>inPeriod(e.date,p.start,p.end));
  const familyGoals=snap.goals.filter(g=>g.category==="family");
  return{members:snap.familyMembers.length,householdCompleted:completed.length,householdPending:household.filter(t=>t.status!=="completed"&&t.status!=="cancelled").length,events:events.length,upcomingEvents:snap.familyEvents.filter(e=>e.date>=todayKey).length,familyGoals:familyGoals.length,familyGoalProgress:familyGoals.filter(g=>g.status==="completed").length,householdExpenses:snap.transactions.filter(t=>t.kind==="expense"&&(t.familyMemberId!=null||t.tags.includes("household"))&&inPeriod(t.date,p.start,p.end)).length};
}
export function calendarActivity(snap:AnalyticsSnapshot,p:Pick<AnalyticsPeriod,"start"|"end">){
  let occurrences:ReturnType<typeof expandEvents>=[];
  try{occurrences=expandEvents(snap.calendarEvents,p.start,p.end);}catch{occurrences=[];}
  return{occurrences:occurrences.length,tasks:snap.tasks.filter(t=>inPeriod(t.date,p.start,p.end)).length};
}
export function focusStatsAll(snap:AnalyticsSnapshot){
  return computeFocusStats(snap.focusSessions);
}
export { computeGoalProgress };
