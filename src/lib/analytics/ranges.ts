import { addDaysToKey, parseDateKey, formatDateKey } from "../task-utils";
import type { AnalyticsPeriod, AnalyticsRangeKind } from "../../types/analytics";

function monthStart(key:string){return `${key.slice(0,7)}-01`;}
function addMonthsToKey(key:string,delta:number){const d=parseDateKey(key);d.setMonth(d.getMonth()+delta);return formatDateKey(d);}
function daysBetween(a:string,b:string):number{return Math.round((parseDateKey(b).getTime()-parseDateKey(a).getTime())/86400000);}

export function periodForRange(kind:AnalyticsRangeKind,todayKey:string,customStart?:string,customEnd?:string):AnalyticsPeriod{
  if(kind==="today"){
    return{start:todayKey,end:todayKey,prevStart:addDaysToKey(todayKey,-1),prevEnd:addDaysToKey(todayKey,-1),label:"Today"};
  }
  if(kind==="week"){
    const dow=parseDateKey(todayKey).getDay();const mondayOffset=dow===0?-6:1-dow;
    const start=addDaysToKey(todayKey,mondayOffset);const end=addDaysToKey(start,6);
    return{start,end,prevStart:addDaysToKey(start,-7),prevEnd:addDaysToKey(start,-1),label:"This week (Mon–Sun)"};
  }
  if(kind==="month"){
    const start=monthStart(todayKey);const end=addDaysToKey(addMonthsToKey(start,1),-1);
    const prevStart=addMonthsToKey(start,-1);const prevEnd=addDaysToKey(start,-1);
    return{start,end,prevStart,prevEnd,label:"This month"};
  }
  if(kind==="year"){
    const start=`${todayKey.slice(0,4)}-01-01`;const end=`${todayKey.slice(0,4)}-12-31`;
    const prevY=Number(todayKey.slice(0,4))-1;
    return{start,end,prevStart:`${prevY}-01-01`,prevEnd:`${prevY}-12-31`,label:"This year"};
  }
  const start=customStart&&customStart<= (customEnd??customStart)?customStart:(customEnd??todayKey);
  const end=customEnd&&customEnd>=start?customEnd:start;
  const len=daysBetween(start,end)+1;
  return{start,end,prevStart:addDaysToKey(start,-len),prevEnd:addDaysToKey(start,-1),label:"Custom range"};
}
export function inPeriod(date:string,start:string,end:string):boolean{return date>=start&&date<=end;}
export function compareValues(current:number|null,previous:number|null):{delta:number|null;percent:number|null;direction:"up"|"down"|"stable"|"na"}{
  if(current===null||previous===null)return{delta:null,percent:null,direction:"na"};
  const delta=current-previous;
  // No misleading percentages when the baseline is zero.
  const percent=previous===0?null:Math.round(delta/Math.abs(previous)*100);
  const direction=delta>0?"up":delta<0?"down":"stable";
  return{delta,percent,direction};
}
export function formatChange(row:{current:number|null;previous:number|null}):string{
  const c=compareValues(row.current,row.previous);
  if(c.direction==="na")return "Not enough data";
  if(c.direction==="stable")return "Stable (no change)";
  const arrow=c.direction==="up"?"↑":"↓";
  return `${arrow} ${c.delta!==null&&c.delta>0?"+":""}${c.delta}${c.percent!==null?` (${c.percent>0?"+":""}${c.percent}%)`:" (no previous baseline)"}`;
}
export function dailySeriesInPeriod(endKey:string,days:number):string[]{
  const out:string[]=[];for(let i=days-1;i>=0;i--)out.push(addDaysToKey(endKey,-i));return out;
}
export { daysBetween };
