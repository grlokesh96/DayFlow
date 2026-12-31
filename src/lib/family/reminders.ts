import { addDaysToKey } from "../task-utils";
import { isInQuietHours } from "../reminders/engine";
import type { FamilyEvent, FamilyMember, FamilyPreferences } from "../../types/family";
import type { DayTask } from "../../types/task";
import type { RecurringTransaction } from "../../types/money";
import type { NotificationPreferences, ReminderMoment } from "../../types/reminders";
import { isHouseholdTask, nextEventOccurrence, nextYearlyOccurrence } from "./analytics";
import { occurrencesInRange } from "../money/analytics";

function at(dateKey:string,time:string):number{const[y,m,d]=dateKey.split("-").map(Number);const[h,mi]=time.split(":").map(Number);return new Date(y??2000,(m??1)-1,d??1,h??9,mi??0,0,0).getTime();}
export interface FamilyReminderSources{members:FamilyMember[];events:FamilyEvent[];tasks:DayTask[];recurringBills:RecurringTransaction[];}
export function computeFamilyReminderMoments(prefs:FamilyPreferences,src:FamilyReminderSources,todayKey:string):ReminderMoment[]{
  const moments:ReminderMoment[]=[];const seen=new Set<string>();
  const push=(key:string,title:string,dateKey:string,time:string,category:string)=>{
    if(seen.has(key))return;seen.add(key);
    moments.push({key,kind:"family",taskId:key,taskTitle:title,reminderId:key,at:at(dateKey,time),offsetMinutes:0,customTime:time,taskDate:dateKey,taskStartTime:time,taskEndTime:time,priority:"medium",category,isOverdue:false});
  };
  const horizonEnd=addDaysToKey(todayKey,8);
  for(const cfg of prefs.reminders){ if(!cfg.enabled)continue;
    if(cfg.kind==="birthday"||cfg.kind==="anniversary"){
      for(const m of src.members){const raw=cfg.kind==="birthday"?m.birthday:m.anniversary;if(!raw)continue;const occ=nextYearlyOccurrence(raw,todayKey);if(!occ)continue;const remind=addDaysToKey(occ,-cfg.leadDays);if(remind>=todayKey&&remind<=horizonEnd)push(`family|${cfg.id}|${m.id}|${occ}`,`${cfg.kind==="birthday"?"Birthday":"Anniversary"}: ${m.name}`,remind,cfg.time,cfg.kind);}
    } else if(cfg.kind==="event"||cfg.kind==="appointment"){
      for(const ev of src.events){
        if(cfg.kind==="appointment"&&ev.type!=="medical")continue;
        if(cfg.kind==="event"&&ev.type==="medical")continue;
        const occ=nextEventOccurrence(ev,todayKey);if(!occ)continue;const remind=addDaysToKey(occ,-cfg.leadDays);if(remind>=todayKey&&remind<=horizonEnd)push(`family|${cfg.id}|${ev.id}|${occ}`,`${ev.title}`,remind,cfg.time,ev.type);
      }
    } else if(cfg.kind==="household-task"){
      for(const t of src.tasks){if(!isHouseholdTask(t)||t.status==="completed"||t.status==="cancelled"||!t.deadline)continue;const remind=addDaysToKey(t.deadline,-cfg.leadDays);if(remind>=todayKey&&remind<=horizonEnd)push(`family|${cfg.id}|${t.id}|${t.deadline}`,`Household task due: ${t.title}`,remind,cfg.time,"household-task");}
    } else if(cfg.kind==="bill"){
      for(const r of src.recurringBills){if(r.kind!=="expense"||r.status!=="active")continue;for(const occ of occurrencesInRange(r,todayKey,horizonEnd,3)){const remind=addDaysToKey(occ,-cfg.leadDays);if(remind>=todayKey&&remind<=horizonEnd)push(`family|${cfg.id}|${r.id}|${occ}`,`Household bill: ${r.title}`,remind,cfg.time,"bill");}}
    }
  }
  return moments.sort((a,b)=>a.at-b.at);
}
export function collectDueFamilyReminders(prefs:FamilyPreferences,src:FamilyReminderSources,broadcast:NotificationPreferences,now:Date,delivered:Set<string>,todayKey:string,graceMs=2*60*1000):ReminderMoment[]{
  if(!broadcast.remindersEnabled)return[];
  const nowMs=now.getTime();
  return computeFamilyReminderMoments(prefs,src,todayKey).filter(m=>!delivered.has(m.key)&&m.at<=nowMs&&nowMs-m.at<=graceMs&&!isInQuietHours(new Date(m.at),broadcast));
}
export function upcomingFamilyReminders(prefs:FamilyPreferences,src:FamilyReminderSources,broadcast:NotificationPreferences,now:Date,todayKey:string,limit=6):ReminderMoment[]{
  if(!broadcast.remindersEnabled)return[];
  const horizon=now.getTime()+72*60*60*1000;
  return computeFamilyReminderMoments(prefs,src,todayKey).filter(m=>m.at>=now.getTime()&&m.at<=horizon&&!isInQuietHours(new Date(m.at),broadcast)).slice(0,limit);
}
