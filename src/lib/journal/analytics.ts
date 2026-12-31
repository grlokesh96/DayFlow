import { addDaysToKey } from "../task-utils";
import type { GratitudeEntry, JournalEntry, MoodRecord, ReflectionEntry } from "../../types/journal";
import { MOODS } from "./config";

export function writingStreak(entries:JournalEntry[],todayKey:string):number{
  const days=new Set(entries.filter(e=>e.status==="complete"||e.content.trim()||e.title.trim()).map(e=>e.date));
  if(days.size===0)return 0;
  let cursor=todayKey;
  if(!days.has(cursor)){const y=addDaysToKey(cursor,-1);if(days.has(y))cursor=y;else return 0;}
  let streak=0;let guard=0;
  while(days.has(cursor)&&guard++<3650){streak++;cursor=addDaysToKey(cursor,-1);}
  return streak;
}
export function entriesInRange(entries:JournalEntry[],start:string,end:string):JournalEntry[]{
  return entries.filter(e=>e.date>=start&&e.date<=end);
}
export function consistencyPercent(entries:JournalEntry[],endKey:string,days=30):number{
  const dates=new Set<string>();
  for(let i=0;i<days;i++){const d=addDaysToKey(endKey,-i);if(entries.some(e=>e.date===d))dates.add(d);}
  return Math.round(dates.size/Math.max(1,days)*100);
}
export function entriesByMonth(entries:JournalEntry[],monthsBack=12,anchorKey:string){
  const out:{month:string;count:number}[]=[];
  const [ay,am]=anchorKey.slice(0,7).split("-").map(Number);
  for(let i=monthsBack-1;i>=0;i--){const d=new Date(ay??2000,(am??1)-1-i,1);const month=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;out.push({month,count:entries.filter(e=>e.date.slice(0,7)===month).length});}
  return out;
}
export function moodDistribution(moods:MoodRecord[]|string[],start:string,end:string){
  const list=(moods as MoodRecord[]).filter(m=>typeof m==="object"&&m.date>=start&&m.date<=end);
  return MOODS.map(mood=>({mood,count:list.filter(m=>m.mood===mood).length})).filter(x=>x.count>0).sort((a,b)=>b.count-a.count);
}
export function moodTrend(moods:MoodRecord[],entries:JournalEntry[],endKey:string,days=30){
  // Daily mood from MoodRecords, falling back to the entry mood for that date. Counts only (no inferred scores).
  const out:{date:string;mood:string|null}[]=[];
  for(let i=days-1;i>=0;i--){
    const date=addDaysToKey(endKey,-i);
    const rec=moods.find(m=>m.date===date);
    const fromEntry=entries.find(e=>e.date===date&&e.mood);
    out.push({date,mood:rec?.mood??fromEntry?.mood??null});
  }
  return out;
}
export function gratitudeInRange(gratitude:GratitudeEntry[],start:string,end:string):GratitudeEntry[]{
  return gratitude.filter(g=>g.date>=start&&g.date<=end);
}
export function reflectionCompletion(reflections:ReflectionEntry[],start:string,end:string){
  const inRange=reflections.filter(r=>r.date>=start&&r.date<=end);
  if(!inRange.length)return{entries:0,answered:0,total:0,percent:0};
  let answered=0,total=0;
  for(const r of inRange){total+=r.answers.length;answered+=r.answers.filter(a=>a.answer.trim()).length;}
  return{entries:inRange.length,answered,total,percent:total?Math.round(answered/total*100):0};
}
export function topCounts(values:string[],limit=8){
  const map=new Map<string,number>();for(const v of values)map.set(v,(map.get(v)??0)+1);
  return [...map.entries()].map(([label,count])=>({label,count})).sort((a,b)=>b.count-a.count).slice(0,limit);
}
export function wordCount(text:string):number{
  return text.trim()?text.trim().split(/\s+/).length:0;
}
