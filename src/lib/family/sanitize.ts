import { isValidDateKey } from "../task-utils";
import { FAMILY_EVENT_TYPES, type FamilyEvent, type FamilyMember, type FamilyPreferences, type FamilyRecurrence, type FamilyReminderConfig, type FamilyReminderKind } from "../../types/family";
import { DEFAULT_FAMILY_PREFERENCES, MEMBER_COLORS } from "./config";
import type { CalendarEventColor } from "../../types/calendar";
function obj(v:unknown):Record<string,unknown>|null{return typeof v==="object"&&v!==null?v as Record<string,unknown>:null;}
function str(v:unknown,max=2000){return typeof v==="string"?v.slice(0,max):"";}
function base(v:Record<string,unknown>,seen:Set<string>):string|null{const id=typeof v.id==="string"?v.id:"";if(!id||seen.has(id))return null;seen.add(id);return id;}
const TIME_RE=/^([01]\d|2[0-3]):[0-5]\d$/;
export function sanitizeOptionalDate(v:unknown):string|null{
  if(typeof v!=="string")return null;
  if(isValidDateKey(v))return v;
  if(/^\d{2}-\d{2}$/.test(v)){const [m,d]=v.split("-").map(Number); if(m>=1&&m<=12&&d>=1&&d<=31)return v;}
  if(/^\d{4}-\d{2}-\d{2}$/.test(v.slice(0,10))&&isValidDateKey(v.slice(0,10)))return v.slice(0,10);
  return null;
}
export function sanitizeFamilyMembers(raw:unknown):FamilyMember[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:FamilyMember[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const name=str(v.name,120).trim();
    if(!id||!name)continue;
    out.push({id,name,relationship:str(v.relationship,80)||"Family",color:MEMBER_COLORS.includes(v.color as CalendarEventColor)?v.color as CalendarEventColor:"clay",avatarEmoji:str(v.avatarEmoji,8),birthday:sanitizeOptionalDate(v.birthday),anniversary:sanitizeOptionalDate(v.anniversary),phone:str(v.phone,40),email:str(v.email,160),notes:str(v.notes,2000),additionalInfo:str(v.additionalInfo,2000),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
const RECS:FamilyRecurrence[]=["none","daily","weekly","monthly","yearly"];
export function sanitizeFamilyEvents(raw:unknown):FamilyEvent[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:FamilyEvent[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const title=str(v.title,200).trim();const date=str(v.date,10);
    if(!id||!title||!isValidDateKey(date))continue;
    const startTime=TIME_RE.test(str(v.startTime,5))?str(v.startTime,5):"09:00";
    const endTime=TIME_RE.test(str(v.endTime,5))?str(v.endTime,5):startTime;
    out.push({id,title,type:FAMILY_EVENT_TYPES.includes(v.type as FamilyEvent["type"])?v.type as FamilyEvent["type"]:"custom",memberIds:Array.isArray(v.memberIds)?[...new Set(v.memberIds.filter((m):m is string=>typeof m==="string"&&m.length>0))].slice(0,50):[],date,startTime,endTime:endTime>startTime?endTime:startTime,allDay:v.allDay===true,recurrence:RECS.includes(v.recurrence as FamilyRecurrence)?v.recurrence as FamilyRecurrence:"none",description:str(v.description,1000),notes:str(v.notes,2000),calendarEventId:typeof v.calendarEventId==="string"&&v.calendarEventId?v.calendarEventId:null,createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
const KINDS:FamilyReminderKind[]=["birthday","anniversary","event","household-task","appointment","bill"];
export function sanitizeFamilyPreferences(raw:unknown):FamilyPreferences{
  const v=obj(raw);const d=DEFAULT_FAMILY_PREFERENCES;
  if(!v)return{reminders:d.reminders.map(r=>({...r}))};
  const seen=new Set<string>();const reminders:FamilyReminderConfig[]=[];
  if(Array.isArray(v.reminders))for(const e of v.reminders){const r=obj(e);if(!r)continue;const id=str(r.id,128);if(!id||seen.has(id))continue;seen.add(id);
    reminders.push({id,kind:KINDS.includes(r.kind as FamilyReminderKind)?r.kind as FamilyReminderKind:"event",label:str(r.label,120)||"Family reminder",time:TIME_RE.test(str(r.time,5))?str(r.time,5):"09:00",enabled:r.enabled!==false,leadDays:typeof r.leadDays==="number"?Math.min(30,Math.max(0,Math.round(r.leadDays))):1});}
  return{reminders:reminders.length?reminders:d.reminders.map(r=>({...r}))};
}
