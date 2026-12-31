import { addDaysToKey } from "../task-utils";
import { isInQuietHours } from "../reminders/engine";
import type { HealthPreferences } from "../../types/health";
import type { NotificationPreferences, ReminderMoment } from "../../types/reminders";

export function computeHealthReminderMoments(prefs:HealthPreferences, todayKey:string, horizonDays=8):ReminderMoment[]{
  const moments:ReminderMoment[]=[]; const seen=new Set<string>();
  for(const r of prefs.reminders){ if(!r.enabled)continue;
    for(let i=0;i<horizonDays;i++){ const date=addDaysToKey(todayKey,i);
      const [y,mo,d]=date.split("-").map(Number); const [h,mi]=r.time.split(":").map(Number);
      const at=new Date(y??2000,(mo??1)-1,d??1,h??9,mi??0,0,0).getTime();
      const key=`health|${r.id}|${date}|${at}`; if(seen.has(key))continue; seen.add(key);
      moments.push({key,kind:"health",taskId:r.id,taskTitle:r.label,reminderId:r.id,at,offsetMinutes:0,customTime:r.time,taskDate:date,taskStartTime:r.time,taskEndTime:r.time,priority:"medium",category:r.kind,isOverdue:false});
    }
  }
  return moments.sort((a,b)=>a.at-b.at);
}
export function collectDueHealthReminders(prefs:HealthPreferences, broadcast:NotificationPreferences, now:Date, delivered:Set<string>, todayKey:string, graceMs=2*60*1000):ReminderMoment[]{
  if(!broadcast.remindersEnabled) return [];
  const nowMs=now.getTime();
  return computeHealthReminderMoments(prefs,todayKey).filter(m=>!delivered.has(m.key)&&m.at<=nowMs&&nowMs-m.at<=graceMs&&!isInQuietHours(new Date(m.at),broadcast));
}
export function upcomingHealthReminders(prefs:HealthPreferences, broadcast:NotificationPreferences, now:Date, todayKey:string, limit=5):ReminderMoment[]{
  if(!broadcast.remindersEnabled) return [];
  const horizon=now.getTime()+72*60*60*1000;
  return computeHealthReminderMoments(prefs,todayKey).filter(m=>m.at>=now.getTime()&&m.at<=horizon&&!isInQuietHours(new Date(m.at),broadcast)).slice(0,limit);
}
