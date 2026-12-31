import type { AnalyticsPeriod, AnalyticsSnapshot } from "../../types/analytics";
import { productivitySummary, timeSummary, healthSummary, moneySummary, readingSummary, journalSummary, familySummary, goalsHabitsSummary } from "./engine";
import type { GoalsHabitsPreferences } from "../../types/goals";
import { readingGoalProgress } from "../books/analytics";
import { consistencyPercent } from "../journal/analytics";

export interface ScoreCategory{ id:string; label:string; score:number|null; explanation:string; hasData:boolean; }
/**
 * Transparent indicators (0–100) or null when a module has no recorded data.
 * Missing data is excluded from the overall mean — never scored as zero.
 */
export function computeScorecard(snap:AnalyticsSnapshot,p:AnalyticsPeriod,todayKey:string,habitPrefs:GoalsHabitsPreferences,days:number):ScoreCategory[]{
  const prod=productivitySummary(snap,p,todayKey,days);
  const time=timeSummary(snap,p,0,days);
  const gh=goalsHabitsSummary(snap,todayKey,habitPrefs);
  const health=healthSummary(snap,p);
  const money=moneySummary(snap,p,"INR"); // placeholder replaced below by caller currency via totals-independent ratios
  void money;
  const reading=readingSummary(snap,p,todayKey);
  void journalSummary;
  const family=familySummary(snap,p,todayKey);
  const readingGoalPct=reading.goalsProgress.length?Math.round(reading.goalsProgress.reduce((s,g)=>s+g.percent,0)/reading.goalsProgress.length):null;
  const savingsTargets=snap.savingsGoals.filter(g=>g.status==="active");
  const savingsPct=savingsTargets.length?Math.round(savingsTargets.reduce((s,g)=>{const cur=snap.savingsContributions.filter(c=>c.savingsGoalId===g.id&&c.kind==="contribution").reduce((a,c)=>a+c.amountMinor,0)-snap.savingsContributions.filter(c=>c.savingsGoalId===g.id&&c.kind==="withdrawal").reduce((a,c)=>a+c.amountMinor,0);return s+(g.targetMinor?Math.min(100,cur/g.targetMinor*100):0);},0)/savingsTargets.length):null;
  const budgetPct=moneySummaryCurrency(snap,p);
  const cats:ScoreCategory[]=[
    {id:"productivity",label:"Productivity",score:prod.completionRate,explanation:"Tasks completed in period ÷ tasks created in period (same-period tasks).",hasData:prod.created>0},
    {id:"time",label:"Time Management",score:time.utilizationPercent,explanation:"Scheduled timeline union (05:00–23:00) as a share of available time. Planned time, not actual time spent. Recorded focus/break shown separately.",hasData:time.scheduledMinutes>0},
    {id:"goals",label:"Goals",score:gh.goals.totalGoals?gh.goals.overallProgress:null,explanation:"Average progress across all goals (existing goal analytics).",hasData:gh.goals.totalGoals>0},
    {id:"habits",label:"Habits",score:gh.habits.todayCompletionPercent||gh.habits.weeklyConsistency,explanation:"Today's habit completion %, falling back to weekly consistency when nothing is scheduled today.",hasData:gh.habits.totalHabits>0},
    {id:"health",label:"Health",score:health.range.daysWithActivity?Math.min(100,Math.round(health.exerciseDays/Math.max(1,days)*100)):null,explanation:"Share of days in period with a recorded activity. No medical interpretation.",hasData:health.range.activityCount>0},
    {id:"money",label:"Money",score:budgetPct,explanation:"Average budget headroom: 100 − average budget utilization across active budgets (currency-specific, first currency with budgets). Null when no budgets exist — spending habits are not inferred.",hasData:budgetPct!==null},
    {id:"reading",label:"Reading",score:readingGoalPct,explanation:"Average progress of active reading goals. Null when no reading goal is set.",hasData:readingGoalPct!==null},
    {id:"journal",label:"Journaling",score:snap.journalEntries.length?consistencyPercent(snap.journalEntries,p.end,Math.min(days,30)):null,explanation:"Share of recent days with a journal entry (up to last 30 days of the period).",hasData:snap.journalEntries.length>0},
    {id:"family",label:"Family",score:family.householdCompleted+family.householdPending>0?Math.round(family.householdCompleted/Math.max(1,family.householdCompleted+family.householdPending)*100):null,explanation:"Completed household tasks ÷ (completed + pending household tasks) in period.",hasData:family.householdCompleted+family.householdPending>0},
  ];
  void savingsPct;
  return cats;
}
function moneySummaryCurrency(snap:AnalyticsSnapshot,p:AnalyticsPeriod):number|null{
  // Use any currency with active budgets; utilization is currency-local so no mixing occurs.
  const currencies=[...new Set(snap.budgets.filter(b=>b.status==="active"&&b.startDate<=p.end&&b.endDate>=p.start).map(b=>b.currency))];
  for(const cur of currencies){
    const m=moneySummary(snap,p,cur);
    if(m.budgetStatuses.length)return Math.max(0,100-Math.round(m.budgetStatuses.reduce((s,b)=>s+b.utilizationPercent,0)/m.budgetStatuses.length));
  }
  return null;
}
export function overallScore(cats:ScoreCategory[]):number|null{
  const vals=cats.filter(c=>c.score!==null).map(c=>c.score as number);
  return vals.length?Math.round(vals.reduce((a,b)=>a+b,0)/vals.length):null;
}
export { readingGoalProgress };
