import { isValidDateKey } from "../task-utils";
import type { GratitudeEntry, JournalCategory, JournalEntry, JournalPreferences, JournalReminderConfig, JournalReminderKind, MoodRecord, PersonalMemory, ReflectionEntry, ReflectionKind, WritingPrompt, WritingPromptCategory } from "../../types/journal";
import { DEFAULT_JOURNAL_PREFERENCES, DEFAULT_REFLECTION_QUESTIONS, MOODS, PROMPT_CATEGORY_LABELS } from "./config";
function obj(v:unknown):Record<string,unknown>|null{return typeof v==="object"&&v!==null?v as Record<string,unknown>:null;}
function str(v:unknown,max=20000):string{return typeof v==="string"?v.slice(0,v.startsWith("data:image")?400000:max):"";}
function base(v:Record<string,unknown>,seen:Set<string>):string|null{const id=typeof v.id==="string"?v.id:"";if(!id||seen.has(id))return null;seen.add(id);return id;}
const TIME_RE=/^([01]\d|2[0-3]):[0-5]\d$/;
function todayFallback(iso:unknown):string{ if(typeof iso==="string"&&iso.length>=10&&isValidDateKey(iso.slice(0,10)))return iso.slice(0,10); const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
function tags(v:unknown):string[]{return Array.isArray(v)?v.filter((x):x is string=>typeof x==="string").map(x=>x.slice(0,40)).slice(0,20):[];}
function images(v:unknown):string[]{return Array.isArray(v)?v.filter((x):x is string=>typeof x==="string"&&x.startsWith("data:image")).map(x=>x.slice(0,400000)).slice(0,3):[];}
export function sanitizeJournalEntries(raw:unknown):JournalEntry[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:JournalEntry[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);
    const title=str(v.title,300);const content=str(v.content);
    const hasImage=images(v.attachments).length>0;
    if(!id||(!title.trim()&&!content.trim()&&!hasImage))continue;
    // A completely empty draft shell (e.g. from an interrupted autosave) is dropped.
    out.push({id,title,content,date:typeof v.date==="string"&&isValidDateKey(v.date)?v.date:todayFallback(v.createdAt),time:TIME_RE.test(str(v.time,5))?str(v.time,5):"09:00",status:v.status==="complete"?"complete":"draft",categoryId:str(v.categoryId,64)||"daily",mood:typeof v.mood==="string"&&(MOODS as readonly string[]).includes(v.mood)?v.mood:null,tags:tags(v.tags),favourite:v.favourite===true,goalId:typeof v.goalId==="string"&&v.goalId?v.goalId:null,bookId:typeof v.bookId==="string"&&v.bookId?v.bookId:null,attachments:images(v.attachments),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
export function sanitizeMoodRecords(raw:unknown):MoodRecord[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const byDate=new Map<string,MoodRecord>();const out:MoodRecord[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const date=str(v.date,10);
    if(!id||!isValidDateKey(date)||typeof v.mood!=="string"||!(MOODS as readonly string[]).includes(v.mood))continue;
    const rec:MoodRecord={id,date,mood:v.mood,note:str(v.note,2000),entryId:typeof v.entryId==="string"&&v.entryId?v.entryId:null,createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)};
    // One mood per day: keep the most recently updated record for a date.
    const prev=byDate.get(date);
    if(prev){const i=out.indexOf(prev);if(i>=0)out.splice(i,1);}
    byDate.set(date,rec);out.push(rec);
  }
  return out;
}
export function sanitizeGratitudeEntries(raw:unknown):GratitudeEntry[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:GratitudeEntry[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const items=Array.isArray(v.items)?v.items.filter((x):x is string=>typeof x==="string").map(x=>x.slice(0,500)).filter(x=>x.trim()).slice(0,10):[];
    if(!id||items.length===0)continue;
    out.push({id,date:typeof v.date==="string"&&isValidDateKey(v.date)?v.date:todayFallback(v.createdAt),items,note:str(v.note,2000),entryId:typeof v.entryId==="string"&&v.entryId?v.entryId:null,createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
const REF_KINDS:ReflectionKind[]=["morning","evening","weekly","monthly"];
export function sanitizeReflectionEntries(raw:unknown):ReflectionEntry[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:ReflectionEntry[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);
    const answers=Array.isArray(v.answers)?v.answers.flatMap(a=>{const o=obj(a);if(!o)return[];const q=str(o.question,500);const a2=str(o.answer,4000);return q?[{question:q,answer:a2}]:[];}):[];
    if(!id||answers.length===0)continue;
    out.push({id,kind:REF_KINDS.includes(v.kind as ReflectionKind)?v.kind as ReflectionKind:"evening",date:typeof v.date==="string"&&isValidDateKey(v.date)?v.date:todayFallback(v.createdAt),answers,createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
const PROMPT_CATS=Object.keys(PROMPT_CATEGORY_LABELS) as WritingPromptCategory[];
export function sanitizeWritingPrompts(raw:unknown):WritingPrompt[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:WritingPrompt[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const text=str(v.text,1000).trim();
    if(!id||!text)continue;
    out.push({id,text,category:PROMPT_CATS.includes(v.category as WritingPromptCategory)?v.category as WritingPromptCategory:"self-discovery",custom:v.custom===true,favourite:v.favourite===true,createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
export function sanitizePersonalMemories(raw:unknown):PersonalMemory[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:PersonalMemory[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const title=str(v.title,300).trim();
    if(!id||!title)continue;
    out.push({id,title,description:str(v.description,4000),date:typeof v.date==="string"&&isValidDateKey(v.date)?v.date:todayFallback(v.createdAt),tags:tags(v.tags),favourite:v.favourite===true,photo:typeof v.photo==="string"&&v.photo.startsWith("data:image")?v.photo.slice(0,400000):null,calendarEventId:typeof v.calendarEventId==="string"&&v.calendarEventId?v.calendarEventId:null,createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
const REM_KINDS:JournalReminderKind[]=["daily-journal","morning-reflection","evening-reflection","daily-gratitude","weekly-review","monthly-reflection"];
export function sanitizeJournalPreferences(raw:unknown):JournalPreferences{
  const v=obj(raw);const d=DEFAULT_JOURNAL_PREFERENCES;
  if(!v)return{...d,reminders:d.reminders.map(r=>({...r})),customCategories:[],favouritePromptIds:[],reflectionQuestions:JSON.parse(JSON.stringify(DEFAULT_REFLECTION_QUESTIONS))};
  const cseen=new Set<string>();const cats:JournalCategory[]=[];
  if(Array.isArray(v.customCategories))for(const e of v.customCategories){const c=obj(e);if(!c)continue;const id=str(c.id,64).trim();const label=str(c.label,80).trim();if(!id||!label||cseen.has(id))continue;cseen.add(id);cats.push({id,label,custom:true});}
  const seen=new Set<string>();const reminders:JournalReminderConfig[]=[];
  if(Array.isArray(v.reminders))for(const e of v.reminders){const r=obj(e);if(!r)continue;const id=str(r.id,128);if(!id||seen.has(id))continue;seen.add(id);
    reminders.push({id,kind:REM_KINDS.includes(r.kind as JournalReminderKind)?r.kind as JournalReminderKind:"daily-journal",label:str(r.label,120)||"Journal reminder",time:TIME_RE.test(str(r.time,5))?str(r.time,5):"21:00",enabled:r.enabled!==false});}
  const questions={...DEFAULT_REFLECTION_QUESTIONS};
  const rq=obj(v.reflectionQuestions);
  if(rq)for(const k of REF_KINDS){const arr=rq[k];if(Array.isArray(arr)){const cleaned=arr.filter((x):x is string=>typeof x==="string").map(x=>x.slice(0,300)).filter(x=>x.trim()).slice(0,20);if(cleaned.length)questions[k]=cleaned;}}
  return{customCategories:cats,favouritePromptIds:Array.isArray(v.favouritePromptIds)?v.favouritePromptIds.filter((x):x is string=>typeof x==="string"):[] ,reflectionQuestions:questions,reminders:reminders.length?reminders:d.reminders.map(r=>({...r}))};
}
