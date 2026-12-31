"use client";
/* eslint-disable @next/next/no-img-element -- covers are local data URLs, not remote images */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, CalendarDays, Check, Download, Flame, Heart, Pause, Pencil, Play, Plus, Search, ShieldCheck, Star, Target, Trash2, Upload, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Field } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { SectionHeader } from "@/components/ui/section-header";
import { SuccessToast } from "@/components/ui/toast";
import { useNow } from "@/hooks/use-now";
import { useBookPreferences } from "@/hooks/use-book-preferences";
import { useNotificationPreferences } from "@/hooks/use-notification-preferences";
import { useGoals } from "@/lib/goals/store";
import { computeGoalProgress } from "@/lib/goals/progress";
import { useTasks, addTask } from "@/hooks/use-tasks";
import { addDaysToKey, formatDateKey, formatDateKeyLong } from "@/lib/task-utils";
import { BOOK_STATUS_LABELS, bookProgressPercent, formatReadingDuration, newBookId } from "@/lib/books/config";
import { averageSessionMinutes, booksCompletedInRange, completedByMonth, dailySeries, genreCounts, pagesInRange, readingGoalProgress, readingMsInRange, readingStreak, sessionDateKey, sessionDurationMs, totalReadingMs } from "@/lib/books/analytics";
import { upcomingBooksReminders } from "@/lib/books/reminders";
import { booksToCsv, candidatesToBooks, downloadText, goalsToCsv, notesToCsv, parseBooksCsv, sessionsToCsv, type BookCsvCandidate } from "@/lib/books/csv";
import { activeSession, bookCollectionsStore, booksStore, clearAllBooksData, finishReadingSession, pauseReadingSession, readBooksExport, readingSessionsStore, readingGoalsStore, readingNotesStore, removeBook, removeScheduledReading, restoreBooksBackup, resumeReadingSession, scheduledReadingStore, startReadingSession, syncReadingGoalToGoal, syncScheduledReadingCalendar, useBookCollections, useBooks, useReadingGoals, useReadingNotes, useReadingSessions, useScheduledReading } from "@/lib/books/store";
import type { Book, ReadingGoal, ReadingNote, ScheduledReading } from "@/types/books";
import { BookForm, NoteForm, ReadingGoalForm, ScheduledReadingForm, Stars } from "./book-forms";

type Tab="overview"|"library"|"currently"|"sessions"|"goals"|"journal"|"analytics"|"collections"|"settings";
function Stat({label,value,sub}:{label:string;value:string;sub?:string}){
  return <div className="rounded-lg border border-border bg-surface-muted/40 px-3.5 py-3"><p className="text-[11px] font-medium tracking-wide text-foreground-muted uppercase">{label}</p><p className="mt-1 font-display text-lg font-semibold break-words">{value}</p>{sub?<p className="mt-0.5 text-xs text-foreground-muted">{sub}</p>:null}</div>;
}
function BookCover({book,className="h-28 w-[4.5rem]"}:{book:Book;className?:string}){
  if(book.coverImage)return <img src={book.coverImage} alt={`Cover of ${book.title}`} className={`${className} rounded-md object-cover border border-border shadow-paper shrink-0`}/>;
  return <div aria-hidden className={`flex ${className} shrink-0 flex-col items-center justify-center gap-1 rounded-md border border-butter/40 bg-butter-soft/60 p-1.5 text-center shadow-paper`}><BookOpen className="size-5 text-butter"/><span className="text-[10px] leading-tight font-medium text-foreground line-clamp-3">{book.title}</span><span className="text-[9px] text-foreground-muted line-clamp-1">{book.author}</span></div>;
}
function BarChart({title,data,unit}:{title:string;data:{label:string;value:number}[];unit:string}){
  const max=Math.max(...data.map(d=>d.value),1);
  return <div><p className="mb-2 text-sm font-semibold">{title}</p>
  {data.every(d=>d.value===0)?<p className="text-sm text-foreground-muted">No recorded data in this range yet.</p>:
  <svg viewBox={`0 0 ${Math.max(320,data.length*40)} 150`} className="w-full" role="img" aria-label={title}>{data.map((d,i)=>{const h=Math.max(2,d.value/max*95);const x=8+i*40;return <g key={i}><rect x={x} y={115-h} width={26} height={h} rx={5} fill="var(--butter)"><title>{`${d.label}: ${d.value} ${unit}`}</title></rect><text x={x+13} y={132} textAnchor="middle" fontSize="9" fill="var(--foreground-muted)">{d.label}</text></g>;})}</svg>}</div>;
}

