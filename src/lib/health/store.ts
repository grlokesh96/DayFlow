"use client";
import { createCollectionStore } from "../local-store";
import { storage, STORAGE_KEYS } from "../storage";
import { sanitizeActivities, sanitizeJournalEntries, sanitizeMeals, sanitizeMeasurements, sanitizeSleepRecords, sanitizeWaterEntries } from "./sanitize";
import type { BodyMeasurement, HealthActivity, MealRecord, SleepRecord, WaterEntry, WellnessJournalEntry } from "../../types/health";
import { addCalendarEvent, deleteCalendarEvent, updateCalendarEvent, getCalendarEventsSnapshot } from "../calendar/events-store";
import { getHabitsSnapshot, saveHabitEntry } from "../habits/store";
import { timeToMinutes } from "../task-utils";
import { minutesToTime } from "../task-utils";

export const healthActivitiesStore = createCollectionStore<HealthActivity>(STORAGE_KEYS.healthActivities, sanitizeActivities, a=>a.id);
export const healthWaterStore = createCollectionStore<WaterEntry>(STORAGE_KEYS.healthWaterEntries, sanitizeWaterEntries, w=>w.id);
export const healthSleepStore = createCollectionStore<SleepRecord>(STORAGE_KEYS.healthSleepRecords, sanitizeSleepRecords, s=>s.id);
export const healthMealsStore = createCollectionStore<MealRecord>(STORAGE_KEYS.healthMeals, sanitizeMeals, m=>m.id);
export const healthMeasurementsStore = createCollectionStore<BodyMeasurement>(STORAGE_KEYS.healthMeasurements, sanitizeMeasurements, m=>m.id);
export const healthJournalStore = createCollectionStore<WellnessJournalEntry>(STORAGE_KEYS.healthJournalEntries, sanitizeJournalEntries, j=>j.id);

export function useHealthActivities(){return healthActivitiesStore.useItems();}
export function useWaterEntries(){return healthWaterStore.useItems();}
export function useSleepRecords(){return healthSleepStore.useItems();}
export function useMealRecords(){return healthMealsStore.useItems();}
export function useBodyMeasurements(){return healthMeasurementsStore.useItems();}
export function useWellnessJournal(){return healthJournalStore.useItems();}

export function getHealthSnapshot(){
  return {activities:healthActivitiesStore.getItems(), water:healthWaterStore.getItems(), sleep:healthSleepStore.getItems(), meals:healthMealsStore.getItems(), measurements:healthMeasurementsStore.getItems(), journal:healthJournalStore.getItems()};
}

/** Sync a linked habit without duplicating: saveHabitEntry is keyed by habit+date. */
export function syncHabitForActivity(activity:HealthActivity){
  if(!activity.habitId) return;
  const habit=getHabitsSnapshot().find(h=>h.id===activity.habitId); if(!habit) return;
  const total=healthActivitiesStore.getItems().filter(a=>a.habitId===activity.habitId&&a.date===activity.date).reduce((s,a)=>s+a.durationMinutes,0);
  const value = habit.trackingType==="boolean" ? undefined : total;
  saveHabitEntry(habit, activity.date, {value, completed: habit.trackingType==="boolean"? total>0 : undefined, note:`Recorded via Health: ${activity.name}`});
}
export function syncHabitForWater(habitId:string|null, date:string){
  if(!habitId) return;
  const habit=getHabitsSnapshot().find(h=>h.id===habitId); if(!habit) return;
  const all=healthWaterStore.getItems();
  const primary=all.filter(w=>w.date===date&&w.habitId===habitId).reduce((s,w)=>s+w.amountMl,0);
  const value = habit.trackingType==="boolean" ? undefined : primary;
  // For boolean habits, any water that day completes it; for numeric, total ml that day.
  saveHabitEntry(habit, date, {value, completed: habit.trackingType==="boolean"? primary>0:undefined, note:"Recorded via Health water tracking"});
}
export function syncHabitForSleep(record:SleepRecord){
  if(!record.habitId) return;
  const habit=getHabitsSnapshot().find(h=>h.id===record.habitId); if(!habit) return;
  saveHabitEntry(habit, record.date, {completed:true, note:"Sleep logged in Health"});
}
export function syncHabitForMeal(record:MealRecord){
  if(!record.habitId) return;
  const habit=getHabitsSnapshot().find(h=>h.id===record.habitId); if(!habit) return;
  saveHabitEntry(habit, record.date, {completed: habit.trackingType==="boolean"?true:undefined, value: habit.trackingType==="boolean"?undefined:1, note:`Meal logged in Health: ${record.name}`});
}

/** Create-or-update the single linked calendar event for an activity (no duplicates on edit). */
export function syncActivityCalendar(activity:HealthActivity, addToCalendar:boolean){
  const endMin=Math.min(23*60+59, timeToMinutes(activity.startTime)+Math.max(1,activity.durationMinutes));
  const patch={
    title: activity.name, description: activity.notes||"Recorded health activity", category:"health",
    startDate:activity.date, startTime:activity.startTime, endDate:activity.date, endTime:minutesToTime(endMin),
    location:"", color:"rose" as const, allDay:false, recurrence:null,
    reminders:[] as never[], notes: activity.notes||"",
  };
  if(activity.calendarEventId && getCalendarEventsSnapshot().some(e=>e.id===activity.calendarEventId)){
    if(addToCalendar) updateCalendarEvent(activity.calendarEventId, patch);
    else { deleteCalendarEvent(activity.calendarEventId); healthActivitiesStore.updateItem(activity.id,{calendarEventId:null}); return null; }
    return activity.calendarEventId;
  }
  if(!addToCalendar) return null;
  const ev=addCalendarEvent(patch);
  healthActivitiesStore.updateItem(activity.id,{calendarEventId:ev.id});
  return ev.id;
}
export function removeActivityWithCalendar(id:string){
  const a=healthActivitiesStore.getItems().find(x=>x.id===id);
  if(a?.calendarEventId) deleteCalendarEvent(a.calendarEventId);
  healthActivitiesStore.removeItem(id);
}
export function clearAllHealthData(){
  healthActivitiesStore.setItems([]); healthWaterStore.setItems([]); healthSleepStore.setItems([]); healthMealsStore.setItems([]); healthMeasurementsStore.setItems([]); healthJournalStore.setItems([]);
  storage.remove(STORAGE_KEYS.healthPreferences);
}
export function readHealthExport(){
  return {
    exportedAt:new Date().toISOString(), activities:healthActivitiesStore.getItems(), waterEntries:healthWaterStore.getItems(),
    sleepRecords:healthSleepStore.getItems(), meals:healthMealsStore.getItems(), measurements:healthMeasurementsStore.getItems(), journalEntries:healthJournalStore.getItems(),
    preferences: storage.get<unknown>(STORAGE_KEYS.healthPreferences, null),
  };
}
