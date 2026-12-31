import type { ActivityCategory, HealthPreferences, MealCategory, SleepQuality } from "../../types/health";
export const ACTIVITY_LABELS: Record<ActivityCategory,string> = {walking:"Walking",running:"Running",cycling:"Cycling","gym-workout":"Gym workout","strength-training":"Strength training",yoga:"Yoga",meditation:"Meditation",swimming:"Swimming",sports:"Sports",other:"Other"};
export const MEAL_LABELS: Record<MealCategory,string> = {breakfast:"Breakfast",lunch:"Lunch",dinner:"Dinner",snacks:"Snacks",other:"Other"};
export const SLEEP_QUALITY_LABELS: Record<SleepQuality,string> = {poor:"Poor",fair:"Fair",good:"Good","very-good":"Very Good",excellent:"Excellent"};
export const WATER_QUICK_AMOUNTS = [150,250,350,500];
export function newHealthId(prefix:string):string{ if(typeof crypto!=="undefined"&&"randomUUID" in crypto) return `${prefix}-${crypto.randomUUID()}`; return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,9)}`; }
export const DEFAULT_HEALTH_PREFERENCES: HealthPreferences = {
  waterTargetMl:2000, waterUnit:"ml", activityTargetMinutes:30, sleepTargetMinutes:480,
  weightUnit:"kg", lengthUnit:"cm", distanceUnit:"km", waterHabitId:null,
  reminders:[
    {id:"health-reminder-water",kind:"water",label:"Drink water",time:"10:00",enabled:false},
    {id:"health-reminder-exercise",kind:"exercise",label:"Exercise",time:"17:00",enabled:false},
    {id:"health-reminder-walking",kind:"walking",label:"Walk",time:"08:00",enabled:false},
    {id:"health-reminder-sleep",kind:"sleep",label:"Wind down for sleep",time:"22:00",enabled:false},
    {id:"health-reminder-meal",kind:"meal",label:"Log a meal",time:"19:00",enabled:false},
  ],
};
export function formatWater(ml:number, unit:HealthPreferences["waterUnit"]):string{
  if(unit==="oz") return `${Math.round(ml/29.5735)} oz`;
  if(unit==="liters") return `${(ml/1000).toFixed(2)} L`;
  return `${Math.round(ml)} ml`;
}
export function mlToDisplay(ml:number, unit:HealthPreferences["waterUnit"]):number{
  if(unit==="oz") return Math.round((ml/29.5735)*10)/10;
  if(unit==="liters") return Math.round((ml/100)/10)/10;
  return Math.round(ml);
}
export function displayToMl(v:number, unit:HealthPreferences["waterUnit"]):number{
  if(unit==="oz") return Math.round(v*29.5735);
  if(unit==="liters") return Math.round(v*1000);
  return Math.round(v);
}
export function formatSleepMinutes(min:number|null):string{
  if(min===null) return "—";
  const h=Math.floor(min/60), m=min%60;
  return h===0?`${m}m`:`${h}h${m?` ${m}m`:""}`;
}
