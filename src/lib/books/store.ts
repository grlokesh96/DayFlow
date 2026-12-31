"use client";
import { createCollectionStore } from "../local-store";
import { storage, STORAGE_KEYS } from "../storage";
import { sanitizeBooks, sanitizeCollections, sanitizeReadingGoals, sanitizeReadingNotes, sanitizeReadingSessions, sanitizeScheduledReading } from "./sanitize";
import type { Book, BookCollection, ReadingGoal, ReadingNote, ReadingSession, ScheduledReading } from "../../types/books";
import { newBookId } from "./config";
import { sessionDurationMs } from "./analytics";
import { addCalendarEvent, deleteCalendarEvent, getCalendarEventsSnapshot, updateCalendarEvent } from "../calendar/events-store";
import type { CalendarRecurrenceRule } from "../../types/calendar";
import { setGoalProgress } from "../goals/store";

export const booksStore = createCollectionStore<Book>(STORAGE_KEYS.books, sanitizeBooks, b=>b.id);
export const bookCollectionsStore = createCollectionStore<BookCollection>(STORAGE_KEYS.bookCollections, sanitizeCollections, c=>c.id);
export const readingSessionsStore = createCollectionStore<ReadingSession>(STORAGE_KEYS.readingSessions, sanitizeReadingSessions, s=>s.id);
export const readingNotesStore = createCollectionStore<ReadingNote>(STORAGE_KEYS.readingNotes, sanitizeReadingNotes, n=>n.id);
export const readingGoalsStore = createCollectionStore<ReadingGoal>(STORAGE_KEYS.readingGoals, sanitizeReadingGoals, g=>g.id);
export const scheduledReadingStore = createCollectionStore<ScheduledReading>(STORAGE_KEYS.scheduledReading, sanitizeScheduledReading, s=>s.id);

export function useBooks(){return booksStore.useItems();}
export function useBookCollections(){return bookCollectionsStore.useItems();}
export function useReadingSessions(){return readingSessionsStore.useItems();}
export function useReadingNotes(){return readingNotesStore.useItems();}
export function useReadingGoals(){return readingGoalsStore.useItems();}
export function useScheduledReading(){return scheduledReadingStore.useItems();}

