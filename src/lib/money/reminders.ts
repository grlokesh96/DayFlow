import { addDaysToKey } from "../task-utils";
import { isInQuietHours } from "../reminders/engine";
import type { DebtRecord, MoneyBudget, MoneyPreferences, RecurringTransaction, SavingsGoal, Subscription } from "../../types/money";
import type { NotificationPreferences, ReminderMoment } from "../../types/reminders";
import { nextOccurrence, occurrencesInRange } from "./analytics";

function at(dateKey:string,time:string):number{
  const [y,m,d]=dateKey.split("-").map(Number);const [h,mi]=time.split(":").map(Number);
  return new Date(y??2000,(m??1)-1,d??1,h??9,mi??0,0,0).getTime();
}
export interface MoneyReminderSources{recurring:RecurringTransaction[];subscriptions:Subscription[];debts:DebtRecord[];savingsGoals:SavingsGoal[];budgets:MoneyBudget[];}
export function computeMoneyReminderMoments(prefs:MoneyPreferences,src:MoneyReminderSources,todayKey:string):ReminderMoment[]{
  const moments:ReminderMoment[]=[];const seen=new Set<string>();
  const push=(key:string,title:string,dateKey:string,time:string,category:string)=>{
    if(seen.has(key))return;seen.add(key);
    moments.push({key,kind:"money",taskId:key,taskTitle:title,reminderId:key,at:at(dateKey,time),offsetMinutes:0,customTime:time,taskDate:dateKey,taskStartTime:time,taskEndTime:time,priority:"medium",category,isOverdue:false});
  };
  for(const cfg of prefs.reminders){ if(!cfg.enabled)continue;
    if(cfg.kind==="bill"||cfg.kind==="income"){
      for(const rec of src.recurring){ if(rec.status!=="active")continue;
        if(cfg.kind==="bill"&&rec.kind!=="expense")continue;
        if(cfg.kind==="income"&&rec.kind!=="income")continue;
        const next=nextOccurrence(rec,todayKey); if(!next)continue;
        const remindDate=addDaysToKey(next,-cfg.leadDays);
        if(remindDate<todayKey)continue;
        if(remindDate<=addDaysToKey(todayKey,8))push(`money|${cfg.id}|${rec.id}|${next}`,`${cfg.label}: ${rec.title}`,remindDate,cfg.time,rec.category);
      }
    } else if(cfg.kind==="subscription"){
      for(const s of src.subscriptions){ if(s.status!=="active")continue;
        const remindDate=addDaysToKey(s.nextBillingDate,-cfg.leadDays);
        if(remindDate>=todayKey&&remindDate<=addDaysToKey(todayKey,8))push(`money|${cfg.id}|${s.id}|${s.nextBillingDate}`,`Subscription renewal: ${s.name}`,remindDate,cfg.time,s.category);
      }
    } else if(cfg.kind==="loan"){
      for(const d of src.debts){ if(d.outstandingMinor<=0)continue;
        // Remind on the monthly anniversary of the start date within the next 8 days (estimate, labelled as such).
        for(let i=0;i<=8;i++){const date=addDaysToKey(todayKey,i); if(date.slice(8)===d.startDate.slice(8))push(`money|${cfg.id}|${d.id}|${date}`,`Loan payment: ${d.name}`,date,cfg.time,"loan");}
      }
    } else if(cfg.kind==="savings"){
      for(const g of src.savingsGoals){ if(g.status!=="active"||!g.targetDate)continue;
        const remindDate=addDaysToKey(g.targetDate,-cfg.leadDays);
        if(remindDate>=todayKey&&remindDate<=addDaysToKey(todayKey,8))push(`money|${cfg.id}|${g.id}|${g.targetDate}`,`Savings goal: ${g.name}`,remindDate,cfg.time,"savings");
      }
    } else if(cfg.kind==="budget"){
      const first=`${todayKey.slice(0,7)}-01`;
      const review=addDaysToKey(first,-cfg.leadDays);
      // Budget review on/near the 1st: fire once in the horizon window.
      const candidates=[review,addDaysToKey(todayKey,0)];
      for(const c of candidates){ if(c>=todayKey&&c<=addDaysToKey(todayKey,8))push(`money|${cfg.id}|${c}`,`Budget review`,c,cfg.time,"budget"); }
    }
  }
  return moments.sort((a,b)=>a.at-b.at);
}
export function collectDueMoneyReminders(prefs:MoneyPreferences,src:MoneyReminderSources,broadcast:NotificationPreferences,now:Date,delivered:Set<string>,todayKey:string,graceMs=2*60*1000):ReminderMoment[]{
  if(!broadcast.remindersEnabled)return[];
  const nowMs=now.getTime();
  return computeMoneyReminderMoments(prefs,src,todayKey).filter(m=>!delivered.has(m.key)&&m.at<=nowMs&&nowMs-m.at<=graceMs&&!isInQuietHours(new Date(m.at),broadcast));
}
export function upcomingMoneyReminders(prefs:MoneyPreferences,src:MoneyReminderSources,broadcast:NotificationPreferences,now:Date,todayKey:string,limit=6):ReminderMoment[]{
  if(!broadcast.remindersEnabled)return[];
  const horizon=now.getTime()+72*60*60*1000;
  return computeMoneyReminderMoments(prefs,src,todayKey).filter(m=>m.at>=now.getTime()&&m.at<=horizon&&!isInQuietHours(new Date(m.at),broadcast)).slice(0,limit);
}
export { occurrencesInRange };
