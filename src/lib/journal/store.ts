"use client";
import { createCollectionStore } from "../local-store";
import { storage, STORAGE_KEYS } from "../storage";
import { sanitizeGratitudeEntries, sanitizeJournalEntries, sanitizeMoodRecords, sanitizePersonalMemories, sanitizeReflectionEntries, sanitizeWritingPrompts } from "./sanitize";
import type { GratitudeEntry, JournalEntry, MoodRecord, PersonalMemory, ReflectionEntry, WritingPrompt } from "../../types/journal";
import { newJournalId } from "./config";
import { addCalendarEvent, deleteCalendarEvent, getCalendarEventsSnapshot, updateCalendarEvent } from "../calendar/events-store";

export const journalEntriesStore = createCollectionStore<JournalEntry>(STORAGE_KEYS.journalEntries, sanitizeJournalEntries, e=>e.id);
export const moodRecordsStore = createCollectionStore<MoodRecord>(STORAGE_KEYS.moodRecords, sanitizeMoodRecords, m=>m.id);
export const gratitudeEntriesStore = createCollectionStore<GratitudeEntry>(STORAGE_KEYS.gratitudeEntries, sanitizeGratitudeEntries, g=>g.id);
export const reflectionEntriesStore = createCollectionStore<ReflectionEntry>(STORAGE_KEYS.reflectionEntries, sanitizeReflectionEntries, r=>r.id);
export const writingPromptsStore = createCollectionStore<WritingPrompt>(STORAGE_KEYS.writingPrompts, sanitizeWritingPrompts, p=>p.id);
export const personalMemoriesStore = createCollectionStore<PersonalMemory>(STORAGE_KEYS.personalMemories, sanitizePersonalMemories, m=>m.id);

export function useJournalEntries(){return journalEntriesStore.useItems();}
export function useMoodRecords(){return moodRecordsStore.useItems();}
export function useGratitudeEntries(){return gratitudeEntriesStore.useItems();}
export function useReflectionEntries(){return reflectionEntriesStore.useItems();}
export function useCustomPrompts(){return writingPromptsStore.useItems();}
export function usePersonalMemories(){return personalMemoriesStore.useItems();}

export function getJournalSnapshot(){
  return{entries:journalEntriesStore.getItems(),moods:moodRecordsStore.getItems(),gratitude:gratitudeEntriesStore.getItems(),reflections:reflectionEntriesStore.getItems(),customPrompts:writingPromptsStore.getItems(),memories:personalMemoriesStore.getItems()};
}
/** One mood per day — upsert by date, never duplicates. */
export function setMoodForDate(date:string,mood:string,note:string,entryId:string|null):MoodRecord{
  const existing=moodRecordsStore.getItems().find(m=>m.date===date);
  const stamp=new Date().toISOString();
  if(existing){moodRecordsStore.updateItem(existing.id,{mood,note,entryId:entryId??existing.entryId,updatedAt:stamp});return{...existing,mood,note,entryId:entryId??existing.entryId,updatedAt:stamp};}
  const rec:MoodRecord={id:newJournalId("mood"),date,mood,note,entryId,createdAt:stamp,updatedAt:stamp};
  moodRecordsStore.addItem(rec);return rec;
}
export function moodForDate(date:string):MoodRecord|null{
  return moodRecordsStore.getItems().find(m=>m.date===date)??null;
}
/** Autosave helper: create-once then update the same draft entry (stable id). */
export function autosaveEntry(entry:JournalEntry){
  const exists=journalEntriesStore.getItems().some(e=>e.id===entry.id);
  const stamped={...entry,updatedAt:new Date().toISOString()};
  if(exists)journalEntriesStore.updateItem(entry.id,stamped);else journalEntriesStore.addItem(stamped);
  return stamped;
}
/** Optional calendar link for a memory: create-or-update one event, no duplicates. */
export function syncMemoryCalendar(memory:PersonalMemory){
  const patch={title:memory.title,description:memory.description,category:"personal",startDate:memory.date,startTime:"09:00",endDate:memory.date,endTime:"10:00",location:"",color:"lilac" as const,allDay:false,recurrence:null,reminders:[] as never[],notes:memory.tags.map(t=>`#${t}`).join(" ")};
  if(memory.calendarEventId&&getCalendarEventsSnapshot().some(e=>e.id===memory.calendarEventId)){updateCalendarEvent(memory.calendarEventId,patch);return memory.calendarEventId;}
  const created=addCalendarEvent(patch);personalMemoriesStore.updateItem(memory.id,{calendarEventId:created.id});return created.id;
}
export function removeMemory(id:string){
  const m=personalMemoriesStore.getItems().find(x=>x.id===id);
  if(m?.calendarEventId)deleteCalendarEvent(m.calendarEventId);
  personalMemoriesStore.removeItem(id);
}
export function clearAllJournalData(){
  for(const m of personalMemoriesStore.getItems()){if(m.calendarEventId)deleteCalendarEvent(m.calendarEventId);}
  journalEntriesStore.setItems([]);moodRecordsStore.setItems([]);gratitudeEntriesStore.setItems([]);reflectionEntriesStore.setItems([]);writingPromptsStore.setItems([]);personalMemoriesStore.setItems([]);
  storage.remove(STORAGE_KEYS.journalPreferences);
}
export function readJournalExport(){return{exportedAt:new Date().toISOString(),...getJournalSnapshot(),preferences:storage.get<unknown>(STORAGE_KEYS.journalPreferences,null)};}
export function restoreJournalBackup(raw:unknown):{entries:number;moods:number;gratitude:number;memories:number}{
  const v=((typeof raw==="object"&&raw!==null)?raw:{}) as Record<string,unknown>;
  const entries=sanitizeJournalEntries(v.entries);const moods=sanitizeMoodRecords(v.moods);const grat=sanitizeGratitudeEntries(v.gratitude);const refs=sanitizeReflectionEntries(v.reflections);const prompts=sanitizeWritingPrompts(v.customPrompts);const mems=sanitizePersonalMemories(v.memories);
  journalEntriesStore.setItems(entries);moodRecordsStore.setItems(moods);gratitudeEntriesStore.setItems(grat);reflectionEntriesStore.setItems(refs);writingPromptsStore.setItems(prompts);personalMemoriesStore.setItems(mems);
  return{entries:entries.length,moods:moods.length,gratitude:grat.length,memories:mems.length};
}
export function entryToMarkdown(e:JournalEntry):string{
  const lines=[`# ${e.title||"(Untitled entry)"}`,``,`Date: ${e.date} ${e.time}`,e.mood?`- Mood: ${e.mood}`:"",e.tags.length?`- Tags: ${e.tags.map(t=>`#${t}`).join(" ")}`:"",e.status==="draft"?"- Status: Draft (autosaved)":"- Status: Complete","",e.content.trim()||"(No content yet)"];
  return lines.filter(l=>l!=="").join("\n");
}
export function allEntriesToMarkdown(entries:JournalEntry[]):string{
  return entries.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(entryToMarkdown).join("\n\n---\n\n");
}