export function getBooksSnapshot(){
  return{books:booksStore.getItems(),collections:bookCollectionsStore.getItems(),sessions:readingSessionsStore.getItems(),notes:readingNotesStore.getItems(),readingGoals:readingGoalsStore.getItems(),scheduledReading:scheduledReadingStore.getItems()};
}
export function activeSession():ReadingSession|null{
  return readingSessionsStore.getItems().find(s=>s.status==="running"||s.status==="paused")??null;
}
/** Start guarantees a single active session (returns the existing one if any). */
export function startReadingSession(bookId:string|null,notes=""):ReadingSession{
  const existing=activeSession();if(existing)return existing;
  const stamp=new Date().toISOString();
  const book=bookId?booksStore.getItems().find(b=>b.id===bookId):null;
  const s:ReadingSession={id:newBookId("session"),bookId,startedAt:stamp,endedAt:null,pausedAt:null,totalPausedMs:0,status:"running",pagesRead:0,startPage:book?book.currentPage:null,endPage:null,notes,scheduledDate:null,calendarEventId:null,createdAt:stamp,updatedAt:stamp};
  readingSessionsStore.addItem(s);
  if(book&&book.status!=="currently-reading")booksStore.updateItem(book.id,{status:"currently-reading",startDate:book.startDate??stamp.slice(0,10),updatedAt:stamp});
  return s;
}
export function pauseReadingSession(id:string){
  const s=readingSessionsStore.getItems().find(x=>x.id===id);if(!s||s.status!=="running")return;
  readingSessionsStore.updateItem(id,{status:"paused",pausedAt:new Date().toISOString(),updatedAt:new Date().toISOString()});
}
export function resumeReadingSession(id:string){
  const s=readingSessionsStore.getItems().find(x=>x.id===id);if(!s||s.status!=="paused")return;
  const pausedMs=s.pausedAt?Math.max(0,Date.now()-Date.parse(s.pausedAt)):0;
  readingSessionsStore.updateItem(id,{status:"running",pausedAt:null,totalPausedMs:s.totalPausedMs+pausedMs,updatedAt:new Date().toISOString()});
}
/** Finish: records pages + end page, updates the book's current page (and auto-completes at the last page). */
export function finishReadingSession(id:string,pagesRead:number,endPage:number|null,notes:string){
  const s=readingSessionsStore.getItems().find(x=>x.id===id);if(!s||s.status==="finished")return s??null;
  const stamp=new Date().toISOString();
  const finished:ReadingSession={...s,status:"finished",endedAt:stamp,pausedAt:null,pagesRead:Math.max(0,Math.round(pagesRead)||0),endPage:endPage!==null?Math.max(0,Math.round(endPage)):null,notes:notes||s.notes,updatedAt:stamp};
  readingSessionsStore.updateItem(id,{status:"finished",endedAt:stamp,pausedAt:null,pagesRead:finished.pagesRead,endPage:finished.endPage,notes:finished.notes,updatedAt:stamp});
  if(s.bookId){
    const book=booksStore.getItems().find(b=>b.id===s.bookId);
    if(book){
      const derivedEnd=endPage!==null?endPage:(s.startPage!==null?s.startPage+finished.pagesRead:book.currentPage+finished.pagesRead);
      const newPage=book.pages>0?Math.min(book.pages,Math.max(0,derivedEnd)):Math.max(0,derivedEnd);
      const completes=book.pages>0&&newPage>=book.pages;
      booksStore.updateItem(book.id,{currentPage:newPage,status:completes?"completed":book.status==="currently-reading"?"currently-reading":"currently-reading",completionDate:completes?(book.completionDate??stamp.slice(0,10)):book.completionDate,updatedAt:stamp});
    }
  }
  return finished;
}
export function sessionDurationLabel(s:ReadingSession):string{
  const ms=sessionDurationMs(s);const mins=Math.round(ms/60000);
  return mins<60?`${mins}m`:`${Math.floor(mins/60)}h ${mins%60?`${mins%60}m`:""}`.trim();
}
/** Sync linked Phase-8 Goal progress to a computed percentage (explicit, no duplicate goals). */
export function syncReadingGoalToGoal(goal:ReadingGoal,percent:number){
  if(!goal.goalId)return;
  setGoalProgress(goal.goalId,percent);
}
function scheduledRule(s:ScheduledReading):CalendarRecurrenceRule|null{
  if(s.recurrence==="none")return null;
  return{frequency:s.recurrence,interval:1,startsOn:s.date,until:null,count:null};
}
export function syncScheduledReadingCalendar(s:ScheduledReading){
  const patch={title:s.title.startsWith("Reading")?s.title:`Reading: ${s.title}`,description:"Scheduled reading session",category:"books",startDate:s.date,startTime:s.startTime,endDate:s.date,endTime:s.endTime> s.startTime?s.endTime:s.startTime,location:"",color:"butter" as const,allDay:false,recurrence:scheduledRule(s),reminders:[] as never[],notes:""};
  if(s.calendarEventId&&getCalendarEventsSnapshot().some(e=>e.id===s.calendarEventId)){updateCalendarEvent(s.calendarEventId,patch);return s.calendarEventId;}
  const created=addCalendarEvent(patch);scheduledReadingStore.updateItem(s.id,{calendarEventId:created.id});return created.id;
}
export function removeScheduledReading(id:string){
  const s=scheduledReadingStore.getItems().find(x=>x.id===id);
  if(s?.calendarEventId)deleteCalendarEvent(s.calendarEventId);
  scheduledReadingStore.removeItem(id);
}
export function removeBook(id:string){
  // Notes/sessions keep their bookId as history; the book record itself is removed.
  booksStore.removeItem(id);
}
export function clearAllBooksData(){
  for(const s of scheduledReadingStore.getItems()){if(s.calendarEventId)deleteCalendarEvent(s.calendarEventId);}
  booksStore.setItems([]);bookCollectionsStore.setItems([]);readingSessionsStore.setItems([]);readingNotesStore.setItems([]);readingGoalsStore.setItems([]);scheduledReadingStore.setItems([]);
  storage.remove(STORAGE_KEYS.bookPreferences);
}
export function readBooksExport(){return{exportedAt:new Date().toISOString(),...getBooksSnapshot(),preferences:storage.get<unknown>(STORAGE_KEYS.bookPreferences,null)};}
export function restoreBooksBackup(raw:unknown):{books:number;sessions:number;notes:number}{
  const v=((typeof raw==="object"&&raw!==null)?raw:{}) as Record<string,unknown>;
  const books=sanitizeBooks(v.books);const cols=sanitizeCollections(v.collections);const sess=sanitizeReadingSessions(v.sessions);const notes=sanitizeReadingNotes(v.notes);const goals=sanitizeReadingGoals(v.readingGoals);const sched=sanitizeScheduledReading(v.scheduledReading);
  booksStore.setItems(books);bookCollectionsStore.setItems(cols);readingSessionsStore.setItems(sess);readingNotesStore.setItems(notes);readingGoalsStore.setItems(goals);scheduledReadingStore.setItems(sched);
  return{books:books.length,sessions:sess.length,notes:notes.length};
}
