import { addDaysToKey } from "../task-utils";
import { isInQuietHours } from "../reminders/engine";
import type { BookPreferences, ReadingGoal, ReadingSession, ScheduledReading } from "../../types/books";
import type { NotificationPreferences, ReminderMoment } from "../../types/reminders";
import { readingGoalProgress } from "./analytics";
import type { Book } from "../../types/books";

function at(dateKey:string,time:string):number{const[y,m,d]=dateKey.split("-").map(Number);const[h,mi]=time.split(":").map(Number);return new Date(y??2000,(m??1)-1,d??1,h??9,mi??0,0,0).getTime();}
export interface BooksReminderSources{sessions:ReadingSession[];scheduled:ScheduledReading[];goals:ReadingGoal[];books:Book[];}
export function computeBooksReminderMoments(prefs:BookPreferences,src:BooksReminderSources,todayKey:string):ReminderMoment[]{
  const moments:ReminderMoment[]=[];const seen=new Set<string>();
  const push=(key:string,title:string,dateKey:string,time:string,category:string)=>{
    if(seen.has(key))return;seen.add(key);
    moments.push({key,kind:"books",taskId:key,taskTitle:title,reminderId:key,at:at(dateKey,time),offsetMinutes:0,customTime:time,taskDate:dateKey,taskStartTime:time,taskEndTime:time,priority:"medium",category,isOverdue:false});
  };
  const horizonEnd=addDaysToKey(todayKey,8);
  for(const cfg of prefs.reminders){ if(!cfg.enabled)continue;
    if(cfg.kind==="daily"){
      for(let i=0;i<=8;i++){const d=addDaysToKey(todayKey,i);push(`books|${cfg.id}|daily|${d}`,"Daily reading",d,cfg.time,"daily-reading");}
    } else if(cfg.kind==="scheduled"){
      for(const s of src.scheduled){ if(s.date>=todayKey&&s.date<=horizonEnd)push(`books|${cfg.id}|${s.id}|${s.date}`,`Reading: ${s.title}`,s.date,s.startTime,"scheduled-reading"); }
    } else if(cfg.kind==="weekly-goal"){
      // Monday of this week + next Monday within horizon.
      const dow=new Date(`${todayKey}T12:00:00`).getDay();
      const mondayOffset=dow===0?-6:1-dow;
      for(const off of [mondayOffset,mondayOffset+7]){const d=addDaysToKey(todayKey,off);if(d>=todayKey&&d<=horizonEnd)push(`books|${cfg.id}|week|${d}`,"Weekly reading goal check-in",d,cfg.time,"weekly-goal");}
    } else if(cfg.kind==="milestone"){
      for(const g of src.goals){if(g.status!=="active")continue;const p=readingGoalProgress(g,src.books,src.sessions);if(p.percent>=80&&p.percent<100)push(`books|${cfg.id}|${g.id}|${g.periodEnd??todayKey}`,`Almost there: ${g.name} (${p.percent}%)`,todayKey,cfg.time,"milestone");}
    } else if(cfg.kind==="unfinished"){
      for(const s of src.sessions){if(s.status==="paused")push(`books|${cfg.id}|${s.id}`,"Unfinished reading session",todayKey,cfg.time,"unfinished-session");}
    }
  }
  return moments.sort((a,b)=>a.at-b.at);
}
export function collectDueBooksReminders(prefs:BookPreferences,src:BooksReminderSources,broadcast:NotificationPreferences,now:Date,delivered:Set<string>,todayKey:string,graceMs=2*60*1000):ReminderMoment[]{
  if(!broadcast.remindersEnabled)return[];
  const nowMs=now.getTime();
  return computeBooksReminderMoments(prefs,src,todayKey).filter(m=>!delivered.has(m.key)&&m.at<=nowMs&&nowMs-m.at<=graceMs&&!isInQuietHours(new Date(m.at),broadcast));
}
export function upcomingBooksReminders(prefs:BookPreferences,src:BooksReminderSources,broadcast:NotificationPreferences,now:Date,todayKey:string,limit=6):ReminderMoment[]{
  if(!broadcast.remindersEnabled)return[];
  const horizon=now.getTime()+72*60*60*1000;
  return computeBooksReminderMoments(prefs,src,todayKey).filter(m=>m.at>=now.getTime()&&m.at<=horizon&&!isInQuietHours(new Date(m.at),broadcast)).slice(0,limit);
}
