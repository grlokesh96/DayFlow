import { addDaysToKey, timeToMinutes } from "../task-utils";
import type { BodyMeasurement, DailyHealthSummary, HealthActivity, HealthPreferences, HealthRangeAnalytics, MealRecord, SleepRecord, WaterEntry } from "../../types/health";

/** Sleep crossing midnight: wake <= bed means wake is on the next calendar day. */
export function sleepDurationMinutes(r: SleepRecord): number {
  const bed = timeToMinutes(r.bedTime); const wake = timeToMinutes(r.wakeTime);
  return wake > bed ? wake - bed : wake + 24*60 - bed;
}
export function sleepEndDateKey(r: SleepRecord): string {
  return timeToMinutes(r.wakeTime) > timeToMinutes(r.bedTime) ? r.date : addDaysToKey(r.date, 1);
}
export function dailySummary(date:string, activities:HealthActivity[], water:WaterEntry[], sleep:SleepRecord[], meals:MealRecord[], measurements:BodyMeasurement[], prefs:HealthPreferences):DailyHealthSummary{
  const dayActs = activities.filter(a=>a.date===date);
  const waterMl = water.filter(w=>w.date===date).reduce((s,w)=>s+w.amountMl,0);
  const exerciseMinutes = dayActs.reduce((s,a)=>s+a.durationMinutes,0);
  const stepsArr = dayActs.filter(a=>a.steps!==null).map(a=>a.steps as number);
  const sleepRec = sleep.find(s=>s.date===date) ?? sleep.find(s=>sleepEndDateKey(s)===date) ?? null;
  // Sleep attributed to its bedtime date primarily; fall back to wake date for display.
  const sleepMinutes = sleepRec ? sleepDurationMinutes(sleepRec) : null;
  const dayMeals = meals.filter(m=>m.date===date);
  const meas = [...measurements].filter(m=>m.date===date).sort((x,y)=>x.createdAt.localeCompare(y.createdAt))[0] ?? null;
  const breakdown = [
    {label:"Water target reached", done: prefs.waterTargetMl>0 && waterMl>=prefs.waterTargetMl},
    {label:"Activity target reached", done: prefs.activityTargetMinutes>0 && exerciseMinutes>=prefs.activityTargetMinutes},
    {label:"Sleep logged", done: sleepMinutes!==null},
    {label:"Meal logged", done: dayMeals.length>0},
  ];
  return {date, waterMl, waterPercent: prefs.waterTargetMl>0?Math.min(100,Math.round(waterMl/prefs.waterTargetMl*100)):0,
    exerciseMinutes, activityCount:dayActs.length, steps: stepsArr.length?stepsArr.reduce((s,x)=>s+x,0):null,
    sleepMinutes, sleepRecord:sleepRec, meals:dayMeals, activities:dayActs, measurements:meas,
    wellnessProgress: Math.round(breakdown.filter(b=>b.done).length/breakdown.length*100), wellnessBreakdown:breakdown};
}
export function rangeAnalytics(start:string,end:string, activities:HealthActivity[], water:WaterEntry[], sleep:SleepRecord[], meals:MealRecord[]):HealthRangeAnalytics{
  const daysArr:string[]=[]; let cur=start; let guard=0;
  while(cur<=end && guard++<400){daysArr.push(cur);cur=addDaysToKey(cur,1);}
  const inRange=(d:string)=>d>=start&&d<=end;
  const acts=activities.filter(a=>inRange(a.date)); const waters=water.filter(w=>inRange(w.date)); const sleeps=sleep.filter(s=>inRange(s.date)); const mealRecs=meals.filter(m=>inRange(m.date));
  const daily=daysArr.map(date=>{
    const sm=sleep.filter(s=>s.date===date);
    return {date, waterMl:waters.filter(w=>w.date===date).reduce((s,w)=>s+w.amountMl,0),
      exerciseMinutes:acts.filter(a=>a.date===date).reduce((s,a)=>s+a.durationMinutes,0),
      sleepMinutes: sm.length?sm.reduce((s,r)=>s+sleepDurationMinutes(r),0):null,
      meals:mealRecs.filter(m=>m.date===date).length, activities:acts.filter(a=>a.date===date).length};
  });
  const sleepMins=sleeps.map(sleepDurationMinutes);
  return {start,end,days:daysArr.length,totalExerciseMinutes:acts.reduce((s,a)=>s+a.durationMinutes,0),activityCount:acts.length,
    daysWithActivity:new Set(acts.map(a=>a.date)).size,
    averageSleepMinutes: sleepMins.length?Math.round(sleepMins.reduce((s,x)=>s+x,0)/sleepMins.length):null, sleepSessionCount:sleeps.length,
    totalWaterMl:waters.reduce((s,w)=>s+w.amountMl,0), daysWithWater:new Set(waters.map(w=>w.date)).size,
    averageWaterMlPerLoggedDay: new Set(waters.map(w=>w.date)).size?Math.round(waters.reduce((s,w)=>s+w.amountMl,0)/new Set(waters.map(w=>w.date)).size):0,
    mealCount:mealRecs.length, daysWithMeals:new Set(mealRecs.map(m=>m.date)).size, daily};
}
export function lastNDays(end:string,n:number):{start:string;end:string}{
  return {start:addDaysToKey(end,-(n-1)), end};
}
export function measurementTrend(ms:BodyMeasurement[], field:keyof BodyMeasurement){
  return [...ms].filter(m=>typeof m[field]==="number").sort((a,b)=>a.date.localeCompare(b.date)).map(m=>({date:m.date,value:m[field] as number}));
}
