import { addDaysToKey, formatDateKey } from "../task-utils";
import type { Book, ReadingGoal, ReadingSession } from "../../types/books";
import { bookProgressPercent } from "./config";

/** Refresh-safe duration: computed from stored timestamps, never from in-memory timers. */
export function sessionDurationMs(s:ReadingSession,now:Date=new Date()):number{
  const start=Date.parse(s.startedAt);if(Number.isNaN(start))return 0;
  let end:number;
  if(s.status==="finished"&&s.endedAt)end=Date.parse(s.endedAt);
  else if(s.status==="paused"&&s.pausedAt)end=Date.parse(s.pausedAt);
  else end=now.getTime();
  if(Number.isNaN(end))end=now.getTime();
  return Math.max(0,end-start-s.totalPausedMs);
}
export function sessionDateKey(s:ReadingSession):string{
  const d=new Date(s.startedAt);
  if(Number.isNaN(d.getTime()))return "";
  return formatDateKey(d);
}
export function readingStreak(sessions:ReadingSession[],todayKey:string):number{
  const days=new Set(sessions.filter(s=>s.status==="finished").map(sessionDateKey).filter(Boolean));
  if(days.size===0)return 0;
  let cursor=todayKey;
  if(!days.has(cursor)){
    const yesterday=addDaysToKey(cursor,-1);
    if(days.has(yesterday))cursor=yesterday; else return 0;
  }
  let streak=0;let guard=0;
  while(days.has(cursor)&&guard++<3650){streak++;cursor=addDaysToKey(cursor,-1);}
  return streak;
}
export function totalReadingMs(sessions:ReadingSession[],now?:Date):number{
  return sessions.filter(s=>s.status==="finished").reduce((sum,s)=>sum+sessionDurationMs(s,now),0);
}
export function readingMsInRange(sessions:ReadingSession[],start:string,end:string):number{
  return sessions.filter(s=>s.status==="finished").reduce((sum,s)=>{const d=sessionDateKey(s);return d>=start&&d<=end?sum+sessionDurationMs(s):sum;},0);
}
export function pagesInRange(sessions:ReadingSession[],books:Book[],start:string,end:string):number{
  let total=0;
  for(const s of sessions){if(s.status!=="finished")continue;const d=sessionDateKey(s);if(d<start||d>end)continue;
    if(s.pagesRead>0)total+=s.pagesRead;
    else if(s.startPage!==null&&s.endPage!==null&&s.endPage>s.startPage)total+=s.endPage-s.startPage;
  }
  return total;
}
export function booksCompletedInRange(books:Book[],start:string,end:string):number{
  return books.filter(b=>b.completionDate&&b.completionDate>=start&&b.completionDate<=end).length;
}
export function readingGoalProgress(goal:ReadingGoal,books:Book[],sessions:ReadingSession[]):{current:number;percent:number;remaining:number}{
  const start=goal.periodStart;const end=goal.periodEnd??"9999-12-31";
  let current=0;
  if(goal.kind==="books")current=booksCompletedInRange(books,start,end);
  else if(goal.kind==="minutes")current=Math.round(readingMsInRange(sessions,start,end)/60000);
  else if(goal.kind==="pages")current=pagesInRange(sessions,books,start,end);
  else current=booksCompletedInRange(books,start,end);
  const percent=goal.targetValue>0?Math.min(100,Math.round(current/goal.targetValue*100)):0;
  return {current,percent,remaining:Math.max(0,goal.targetValue-current)};
}
export function dailySeries(sessions:ReadingSession[],books:Book[],endKey:string,days=14){
  const out:{date:string;minutes:number;pages:number}[]=[];
  for(let i=days-1;i>=0;i--){const date=addDaysToKey(endKey,-i);out.push({date,minutes:Math.round(readingMsInRange(sessions,date,date)/60000),pages:pagesInRange(sessions,books,date,date)});}
  return out;
}
export function completedByMonth(books:Book[],monthsBack=12,anchorKey:string){
  const out:{month:string;count:number}[]=[];
  const [ay,am]=anchorKey.slice(0,7).split("-").map(Number);
  for(let i=monthsBack-1;i>=0;i--){
    const d=new Date(ay??2000,(am??1)-1-i,1);
    const month=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
    out.push({month,count:books.filter(b=>b.completionDate?.slice(0,7)===month).length});
  }
  return out;
}
export function genreCounts(books:Book[]){
  const map=new Map<string,number>();
  for(const b of books)map.set(b.genre||"Other",(map.get(b.genre||"Other")??0)+1);
  return [...map.entries()].map(([genre,count])=>({genre,count})).sort((a,b)=>b.count-a.count);
}
export function averageSessionMinutes(sessions:ReadingSession[]):number{
  const fin=sessions.filter(s=>s.status==="finished");
  if(!fin.length)return 0;
  return Math.round(fin.reduce((s,x)=>s+sessionDurationMs(x),0)/fin.length/60000);
}
export { bookProgressPercent };
