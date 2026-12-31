import { isValidDateKey } from "../task-utils";
import { BOOK_STATUSES, type Book, type BookCollection, type BookPreferences, type BookPriority, type ReadingGoal, type ReadingGoalKind, type ReadingNote, type ReadingNoteKind, type ReadingReminderConfig, type ReadingReminderKind, type ReadingSession, type ScheduledReading } from "../../types/books";
import { DEFAULT_BOOK_PREFERENCES } from "./config";
function obj(v:unknown):Record<string,unknown>|null{return typeof v==="object"&&v!==null?v as Record<string,unknown>:null;}
function str(v:unknown,max=4000){return typeof v==="string"?v.slice(0,v.startsWith("data:image")?400000:max):"";}
function base(v:Record<string,unknown>,seen:Set<string>):string|null{const id=typeof v.id==="string"?v.id:"";if(!id||seen.has(id))return null;seen.add(id);return id;}
function int(v:unknown,min:number,max:number,fb=0):number{return typeof v==="number"&&Number.isFinite(v)?Math.min(max,Math.max(min,Math.round(v))):fb;}
const TIME_RE=/^([01]\d|2[0-3]):[0-5]\d$/;
export function sanitizeBooks(raw:unknown):Book[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:Book[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const title=str(v.title,300).trim();
    if(!id||!title)continue;
    const pages=int(v.pages,0,100000,0);
    const currentPage=Math.min(int(v.currentPage,0,100000,0),pages>0?pages:int(v.currentPage,0,100000,0));
    const rating=typeof v.rating==="number"&&v.rating>=1&&v.rating<=5?Math.round(v.rating):null;
    const year=typeof v.publicationYear==="number"&&Number.isFinite(v.publicationYear)&&v.publicationYear>=0&&v.publicationYear<=9999?Math.round(v.publicationYear):null;
    out.push({id,title,author:str(v.author,200),isbn:str(v.isbn,40),genre:str(v.genre,80)||"Other",description:str(v.description,4000),publisher:str(v.publisher,200),publicationYear:year,pages,currentPage,coverImage:typeof v.coverImage==="string"&&v.coverImage.startsWith("data:image")?v.coverImage.slice(0,400000):null,status:BOOK_STATUSES.includes(v.status as Book["status"])?v.status as Book["status"]:"not-started",priority:(v.priority==="high"||v.priority==="low"||v.priority==="medium")?v.priority as BookPriority:"medium",dateAdded:typeof v.dateAdded==="string"&&isValidDateKey(v.dateAdded)?v.dateAdded:formatDateFallback(v.createdAt),startDate:typeof v.startDate==="string"&&isValidDateKey(v.startDate)?v.startDate:null,completionDate:typeof v.completionDate==="string"&&isValidDateKey(v.completionDate)?v.completionDate:null,rating,review:str(v.review,4000),favourite:v.favourite===true,recommended:v.recommended===true,collectionIds:Array.isArray(v.collectionIds)?[...new Set(v.collectionIds.filter((x):x is string=>typeof x==="string"))].slice(0,50):[],tags:Array.isArray(v.tags)?v.tags.filter((x):x is string=>typeof x==="string").map(x=>x.slice(0,40)).slice(0,20):[],createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
function formatDateFallback(iso:unknown):string{ if(typeof iso==="string"&&iso.length>=10&&isValidDateKey(iso.slice(0,10)))return iso.slice(0,10); const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
export function sanitizeCollections(raw:unknown):BookCollection[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const names=new Set<string>();const out:BookCollection[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const name=str(v.name,120).trim().toLowerCase();
    if(!id||!name||names.has(name))continue;names.add(name);
    out.push({id,name:str(v.name,120).trim(),description:str(v.description,1000),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
const SESS_STATUSES=["running","paused","finished"];
export function sanitizeReadingSessions(raw:unknown):ReadingSession[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:ReadingSession[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const startedAt=str(v.startedAt,64);
    if(!id||!startedAt||Number.isNaN(Date.parse(startedAt)))continue;
    out.push({id,bookId:typeof v.bookId==="string"&&v.bookId?v.bookId:null,startedAt,endedAt:typeof v.endedAt==="string"&&!Number.isNaN(Date.parse(v.endedAt))?v.endedAt:null,pausedAt:typeof v.pausedAt==="string"&&!Number.isNaN(Date.parse(v.pausedAt))?v.pausedAt:null,totalPausedMs:int(v.totalPausedMs,0,Number.MAX_SAFE_INTEGER/2,0),status:SESS_STATUSES.includes(v.status as string)?v.status as ReadingSession["status"]:"finished",pagesRead:int(v.pagesRead,0,100000,0),startPage:typeof v.startPage==="number"&&v.startPage>=0?Math.round(v.startPage):null,endPage:typeof v.endPage==="number"&&v.endPage>=0?Math.round(v.endPage):null,notes:str(v.notes,2000),scheduledDate:typeof v.scheduledDate==="string"&&isValidDateKey(v.scheduledDate)?v.scheduledDate:null,calendarEventId:typeof v.calendarEventId==="string"&&v.calendarEventId?v.calendarEventId:null,createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
export function sanitizeReadingNotes(raw:unknown):ReadingNote[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:ReadingNote[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const content=str(v.content,8000);const title=str(v.title,200);
    if(!id||(!content.trim()&&!title.trim()&&!str(v.reflections,10).trim()&&!str(v.learned,10).trim()))continue;
    out.push({id,kind:(v.kind==="journal"?"journal":"note") as ReadingNoteKind,bookId:typeof v.bookId==="string"&&v.bookId?v.bookId:null,title,content,chapter:str(v.chapter,200),learned:str(v.learned,4000),ideas:str(v.ideas,4000),takeaways:str(v.takeaways,4000),questions:str(v.questions,4000),reflections:str(v.reflections,4000),tags:Array.isArray(v.tags)?v.tags.filter((x):x is string=>typeof x==="string").map(x=>x.slice(0,40)).slice(0,20):[],date:typeof v.date==="string"&&isValidDateKey(v.date)?v.date:formatDateFallback(v.createdAt),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
const GOAL_KINDS:ReadingGoalKind[]=["books","minutes","pages","custom"];
export function sanitizeReadingGoals(raw:unknown):ReadingGoal[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:ReadingGoal[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const name=str(v.name,200).trim();const target=int(v.targetValue,0,100000000,0);
    if(!id||!name||target<=0)continue;
    out.push({id,name,kind:GOAL_KINDS.includes(v.kind as ReadingGoalKind)?v.kind as ReadingGoalKind:"custom",targetValue:target,unit:str(v.unit,40)||"books",periodStart:typeof v.periodStart==="string"&&isValidDateKey(v.periodStart)?v.periodStart:formatDateFallback(v.createdAt),periodEnd:typeof v.periodEnd==="string"&&isValidDateKey(v.periodEnd)?v.periodEnd:null,goalId:typeof v.goalId==="string"&&v.goalId?v.goalId:null,status:v.status==="paused"||v.status==="completed"?v.status:"active",createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
const RECS=["none","daily","weekly","monthly"];
export function sanitizeScheduledReading(raw:unknown):ScheduledReading[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:ScheduledReading[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const date=str(v.date,10);
    if(!id||!isValidDateKey(date))continue;
    const startTime=TIME_RE.test(str(v.startTime,5))?str(v.startTime,5):"19:00";
    const endTime=TIME_RE.test(str(v.endTime,5))&&str(v.endTime,5)>startTime?str(v.endTime,5):startTime;
    out.push({id,bookId:typeof v.bookId==="string"&&v.bookId?v.bookId:null,title:str(v.title,200)||"Reading session",date,startTime,endTime,recurrence:RECS.includes(v.recurrence as string)?v.recurrence as ScheduledReading["recurrence"]:"none",calendarEventId:typeof v.calendarEventId==="string"&&v.calendarEventId?v.calendarEventId:null,createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
const REM_KINDS:ReadingReminderKind[]=["daily","scheduled","weekly-goal","milestone","unfinished"];
export function sanitizeBookPreferences(raw:unknown):BookPreferences{
  const v=obj(raw);const d=DEFAULT_BOOK_PREFERENCES;
  if(!v)return{...d,reminders:d.reminders.map(r=>({...r})),customGenres:[]};
  const seen=new Set<string>();const reminders:ReadingReminderConfig[]=[];
  if(Array.isArray(v.reminders))for(const e of v.reminders){const r=obj(e);if(!r)continue;const id=str(r.id,128);if(!id||seen.has(id))continue;seen.add(id);
    reminders.push({id,kind:REM_KINDS.includes(r.kind as ReadingReminderKind)?r.kind as ReadingReminderKind:"daily",label:str(r.label,120)||"Reading reminder",time:TIME_RE.test(str(r.time,5))?str(r.time,5):"20:00",enabled:r.enabled!==false});}
  return{dailyReadingTargetMinutes:int(v.dailyReadingTargetMinutes,0,1440,d.dailyReadingTargetMinutes)||d.dailyReadingTargetMinutes,customGenres:Array.isArray(v.customGenres)?[...new Set(v.customGenres.filter((x):x is string=>typeof x==="string").map(x=>x.slice(0,60)))].slice(0,50):[],reminders:reminders.length?reminders:d.reminders.map(r=>({...r}))};
}