export function BooksPage(){
  const now=useNow();const todayKey=now?formatDateKey(now):"";
  const [tab,setTab]=useState<Tab>("overview");
  const [toast,setToast]=useState<string|null>(null);
  const [confirmFn,setConfirmFn]=useState<(()=>void)|null>(null);const [confirmLabel,setConfirmLabel]=useState("");
  const [bookForm,setBookForm]=useState<Book|null|undefined>(undefined);
  const [detailBook,setDetailBook]=useState<Book|null>(null);
  const [noteForm,setNoteForm]=useState<{note:ReadingNote|null;kind:"note"|"journal";bookId:string|null}|null>(null);
  const [goalForm,setGoalForm]=useState<ReadingGoal|null|undefined>(undefined);
  const [scheduledForm,setScheduledForm]=useState<ScheduledReading|null|undefined>(undefined);
  const [search,setSearch]=useState("");const [statusFilter,setStatusFilter]=useState("all");const [genreFilter,setGenreFilter]=useState("all");const [collectionFilter,setCollectionFilter]=useState("all");const [sortBy,setSortBy]=useState("recent");
  const [noteSearch,setNoteSearch]=useState("");
  const [rangeDays,setRangeDays]=useState(30);
  const [newCollection,setNewCollection]=useState("");const [newGenre,setNewGenre]=useState("");
  const [finPages,setFinPages]=useState("");const [finEndPage,setFinEndPage]=useState("");const [finNotes,setFinNotes]=useState("");
  const [quickPage,setQuickPage]=useState<Record<string,string>>({});
  const [csvCands,setCsvCands]=useState<BookCsvCandidate[]>([]);const [csvSelected,setCsvSelected]=useState<Set<number>>(new Set());const [csvSummary,setCsvSummary]=useState("");

  const books=useBooks();const collections=useBookCollections();const sessions=useReadingSessions();const notes=useReadingNotes();const readingGoals=useReadingGoals();const scheduled=useScheduledReading();
  const goals=useGoals();const tasks=useTasks();
  const [prefs,setPrefs]=useBookPreferences();
  const [notifPrefs]=useNotificationPreferences();

  useEffect(()=>{ if(!todayKey)return; const t=window.setTimeout(()=>{const q=new URLSearchParams(window.location.search);const tb=q.get("tab");if(tb&&["overview","library","currently","sessions","goals","journal","analytics","collections","settings"].includes(tb))setTab(tb as Tab);},0); return ()=>window.clearTimeout(t); },[todayKey]);

  const genres=useMemo(()=>[...new Set([...books.map(b=>b.genre),...prefs.customGenres])].sort(),[books,prefs.customGenres]);
  const filteredBooks=useMemo(()=>{
    const list=books.filter(b=>{
      if(statusFilter!=="all"&&b.status!==statusFilter)return false;
      if(genreFilter!=="all"&&b.genre!==genreFilter)return false;
      if(collectionFilter!=="all"&&!b.collectionIds.includes(collectionFilter))return false;
      if(search&&!`${b.title} ${b.author} ${b.genre} ${b.tags.join(" ")}`.toLowerCase().includes(search.toLowerCase()))return false;
      return true;
    });
    const by={
      recent:(a:Book,b:Book)=>b.dateAdded.localeCompare(a.dateAdded),
      title:(a:Book,b:Book)=>a.title.localeCompare(b.title),
      author:(a:Book,b:Book)=>a.author.localeCompare(b.author),
      rating:(a:Book,b:Book)=>(b.rating??0)-(a.rating??0),
      pages:(a:Book,b:Book)=>b.pages-a.pages,
      progress:(a:Book,b:Book)=>bookProgressPercent(b)-bookProgressPercent(a),
    } as const;
    return list.sort(by[sortBy as keyof typeof by]??by.recent);
  },[books,statusFilter,genreFilter,collectionFilter,search,sortBy]);

  const streak=todayKey?readingStreak(sessions,todayKey):0;
  const rangeStart=todayKey?addDaysToKey(todayKey,-(rangeDays-1)):"";
  const annualGoals=readingGoals.filter(g=>g.kind==="books"&&g.status==="active");
  const annualProg=annualGoals.length?readingGoalProgress(annualGoals[0],books,sessions):null;
  const activeSess=activeSession();
  const upcomingReminders=todayKey?upcomingBooksReminders(prefs,{sessions,scheduled,goals:readingGoals,books},notifPrefs,now??new Date(),todayKey,6):[];
  const bookTitle=(id:string|null)=>books.find(b=>b.id===id)?.title??"No book";
  const filteredNotes=notes.filter(n=>!noteSearch||`${n.title} ${n.content} ${n.learned} ${n.ideas} ${n.takeaways} ${n.questions} ${n.reflections} ${n.tags.join(" ")} ${bookTitle(n.bookId)}`.toLowerCase().includes(noteSearch.toLowerCase())).sort((a,b)=>b.date.localeCompare(a.date));

  if(!todayKey)return <p className="text-sm text-foreground-muted">Loading your library…</p>;
  const askDelete=(label:string,fn:()=>void)=>{setConfirmLabel(label);setConfirmFn(()=>fn);};
  const createCollection=(nameRaw:string)=>{const name=nameRaw.trim();if(!name)return;if(collections.some(c=>c.name.toLowerCase()===name.toLowerCase())){setToast("Collection already exists");return;}const s=new Date().toISOString();bookCollectionsStore.addItem({id:newBookId("collection"),name,description:"",createdAt:s,updatedAt:s});setNewCollection("");setToast("Collection created");};
  const setBookStatus=(b:Book,status:Book["status"])=>{
    const stamp=new Date().toISOString();const patch:Partial<Book>={status,updatedAt:stamp};
    if(status==="currently-reading")patch.startDate=b.startDate??todayKey;
    if(status==="completed"){patch.completionDate=b.completionDate??todayKey;if(b.pages>0)patch.currentPage=b.pages;}
    booksStore.updateItem(b.id,patch);setToast(`“${b.title}” → ${BOOK_STATUS_LABELS[status]}`);
  };
  const updateProgress=(b:Book,pageRaw:string)=>{
    const page=Math.round(Number(pageRaw)||0);
    if(Number.isNaN(page)||page<0){setToast("Enter a valid page number");return;}
    const clamped=b.pages>0?Math.min(page,b.pages):page;
    const stamp=new Date().toISOString();
    const completes=b.pages>0&&clamped>=b.pages;
    booksStore.updateItem(b.id,{currentPage:clamped,status:completes?"completed":clamped>0?"currently-reading":b.status,startDate:b.startDate??(clamped>0?todayKey:null),completionDate:completes?(b.completionDate??todayKey):b.completionDate,updatedAt:stamp});
    setToast(completes?"Finished! Marked completed 🎉":"Progress updated");
  };
  const createReadingTask=(title:string,book:Book|null,date:string,start:string,end:string)=>{
    addTask({title,description:book?`Reading “${book.title}”`:"Reading session",date,startTime:start,endTime:end>start?end:start,category:"learning",priority:"medium",status:"not-started",deadline:null,deadlineTime:null,goalId:readingGoals.find(g=>g.status==="active")?.goalId??null,habitId:null,assigneeMemberId:null,householdCategory:null,householdRecurrence:null,estimatedMinutes:null,schedulingType:"fixed",preferredTime:null,notes:"",reminders:[],remindersUpdatedAt:null,carryover:null,lastScheduleChange:null,completedAt:null} as never);
    setToast("Reading task added to Tasks/Today");
  };
  const onCsvFile=async(file:File|undefined)=>{if(!file)return;const text=await file.text();const cands=parseBooksCsv(text,books);setCsvCands(cands);setCsvSelected(new Set(cands.filter(c=>c.valid&&!c.duplicate).map(c=>c.row)));setCsvSummary(`Parsed ${cands.length} rows: ${cands.filter(c=>c.valid).length} valid, ${cands.filter(c=>c.duplicate).length} potential duplicates (same title + author).`);};
  const doImport=()=>{const created=candidatesToBooks(csvCands,csvSelected);if(created.length)booksStore.setItems([...booksStore.getItems(),...created]);setCsvSummary(`Import complete: ${created.length} books added. Existing records were not overwritten.`);setCsvCands([]);setCsvSelected(new Set());setToast(`Imported ${created.length} books`);};
  const onJsonFile=async(file:File|undefined)=>{if(!file)return;try{const parsed=JSON.parse(await file.text()) as unknown;askDelete("restore this JSON backup (replaces current library data)",()=>{const r=restoreBooksBackup(parsed);setToast(`Restored ${r.books} books, ${r.sessions} sessions, ${r.notes} notes`);});}catch{setToast("That file is not a valid DayFlow books backup.");}};

  const currentlyReading=books.filter(b=>b.status==="currently-reading");
  const completedBooks=books.filter(b=>b.status==="completed");
  const recentCompleted=[...completedBooks].sort((a,b)=>(b.completionDate??"").localeCompare(a.completionDate??"")).slice(0,4);
  const recentAdded=[...books].sort((a,b)=>b.dateAdded.localeCompare(a.dateAdded)||b.createdAt.localeCompare(a.createdAt)).slice(0,4);
  const upcomingScheduled=scheduled.filter(s=>s.date>=todayKey).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4);
  const tabs:{id:Tab;label:string}[]=[{id:"overview",label:"Overview"},{id:"library",label:"My Library"},{id:"currently",label:"Currently Reading"},{id:"sessions",label:"Sessions"},{id:"goals",label:"Reading Goals"},{id:"journal",label:"Journal & Notes"},{id:"analytics",label:"Analytics"},{id:"collections",label:"Collections"},{id:"settings",label:"Settings & Data"}];

  const renderBookCard=(b:Book)=>(
    <div key={b.id} className="rounded-xl border border-border bg-surface p-3 shadow-paper flex flex-col gap-2">
      <button type="button" onClick={()=>setDetailBook(b)} className="flex gap-3 text-left">
        <BookCover book={b}/>
        <span className="min-w-0 flex-1">
          <span className="block font-medium leading-snug line-clamp-2">{b.title}</span>
          <span className="block text-xs text-foreground-muted mt-0.5">{b.author||"Unknown author"} · {b.genre}</span>
          <span className="mt-1.5 flex flex-wrap gap-1">{b.favourite?<Badge tone="rose"><Heart className="size-3" aria-hidden/> Favourite</Badge>:null}{b.rating?<Badge tone="butter"><Star className="size-3" aria-hidden/> {b.rating}/5</Badge>:null}</span>
          <span className="mt-1 block"><Badge tone={b.status==="completed"?"accent":b.status==="currently-reading"?"butter":b.status==="abandoned"?"danger":"neutral"}>{BOOK_STATUS_LABELS[b.status]}</Badge></span>
        </span>
      </button>
      {b.pages>0||b.currentPage>0?<Progress value={bookProgressPercent(b)} label={`Page ${b.currentPage} of ${b.pages||"—"} · ${bookProgressPercent(b)}%`} tone="butter" showValue />:null}
      <div className="flex flex-wrap gap-1.5">
        {b.status!=="currently-reading"&&b.status!=="completed"?<Button variant="secondary" size="sm" onClick={()=>setBookStatus(b,"currently-reading")}><Play aria-hidden/> Start reading</Button>:null}
        {b.status==="currently-reading"?<><Button variant="primary" size="sm" onClick={()=>{startReadingSession(b.id);setToast(activeSess?"A session is already active":"Session started");}}><Play aria-hidden/> Session</Button>
        <span className="inline-flex items-center gap-1"><Input aria-label={`Current page for ${b.title}`} type="number" min={0} placeholder="Page" value={quickPage[b.id]??""} onChange={e=>setQuickPage(q=>({...q,[b.id]:e.target.value}))} className="w-20 h-8 text-xs" /><Button variant="secondary" size="sm" onClick={()=>updateProgress(b,quickPage[b.id]??String(b.currentPage))}>Set page</Button></span></>:null}
        {b.status!=="completed"?<Button variant="ghost" size="sm" onClick={()=>setBookStatus(b,"completed")}><Check aria-hidden/> Finish</Button>:null}
      </div>
    </div>
  );

  return <div className="flex flex-col gap-6">
    <SectionHeader title="Books & Reading" description="Your personal library — stored only on this device. Notes and summaries are written by you, in your own words." action={
      <div className="flex items-center gap-2"><span className="flex items-center gap-1 rounded-full border border-butter/40 bg-butter-soft/50 px-3 py-1.5 text-sm font-medium"><Flame className="size-4 text-clay" aria-hidden/> {streak} day streak</span>
      <Button variant="primary" size="sm" onClick={()=>setBookForm(null)}><Plus aria-hidden/> Add Book</Button></div>} />
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      <Stat label="Books in library" value={String(books.length)} />
      <Stat label="Currently reading" value={String(currentlyReading.length)} />
      <Stat label="Completed" value={String(completedBooks.length)} sub={todayKey?`${booksCompletedInRange(books,`${todayKey.slice(0,4)}-01-01`,todayKey)} this year`:""} />
      <Stat label="Not started" value={String(books.filter(b=>b.status==="not-started"||b.status==="want-to-read").length)} />
      <Stat label="On hold / abandoned" value={String(books.filter(b=>b.status==="on-hold"||b.status==="abandoned").length)} />
      <Stat label="Reading time (total)" value={formatReadingDuration(totalReadingMs(sessions))} sub={`${sessions.filter(s=>s.status==="finished").length} finished sessions`} />
    </div>
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Books sections">
      {tabs.map(t=><button key={t.id} type="button" role="tab" aria-selected={tab===t.id} onClick={()=>setTab(t.id)} className={`h-9 rounded-full px-4 text-sm font-medium ${tab===t.id?"bg-accent text-accent-foreground shadow-paper":"border border-border bg-surface text-foreground-muted hover:text-foreground"}`}>{t.label}</button>)}
    </div>

    {tab==="overview" && <>
      {books.length===0?<EmptyState icon={BookOpen} title="Your library is empty" description="Add your first book above — manually, no external catalog is contacted. Track pages, sessions, notes and ratings here." />:null}
      {activeSess?<Card className="border-butter/40"><CardContent className="pt-5 flex flex-wrap items-center gap-3 text-sm">
        <Badge tone="butter">{activeSess.status}</Badge><span className="flex-1">{activeSess.bookId?`Reading “${bookTitle(activeSess.bookId)}”`:"Reading session"} · <strong>{formatReadingDuration(sessionDurationMs(activeSess,now??new Date()))}</strong> elapsed (kept across refreshes)</span>
        {activeSess.status==="running"?<Button variant="secondary" size="sm" onClick={()=>pauseReadingSession(activeSess.id)}><Pause aria-hidden/> Pause</Button>:<Button variant="secondary" size="sm" onClick={()=>resumeReadingSession(activeSess.id)}><Play aria-hidden/> Resume</Button>}
        <Button variant="primary" size="sm" onClick={()=>setTab("sessions")}>Finish session</Button></CardContent></Card>:null}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Currently reading</CardTitle></CardHeader><CardContent className="flex flex-col gap-3">
          {currentlyReading.slice(0,3).map(renderBookCard)}
          {currentlyReading.length===0?<p className="text-sm text-foreground-muted">No book in progress right now.</p>:null}
        </CardContent></Card>
        <div className="flex flex-col gap-5">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><Target className="size-5 text-accent" aria-hidden/> Annual reading goal</CardTitle></CardHeader><CardContent className="flex flex-col gap-2">
            {annualProg&&annualGoals[0]?<><Progress value={annualProg.percent} label={`${annualGoals[0].name}: ${annualProg.current} of ${annualGoals[0].targetValue} books`} tone="accent" showValue /><p className="text-sm text-foreground-muted">{annualProg.remaining} to go{annualGoals[0].periodEnd?` · by ${annualGoals[0].periodEnd}`:""}</p></>:<p className="text-sm text-foreground-muted">Set an annual books goal in Reading Goals.</p>}
            <p className="text-sm">Reading streak: <strong>{streak} days</strong> · Today: <strong>{formatReadingDuration(readingMsInRange(sessions,todayKey,todayKey))}</strong> of your {prefs.dailyReadingTargetMinutes}m daily target · {pagesInRange(sessions,books,todayKey,todayKey)} pages today</p>
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Upcoming reading sessions</CardTitle></CardHeader><CardContent className="flex flex-col gap-2 text-sm">
            {upcomingScheduled.map(s=><div key={s.id} className="flex justify-between gap-2"><span>{s.title} <span className="text-foreground-muted">· {s.bookId?bookTitle(s.bookId):""}</span></span><span className="text-foreground-muted">{s.date} {s.startTime}</span></div>)}
            {upcomingScheduled.length===0?<p className="text-foreground-muted">No scheduled sessions. Plan one in Sessions.</p>:null}
          </CardContent></Card>
        </div>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Recently completed</CardTitle></CardHeader><CardContent className="flex flex-col gap-2 text-sm">
          {recentCompleted.map(b=><div key={b.id} className="flex justify-between gap-2"><button type="button" className="hover:underline text-left" onClick={()=>setDetailBook(b)}>{b.title}</button><span className="text-foreground-muted">{b.completionDate} {b.rating?`· ★${b.rating}`:""}</span></div>)}
          {recentCompleted.length===0?<p className="text-foreground-muted">Nothing completed yet.</p>:null}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Recently added</CardTitle></CardHeader><CardContent className="flex flex-col gap-2 text-sm">
          {recentAdded.map(b=><div key={b.id} className="flex justify-between gap-2"><button type="button" className="hover:underline text-left" onClick={()=>setDetailBook(b)}>{b.title}</button><span className="text-foreground-muted">{b.dateAdded}</span></div>)}
          {recentAdded.length===0?<p className="text-foreground-muted">No books yet.</p>:null}
        </CardContent></Card>
      </div>
    </>}

    {tab==="library" && <Card><CardHeader><CardTitle>My Library</CardTitle><CardDescription>Search, filter and sort your books. Custom genres can be added in Settings & Data.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Search" htmlFor="lib-q"><span className="relative block"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground-muted" aria-hidden/><Input id="lib-q" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Title, author, tags…" className="pl-9" /></span></Field>
        <Field label="Status" htmlFor="lib-st"><Select id="lib-st" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">All statuses</option>{Object.entries(BOOK_STATUS_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Genre" htmlFor="lib-g"><Select id="lib-g" value={genreFilter} onChange={e=>setGenreFilter(e.target.value)}><option value="all">All genres</option>{genres.map(g=><option key={g} value={g}>{g}</option>)}</Select></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Collection" htmlFor="lib-c"><Select id="lib-c" value={collectionFilter} onChange={e=>setCollectionFilter(e.target.value)}><option value="all">All collections</option>{collections.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Sort by" htmlFor="lib-sort"><Select id="lib-sort" value={sortBy} onChange={e=>setSortBy(e.target.value)}><option value="recent">Recently added</option><option value="title">Title A–Z</option><option value="author">Author</option><option value="rating">Highest rating</option><option value="pages">Most pages</option><option value="progress">Progress</option></Select></Field>
      </div>
      <p className="text-sm text-foreground-muted">{filteredBooks.length} book{filteredBooks.length===1?"":"s"}</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filteredBooks.map(renderBookCard)}</div>
      {filteredBooks.length===0?<EmptyState icon={BookOpen} title="No books match" description="Add a book or adjust the filters above." />:null}
    </CardContent></Card>}

    {tab==="currently" && <Card><CardHeader><CardTitle>Currently Reading</CardTitle></CardHeader><CardContent className="flex flex-col gap-3">
      {currentlyReading.map(renderBookCard)}
      {currentlyReading.length===0?<EmptyState icon={BookOpen} title="Nothing in progress" description="Start reading a book from your library to track pages and sessions here." />:null}
    </CardContent></Card>}

    {tab==="sessions" && <div className="flex flex-col gap-5">
      <Card><CardHeader><CardTitle>Reading session</CardTitle><CardDescription>One active session at a time. Durations come from stored timestamps, so refreshing the page never resets a session.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-4">
        {activeSess?<div className="rounded-lg border border-butter/40 bg-butter-soft/40 px-4 py-3 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm"><Badge tone="butter">{activeSess.status}</Badge><span className="flex-1 font-medium">{activeSess.bookId?bookTitle(activeSess.bookId):"Reading session"} · <span className="font-display text-lg">{formatReadingDuration(sessionDurationMs(activeSess,now??new Date()))}</span> recorded</span>
          {activeSess.status==="running"?<Button variant="secondary" size="sm" onClick={()=>pauseReadingSession(activeSess.id)}><Pause aria-hidden/> Pause</Button>:<Button variant="secondary" size="sm" onClick={()=>resumeReadingSession(activeSess.id)}><Play aria-hidden/> Resume</Button>}</div>
          <div className="grid gap-2 sm:grid-cols-3">
            <Field label="Pages read this session" htmlFor="fin-pages"><Input id="fin-pages" type="number" min={0} value={finPages} onChange={e=>setFinPages(e.target.value)} placeholder="0" /></Field>
            <Field label="End page (optional)" htmlFor="fin-end"><Input id="fin-end" type="number" min={0} value={finEndPage} onChange={e=>setFinEndPage(e.target.value)} placeholder="Current page" /></Field>
            <Field label="Session notes" htmlFor="fin-notes"><Input id="fin-notes" value={finNotes} onChange={e=>setFinNotes(e.target.value)} /></Field>
          </div>
          <Button variant="primary" size="sm" className="self-start" onClick={()=>{finishReadingSession(activeSess.id,Number(finPages)||0,finEndPage?Number(finEndPage):null,finNotes);setFinPages("");setFinEndPage("");setFinNotes("");setToast("Session finished — happy reading 📚");}}>Finish session</Button>
        </div>:
        <div className="flex flex-wrap items-end gap-2"><Field label="Start a session for" htmlFor="sess-book"><Select id="sess-book" defaultValue={currentlyReading[0]?.id??""} className="w-64"><option value="">General reading (no book)</option>{books.map(b=><option key={b.id} value={b.id}>{b.title}</option>)}</Select></Field>
        <Button variant="primary" size="sm" onClick={e=>{const sel=(e.currentTarget.parentElement?.querySelector("select") as HTMLSelectElement|null);startReadingSession(sel?.value||null);setToast("Session started");}}><Play aria-hidden/> Start session</Button></div>}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Total reading time" value={formatReadingDuration(totalReadingMs(sessions))} />
          <Stat label="Today" value={formatReadingDuration(readingMsInRange(sessions,todayKey,todayKey))} />
          <Stat label="Last 7 days" value={formatReadingDuration(readingMsInRange(sessions,addDaysToKey(todayKey,-6),todayKey))} />
          <Stat label="Avg session" value={`${averageSessionMinutes(sessions)}m`} sub={`${sessions.filter(s=>s.status==="finished").length} finished`} />
        </div>
        <div><p className="text-sm font-semibold mb-2">Session history</p><div className="flex flex-col gap-1.5">
          {[...sessions].sort((a,b)=>b.startedAt.localeCompare(a.startedAt)).slice(0,15).map(s=><div key={s.id} className="flex flex-wrap items-center gap-2 text-sm rounded-lg border border-border px-3 py-2"><span className="flex-1">{bookTitle(s.bookId)} <span className="text-foreground-muted">· {formatDateKeyLong(sessionDateKey(s)||todayKey)} · {formatReadingDuration(sessionDurationMs(s,now??new Date()))} · {s.pagesRead} pages{s.notes?` · ${s.notes}`:""}</span></span><Badge tone={s.status==="finished"?"accent":"butter"}>{s.status}</Badge>
          <Button variant="ghost" size="icon" aria-label="Delete session" onClick={()=>askDelete("reading session",()=>{readingSessionsStore.removeItem(s.id);})}><Trash2 aria-hidden/></Button></div>)}
          {sessions.length===0?<p className="text-sm text-foreground-muted">No sessions yet — start one above.</p>:null}
        </div></div>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Scheduled reading</CardTitle><CardDescription>Also appear in Calendar; create a task to plan them in Today.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Button variant="secondary" size="sm" className="self-start" onClick={()=>setScheduledForm(null)}><CalendarDays aria-hidden/> Schedule reading</Button>
        {scheduled.map(s=><div key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm">
          <div className="min-w-0 flex-1"><p className="font-medium">{s.title}{s.calendarEventId?<Badge tone="sky"> On calendar</Badge>:null}</p><p className="text-xs text-foreground-muted">{s.date} · {s.startTime}–{s.endTime} · {s.recurrence}{s.bookId?` · ${bookTitle(s.bookId)}`:""}</p></div>
          <Button variant="secondary" size="sm" onClick={()=>createReadingTask(s.title,s.bookId?books.find(b=>b.id===s.bookId)??null:null,s.date,s.startTime,s.endTime)}>Add task</Button>
          <Button variant="ghost" size="icon" onClick={()=>setScheduledForm(s)} aria-label="Edit scheduled reading"><Pencil aria-hidden/></Button>
          <Button variant="ghost" size="icon" onClick={()=>askDelete("scheduled reading (and its calendar event)",()=>removeScheduledReading(s.id))} aria-label="Delete scheduled reading"><Trash2 aria-hidden/></Button>
        </div>)}
        {scheduled.length===0?<p className="text-sm text-foreground-muted">Nothing scheduled.</p>:null}
      </CardContent></Card>
    </div>}

    {tab==="goals" && <Card><CardHeader><CardTitle>Reading goals</CardTitle><CardDescription>Progress is calculated from completed books and finished sessions. Link a Goal to mirror the percentage into Goals.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-3">
      <Button variant="secondary" size="sm" className="self-start" onClick={()=>setGoalForm(null)}><Plus aria-hidden/> New reading goal</Button>
      {readingGoals.map(g=>{const p=readingGoalProgress(g,books,sessions);const linked=g.goalId?goals.find(x=>x.id===g.goalId):null;return <div key={g.id} className="rounded-lg border border-border px-3 py-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2"><p className="font-medium flex-1">{g.name} <Badge tone={g.status==="active"?"accent":"neutral"}>{g.status}</Badge>{linked?<Link href="/goals" className="text-xs underline text-foreground-muted">Goal: {linked.title} ({computeGoalProgress(linked,tasks).progress}%)</Link>:null}</p>
        {g.goalId?<Button variant="secondary" size="sm" onClick={()=>{syncReadingGoalToGoal(g,p.percent);setToast("Progress synced to linked Goal");}}>Sync to Goals</Button>:null}
        <Button variant="ghost" size="icon" onClick={()=>setGoalForm(g)} aria-label="Edit reading goal"><Pencil aria-hidden/></Button>
        <Button variant="ghost" size="icon" onClick={()=>askDelete("reading goal",()=>readingGoalsStore.removeItem(g.id))} aria-label="Delete reading goal"><Trash2 aria-hidden/></Button></div>
        <Progress value={p.percent} label={`${p.current} of ${g.targetValue} ${g.unit} · ${p.remaining} remaining · ${g.periodStart}${g.periodEnd?` – ${g.periodEnd}`:""}`} tone="accent" showValue />
      </div>;})}
      {readingGoals.length===0?<EmptyState icon={Target} title="No reading goals" description="Try “24 books this year” or “20 minutes a day” — progress appears here automatically." />:null}
    </CardContent></Card>}

    {tab==="journal" && <Card><CardHeader><CardTitle>Reading journal & book notes</CardTitle><CardDescription>Your own words only — summaries, ideas and reflections you write yourself.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2 items-end"><Field label="Search notes & journal" htmlFor="note-q"><span className="relative block"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground-muted" aria-hidden/><Input id="note-q" value={noteSearch} onChange={e=>setNoteSearch(e.target.value)} placeholder="Search…" className="pl-9 w-64" /></span></Field>
      <Button variant="secondary" size="sm" onClick={()=>setNoteForm({note:null,kind:"note",bookId:currentlyReading[0]?.id??books[0]?.id??null})}><Plus aria-hidden/> Book note</Button>
      <Button variant="primary" size="sm" onClick={()=>setNoteForm({note:null,kind:"journal",bookId:null})}>Journal entry</Button></div>
      {filteredNotes.map(n=><div key={n.id} className="rounded-lg border border-border px-3 py-3 text-sm">
        <div className="flex flex-wrap items-center gap-2"><Badge tone={n.kind==="journal"?"lilac":"butter"}>{n.kind==="journal"?"Journal":bookTitle(n.bookId)}</Badge>{n.chapter?<Badge tone="neutral">{n.chapter}</Badge>:null}{n.tags.map(t=><Badge key={t} tone="neutral">#{t}</Badge>)}<span className="text-foreground-muted text-xs">{formatDateKeyLong(n.date)}</span>
        <span className="ml-auto"><Button variant="ghost" size="icon" onClick={()=>setNoteForm({note:n,kind:n.kind,bookId:n.bookId})} aria-label="Edit note"><Pencil aria-hidden/></Button><Button variant="ghost" size="icon" onClick={()=>askDelete("note/journal entry",()=>readingNotesStore.removeItem(n.id))} aria-label="Delete note"><Trash2 aria-hidden/></Button></span></div>
        {n.title?<p className="font-medium mt-1.5">{n.title}</p>:null}
        {n.content?<p className="mt-1 whitespace-pre-wrap">{n.content}</p>:null}
        {n.learned?<p className="mt-1"><strong>Learned:</strong> {n.learned}</p>:null}
        {n.ideas?<p className="mt-1"><strong>Ideas:</strong> {n.ideas}</p>:null}
        {n.takeaways?<p className="mt-1"><strong>Takeaways:</strong> {n.takeaways}</p>:null}
        {n.questions?<p className="mt-1"><strong>Questions:</strong> {n.questions}</p>:null}
        {n.reflections?<p className="mt-1"><strong>Reflections:</strong> {n.reflections}</p>:null}
      </div>)}
      {filteredNotes.length===0?<EmptyState icon={BookOpen} title="No notes or journal entries" description="Add a chapter note from a book, or a journal entry about what you learned." />:null}
    </CardContent></Card>}

    {tab==="analytics" && <Card><CardHeader><CardTitle>Reading analytics</CardTitle><CardDescription>Calculated from your books and sessions only.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-6">
      <Field label="Range (ending today)" htmlFor="an-range"><Select id="an-range" value={String(rangeDays)} onChange={e=>setRangeDays(Number(e.target.value))} className="w-48"><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 365 days</option></Select></Field>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Reading time in range" value={formatReadingDuration(readingMsInRange(sessions,rangeStart,todayKey))} />
        <Stat label="Pages read" value={String(pagesInRange(sessions,books,rangeStart,todayKey))} />
        <Stat label="Books completed" value={String(booksCompletedInRange(books,rangeStart,todayKey))} />
        <Stat label="Avg pages/day" value={String(Math.round(pagesInRange(sessions,books,rangeStart,todayKey)/Math.max(1,rangeDays)))} sub={`Avg session ${averageSessionMinutes(sessions)}m`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <BarChart title="Books completed per month (12m)" data={completedByMonth(books,12,todayKey).map(m=>({label:m.month.slice(2),value:m.count}))} unit="books" />
        <BarChart title={`Pages read per day (${Math.min(rangeDays,30)}d)`} data={dailySeries(sessions,books,todayKey,Math.min(rangeDays,30)).map(d=>({label:d.date.slice(5),value:d.pages}))} unit="pages" />
        <BarChart title={`Reading minutes per day (${Math.min(rangeDays,30)}d)`} data={dailySeries(sessions,books,todayKey,Math.min(rangeDays,30)).map(d=>({label:d.date.slice(5),value:d.minutes}))} unit="minutes" />
        <BarChart title="Most-read genres (library)" data={genreCounts(books).slice(0,10).map(g=>({label:g.genre.slice(0,10),value:g.count}))} unit="books" />
      </div>
      <div><p className="text-sm font-semibold mb-2">Reading goal completion</p>
        {readingGoals.map(g=>{const p=readingGoalProgress(g,books,sessions);return <div key={g.id} className="mb-2"><Progress value={p.percent} label={`${g.name} — ${p.current}/${g.targetValue} ${g.unit}`} tone="accent" showValue /></div>;})}
        {readingGoals.length===0?<p className="text-sm text-foreground-muted">No reading goals set.</p>:null}
        <p className="text-sm text-foreground-muted mt-2">Current streak: {streak} days · Books completed this year: {booksCompletedInRange(books,`${todayKey.slice(0,4)}-01-01`,todayKey)}</p></div>
    </CardContent></Card>}

    {tab==="collections" && <div className="flex flex-col gap-5">
      <Card><CardHeader><CardTitle>Collections</CardTitle><CardDescription>Group books your way — favourites, topics, or “to read next”. Suggested: Favourite Books, Technology, Personal Development, Business, Fiction, Leadership, Career Growth, Books to Read Next.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1.5">{DEFAULT_COLLECTION_SUGGESTIONS.map(name=><Button key={name} variant="secondary" size="sm" onClick={()=>createCollection(name)} disabled={collections.some(c=>c.name.toLowerCase()===name.toLowerCase())}>+ {name}</Button>)}</div>
        <div className="flex flex-wrap gap-2 items-end"><Field label="New collection name" htmlFor="col-name"><Input id="col-name" value={newCollection} onChange={e=>setNewCollection(e.target.value)} placeholder="e.g. Re-reads" className="w-56" /></Field>
        <Button variant="primary" size="sm" onClick={()=>createCollection(newCollection)}>Create collection</Button></div>
        {collections.map(c=>{const inCol=books.filter(b=>b.collectionIds.includes(c.id));return <div key={c.id} className="rounded-lg border border-border px-3 py-3">
          <div className="flex flex-wrap items-center gap-2"><p className="font-medium flex-1">{c.name} <span className="text-xs text-foreground-muted">{inCol.length} book{inCol.length===1?"":"s"}</span></p>
          <Button variant="ghost" size="sm" onClick={()=>setCollectionFilter(c.id)}>View in library</Button>
          <Button variant="ghost" size="icon" aria-label="Delete collection" onClick={()=>askDelete("collection (books are kept)",()=>{bookCollectionsStore.removeItem(c.id);for(const b of books.filter(x=>x.collectionIds.includes(c.id)))booksStore.updateItem(b.id,{collectionIds:b.collectionIds.filter(x=>x!==c.id)});})}><Trash2 aria-hidden/></Button></div>
          {c.description?<p className="text-sm text-foreground-muted mt-1">{c.description}</p>:null}
          <div className="mt-2 flex flex-wrap gap-1.5">{inCol.slice(0,6).map(b=><Badge key={b.id} tone="butter">{b.title}</Badge>)}{inCol.length===0?<p className="text-sm text-foreground-muted">No books yet — add from a book’s edit form.</p>:null}</div>
        </div>;})}
        {collections.length===0?<EmptyState icon={BookOpen} title="No collections" description="Create one above or use a suggestion." />:null}
        <div><p className="text-sm font-semibold mb-2">By rating</p><div className="flex flex-wrap gap-1.5">{[5,4,3,2,1].map(r=><button key={r} type="button" className="rounded-full" onClick={()=>{setTab("library");setSortBy("rating");}}><Badge tone="butter"><Star className="size-3" aria-hidden/> {r} · {books.filter(b=>b.rating===r).length}</Badge></button>)}</div></div>
      </CardContent></Card>
    </div>}

    {tab==="settings" && <div className="flex flex-col gap-5">
      <Card><CardHeader><CardTitle>Reading settings</CardTitle></CardHeader><CardContent className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Daily reading target (minutes)" htmlFor="set-daily"><Input id="set-daily" type="number" min={0} value={prefs.dailyReadingTargetMinutes} onChange={e=>setPrefs(p=>({...p,dailyReadingTargetMinutes:Number(e.target.value)||0}))} /></Field>
          <div className="flex items-end gap-2"><Field label="New custom genre" htmlFor="set-genre"><Input id="set-genre" value={newGenre} onChange={e=>setNewGenre(e.target.value)} placeholder="e.g. Poetry" /></Field>
          <Button variant="secondary" size="sm" onClick={()=>{const g=newGenre.trim();if(g&&!prefs.customGenres.includes(g)){setPrefs(p=>({...p,customGenres:[...p.customGenres,g]}));setNewGenre("");setToast("Genre added");}}}>Add genre</Button></div>
        </div>
        {prefs.customGenres.length?<div className="flex flex-wrap gap-1.5">{prefs.customGenres.map(g=><Badge key={g} tone="neutral">{g} <button type="button" aria-label={`Remove genre ${g}`} onClick={()=>setPrefs(p=>({...p,customGenres:p.customGenres.filter(x=>x!==g)}))}><X className="size-3" aria-hidden/></button></Badge>)}</div>:null}
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Reading reminders</CardTitle><CardDescription>Through your existing notification preferences (quiet hours/sound respected). Runs only while DayFlow is open.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-3">
        {prefs.reminders.map(r=><div key={r.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-3 py-2.5">
          <label className="flex items-center gap-2 text-sm font-medium flex-1 min-w-44"><input type="checkbox" checked={r.enabled} onChange={e=>setPrefs(p=>({...p,reminders:p.reminders.map(x=>x.id===r.id?{...x,enabled:e.target.checked}:x)}))} className="size-4 accent-[var(--accent)]"/>{r.label} <Badge tone="neutral">{r.kind}</Badge></label>
          <Input type="time" aria-label={`Reminder time for ${r.label}`} value={r.time} onChange={e=>setPrefs(p=>({...p,reminders:p.reminders.map(x=>x.id===r.id?{...x,time:e.target.value}:x)}))} className="w-32" />
        </div>)}
        <p className="text-sm"><strong>Upcoming (72h):</strong> {upcomingReminders.length?upcomingReminders.map(m=>`${m.taskTitle} (${m.taskDate} ${m.taskStartTime})`).join(" · "):"None scheduled / reminders disabled in notification preferences."}</p>
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Upload className="size-5" aria-hidden/> Import books (CSV)</CardTitle><CardDescription>Local parsing with preview; duplicates (same title + author) are flagged and unselected by default. Columns: title, author, pages, status, genre.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Input type="file" accept=".csv,text/csv" aria-label="Choose books CSV" onChange={e=>{void onCsvFile(e.target.files?.[0]);e.target.value="";}} />
        {csvSummary?<p className="text-sm">{csvSummary}</p>:null}
        {csvCands.length>0?<><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="text-foreground-muted"><th className="py-1 pr-2">Import</th><th className="py-1 pr-2">Title</th><th className="py-1 pr-2">Author</th><th className="py-1 pr-2">Pages</th><th className="py-1 pr-2">Status</th><th className="py-1 pr-2">Note</th></tr></thead>
        <tbody>{csvCands.slice(0,100).map(c=><tr key={c.row} className="border-t border-border"><td className="py-1 pr-2"><input type="checkbox" aria-label={`Import row ${c.row}`} checked={csvSelected.has(c.row)} disabled={!c.valid} onChange={e=>setCsvSelected(prev=>{const n=new Set(prev);if(e.target.checked)n.add(c.row);else n.delete(c.row);return n;})} className="size-4 accent-[var(--accent)]"/></td><td className="py-1 pr-2">{c.title}</td><td className="py-1 pr-2">{c.author}</td><td className="py-1 pr-2">{c.pages}</td><td className="py-1 pr-2">{BOOK_STATUS_LABELS[c.status]}</td><td className="py-1 pr-2 text-foreground-muted">{c.valid?(c.duplicate?"Possible duplicate":""):c.error}</td></tr>)}</tbody></table></div>
        <Button variant="primary" size="sm" className="self-start" disabled={csvSelected.size===0} onClick={doImport}>Import {csvSelected.size} selected</Button></>:null}
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Download className="size-5" aria-hidden/> Export & backup</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={()=>{downloadText(booksToCsv(books),"dayflow-books.csv");setToast("Books CSV exported");}}>Books CSV</Button>
          <Button variant="secondary" size="sm" onClick={()=>{downloadText(sessionsToCsv(sessions,books),"dayflow-reading-sessions.csv");setToast("Sessions CSV exported");}}>Sessions CSV</Button>
          <Button variant="secondary" size="sm" onClick={()=>{downloadText(notesToCsv(notes,books),"dayflow-reading-notes.csv");setToast("Notes CSV exported");}}>Notes CSV</Button>
          <Button variant="secondary" size="sm" onClick={()=>{downloadText(goalsToCsv(readingGoals),"dayflow-reading-goals.csv");setToast("Goals CSV exported");}}>Goals CSV</Button>
          <Button variant="secondary" size="sm" onClick={()=>{downloadText(JSON.stringify(readBooksExport(),null,2),"dayflow-books-backup.json","application/json");setToast("JSON backup downloaded");}}>JSON backup</Button>
        </div>
        <Field label="Restore JSON backup (replaces library data — confirmation required)" htmlFor="books-restore"><Input id="books-restore" type="file" accept=".json,application/json" onChange={e=>{void onJsonFile(e.target.files?.[0]);e.target.value="";}} /></Field>
      </CardContent></Card>
      <Card className="border-danger/30"><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-5" aria-hidden/> Privacy & deletion</CardTitle><CardDescription>Library, sessions and notes live only in this browser (localStorage, not encrypted) and are never transmitted or logged.</CardDescription></CardHeader>
      <CardContent><Button variant="danger" size="sm" onClick={()=>askDelete("ALL books, sessions, notes, goals and scheduled reading",()=>{clearAllBooksData();setToast("All reading data deleted");})}>Delete all reading data</Button></CardContent></Card>
    </div>}

    {detailBook && <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={`${detailBook.title} details`}>
      <button type="button" aria-label="Close book details" onClick={()=>setDetailBook(null)} className="absolute inset-0 cursor-default bg-foreground/45 backdrop-blur-[2px]"/>
      <div className="relative w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-t-xl sm:rounded-xl border border-border bg-surface shadow-lifted p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex gap-4"><BookCover book={detailBook} className="h-36 w-24"/>
          <div className="min-w-0 flex-1"><h2 className="font-display text-xl font-semibold leading-snug">{detailBook.title}</h2>
          <p className="text-sm text-foreground-muted">{detailBook.author||"Unknown author"} · {detailBook.genre}{detailBook.publicationYear?` · ${detailBook.publicationYear}`:""}{detailBook.publisher?` · ${detailBook.publisher}`:""}</p>
          <div className="mt-2 flex flex-wrap gap-1.5"><Badge tone={detailBook.status==="completed"?"accent":detailBook.status==="currently-reading"?"butter":"neutral"}>{BOOK_STATUS_LABELS[detailBook.status]}</Badge>{detailBook.isbn?<Badge tone="neutral">ISBN {detailBook.isbn}</Badge>:null}{detailBook.favourite?<Badge tone="rose"><Heart className="size-3" aria-hidden/> Favourite</Badge>:null}{detailBook.recommended?<Badge tone="sky">Recommended</Badge>:null}</div>
          <div className="mt-2"><Stars value={detailBook.rating??0} onChange={n=>booksStore.updateItem(detailBook.id,{rating:n>0?n:null,updatedAt:new Date().toISOString()})} /></div></div></div>
        {detailBook.pages>0?<Progress value={bookProgressPercent(detailBook)} label={`Page ${detailBook.currentPage} of ${detailBook.pages} · ${bookProgressPercent(detailBook)}% · ${detailBook.pages-detailBook.currentPage} remaining`} tone="butter" showValue />:null}
        <dl className="text-sm grid grid-cols-2 gap-2">
          <div><dt className="text-foreground-muted">Priority</dt><dd className="capitalize">{detailBook.priority}</dd></div>
          <div><dt className="text-foreground-muted">Added</dt><dd>{formatDateKeyLong(detailBook.dateAdded)}</dd></div>
          <div><dt className="text-foreground-muted">Started</dt><dd>{detailBook.startDate??"—"}</dd></div>
          <div><dt className="text-foreground-muted">Completed</dt><dd>{detailBook.completionDate??"—"}</dd></div>
          <div><dt className="text-foreground-muted">Reading time</dt><dd>{formatReadingDuration(sessions.filter(s=>s.bookId===detailBook.id&&s.status==="finished").reduce((sum,s)=>sum+sessionDurationMs(s),0))}</dd></div>
          <div><dt className="text-foreground-muted">Collections</dt><dd>{detailBook.collectionIds.map(id=>collections.find(c=>c.id===id)?.name).filter(Boolean).join(", ")||"—"}</dd></div>
        </dl>
        {detailBook.description?<p className="text-sm">{detailBook.description}</p>:null}
        {detailBook.review?<div className="text-sm"><p className="font-medium mb-1">My review</p><p className="whitespace-pre-wrap">{detailBook.review}</p></div>:null}
        <div><p className="font-medium text-sm mb-1.5">Notes for this book</p><div className="flex flex-col gap-1.5 text-sm">
          {notes.filter(n=>n.bookId===detailBook.id).map(n=><p key={n.id} className="rounded-lg border border-border px-3 py-2">{n.title||n.chapter||"Note"} <span className="text-foreground-muted">· {n.date}</span><span className="block mt-0.5 line-clamp-2">{n.content||n.learned||n.reflections}</span></p>)}
          {notes.filter(n=>n.bookId===detailBook.id).length===0?<p className="text-foreground-muted">No notes yet.</p>:null}</div></div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" size="sm" className="text-danger" onClick={()=>{askDelete("book (sessions/notes history is kept)",()=>{removeBook(detailBook.id);setDetailBook(null);});}}>Delete</Button>
          <Button variant="secondary" size="sm" onClick={()=>setNoteForm({note:null,kind:"note",bookId:detailBook.id})}>Add note</Button>
          <Button variant="secondary" size="sm" onClick={()=>setBookForm(detailBook)}>Edit</Button>
          <Button variant="primary" size="sm" onClick={()=>{startReadingSession(detailBook.id);setToast("Session started");}}>Start session</Button>
        </div>
      </div></div>}

    {bookForm!==undefined && <BookForm initial={bookForm} collections={collections} genres={prefs.customGenres} onClose={()=>setBookForm(undefined)} onSave={b=>{const ex=booksStore.getItems().some(x=>x.id===b.id);if(ex)booksStore.updateItem(b.id,b);else booksStore.addItem(b);setBookForm(undefined);setDetailBook(null);setToast("Book saved");}} />}
    {noteForm && <NoteForm initial={noteForm.note} books={books} forceKind={noteForm.kind} onClose={()=>setNoteForm(null)} onSave={n=>{const ex=readingNotesStore.getItems().some(x=>x.id===n.id);if(ex)readingNotesStore.updateItem(n.id,n);else readingNotesStore.addItem(n);setNoteForm(null);setToast("Note saved");}} />}
    {goalForm!==undefined && <ReadingGoalForm initial={goalForm} goals={goals} onClose={()=>setGoalForm(undefined)} onSave={g=>{const ex=readingGoalsStore.getItems().some(x=>x.id===g.id);if(ex)readingGoalsStore.updateItem(g.id,g);else readingGoalsStore.addItem(g);setGoalForm(undefined);setToast("Reading goal saved");}} />}
    {scheduledForm!==undefined && <ScheduledReadingForm initial={scheduledForm} books={books} onClose={()=>setScheduledForm(undefined)} onSave={s=>{const ex=scheduledReadingStore.getItems().some(x=>x.id===s.id);if(ex)scheduledReadingStore.updateItem(s.id,s);else scheduledReadingStore.addItem(s);syncScheduledReadingCalendar(s);setScheduledForm(undefined);setToast("Scheduled reading saved to Calendar");}} />}

    <ConfirmDialog open={confirmFn!==null} onClose={()=>setConfirmFn(null)} onConfirm={()=>{confirmFn?.();setConfirmFn(null);}} title={`Confirm: ${confirmLabel}?`} description="This removes the record from this device." confirmLabel="Confirm" />
    <SuccessToast message={toast} onClose={()=>setToast(null)} />
  </div>;
}

const DEFAULT_COLLECTION_SUGGESTIONS=["Favourite Books","Technology","Personal Development","Business","Fiction","Leadership","Career Growth","Books to Read Next"];
