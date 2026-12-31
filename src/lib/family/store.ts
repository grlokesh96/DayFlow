"use client";
import { createCollectionStore } from "../local-store";
import { storage, STORAGE_KEYS } from "../storage";
import { sanitizeFamilyEvents, sanitizeFamilyMembers } from "./sanitize";
import type { FamilyEvent, FamilyMember } from "../../types/family";
import { addCalendarEvent, deleteCalendarEvent, getCalendarEventsSnapshot, updateCalendarEvent } from "../calendar/events-store";
import type { CalendarRecurrenceRule } from "../../types/calendar";

export const familyMembersStore = createCollectionStore<FamilyMember>(STORAGE_KEYS.familyMembers, sanitizeFamilyMembers, m=>m.id);
export const familyEventsStore = createCollectionStore<FamilyEvent>(STORAGE_KEYS.familyEvents, sanitizeFamilyEvents, e=>e.id);
export function useFamilyMembers(){return familyMembersStore.useItems();}
export function useFamilyEvents(){return familyEventsStore.useItems();}

function recurrenceRule(ev:FamilyEvent):CalendarRecurrenceRule|null{
  if(ev.recurrence==="none")return null;
  return {frequency:ev.recurrence,interval:1,startsOn:ev.date,until:null,count:null};
}
/** Create-or-update the single linked calendar event for a family event (no duplicates on edit). */
export function syncFamilyEventCalendar(ev:FamilyEvent){
  const nameById=new Map(familyMembersStore.getItems().map(m=>[m.id,m.name]));
  const who=ev.memberIds.map(id=>nameById.get(id)).filter(Boolean).join(", ");
  const patch={
    title:ev.title,description:[ev.description,who?`Family: ${who}`:""].filter(Boolean).join(" · "),category:"family",
    startDate:ev.date,startTime:ev.allDay?"00:00":ev.startTime,endDate:ev.date,endTime:ev.allDay?"23:59":(ev.endTime>ev.startTime?ev.endTime:ev.startTime),
    location:"",color:"clay" as const,allDay:ev.allDay,recurrence:recurrenceRule(ev),reminders:[] as never[],notes:ev.notes||"",
  };
  if(ev.calendarEventId&&getCalendarEventsSnapshot().some(e=>e.id===ev.calendarEventId)){
    updateCalendarEvent(ev.calendarEventId,patch);return ev.calendarEventId;
  }
  const created=addCalendarEvent(patch);
  familyEventsStore.updateItem(ev.id,{calendarEventId:created.id});
  return created.id;
}
export function removeFamilyEvent(id:string){
  const ev=familyEventsStore.getItems().find(e=>e.id===id);
  if(ev?.calendarEventId)deleteCalendarEvent(ev.calendarEventId);
  familyEventsStore.removeItem(id);
}
/** Deleting a member unassigns their tasks/events references (records kept, link removed). Caller handles task unassign. */
export function removeFamilyMember(id:string){
  familyMembersStore.removeItem(id);
  for(const ev of familyEventsStore.getItems()){
    if(ev.memberIds.includes(id))familyEventsStore.updateItem(ev.id,{memberIds:ev.memberIds.filter(m=>m!==id)});
  }
}
export function clearAllFamilyData(){
  for(const ev of familyEventsStore.getItems()){if(ev.calendarEventId)deleteCalendarEvent(ev.calendarEventId);}
  familyEventsStore.setItems([]);familyMembersStore.setItems([]);
  storage.remove(STORAGE_KEYS.familyPreferences);
}
export function readFamilyExport(){
  return{exportedAt:new Date().toISOString(),members:familyMembersStore.getItems(),familyEvents:familyEventsStore.getItems(),preferences:storage.get<unknown>(STORAGE_KEYS.familyPreferences,null),note:"Household tasks are DayFlow tasks (category Family) and household expenses are Money transactions tagged household — export those from Tasks/Money backups."};
}
