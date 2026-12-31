import type { BookPreferences, BookStatus } from "../../types/books";
export const BOOK_STATUS_LABELS: Record<BookStatus,string> = {"want-to-read":"Want to Read","not-started":"Not Started","currently-reading":"Currently Reading",completed:"Completed","on-hold":"On Hold",abandoned:"Abandoned"};
export const DEFAULT_GENRES = ["Fiction","Non-fiction","Technology","Personal Development","Business","Leadership","Career Growth","History","Science","Biography","Self-help","Other"];
export const DEFAULT_COLLECTIONS = ["Favourite Books","Technology","Personal Development","Business","Fiction","Leadership","Career Growth","Books to Read Next"];
export function newBookId(prefix:string):string{ if(typeof crypto!=="undefined"&&"randomUUID" in crypto) return `${prefix}-${crypto.randomUUID()}`; return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,9)}`; }
export const DEFAULT_BOOK_PREFERENCES: BookPreferences = {
  dailyReadingTargetMinutes:20, customGenres:[],
  reminders:[
    {id:"reading-reminder-daily",kind:"daily",label:"Daily reading",time:"20:00",enabled:false},
    {id:"reading-reminder-scheduled",kind:"scheduled",label:"Scheduled reading sessions",time:"09:00",enabled:true},
    {id:"reading-reminder-weekly-goal",kind:"weekly-goal",label:"Weekly reading goal check-in",time:"10:00",enabled:false},
    {id:"reading-reminder-milestone",kind:"milestone",label:"Reading milestones",time:"09:00",enabled:false},
    {id:"reading-reminder-unfinished",kind:"unfinished",label:"Unfinished reading sessions",time:"21:00",enabled:false},
  ],
};
export function bookProgressPercent(book:{pages:number;currentPage:number}):number{
  if(!book.pages||book.pages<=0)return 0;
  const cur=Math.min(Math.max(0,book.currentPage),book.pages);
  return Math.round(cur/book.pages*100);
}
export function formatReadingDuration(ms:number):string{
  const mins=Math.max(0,Math.round(ms/60000));
  if(mins<60)return `${mins}m`;
  const h=Math.floor(mins/60),m=mins%60;
  return m===0?`${h}h`:`${h}h ${m}m`;
}
