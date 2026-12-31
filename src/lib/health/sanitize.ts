import { isValidDateKey } from "../task-utils";
import { ACTIVITY_CATEGORIES, MEAL_CATEGORIES, type ActivityCategory, type BodyMeasurement, type HealthActivity, type HealthPreferences, type HealthReminderConfig, type HealthReminderKind, type Intensity, type MealCategory, type MealRecord, type SleepQuality, type SleepRecord, type WaterEntry, type WellnessJournalEntry } from "../../types/health";
import { DEFAULT_HEALTH_PREFERENCES } from "./config";
const TIME_RE=/^([01]\d|2[0-3]):[0-5]\d$/;
function obj(v:unknown):Record<string,unknown>|null{return typeof v==="object"&&v!==null?v as Record<string,unknown>:null;}
function str(v:unknown,max=2000){return typeof v==="string"?v.slice(0,max):"";}
function optNum(v:unknown,min:number,max:number):number|null{return typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max?v:null;}
function num(v:unknown,fallback:number,min:number,max:number){return typeof v==="number"&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):fallback;}
function link(v:unknown):string|null{return typeof v==="string"&&v.trim()?v.slice(0,128):null;}
function base(v:Record<string,unknown>,seen:Set<string>){const id=typeof v.id==="string"?v.id:""; if(!id||seen.has(id))return null; seen.add(id); return id;}
export function sanitizeActivities(raw:unknown):HealthActivity[]{
  if(!Array.isArray(raw))return[]; const seen=new Set<string>();const out:HealthActivity[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const date=typeof v.date==="string"?v.date:"";const name=str(v.name,160).trim();const startTime=str(v.startTime,5);
    if(!id||!name||!isValidDateKey(date)||!TIME_RE.test(startTime))continue;
    const cat=ACTIVITY_CATEGORIES.includes(v.category as ActivityCategory)?v.category as ActivityCategory:"other";
    const intensity: Intensity = (v.intensity==="low"||v.intensity==="high"||v.intensity==="moderate") ? (v.intensity as Intensity) : "moderate";
    out.push({id,name,category:cat,date,startTime,durationMinutes:Math.round(num(v.durationMinutes,0,0,24*60)),distance:optNum(v.distance,0,100000),distanceUnit:v.distanceUnit==="mi"?"mi":"km",intensity,calories:optNum(v.calories,0,100000),steps:optNum(v.steps,0,1000000),notes:str(v.notes,2000),habitId:link(v.habitId),goalId:link(v.goalId),calendarEventId:link(v.calendarEventId),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
export function sanitizeWaterEntries(raw:unknown):WaterEntry[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:WaterEntry[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const date=str(v.date,10);const time=str(v.time,5);const amt=optNum(v.amountMl,1,10000);
    if(!id||!isValidDateKey(date)||!TIME_RE.test(time)||amt===null)continue;
    out.push({id,date,time,amountMl:Math.round(amt),note:str(v.note,500),habitId:link(v.habitId),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
const QUALITIES:SleepQuality[]=["poor","fair","good","very-good","excellent"];
export function sanitizeSleepRecords(raw:unknown):SleepRecord[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:SleepRecord[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const date=str(v.date,10);const bed=str(v.bedTime,5);const wake=str(v.wakeTime,5);
    if(!id||!isValidDateKey(date)||!TIME_RE.test(bed)||!TIME_RE.test(wake)||bed===wake)continue;
    out.push({id,date,bedTime:bed,wakeTime:wake,quality:QUALITIES.includes(v.quality as SleepQuality)?v.quality as SleepQuality:"good",notes:str(v.notes,2000),habitId:link(v.habitId),goalId:link(v.goalId),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
export function sanitizeMeals(raw:unknown):MealRecord[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:MealRecord[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const date=str(v.date,10);const time=str(v.time,5);const name=str(v.name,160).trim();
    if(!id||!name||!isValidDateKey(date)||!TIME_RE.test(time))continue;
    out.push({id,name,category:MEAL_CATEGORIES.includes(v.category as MealCategory)?v.category as MealCategory:"other",date,time,foods:str(v.foods,1000),quantity:str(v.quantity,300),calories:optNum(v.calories,0,100000),proteinG:optNum(v.proteinG,0,10000),carbsG:optNum(v.carbsG,0,10000),fatG:optNum(v.fatG,0,10000),notes:str(v.notes,2000),habitId:link(v.habitId),goalId:link(v.goalId),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
export function sanitizeMeasurements(raw:unknown):BodyMeasurement[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:BodyMeasurement[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const date=str(v.date,10);
    if(!id||!isValidDateKey(date))continue;
    const rec:BodyMeasurement={id,date,weightKg:optNum(v.weightKg,0,1000),heightCm:optNum(v.heightCm,0,300),waistCm:optNum(v.waistCm,0,500),chestCm:optNum(v.chestCm,0,500),bodyFatPercent:optNum(v.bodyFatPercent,0,100),notes:str(v.notes,2000),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)};
    if([rec.weightKg,rec.heightCm,rec.waistCm,rec.chestCm,rec.bodyFatPercent].every(x=>x===null))continue;
    out.push(rec);}
  return out;
}
export function sanitizeJournalEntries(raw:unknown):WellnessJournalEntry[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:WellnessJournalEntry[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const date=str(v.date,10);const reflection=str(v.reflection,4000);
    if(!id||!isValidDateKey(date)||!reflection.trim())continue;
    const lv=(x:unknown)=>typeof x==="number"&&x>=1&&x<=5?Math.round(x):null;
    out.push({id,date,reflection,energyLevel:lv(v.energyLevel),mood:lv(v.mood),observations:str(v.observations,2000),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
const KINDS:HealthReminderKind[]=["water","exercise","walking","sleep","meal","custom"];
export function sanitizeHealthPreferences(raw:unknown):HealthPreferences{
  const v=obj(raw); const d=DEFAULT_HEALTH_PREFERENCES;
  if(!v) return {...d,reminders:d.reminders.map(r=>({...r}))};
  const reminders:HealthReminderConfig[]=[];
  const seen=new Set<string>();
  if(Array.isArray(v.reminders)) for(const e of v.reminders){const r=obj(e);if(!r)continue;const id=str(r.id,128);if(!id||seen.has(id))continue;seen.add(id);
    reminders.push({id,kind:KINDS.includes(r.kind as HealthReminderKind)?r.kind as HealthReminderKind:"custom",label:str(r.label,120)||"Wellness reminder",time:TIME_RE.test(str(r.time,5))?str(r.time,5):"09:00",enabled:r.enabled!==false});}
  return {
    waterTargetMl:Math.round(num(v.waterTargetMl,d.waterTargetMl,0,20000))||d.waterTargetMl,
    waterUnit:v.waterUnit==="oz"||v.waterUnit==="liters"?v.waterUnit:"ml",
    activityTargetMinutes:Math.round(num(v.activityTargetMinutes,d.activityTargetMinutes,0,1440)),
    sleepTargetMinutes:Math.round(num(v.sleepTargetMinutes,d.sleepTargetMinutes,0,1440)),
    weightUnit:v.weightUnit==="lb"?"lb":"kg", lengthUnit:v.lengthUnit==="in"?"in":"cm", distanceUnit:v.distanceUnit==="mi"?"mi":"km",
    waterHabitId:link(v.waterHabitId), reminders: reminders.length?reminders:d.reminders.map(r=>({...r})),
  };
}
