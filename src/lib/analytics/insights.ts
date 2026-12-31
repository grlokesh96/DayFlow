import { addDaysToKey } from "../task-utils";
import type { AnalyticsPeriod, AnalyticsSnapshot, Insight } from "../../types/analytics";
import { healthSummary, productivitySummary, moneySummary, readingSummary, journalSummary } from "./engine";
import { budgetStatus } from "../money/analytics";
import { inPeriod } from "./ranges";
import { taskCompletedDate } from "./engine";

/** Transparent rule-based observations. Each carries its supporting counts + range. No causal/predictive claims. */
export function generateInsights(snap:AnalyticsSnapshot,p:AnalyticsPeriod,prev:Pick<AnalyticsPeriod,"start"|"end">,todayKey:string,defaultCurrency:string):Insight[]{
  const out:Insight[]=[];
  const days=Math.max(1,Math.round((Date.parse(p.end)-Date.parse(p.start))/86400000)+1);
  const cur=productivitySummary(snap,p,todayKey,days);
  const prv=productivitySummary(snap,prev,todayKey,days);
  if(cur.completed>prv.completed&&prv.completed>0)out.push({key:"tasks-up",category:"Productivity",text:`You completed more tasks this period (${cur.completed}) than in the previous period (${prv.completed}).`,support:`Completed tasks · ${p.start} – ${p.end} vs ${prev.start} – ${prev.end}`});
  else if(cur.completed<prv.completed&&cur.completed>=0&&prv.completed>0)out.push({key:"tasks-down",category:"Productivity",text:`Fewer tasks were completed this period (${cur.completed}) than in the previous period (${prv.completed}).`,support:`Completed tasks · ${p.start} – ${p.end} vs ${prev.start} – ${prev.end}`});
  if(cur.overdue>=3)out.push({key:"overdue",category:"Productivity",text:`You have ${cur.overdue} overdue tasks that are still open.`,support:"Open tasks with a date before today"});
  const focusCur=cur.focusMinutes, focusPrev=prv.focusMinutes;
  if(focusCur>focusPrev&&focusPrev>0)out.push({key:"focus-up",category:"Focus",text:`Recorded focus time was higher this period (${focusCur} min) than the previous period (${focusPrev} min).`,support:"Finished focus sessions (actual minutes)"});
  const readCur=readingSummary(snap,p,todayKey), readPrev=readingSummary(snap,prev,todayKey);
  if(readCur.readingMs>readPrev.readingMs&&readPrev.readingMs>0)out.push({key:"reading-up",category:"Reading",text:`Reading time increased this period (${Math.round(readCur.readingMs/60000)} min vs ${Math.round(readPrev.readingMs/60000)} min previously).`,support:"Finished reading sessions in range"});
  const hasBooks=snap.books.length>0;
  const sevenAgo=addDaysToKey(todayKey,-6);
  const recentSessions=snap.readingSessions.filter(s=>s.status==="finished"&&s.startedAt.slice(0,10)>=sevenAgo).length;
  if(hasBooks&&recentSessions===0&&snap.books.some(b=>b.status==="currently-reading"))out.push({key:"reading-inactive",category:"Reading",text:"You have a book in progress but no finished reading session in the last 7 days.",support:`Finished sessions since ${sevenAgo}`});
  const money=moneySummary(snap,p,defaultCurrency);
  for(const bs of money.budgetStatuses){
    if(bs.status==="exceeded")out.push({key:`budget-exceeded-${bs.budget.id}`,category:"Money",text:`“${bs.budget.name}” is over its budget for this period.`,support:`Budget ${bs.budget.startDate} – ${bs.budget.endDate} · spending from expense records`});
    else if(bs.status==="approaching")out.push({key:`budget-approaching-${bs.budget.id}`,category:"Money",text:`“${bs.budget.name}” is approaching its budget limit (${bs.utilizationPercent}% used).`,support:`Budget ${bs.budget.startDate} – ${bs.budget.endDate} · spending from expense records`});
  }
  const health=healthSummary(snap,p);
  if(health.range.daysWithActivity>0&&snap.healthActivities.length>0)out.push({key:"health-activity",category:"Health",text:`You recorded activity on ${health.range.daysWithActivity} day${health.range.daysWithActivity===1?"":"s"} in this period (${health.range.totalExerciseMinutes} minutes total).`,support:`Recorded activities · ${p.start} – ${p.end}`});
  const journal=journalSummary(snap,p,todayKey);
  if(journal.entries>0)out.push({key:"journal-active",category:"Journal",text:`You wrote ${journal.entries} journal entr${journal.entries===1?"y":"ies"} in this period (consistency ${journal.consistency}%).`,support:`Entries dated ${p.start} – ${p.end}`});
  else if(snap.journalEntries.length>0)out.push({key:"journal-inactive",category:"Journal",text:"No journal entries were recorded in this period.",support:`Entries dated ${p.start} – ${p.end}`});
  const completedHabitsToday=snap.habitEntries.filter(e=>e.date===todayKey&&e.completed).length;
  if(completedHabitsToday>0)out.push({key:"habits-today",category:"Habits",text:`${completedHabitsToday} habit${completedHabitsToday===1?" is":"s are"} marked complete today.`,support:`Habit entries dated ${todayKey}`});
  void inPeriod; void taskCompletedDate;
  for(const b of snap.budgets)void budgetStatus(b,snap.transactions);
  return out;
}
