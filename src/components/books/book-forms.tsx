"use client";
/* eslint-disable @next/next/no-img-element -- covers are local data URLs, not remote images */
import { useState, type ReactNode } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { BOOK_STATUS_LABELS, DEFAULT_GENRES, newBookId } from "@/lib/books/config";
import { BOOK_STATUSES } from "@/types/books";
import type { Book, BookCollection, ReadingGoal, ReadingGoalKind, ReadingNote, ReadingNoteKind, ScheduledReading } from "@/types/books";
import type { Goal } from "@/types/goals";

function Shell({title,desc,onClose,onSave,saveLabel="Save",children}:{title:string;desc?:string;onClose:()=>void;onSave:()=>void;saveLabel?:string;children:ReactNode}){
  return <Modal open onClose={onClose} title={title} description={desc} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={onSave}>{saveLabel}</Button></>}><div className="flex flex-col gap-4 pb-4 max-h-[70dvh] overflow-y-auto pr-1">{children}</div></Modal>;
}
function Grid({children}:{children:ReactNode}){return <div className="grid grid-cols-2 gap-3">{children}</div>;}
const todayKey=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;};
function Stars({value,onChange}:{value:number;onChange:(n:number)=>void}){
  return <div className="flex gap-1" role="radiogroup" aria-label="Rating">{[1,2,3,4,5].map(n=><button key={n} type="button" role="radio" aria-checked={value===n} aria-label={`${n} star${n>1?"s":""}`} onClick={()=>onChange(value===n?0:n)} className={`text-2xl leading-none ${n<=value?"text-butter":"text-foreground-muted/40"}`}>★</button>)}</div>;
}
async function fileToCoverDataUrl(file:File):Promise<string|null>{
  try{
    const url=URL.createObjectURL(file);
    const img=await new Promise<HTMLImageElement>((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url;});
    const maxW=360;const scale=Math.min(1,maxW/Math.max(1,img.naturalWidth));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext("2d");if(!ctx){URL.revokeObjectURL(url);return null;}
    ctx.drawImage(img,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);
    return canvas.toDataURL("image/jpeg",0.82);
  }catch{return null;}
}

