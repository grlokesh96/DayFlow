import { addDaysToKey, formatDateKey, parseDateKey } from "../task-utils";
import type { DayTask } from "../../types/task";
import type { FamilyEvent, FamilyMember, MemberStats } from "../../types/family";
import type { MoneyTransaction } from "../../types/money";
import { addInterval } from "../money/analytics";

function monthDayParts(value:string):{month:number;day:number;year:number|null}|null{
  if(/^\d{4}-\d{2}-\d{2}$/.test(value)){const[y,m,d]=value.split("-").map(Number);return{year:y??null,month:m??1,day:d??1};}
  if(/^\d{2}-\d{2}$/.test(value)){const[m,d]=value.split("-").map(Number);return{year:null,month:m??1,day:d??1};}
  return null;
}
/** Next yearly occurrence of a birthday/anniversary (Feb 29 → Feb 28 in non-leap years). */
export function nextYearlyOccurrence(value:string,fromKey:string):string|null{
  const p=monthDayParts(value);if(!p)return null;
  const from=parseDateKey(fromKey);let year=from.getFullYear();
  const build=(y:number)=>{const leap=(y%4===0&&y%100!==0)||y%400===0;const day=p.month===2&&p.day===29&&!leap?28:p.day;return `${y}-${String(p.month).padStart(2,"0")}-${String(day).padStart(2,"0")}`;};
  let cand=build(year);
  if(cand<fromKey){year++;cand=build(year);}
  return cand;
}
export function turningAge(value:string,occurrence:string):number|null{
  const p=monthDayParts(value);if(!p||p.year===null)return null;
  return Number(occurrence.slice(0,4))-p.year;
}
export interface UpcomingImportantDate{member:FamilyMember;kind:"birthday"|"anniversary";date:string;label:string;age:number|null;}
export function upcomingImportantDates(members:FamilyMember[],fromKey:string,withinDays=60):UpcomingImportantDate[]{
  const end=addDaysToKey(fromKey,withinDays);const out:UpcomingImportantDate[]=[];
  for(const m of members){
    if(m.birthday){const d=nextYearlyOccurrence(m.birthday,fromKey);if(d&&d<=end)out.push({member:m,kind:"birthday",date:d,label:`${m.name}'s birthday`,age:turningAge(m.birthday,d)});}
    if(m.anniversary){const d=nextYearlyOccurrence(m.anniversary,fromKey);if(d&&d<=end)out.push({member:m,kind:"anniversary",date:d,label:`${m.name}'s anniversary`,age:turningAge(m.anniversary,d)});}
  }
  return out.sort((a,b)=>a.date.localeCompare(b.date));
}
export function isHouseholdTask(t:DayTask):boolean{
  return t.category==="family"||t.assigneeMemberId!=null||t.householdCategory!=null;
}
export function memberStats(members:FamilyMember[],tasks:DayTask[],events:FamilyEvent[],todayKey:string):MemberStats[]{
  return members.map(m=>{
    const mine=tasks.filter(t=>t.assigneeMemberId===m.id&&isHouseholdTask(t));
    return{memberId:m.id,tasksCompleted:mine.filter(t=>t.status==="completed").length,tasksPending:mine.filter(t=>t.status==="not-started").length,tasksInProgress:mine.filter(t=>t.status==="in-progress").length,upcomingEvents:events.filter(e=>e.memberIds.includes(m.id)&&e.date>=todayKey).length};
  });
}
export function householdExpenseTotal(txns:MoneyTransaction[],currency:string,start:string,end:string):number{
  return txns.filter(t=>t.kind==="expense"&&t.currency===currency&&t.date>=start&&t.date<=end&&(t.familyMemberId!=null||t.tags.includes("household"))).reduce((s,t)=>s+t.amountMinor,0);
}
export function expenseByMember(txns:MoneyTransaction[],currency:string,start:string,end:string){
  const map=new Map<string,number>();
  for(const t of txns){if(t.kind!=="expense"||t.currency!==currency||t.date<start||t.date>end)continue;const key=t.familyMemberId??"unassigned";map.set(key,(map.get(key)??0)+t.amountMinor);}
  return [...map.entries()].map(([memberId,minor])=>({memberId,minor})).sort((a,b)=>b.minor-a.minor);
}
/** Occurrences of a recurring family event within [from,to] (for display; the linked calendar event expands recurrence itself). */
export function eventOccurrencesInRangeev(ev:FamilyEvent,from:string,to:string):string[]{
  if(ev.recurrence==="none")return ev.date>=from&&ev.date<=to?[ev.date]:[];
  const out:string[]=[];let cur=ev.date;let guard=0;
  while(cur<=to&&guard++<200){if(cur>=from)out.push(cur);cur=addInterval(cur,ev.recurrence==="daily"?"daily":ev.recurrence==="weekly"?"weekly":ev.recurrence==="monthly"?"monthly":"yearly",1);}
  return out;
}
export function nextEventOccurrence(ev:FamilyEvent,fromKey:string):string|null{
  if(ev.recurrence==="none")return ev.date>=fromKey?ev.date:null;
  let cur=ev.date;let guard=0;
  while(cur<fromKey&&guard++<500){cur=addInterval(cur,ev.recurrence==="daily"?"daily":ev.recurrence==="weekly"?"weekly":ev.recurrence==="monthly"?"monthly":"yearly",1);}
  return cur;
}
export { formatDateKey };
