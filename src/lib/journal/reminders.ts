import { addDaysToKey } from "../task-utils";
import { isInQuietHours } from "../reminders/engine";
import type { GratitudeEntry, JournalEntry, JournalPreferences } from "../../types/journal";
import type { NotificationPreferences, ReminderMoment } from "../../types/reminders";

function at(dateKey:string,time:string):number{const[y,m,d]=dateKey.split("-").map(Number);const[h,mi]=time.split(":").map(Number);return new Date(y??2000,(m??1)-1,d??1,h??9,mi??0,0,0).getTime();}
export interface JournalReminderSources{entries:JournalEntry[];gratitude:GratitudeEntry[];}
export function computeJournalReminderMoments(prefs:JournalPreferences,src:JournalReminderSources,todayKey:string):ReminderMoment[]{
  const moments:ReminderMoment[]=[];const seen=new Set<string>();
  const push=(key:string,title:string,dateKey:string,time:string,category:string)=>{
    if(seen.has(key))return;seen.add(key);
    moments.push({key,kind:"journal",taskId:key,taskTitle:title,reminderId:key,at:at(dateKey,time),offsetMinutes:0,customTime:time,taskDate:dateKey,taskStartTime:time,taskEndTime:time,priority:"medium",category,isOverdue:false});
  };
  const hasEntryOn=(d:string)=>src.entries.some(e=>e.date===d&&(e.status==="complete"||e.content.trim()||e.title.trim()));
  const hasGratitudeOn=(d:string)=>src.gratitude.some(g=>g.date===d);
  for(const cfg of prefs.reminders){ if(!cfg.enabled)continue;
    if(cfg.kind==="daily-journal"){
      // Fire today if not yet written, and tomorrow (preview) — checked at push time for due collection.
      if(!hasEntryOn(todayKey))push(`journal|${cfg.id}|${todayKey}`,cfg.label,todayKey,cfg.time,"daily-journal");
      const tm=addDaysToKey(todayKey,1);push(`journal|${cfg.id}|${tm}`,cfg.label,tm,cfg.time,"daily-journal");
    } else if(cfg.kind==="daily-gratitude"){
      if(!hasGratitudeOn(todayKey))push(`journal|${cfg.id}|${todayKey}`,cfg.label,todayKey,cfg.time,"daily-gratitude");
      push(`journal|${cfg.id}|${addDaysToKey(todayKey,1)}`,cfg.label,addDaysToKey(todayKey,1),cfg.time,"daily-gratitude");
    } else if(cfg.kind==="morning-reflection"||cfg.kind==="evening-reflection"){
      push(`journal|${cfg.id}|${todayKey}`,cfg.label,todayKey,cfg.time,cfg.kind);
    } else if(cfg.kind==="weekly-review"){
      // Next Sunday within the coming week.
      const dow=new Date(`${todayKey}T12:00:00`).getDay();
      const offset=(7-dow)%7;
      const d=addDaysToKey(todayKey,offset);push(`journal|${cfg.id}|${d}`,cfg.label,d,cfg.time,"weekly-review");
    } else if(cfg.kind==="monthly-reflection"){
      const first=`${todayKey.slice(0,7)}-01`;
      const d=first>=todayKey?first:addDaysToKey(todayKey,1);
      push(`journal|${cfg.id}|${d}`,cfg.label,d,cfg.time,"monthly-reflection");
    }
  }
  return moments.sort((a,b)=>a.at-b.at);
}
export function collectDueJournalReminders(prefs:JournalPreferences,src:JournalReminderSources,broadcast:NotificationPreferences,now:Date,delivered:Set<string>,todayKey:string,graceMs=2*60*1000):ReminderMoment[]{
  if(!broadcast.remindersEnabled)return[];
  const nowMs=now.getTime();
  return computeJournalReminderMoments(prefs,src,todayKey).filter(m=>!delivered.has(m.key)&&m.at<=nowMs&&nowMs-m.at<=graceMs&&!isInQuietHours(new Date(m.at),broadcast));
}
export function upcomingJournalReminders(prefs:JournalPreferences,src:JournalReminderSources,broadcast:NotificationPreferences,now:Date,todayKey:string,limit=6):ReminderMoment[]{
  if(!broadcast.remindersEnabled)return[];
  const horizon=now.getTime()+72*60*60*1000;
  return computeJournalReminderMoments(prefs,src,todayKey).filter(m=>m.at>=now.getTime()&&m.at<=horizon&&!isInQuietHours(new Date(m.at),broadcast)).slice(0,limit);
}