export function BookForm({initial,collections,genres,onClose,onSave}:{initial:Book|null;collections:BookCollection[];genres:string[];onClose:()=>void;onSave:(b:Book)=>void}){
  const [title,setTitle]=useState(initial?.title??"");const [author,setAuthor]=useState(initial?.author??"");
  const [isbn,setIsbn]=useState(initial?.isbn??"");const [genre,setGenre]=useState(initial?.genre??"Fiction");
  const [description,setDescription]=useState(initial?.description??"");const [publisher,setPublisher]=useState(initial?.publisher??"");
  const [year,setYear]=useState(initial?.publicationYear?String(initial.publicationYear):"");
  const [pages,setPages]=useState(initial?String(initial.pages):"");const [currentPage,setCurrentPage]=useState(initial?String(initial.currentPage):"0");
  const [status,setStatus]=useState<Book["status"]>(initial?.status??"not-started");const [priority,setPriority]=useState(initial?.priority??"medium");
  const [startDate,setStartDate]=useState(initial?.startDate??"");const [completionDate,setCompletionDate]=useState(initial?.completionDate??"");
  const [rating,setRating]=useState(initial?.rating??0);const [review,setReview]=useState(initial?.review??"");
  const [favourite,setFavourite]=useState(initial?.favourite??false);const [recommended,setRecommended]=useState(initial?.recommended??false);
  const [collectionIds,setCollectionIds]=useState<string[]>(initial?.collectionIds??[]);const [tags,setTags]=useState(initial?initial.tags.join(", "):"");
  const [cover,setCover]=useState<string|null>(initial?.coverImage??null);const [error,setError]=useState("");
  const toggleCol=(id:string)=>setCollectionIds(p=>p.includes(id)?p.filter(x=>x!==id):[...p,id]);
  const save=()=>{
    const totalPages=Math.max(0,Math.round(Number(pages)||0));
    let cur=Math.max(0,Math.round(Number(currentPage)||0));
    if(totalPages>0)cur=Math.min(cur,totalPages); // clamp invalid progress safely
    if(!title.trim()){setError("Enter a title.");return;}
    const s=new Date().toISOString();const today=todayKey();
    let st=status;let start=startDate||null;let done=status==="completed"?completionDate||today:null;
    if(st==="currently-reading"&&!start)start=today;
    if(totalPages>0&&cur>=totalPages&&st!=="abandoned"){st="completed";done=done??today;}
    onSave({id:initial?.id??newBookId("book"),title:title.trim(),author:author.trim(),isbn,genre:genre.trim()||"Other",description,publisher,publicationYear:year?Math.round(Number(year)):null,pages:totalPages,currentPage:cur,coverImage:cover,status:st,priority,startDate:start,completionDate:st==="completed"?done:null,rating:rating>0?rating:null,review,favourite,recommended,collectionIds,tags:tags.split(",").map(t=>t.trim()).filter(Boolean).slice(0,20),dateAdded:initial?.dateAdded??today,createdAt:initial?.createdAt??s,updatedAt:s});
  };
  return <Shell title={initial?"Edit book":"Add book"} desc="Cover images are resized and stored locally on this device — no external image service is used." onClose={onClose} onSave={save} saveLabel={initial?"Save changes":"Add book"}>
    <Field label="Title" htmlFor="bk-title"><Input id="bk-title" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Book title" /></Field>
    <Grid><Field label="Author" htmlFor="bk-author"><Input id="bk-author" value={author} onChange={e=>setAuthor(e.target.value)} /></Field>
    <Field label="ISBN (optional)" htmlFor="bk-isbn"><Input id="bk-isbn" value={isbn} onChange={e=>setIsbn(e.target.value)} /></Field></Grid>
    <Grid><Field label="Genre" htmlFor="bk-genre"><Input id="bk-genre" list="genre-list" value={genre} onChange={e=>setGenre(e.target.value)} /><datalist id="genre-list">{[...new Set([...DEFAULT_GENRES,...genres])].map(g=><option key={g} value={g}/>)}</datalist></Field>
    <Field label="Publisher" htmlFor="bk-pub"><Input id="bk-pub" value={publisher} onChange={e=>setPublisher(e.target.value)} /></Field></Grid>
    <Grid><Field label="Publication year" htmlFor="bk-year"><Input id="bk-year" type="number" min={0} value={year} onChange={e=>setYear(e.target.value)} /></Field>
    <Field label="Total pages (0 if unknown)" htmlFor="bk-pages"><Input id="bk-pages" type="number" min={0} value={pages} onChange={e=>setPages(e.target.value)} /></Field></Grid>
    <Grid><Field label="Current page" htmlFor="bk-cur"><Input id="bk-cur" type="number" min={0} value={currentPage} onChange={e=>setCurrentPage(e.target.value)} /></Field>
    <Field label="Reading status" htmlFor="bk-status"><Select id="bk-status" value={status} onChange={e=>setStatus(e.target.value as Book["status"])}>{BOOK_STATUSES.map(s=><option key={s} value={s}>{BOOK_STATUS_LABELS[s]}</option>)}</Select></Field></Grid>
    <Grid><Field label="Reading priority" htmlFor="bk-pri"><Select id="bk-pri" value={priority} onChange={e=>setPriority(e.target.value as Book["priority"])}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></Select></Field>
    <Field label="Tags (comma separated)" htmlFor="bk-tags"><Input id="bk-tags" value={tags} onChange={e=>setTags(e.target.value)} /></Field></Grid>
    <Grid><Field label="Start date" htmlFor="bk-start"><Input id="bk-start" type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} /></Field>
    <Field label="Completion date" htmlFor="bk-done"><Input id="bk-done" type="date" value={completionDate} onChange={e=>setCompletionDate(e.target.value)} /></Field></Grid>
    <div><p className="text-sm font-medium mb-1">Cover image (local file, optional)</p>
      <div className="flex items-center gap-3">{cover?<img src={cover} alt="Book cover preview" className="h-24 w-16 rounded-md object-cover border border-border shadow-paper"/>:<div aria-hidden className="flex h-24 w-16 items-center justify-center rounded-md border border-dashed border-border-strong bg-surface-muted/50 text-xs text-foreground-muted text-center px-1">No cover</div>}
      <div className="flex flex-col gap-1.5"><Input type="file" accept="image/*" aria-label="Choose cover image" onChange={async e=>{const f=e.target.files?.[0];if(f){const url=await fileToCoverDataUrl(f);if(url)setCover(url);else setError("Could not read that image.");}e.target.value="";}} />
      {cover?<Button variant="ghost" size="sm" onClick={()=>setCover(null)}>Remove cover</Button>:null}</div></div></div>
    <div><p className="text-sm font-medium mb-1">Personal rating</p><Stars value={rating} onChange={setRating} /></div>
    <Field label="Personal review" htmlFor="bk-review"><textarea id="bk-review" value={review} onChange={e=>setReview(e.target.value)} rows={3} className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm shadow-paper focus:border-ring focus:outline-none" placeholder="Your own words — what did you think?" /></Field>
    <Field label="Description" htmlFor="bk-desc"><Input id="bk-desc" value={description} onChange={e=>setDescription(e.target.value)} /></Field>
    {collections.length?<fieldset><legend className="text-sm font-medium mb-1.5">Collections</legend><div className="flex flex-wrap gap-2">{collections.map(c=><label key={c.id} className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm"><input type="checkbox" checked={collectionIds.includes(c.id)} onChange={()=>toggleCol(c.id)} className="size-4 accent-[var(--accent)]"/>{c.name}</label>)}</div></fieldset>:null}
    <div className="flex flex-wrap gap-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={favourite} onChange={e=>setFavourite(e.target.checked)} className="size-4 accent-[var(--accent)]"/> Favourite book</label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={recommended} onChange={e=>setRecommended(e.target.checked)} className="size-4 accent-[var(--accent)]"/> Recommended by me</label></div>
    {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
  </Shell>;
}

export function NoteForm({initial,books,forceKind,onClose,onSave}:{initial:ReadingNote|null;books:Book[];forceKind?:ReadingNoteKind;onClose:()=>void;onSave:(n:ReadingNote)=>void}){
  const kind=forceKind??initial?.kind??"note";
  const [bookId,setBookId]=useState(initial?.bookId??books[0]?.id??"");
  const [title,setTitle]=useState(initial?.title??"");const [chapter,setChapter]=useState(initial?.chapter??"");
  const [content,setContent]=useState(initial?.content??"");const [date,setDate]=useState(initial?.date??todayKey());
  const [tags,setTags]=useState(initial?initial.tags.join(", "):"");
  const [learned,setLearned]=useState(initial?.learned??"");const [ideas,setIdeas]=useState(initial?.ideas??"");
  const [takeaways,setTakeaways]=useState(initial?.takeaways??"");const [questions,setQuestions]=useState(initial?.questions??"");const [reflections,setReflections]=useState(initial?.reflections??"");
  const [error,setError]=useState("");
  const save=()=>{
    const hasBody=content.trim()||learned.trim()||ideas.trim()||takeaways.trim()||questions.trim()||reflections.trim()||title.trim();
    if(!hasBody){setError("Write something first — notes are in your own words.");return;}
    const s=new Date().toISOString();
    onSave({id:initial?.id??newBookId("note"),kind,bookId:kind==="journal"?null:(bookId||null),title,content,chapter,date,learned,ideas,takeaways,questions,reflections,tags:tags.split(",").map(t=>t.trim()).filter(Boolean).slice(0,20),createdAt:initial?.createdAt??s,updatedAt:s});
  };
  const ta=(id:string,label:string,v:string,set:(x:string)=>void)=> <Field label={label} htmlFor={id}><textarea id={id} value={v} onChange={e=>set(e.target.value)} rows={2} className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm shadow-paper focus:border-ring focus:outline-none" placeholder="In your own words…" /></Field>;
  return <Shell title={initial?(kind==="journal"?"Edit journal entry":"Edit book note"):(kind==="journal"?"New reading journal entry":"Add book note")} desc="Write summaries and passages in your own words — DayFlow never reproduces book content for you." onClose={onClose} onSave={save} saveLabel={initial?"Save changes":"Save"}>
    <Grid><Field label={kind==="journal"?"Date":"Book"} htmlFor="nf-book">{kind==="journal"?<Input id="nf-book" type="date" value={date} onChange={e=>setDate(e.target.value)} />:<Select id="nf-book" value={bookId} onChange={e=>setBookId(e.target.value)}><option value="">No book</option>{books.map(b=><option key={b.id} value={b.id}>{b.title}</option>)}</Select>}</Field>
    <Field label="Date" htmlFor="nf-date"><Input id="nf-date" type="date" value={date} onChange={e=>setDate(e.target.value)} /></Field></Grid>
    {kind==="note"?<><Field label="Title (optional)" htmlFor="nf-title"><Input id="nf-title" value={title} onChange={e=>setTitle(e.target.value)} /></Field>
    <Grid><Field label="Chapter (optional)" htmlFor="nf-ch"><Input id="nf-ch" value={chapter} onChange={e=>setChapter(e.target.value)} placeholder="e.g. Chapter 4" /></Field>
    <Field label="Tags" htmlFor="nf-tags"><Input id="nf-tags" value={tags} onChange={e=>setTags(e.target.value)} placeholder="ideas, quotes-to-paraphrase" /></Field></Grid>
    <Field label="Note / summary (your words)" htmlFor="nf-content"><textarea id="nf-content" value={content} onChange={e=>setContent(e.target.value)} rows={5} className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm shadow-paper focus:border-ring focus:outline-none" placeholder="Important ideas, chapter summary, memorable passages paraphrased by you…" /></Field></>:
    <>{ta("nf-learned","What I learned",learned,setLearned)}{ta("nf-ideas","Interesting ideas",ideas,setIdeas)}{ta("nf-takeaways","Personal takeaways",takeaways,setTakeaways)}{ta("nf-questions","Questions",questions,setQuestions)}{ta("nf-reflections","Reflections",reflections,setReflections)}
    <Field label="Tags" htmlFor="nf-tags2"><Input id="nf-tags2" value={tags} onChange={e=>setTags(e.target.value)} /></Field></>}
    {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
  </Shell>;
}

export function ReadingGoalForm({initial,goals,onClose,onSave}:{initial:ReadingGoal|null;goals:Goal[];onClose:()=>void;onSave:(g:ReadingGoal)=>void}){
  const [name,setName]=useState(initial?.name??"");const [kind,setKind]=useState<ReadingGoalKind>(initial?.kind??"books");
  const [target,setTarget]=useState(initial?String(initial.targetValue):"");const [unit,setUnit]=useState(initial?.unit??"books");
  const [periodStart,setPeriodStart]=useState(initial?.periodStart??`${todayKey().slice(0,4)}-01-01`);const [periodEnd,setPeriodEnd]=useState(initial?.periodEnd??"");
  const [goalId,setGoalId]=useState(initial?.goalId??"");const [error,setError]=useState("");
  const changeKind=(k:ReadingGoalKind)=>{setKind(k);setUnit(k==="books"?"books":k==="minutes"?"minutes":k==="pages"?"pages":"sessions");};
  const save=()=>{const t=Math.round(Number(target)||0);if(!name.trim()||t<=0||!periodStart){setError("Enter a name, a positive target and a start date.");return;}const s=new Date().toISOString();
    onSave({id:initial?.id??newBookId("reading-goal"),name:name.trim(),kind,targetValue:t,unit:unit.trim()||kind,periodStart,periodEnd:periodEnd||null,goalId:goalId||null,status:initial?.status??"active",createdAt:initial?.createdAt??s,updatedAt:s});};
  return <Shell title={initial?"Edit reading goal":"New reading goal"} desc="Progress is calculated from your completed books and finished sessions. Optionally link an existing Goal to mirror the percentage." onClose={onClose} onSave={save} saveLabel={initial?"Save changes":"Create goal"}>
    <Field label="Goal name" htmlFor="rg-name"><Input id="rg-name" value={name} onChange={e=>setName(e.target.value)} placeholder="Read 24 books this year" /></Field>
    <Grid><Field label="Measure" htmlFor="rg-kind"><Select id="rg-kind" value={kind} onChange={e=>changeKind(e.target.value as ReadingGoalKind)}><option value="books">Books completed</option><option value="minutes">Reading minutes</option><option value="pages">Pages read</option><option value="custom">Custom (books)</option></Select></Field>
    <Field label="Target value" htmlFor="rg-target"><Input id="rg-target" type="number" min={1} value={target} onChange={e=>setTarget(e.target.value)} /></Field></Grid>
    <Grid><Field label="Unit" htmlFor="rg-unit"><Input id="rg-unit" value={unit} onChange={e=>setUnit(e.target.value)} /></Field>
    <Field label="Linked Goal (existing, optional)" htmlFor="rg-goal"><Select id="rg-goal" value={goalId} onChange={e=>setGoalId(e.target.value)}><option value="">None</option>{goals.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</Select></Field></Grid>
    <Grid><Field label="Period start" htmlFor="rg-start"><Input id="rg-start" type="date" value={periodStart} onChange={e=>setPeriodStart(e.target.value)} /></Field>
    <Field label="Period end (optional)" htmlFor="rg-end"><Input id="rg-end" type="date" value={periodEnd} onChange={e=>setPeriodEnd(e.target.value)} /></Field></Grid>
    {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
  </Shell>;
}

export function ScheduledReadingForm({initial,books,onClose,onSave}:{initial:ScheduledReading|null;books:Book[];onClose:()=>void;onSave:(s:ScheduledReading)=>void}){
  const [title,setTitle]=useState(initial?.title??"");const [bookId,setBookId]=useState(initial?.bookId??"");
  const [date,setDate]=useState(initial?.date??todayKey());const [startTime,setStartTime]=useState(initial?.startTime??"19:00");const [endTime,setEndTime]=useState(initial?.endTime??"19:30");
  const [recurrence,setRecurrence]=useState(initial?.recurrence??"none");const [error,setError]=useState("");
  const save=()=>{if(!title.trim()||!date||endTime<=startTime){setError("Enter a title, date, and an end time after the start.");return;}const s=new Date().toISOString();
    onSave({id:initial?.id??newBookId("sched-reading"),bookId:bookId||null,title:title.trim(),date,startTime,endTime,recurrence:recurrence as ScheduledReading["recurrence"],calendarEventId:initial?.calendarEventId??null,createdAt:initial?.createdAt??s,updatedAt:s});};
  return <Shell title={initial?"Edit scheduled reading":"Schedule reading"} desc="Creates one linked Calendar event (category Books) and can create a reading task from the Sessions tab." onClose={onClose} onSave={save} saveLabel={initial?"Save changes":"Schedule"}>
    <Field label="Title" htmlFor="sr-title"><Input id="sr-title" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Evening reading" /></Field>
    <Field label="Book (optional)" htmlFor="sr-book"><Select id="sr-book" value={bookId} onChange={e=>setBookId(e.target.value)}><option value="">No specific book</option>{books.map(b=><option key={b.id} value={b.id}>{b.title}</option>)}</Select></Field>
    <Grid><Field label="Date" htmlFor="sr-date"><Input id="sr-date" type="date" value={date} onChange={e=>setDate(e.target.value)} /></Field>
    <Field label="Recurrence" htmlFor="sr-rec"><Select id="sr-rec" value={recurrence} onChange={e=>setRecurrence(e.target.value as ScheduledReading["recurrence"])}><option value="none">One-off</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></Select></Field></Grid>
    <Grid><Field label="Start time" htmlFor="sr-start"><Input id="sr-start" type="time" value={startTime} onChange={e=>setStartTime(e.target.value)} /></Field>
    <Field label="End time" htmlFor="sr-end"><Input id="sr-end" type="time" value={endTime} onChange={e=>setEndTime(e.target.value)} /></Field></Grid>
    {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
  </Shell>;
}
export { Stars };
