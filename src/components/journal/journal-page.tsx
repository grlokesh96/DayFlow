"use client";
/* eslint-disable @next/next/no-img-element -- memory photos are local data URLs */
import { useEffect, useMemo, useState } from "react";
import { Bookmark, ChevronLeft, ChevronRight, Download, Flame, Heart, NotebookPen, Pencil, Plus, Search, ShieldCheck, Sparkles, Star, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Field } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { SectionHeader } from "@/components/ui/section-header";
import { SuccessToast } from "@/components/ui/toast";
import { useNow } from "@/hooks/use-now";
import { useJournalPreferences } from "@/hooks/use-journal-preferences";
import { useNotificationPreferences } from "@/hooks/use-notification-preferences";
import { useGoals } from "@/lib/goals/store";
import { useBooks } from "@/lib/books/store";
import { useCalendarEvents } from "@/lib/calendar/events-store";
import { addDaysToKey, formatDateKey, formatDateKeyLong } from "@/lib/task-utils";
import { BUILTIN_PROMPTS, DEFAULT_JOURNAL_CATEGORIES, GRATITUDE_PROMPTS, MOODS, PROMPT_CATEGORY_LABELS, moodToneClass, newJournalId } from "@/lib/journal/config";
import { consistencyPercent, entriesByMonth, entriesInRange, gratitudeInRange, moodDistribution, moodTrend, reflectionCompletion, topCounts, wordCount, writingStreak } from "@/lib/journal/analytics";
import { upcomingJournalReminders } from "@/lib/journal/reminders";
import { allEntriesToMarkdown, clearAllJournalData, entryToMarkdown, gratitudeEntriesStore, journalEntriesStore, personalMemoriesStore, readJournalExport, reflectionEntriesStore, removeMemory, restoreJournalBackup, setMoodForDate, syncMemoryCalendar, useCustomPrompts, useGratitudeEntries, useJournalEntries, useMoodRecords, usePersonalMemories, useReflectionEntries, writingPromptsStore } from "@/lib/journal/store";
import { downloadText } from "@/lib/money/csv";
import type { JournalEntry, PersonalMemory, ReflectionKind, WritingPromptCategory } from "@/types/journal";
import { JournalEditor } from "./journal-editor";

type Tab="overview"|"archive"|"mood"|"gratitude"|"reflection"|"prompts"|"calendar"|"memories"|"analytics"|"settings";
function Stat({label,value,sub}:{label:string;value:string;sub?:import("react").ReactNode}){
  return <div className="rounded-lg border border-border bg-surface-muted/40 px-3.5 py-3"><p className="text-[11px] font-medium tracking-wide text-foreground-muted uppercase">{label}</p><p className="mt-1 font-display text-lg font-semibold break-words">{value}</p>{sub?<p className="text-foreground-muted mt-0.5 text-xs">{sub}</p>:null}</div>;
}
function BarChart({title,data,unit}:{title:string;data:{label:string;value:number}[];unit:string}){
  const max=Math.max(...data.map(d=>d.value),1);
  return <div><p className="mb-2 text-sm font-semibold">{title}</p>
  {data.every(d=>d.value===0)?<p className="text-sm text-foreground-muted">No recorded data in this range yet.</p>:
  <svg viewBox={`0 0 ${Math.max(320,data.length*42)} 150`} className="w-full" role="img" aria-label={title}>{data.map((d,i)=>{const h=Math.max(2,d.value/max*95);const x=8+i*42;return <g key={i}><rect x={x} y={115-h} width={28} height={h} rx={5} fill="var(--lilac)"><title>{`${d.label}: ${d.value} ${unit}`}</title></rect><text x={x+14} y={132} textAnchor="middle" fontSize="9" fill="var(--foreground-muted)">{d.label}</text></g>;})}</svg>}</div>;
}
function HBar({label,value,max,tone="bg-lilac"}:{label:string;value:number;max:number;tone?:string}){
  return <div className="flex items-center gap-2 text-sm"><span className="w-36 shrink-0 truncate">{label}</span><span className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-muted"><span className={`block h-full rounded-full ${tone}`} style={{width:`${max?Math.round(value/max*100):0}%`}}/></span><span className="w-8 text-right text-foreground-muted">{value}</span></div>;
}
async function photoToDataUrl(file:File):Promise<string|null>{
  try{const url=URL.createObjectURL(file);const img=await new Promise<HTMLImageElement>((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url;});
  const scale=Math.min(1,900/Math.max(1,img.naturalWidth));const c=document.createElement("canvas");c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale);
  const ctx=c.getContext("2d");if(!ctx){URL.revokeObjectURL(url);return null;}ctx.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);return c.toDataURL("image/jpeg",0.82);}catch{return null;}
}

export function JournalPage(){
  const now=useNow();const todayKey=now?formatDateKey(now):"";
  const [tab,setTab]=useState<Tab>("overview");
  const [toast,setToast]=useState<string|null>(null);
  const [confirmFn,setConfirmFn]=useState<(()=>void)|null>(null);const [confirmLabel,setConfirmLabel]=useState("");
  const [editor,setEditor]=useState<{entry:JournalEntry|null;promptText?:string;date?:string}|null>(null);
  const [search,setSearch]=useState("");const [catFilter,setCatFilter]=useState("all");const [moodFilter,setMoodFilter]=useState("all");const [favOnly,setFavOnly]=useState(false);const [withGratitude,setWithGratitude]=useState(false);const [withReflection,setWithReflection]=useState(false);
  const [fromDate,setFromDate]=useState("");const [toDate,setToDate]=useState("");const [sortBy,setSortBy]=useState("newest");
  const [moodNote,setMoodNote]=useState("");const [gratItems,setGratItems]=useState<string[]>([""]);const [gratDate,setGratDate]=useState("");
  const [reflectionKind,setReflectionKind]=useState<ReflectionKind>("evening");const [reflectionDate,setReflectionDate]=useState("");const [answerEdits,setAnswerEdits]=useState<Record<string,string>>({});
  const [promptCat,setPromptCat]=useState("all");const [randomPrompt,setRandomPrompt]=useState("");
  const [calMonth,setCalMonth]=useState("");const [calCatFilter,setCalCatFilter]=useState("all");const [selectedCalDate,setSelectedCalDate]=useState("");
  const [memoryForm,setMemoryForm]=useState<PersonalMemory|null|undefined>(undefined);
  const [rangeDays,setRangeDays]=useState(30);
  const [newCategory,setNewCategory]=useState("");const [renameCategory,setRenameCategory]=useState<Record<string,string>>({});
  const [templateDraft,setTemplateDraft]=useState<Record<string,string>>({});
  const [customPromptText,setCustomPromptText]=useState("");const [customPromptCat,setCustomPromptCat]=useState<WritingPromptCategory>("self-discovery");

  const entries=useJournalEntries();const moods=useMoodRecords();const gratitude=useGratitudeEntries();const reflections=useReflectionEntries();const customPrompts=useCustomPrompts();const memories=usePersonalMemories();
  const goals=useGoals();const books=useBooks();const calendarEvents=useCalendarEvents();
  const [prefs,setPrefs]=useJournalPreferences();
  const [notifPrefs]=useNotificationPreferences();

  useEffect(()=>{ if(!todayKey)return; const t=window.setTimeout(()=>{ setCalMonth(todayKey.slice(0,7)); setReflectionDate(todayKey); setGratDate(todayKey);
    const q=new URLSearchParams(window.location.search);const tb=q.get("tab");if(tb&&["overview","archive","mood","gratitude","reflection","prompts","calendar","memories","analytics","settings"].includes(tb))setTab(tb as Tab);},0); return ()=>window.clearTimeout(t); },[todayKey]);

  const categories=useMemo(()=>[...DEFAULT_JOURNAL_CATEGORIES,...prefs.customCategories],[prefs.customCategories]);
  const catLabel=(id:string)=>categories.find(c=>c.id===id)?.label??id;
  const dateKey=reflectionDate||todayKey;
  const existingReflection=reflections.find(r=>r.kind===reflectionKind&&r.date===dateKey);
  const answerFor=(q:string)=>answerEdits[`${dateKey}|${reflectionKind}|${q}`]??existingReflection?.answers.find(a=>a.question===q)?.answer??"";
  const setAnswer=(q:string,v:string)=>setAnswerEdits(edits=>({...edits,[`${dateKey}|${reflectionKind}|${q}`]:v}));

  const todayEntries=entries.filter(e=>e.date===todayKey);
  const weekStart=todayKey?addDaysToKey(todayKey,-6):"";
  const streak=todayKey?writingStreak(entries,todayKey):0;
  const rangeStart=todayKey?addDaysToKey(todayKey,-(rangeDays-1)):"";
  const favourites=entries.filter(e=>e.favourite);
  const gratHighlights=[...gratitude].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4);
  const moodDistAll=moodDistribution(moods,rangeStart,todayKey);
  const allPrompts=useMemo(()=>[...BUILTIN_PROMPTS.map(p=>({...p,custom:false,favourite:prefs.favouritePromptIds.includes(p.id)})),...customPrompts],[customPrompts,prefs.favouritePromptIds]);
  const upcomingReminders=useMemo(()=>todayKey?upcomingJournalReminders(prefs,{entries,gratitude},notifPrefs,now??new Date(),todayKey,6):[],[prefs,entries,gratitude,notifPrefs,now,todayKey]);

  const filteredEntries=useMemo(()=>{
    const gratitudeDates=new Set(gratitude.map(g=>g.date));
    const reflectionDates=new Set(reflections.map(r=>r.date));
    const list=entries.filter(e=>{
      if(catFilter!=="all"&&e.categoryId!==catFilter)return false;
      const entryMood=moods.find(m=>m.date===e.date)?.mood??e.mood;
      if(moodFilter!=="all"&&entryMood!==moodFilter)return false;
      if(favOnly&&!e.favourite)return false;
      if(withGratitude&&!gratitudeDates.has(e.date))return false;
      if(withReflection&&!reflectionDates.has(e.date))return false;
      if(fromDate&&e.date<fromDate)return false; if(toDate&&e.date>toDate)return false;
      if(search&&!`${e.title} ${e.content} ${catLabel(e.categoryId)} ${e.tags.join(" ")} ${entryMood??""} ${e.date}`.toLowerCase().includes(search.toLowerCase()))return false;
      return true;
    });
    const by={newest:(a:JournalEntry,b:JournalEntry)=>b.date.localeCompare(a.date)||b.updatedAt.localeCompare(a.updatedAt),oldest:(a:JournalEntry,b:JournalEntry)=>a.date.localeCompare(b.date),updated:(a:JournalEntry,b:JournalEntry)=>b.updatedAt.localeCompare(a.updatedAt),alpha:(a:JournalEntry,b:JournalEntry)=>(a.title||"(Untitled)").localeCompare(b.title||"(Untitled)")} as const;
    return list.sort(by[sortBy as keyof typeof by]??by.newest);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[entries,catFilter,moodFilter,favOnly,withGratitude,withReflection,fromDate,toDate,search,sortBy,gratitude,reflections,moods,categories]);

  const calDays=useMemo(()=>{
    if(!calMonth)return[];
    const [y,m]=calMonth.split("-").map(Number);
    const first=new Date(y??2000,(m??1)-1,1,12);
    const startOffset=(first.getDay()+6)%7;
    const startKey=addDaysToKey(`${calMonth}-01`,-startOffset);
    return Array.from({length:42},(_,i)=>addDaysToKey(startKey,i));
  },[calMonth]);
  if(!todayKey)return <p className="text-sm text-foreground-muted">Loading your journal…</p>;
  const askDelete=(label:string,fn:()=>void)=>{setConfirmLabel(label);setConfirmFn(()=>fn);};
  const openNew=(date?:string,promptText?:string)=>setEditor({entry:null,promptText,date});
  const moodFor=(d:string)=>moods.find(m=>m.date===d)?.mood??entries.find(e=>e.date===d&&e.mood)?.mood??null;
  const pickRandomPrompt=()=>{const pool=allPrompts.filter(p=>promptCat==="all"||p.category===promptCat);if(pool.length)setRandomPrompt(pool[Math.floor(Math.random()*pool.length)].text);};
  const togglePromptFav=(id:string,custom:boolean)=>{
    if(custom){const p=customPrompts.find(x=>x.id===id);if(p)writingPromptsStore.updateItem(id,{favourite:!p.favourite,updatedAt:new Date().toISOString()});return;}
    setPrefs(prefsNow=>({...prefsNow,favouritePromptIds:prefsNow.favouritePromptIds.includes(id)?prefsNow.favouritePromptIds.filter(x=>x!==id):[...prefsNow.favouritePromptIds,id]}));
  };
  const saveReflection=()=>{
    const questions=prefs.reflectionQuestions[reflectionKind];
    const ans=questions.map(q=>({question:q,answer:answerFor(q)}));
    if(!ans.some(a=>a.answer.trim())){setToast("Write at least one answer — or skip today.");return;}
    const stamp=new Date().toISOString();
    const existing=reflections.find(r=>r.kind===reflectionKind&&r.date===dateKey);
    if(existing)reflectionEntriesStore.updateItem(existing.id,{answers:ans,updatedAt:stamp});
    else reflectionEntriesStore.addItem({id:newJournalId("reflection"),kind:reflectionKind,date:dateKey,answers:ans,createdAt:stamp,updatedAt:stamp});
    setToast("Reflection saved");
  };
  const saveGratitude=()=>{
    const items=gratItems.map(s=>s.trim()).filter(Boolean);
    if(!items.length){setToast("Add at least one gratitude item.");return;}
    const stamp=new Date().toISOString();
    const linkedEntry=entries.filter(e=>e.date===(gratDate||todayKey)).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0];
    gratitudeEntriesStore.addItem({id:newJournalId("gratitude"),date:gratDate||todayKey,items,note:"",entryId:linkedEntry?.id??null,createdAt:stamp,updatedAt:stamp});
    setGratItems([""]);setToast("Gratitude saved");
  };
  const onJournalJson=async(file:File|undefined)=>{if(!file)return;try{const parsed=JSON.parse(await file.text()) as unknown;askDelete("restore this JSON backup (replaces current journal data)",()=>{const r=restoreJournalBackup(parsed);setToast(`Restored ${r.entries} entries, ${r.moods} moods, ${r.gratitude} gratitude records`);});}catch{setToast("That file is not a valid DayFlow journal backup.");}};

  const tabs:{id:Tab;label:string}[]=[{id:"overview",label:"Overview"},{id:"archive",label:"Archive"},{id:"mood",label:"Mood"},{id:"gratitude",label:"Gratitude"},{id:"reflection",label:"Reflection"},{id:"prompts",label:"Prompts"},{id:"calendar",label:"Calendar"},{id:"memories",label:"Memories"},{id:"analytics",label:"Analytics"},{id:"settings",label:"Settings"}];

  const calEntriesDay=(d:string)=>entries.filter(e=>e.date===d&&(calCatFilter==="all"||e.categoryId===calCatFilter));
  const moodMax=Math.max(...moodDistAll.map(x=>x.count),1);
  const reflectionStats=reflectionCompletion(reflections,rangeStart,todayKey);

  return <div className="flex flex-col gap-6">
    <SectionHeader title="Journal & Life Reflection" description="A private space to write, reflect and remember — stored only on this device (localStorage is not encrypted and is not like a secure cloud account). Moods are for personal reflection only, never a diagnosis." />
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      <Stat label="Journal entries" value={String(entries.length)} sub={`${entries.filter(e=>e.status==="draft").length} drafts`} />
      <Stat label="Written this week" value={String(entriesInRange(entries,weekStart,todayKey).length)} />
      <Stat label="Writing streak" value={`${streak} days`} sub={<span className="flex items-center gap-1"><Flame className="size-3.5" aria-hidden/> keep going</span>} />
      <Stat label="Consistency (30d)" value={`${consistencyPercent(entries,todayKey,30)}%`} sub="Days with an entry" />
      <Stat label="Gratitude records" value={String(gratitude.length)} />
      <Stat label="Favourites" value={String(favourites.length)} />
    </div>
    <div className="flex flex-wrap gap-2 items-center">
      <Button variant="primary" onClick={()=>openNew(todayKey)}><NotebookPen aria-hidden/> Write Today&apos;s Entry</Button>
      <Button variant="secondary" size="sm" onClick={()=>setTab("reflection")}>Daily Reflection</Button>
      <Button variant="secondary" size="sm" onClick={()=>setTab("gratitude")}>Gratitude</Button>
      <Button variant="secondary" size="sm" onClick={()=>setTab("prompts")}><Sparkles aria-hidden/> Get a prompt</Button>
    </div>
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Journal sections">
      {tabs.map(t=><button key={t.id} type="button" role="tab" aria-selected={tab===t.id} onClick={()=>setTab(t.id)} className={`h-9 rounded-full px-4 text-sm font-medium ${tab===t.id?"bg-accent text-accent-foreground shadow-paper":"border border-border bg-surface text-foreground-muted hover:text-foreground"}`}>{t.label}</button>)}
    </div>

    {tab==="overview" && <>
      {entries.length===0?<EmptyState icon={NotebookPen} title="A blank page, waiting" description="Write today's entry above, set a quick mood, or start from a prompt. Drafts autosave as you type." />:null}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Today&apos;s reflection</CardTitle><CardDescription>{todayEntries.length?`${todayEntries.length} entr${todayEntries.length===1?"y":"ies"} today`:"Nothing written today yet."}</CardDescription></CardHeader><CardContent className="flex flex-col gap-2 text-sm">
          {todayEntries.map(e=><button key={e.id} type="button" className="text-left hover:underline" onClick={()=>setEditor({entry:e})}><span className="font-medium">{e.title||"(Untitled entry)"}</span> <span className="text-foreground-muted">· {e.status} · {catLabel(e.categoryId)}{e.mood?` · ${e.mood}`:""}</span><span className="block text-foreground-muted line-clamp-2 mt-0.5">{e.content}</span></button>)}
          <div className="flex flex-wrap gap-1.5 pt-1">{MOODS.map(m=><button key={m} type="button" aria-pressed={moodFor(todayKey)===m} onClick={()=>setMoodForDate(todayKey,m,moodNote,todayEntries[0]?.id??null)} className={`rounded-full border px-2.5 py-1 text-xs ${moodFor(todayKey)===m?"bg-accent text-accent-foreground border-accent":moodToneClass(m)}`}>{m}</button>)}</div>
          <Input aria-label="Mood note for today" value={moodNote} onChange={e=>setMoodNote(e.target.value)} placeholder="Add a note with today's mood (saved when you tap a mood)" />
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Recent entries</CardTitle></CardHeader><CardContent className="flex flex-col gap-2 text-sm">
          {[...entries].sort((a,b)=>b.date.localeCompare(a.date)||b.updatedAt.localeCompare(a.updatedAt)).slice(0,6).map(e=><button key={e.id} type="button" className="text-left hover:underline" onClick={()=>setEditor({entry:e})}><span className="font-medium">{e.title||"(Untitled)"}</span> <span className="text-foreground-muted">· {formatDateKeyLong(e.date)} · {catLabel(e.categoryId)}</span></button>)}
          {entries.length===0?<p className="text-foreground-muted">No entries yet.</p>:null}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Favourite entries</CardTitle></CardHeader><CardContent className="flex flex-col gap-2 text-sm">
          {favourites.slice(0,5).map(e=><button key={e.id} type="button" className="text-left hover:underline flex items-center gap-1" onClick={()=>setEditor({entry:e})}><Star className="size-3.5 text-butter shrink-0" aria-hidden/> {e.title||"(Untitled)"} <span className="text-foreground-muted">· {e.date}</span></button>)}
          {favourites.length===0?<p className="text-foreground-muted">Star an entry in the editor to keep it here.</p>:null}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Gratitude highlights</CardTitle></CardHeader><CardContent className="flex flex-col gap-2 text-sm">
          {gratHighlights.map(g=><div key={g.id}><span className="text-foreground-muted">{g.date}:</span> {g.items.join(" · ")}</div>)}
          {gratHighlights.length===0?<p className="text-foreground-muted">No gratitude records yet — add one in the Gratitude tab.</p>:null}
        </CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Mood overview ({rangeDays} days)</CardTitle><CardDescription>Your recorded moods only — a reflection aid, not a clinical assessment.</CardDescription></CardHeader><CardContent className="flex flex-col gap-2">
        {moodDistAll.length===0?<p className="text-sm text-foreground-muted">Record a mood from the Mood tab or above to see distribution.</p>:moodDistAll.map(x=><HBar key={x.mood} label={x.mood} value={x.count} max={moodMax} tone="bg-lilac" />)}
        <p className="text-sm text-foreground-muted mt-1">Writing consistency: {consistencyPercent(entries,todayKey,30)}% of the last 30 days · {writingStreak(entries,todayKey)}-day streak</p>
      </CardContent></Card>
    </>}

    {tab==="archive" && <Card><CardHeader><CardTitle>Journal archive</CardTitle><CardDescription>Search and filter everything you have written.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Search" htmlFor="jr-q"><span className="relative block"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground-muted" aria-hidden/><Input id="jr-q" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Title, content, tags…" className="pl-9" /></span></Field>
        <Field label="Category" htmlFor="jr-cat"><Select id="jr-cat" value={catFilter} onChange={e=>setCatFilter(e.target.value)}><option value="all">All categories</option>{categories.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
        <Field label="Mood" htmlFor="jr-mood"><Select id="jr-mood" value={moodFilter} onChange={e=>setMoodFilter(e.target.value)}><option value="all">All moods</option>{MOODS.map(m=><option key={m} value={m}>{m}</option>)}</Select></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="From" htmlFor="jr-from"><Input id="jr-from" type="date" value={fromDate} onChange={e=>setFromDate(e.target.value)} /></Field>
        <Field label="To" htmlFor="jr-to"><Input id="jr-to" type="date" value={toDate} onChange={e=>setToDate(e.target.value)} /></Field>
        <Field label="Sort" htmlFor="jr-sort"><Select id="jr-sort" value={sortBy} onChange={e=>setSortBy(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="updated">Recently updated</option><option value="alpha">Alphabetical</option></Select></Field>
        <div className="flex flex-col gap-1.5 justify-end">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={favOnly} onChange={e=>setFavOnly(e.target.checked)} className="size-4 accent-[var(--accent)]"/> Favourites only</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={withGratitude} onChange={e=>setWithGratitude(e.target.checked)} className="size-4 accent-[var(--accent)]"/> With gratitude</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={withReflection} onChange={e=>setWithReflection(e.target.checked)} className="size-4 accent-[var(--accent)]"/> With reflection</label>
        </div>
      </div>
      <p className="text-sm text-foreground-muted">{filteredEntries.length} entr{filteredEntries.length===1?"y":"ies"}</p>
      {filteredEntries.map(e=>{const m=moodFor(e.date);return <div key={e.id} className="rounded-lg border border-border px-3 py-3 text-sm">
        <div className="flex flex-wrap items-center gap-2"><button type="button" className="font-medium hover:underline" onClick={()=>setEditor({entry:e})}>{e.title||"(Untitled entry)"}</button>
        {e.favourite?<Star className="size-4 text-butter" aria-hidden/>:null}<Badge tone="lilac">{catLabel(e.categoryId)}</Badge><Badge tone={e.status==="complete"?"accent":"butter"}>{e.status}</Badge>{m?<span className={`rounded-full border px-2 py-0.5 text-xs ${moodToneClass(m)}`}>{m}</span>:null}
        <span className="text-foreground-muted text-xs">{formatDateKeyLong(e.date)} {e.time} · {wordCount(e.content)} words</span>
        <span className="ml-auto flex gap-1">
          <Button variant="ghost" size="sm" onClick={()=>journalEntriesStore.updateItem(e.id,{favourite:!e.favourite,updatedAt:new Date().toISOString()})} aria-label="Toggle favourite"><Star aria-hidden/></Button>
          <Button variant="ghost" size="sm" onClick={()=>setEditor({entry:e})} aria-label="Edit entry"><Pencil aria-hidden/></Button>
          <Button variant="ghost" size="sm" onClick={()=>{downloadText(entryToMarkdown(e),`journal-${e.date}.md`,"text/markdown");setToast("Entry exported as Markdown");}} aria-label="Export entry"><Download aria-hidden/></Button>
          <Button variant="ghost" size="sm" onClick={()=>askDelete("journal entry",()=>journalEntriesStore.removeItem(e.id))} aria-label="Delete entry"><Trash2 aria-hidden/></Button>
        </span></div>
        <p className="mt-1.5 text-foreground-muted line-clamp-3 whitespace-pre-wrap">{e.content||"(No content)"}</p>
        {e.tags.length?<div className="mt-1.5 flex flex-wrap gap-1">{e.tags.map(t=><Badge key={t} tone="neutral">#{t}</Badge>)}</div>:null}
        {e.attachments.length?<div className="mt-2 flex gap-2">{e.attachments.map((a,i)=><img key={i} src={a} alt="" className="h-16 w-16 rounded-lg object-cover border border-border"/>)}</div>:null}
      </div>;})}
      {filteredEntries.length===0?<EmptyState icon={NotebookPen} title="Nothing matches" description="Try clearing filters, or write a new entry." />:null}
    </CardContent></Card>}

    {tab==="mood" && <div className="flex flex-col gap-5">
      <Card><CardHeader><CardTitle>Today&apos;s mood</CardTitle><CardDescription>For personal reflection only — DayFlow makes no diagnoses or predictions from moods.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-1.5">{MOODS.map(m=><button key={m} type="button" aria-pressed={moodFor(todayKey)===m} onClick={()=>setMoodForDate(todayKey,m,moodNote,todayEntries[0]?.id??null)} className={`rounded-full border px-3 py-1.5 text-sm ${moodFor(todayKey)===m?"bg-accent text-accent-foreground border-accent":moodToneClass(m)}`}>{m}</button>)}</div>
        <Field label="Note (optional)" htmlFor="mood-note"><Input id="mood-note" value={moodNote} onChange={e=>setMoodNote(e.target.value)} placeholder="A line about why — saved with the next mood tap above (or below)" /></Field>
        <div className="flex flex-wrap gap-1.5">{MOODS.map(m=><Button key={m} variant="secondary" size="sm" onClick={()=>{setMoodForDate(todayKey,m,moodNote,todayEntries[0]?.id??null);setToast("Mood saved for today");}}>Set {m}</Button>)}</div>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Mood history & distribution</CardTitle></CardHeader><CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">{moodDistAll.map(x=><HBar key={x.mood} label={x.mood} value={x.count} max={moodMax} tone="bg-lilac" />)}{moodDistAll.length===0?<p className="text-sm text-foreground-muted">No mood records in range.</p>:null}</div>
        <div className="flex flex-col gap-1">{[...entries].sort((a,b)=>b.date.localeCompare(a.date)).filter(e=>moodFor(e.date)).slice(0,12).map(e=><p key={e.id} className="text-sm flex justify-between gap-2"><span>{e.date} · {e.title||"(Untitled)"}</span><span className={`rounded-full border px-2 py-0.5 text-xs ${moodToneClass(moodFor(e.date))}`}>{moodFor(e.date)}</span></p>)}
        {entries.every(e=>!moodFor(e.date))?<p className="text-sm text-foreground-muted">No dated mood records yet.</p>:null}</div>
        <p className="text-xs text-foreground-muted">Note: Health & Wellness keeps its own energy/mood ratings for health days; journal moods are a separate reflective record and are not merged or duplicated.</p>
      </CardContent></Card>
    </div>}

    {tab==="gratitude" && <div className="flex flex-col gap-5">
      <Card><CardHeader><CardTitle>Gratitude journal</CardTitle><CardDescription id="grat-prompt-line">{GRATITUDE_PROMPTS[(todayKey?todayKey.split("-").reduce((a,c)=>a+Number(c),0):0)%GRATITUDE_PROMPTS.length]}</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Field label="Date" htmlFor="grat-date"><Input id="grat-date" type="date" value={gratDate||todayKey} onChange={e=>setGratDate(e.target.value)} className="w-44" /></Field>
        {gratItems.map((item,i)=><div key={i} className="flex gap-2"><Input aria-label={`Gratitude item ${i+1}`} value={item} onChange={e=>setGratItems(p=>p.map((x,idx)=>idx===i?e.target.value:x))} placeholder={GRATITUDE_PROMPTS[i%GRATITUDE_PROMPTS.length]} /><Button variant="ghost" size="icon" aria-label="Remove item" onClick={()=>setGratItems(p=>p.filter((_,idx)=>idx!==i))}><Trash2 aria-hidden/></Button></div>)}
        <div className="flex gap-2"><Button variant="secondary" size="sm" onClick={()=>setGratItems(p=>[...p,""])}><Plus aria-hidden/> Add item</Button><Button variant="primary" size="sm" onClick={saveGratitude}>Save gratitude</Button></div>
        <p className="text-xs text-foreground-muted">Saved records link to that day&apos;s journal entry automatically when one exists.</p>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Gratitude history</CardTitle></CardHeader><CardContent className="flex flex-col gap-2 text-sm">
        {gratitude.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(g=><div key={g.id} className="rounded-lg border border-border px-3 py-2.5"><div className="flex items-center gap-2"><strong>{g.date}</strong><span className="ml-auto flex gap-1"><Button variant="ghost" size="icon" aria-label="Delete gratitude" onClick={()=>askDelete("gratitude record",()=>gratitudeEntriesStore.removeItem(g.id))}><Trash2 aria-hidden/></Button></span></div><ul className="list-disc pl-5 mt-1">{g.items.map((it,i)=><li key={i}>{it}</li>)}</ul></div>)}
        {gratitude.length===0?<EmptyState icon={Heart} title="No gratitude records" description="Add your first grateful moments above." />:null}
      </CardContent></Card>
    </div>}

    {tab==="reflection" && <Card><CardHeader><CardTitle>Daily reflection & self-assessment</CardTitle><CardDescription>Answer any/all — blank answers are fine. Templates are editable in Settings.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Reflection type" htmlFor="ref-kind"><Select id="ref-kind" value={reflectionKind} onChange={e=>setReflectionKind(e.target.value as ReflectionKind)}><option value="morning">Morning reflection</option><option value="evening">Evening reflection</option><option value="weekly">Weekly reflection</option><option value="monthly">Monthly reflection</option></Select></Field>
        <Field label="Date (weekly/monthly use the starting date)" htmlFor="ref-date"><Input id="ref-date" type="date" value={dateKey} onChange={e=>setReflectionDate(e.target.value)} /></Field>
      </div>
      {prefs.reflectionQuestions[reflectionKind].map(q=><Field key={q} label={q} htmlFor={`ref-${q.slice(0,12)}`}><textarea id={`ref-${q.slice(0,12)}`} value={answerFor(q)} onChange={e=>setAnswer(q,e.target.value)} rows={2} className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm shadow-paper focus:border-ring focus:outline-none" placeholder="Your reflection…" /></Field>)}
      <Button variant="primary" size="sm" className="self-start" onClick={saveReflection}>Save reflection</Button>
      <div><p className="text-sm font-semibold mb-1.5">Recent reflections</p><div className="flex flex-col gap-1.5">{reflections.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,6).map(r=><p key={r.id} className="text-sm"><Badge tone="lilac">{r.kind}</Badge> {r.date} · {r.answers.filter(a=>a.answer.trim()).length}/{r.answers.length} answered</p>)}{reflections.length===0?<p className="text-sm text-foreground-muted">No reflections yet.</p>:null}</div></div>
      <Progress value={reflectionStats.percent} label={`Reflection completion (${rangeDays}d): ${reflectionStats.answered}/${reflectionStats.total} questions answered`} tone="lilac" showValue />
    </CardContent></Card>}

    {tab==="prompts" && <Card><CardHeader><CardTitle>Writing prompts</CardTitle><CardDescription>A built-in library plus your own prompts — no AI or external service involved.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2 items-end">
        <Field label="Category" htmlFor="pr-cat"><Select id="pr-cat" value={promptCat} onChange={e=>setPromptCat(e.target.value)} className="w-52"><option value="all">All categories</option>{Object.entries(PROMPT_CATEGORY_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</Select></Field>
        <Button variant="secondary" size="sm" onClick={pickRandomPrompt}><Sparkles aria-hidden/> Random prompt</Button>
      </div>
      {randomPrompt?<div className="rounded-xl border border-lilac/40 bg-lilac-soft/40 px-4 py-3"><p className="font-display text-lg leading-relaxed">“{randomPrompt}”</p><div className="mt-2 flex gap-2"><Button variant="primary" size="sm" onClick={()=>openNew(todayKey,randomPrompt)}>Start entry with this prompt</Button><Button variant="ghost" size="sm" onClick={() => setRandomPrompt("")}>Dismiss</Button></div></div>:null}
      <div className="flex flex-col gap-2">
        {allPrompts.filter(p=>promptCat==="all"||p.category===promptCat).map(p=><div key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2.5">
          <Badge tone="lilac">{PROMPT_CATEGORY_LABELS[p.category]}</Badge><p className="flex-1 min-w-52 text-sm">{p.text}</p>
          {p.custom?<Badge tone="neutral">Custom</Badge>:null}
          <Button variant="ghost" size="sm" onClick={()=>togglePromptFav(p.id,p.custom)} aria-label="Save favourite prompt"><Star className={p.favourite?"fill-butter text-butter":""} aria-hidden/></Button>
          <Button variant="secondary" size="sm" onClick={()=>openNew(todayKey,p.text)}>Use prompt</Button>
          {p.custom?<Button variant="ghost" size="icon" aria-label="Delete prompt" onClick={()=>askDelete("custom prompt",()=>writingPromptsStore.removeItem(p.id))}><Trash2 aria-hidden/></Button>:null}
        </div>)}
      </div>
      <div className="flex flex-wrap gap-2 items-end"><Field label="Your prompt" htmlFor="pr-new"><Input id="pr-new" value={customPromptText} onChange={e=>setCustomPromptText(e.target.value)} placeholder="Write your own prompt…" className="w-80" /></Field>
      <Field label="Category" htmlFor="pr-newcat"><Select id="pr-newcat" value={customPromptCat} onChange={e=>setCustomPromptCat(e.target.value as WritingPromptCategory)}>{Object.entries(PROMPT_CATEGORY_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</Select></Field>
      <Button variant="primary" size="sm" onClick={()=>{if(!customPromptText.trim())return;const s=new Date().toISOString();writingPromptsStore.addItem({id:newJournalId("prompt"),text:customPromptText.trim(),category:customPromptCat,custom:true,favourite:false,createdAt:s,updatedAt:s});setCustomPromptText("");setToast("Prompt saved");}}>Add prompt</Button></div>
    </CardContent></Card>}

    {tab==="calendar" && <Card><CardHeader><CardTitle>Journal calendar</CardTitle><CardDescription>Days with entries, moods and gratitude. Click a date to view or write.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="icon" onClick={()=>setCalMonth(m=>{const [y,mo]=m.split("-").map(Number);const d=new Date(y??2000,(mo??1)-2,1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;})} aria-label="Previous month"><ChevronLeft aria-hidden/></Button>
        <Input type="month" aria-label="Journal calendar month" value={calMonth} onChange={e=>{if(/^\d{4}-\d{2}$/.test(e.target.value))setCalMonth(e.target.value);}} className="w-44" />
        <Button variant="secondary" size="icon" onClick={()=>setCalMonth(m=>{const [y,mo]=m.split("-").map(Number);const d=new Date(y??2000,(mo??1),1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;})} aria-label="Next month"><ChevronRight aria-hidden/></Button>
        <Select aria-label="Filter calendar by category" value={calCatFilter} onChange={e=>setCalCatFilter(e.target.value)} className="w-52"><option value="all">All categories</option>{categories.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</Select>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-foreground-muted">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=><span key={d} className="py-1">{d}</span>)}
        {calDays.map(d=>{const dayEntries=calEntriesDay(d);const mood=moodFor(d);const hasGrat=gratitude.some(g=>g.date===d);const inMonth=d.startsWith(calMonth);return <button key={d} type="button" onClick={()=>setSelectedCalDate(d)} aria-label={`${formatDateKeyLong(d)}${dayEntries.length?`, ${dayEntries.length} entries`:""}`} className={`flex min-h-14 flex-col items-start gap-1 rounded-lg border p-1.5 text-left text-sm ${d===selectedCalDate?"border-accent bg-accent-soft/50":"border-border"} ${d===todayKey?"ring-1 ring-accent":""} ${!inMonth?"opacity-40":""}`}>
          <span className="font-medium">{Number(d.slice(8))}</span>
          <span className="flex flex-wrap gap-1">{dayEntries.length?<span className="size-2 rounded-full bg-lilac" title="Journal entry"/>:null}{mood?<span className={`size-2 rounded-full border ${moodToneClass(mood)}`} title={`Mood: ${mood}`}/>:null}{hasGrat?<span className="size-2 rounded-full bg-rose" title="Gratitude recorded"/>:null}</span>
        </button>;})}
      </div>
      <div className="flex flex-wrap gap-3 text-xs text-foreground-muted"><span className="flex items-center gap-1"><span className="size-2 rounded-full bg-lilac"/> Entry</span><span className="flex items-center gap-1"><span className="size-2 rounded-full bg-rose"/> Gratitude</span><span className="flex items-center gap-1"><span className="size-2 rounded-full border border-border bg-surface"/> Mood recorded</span></div>
      {selectedCalDate?<div className="flex flex-col gap-2"><p className="font-medium text-sm">{formatDateKeyLong(selectedCalDate)}</p>
        {calEntriesDay(selectedCalDate).map(e=><button key={e.id} type="button" className="text-left text-sm hover:underline" onClick={()=>setEditor({entry:e})}>{e.title||"(Untitled)"} · {catLabel(e.categoryId)} · {e.status}</button>)}
        {calEntriesDay(selectedCalDate).length===0?<p className="text-sm text-foreground-muted">No entries this day.</p>:null}
        <Button variant="secondary" size="sm" className="self-start" onClick={()=>openNew(selectedCalDate)}>Write for this date</Button></div>:null}
      <p className="text-xs text-foreground-muted">Journal dates also appear in the main Calendar as a Journal panel for the visible range.</p>
    </CardContent></Card>}

    {tab==="memories" && <Card><CardHeader><CardTitle>Personal milestones & memories</CardTitle><CardDescription>Life moments worth keeping — optionally linked to a Calendar event.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-3">
      <Button variant="secondary" size="sm" className="self-start" onClick={()=>setMemoryForm(null)}><Plus aria-hidden/> Add memory</Button>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {memories.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(m=><div key={m.id} className="overflow-hidden rounded-xl border border-border bg-surface shadow-paper">
          {m.photo?<img src={m.photo} alt="" className="h-32 w-full object-cover"/>:<div aria-hidden className="flex h-32 items-center justify-center bg-lilac-soft/50 text-lilac"><Bookmark className="size-8"/></div>}
          <div className="p-3 flex flex-col gap-1.5 text-sm"><div className="flex items-center gap-2"><p className="font-medium flex-1">{m.title}</p>{m.favourite?<Star className="size-4 text-butter" aria-hidden/>:null}
          <Button variant="ghost" size="icon" aria-label="Edit memory" onClick={()=>setMemoryForm(m)}><Pencil aria-hidden/></Button>
          <Button variant="ghost" size="icon" aria-label="Delete memory" onClick={()=>askDelete("memory (and its linked calendar event)",()=>removeMemory(m.id))}><Trash2 aria-hidden/></Button></div>
          <p className="text-xs text-foreground-muted">{formatDateKeyLong(m.date)}{m.calendarEventId?" · On calendar":""}</p>
          {m.description?<p className="line-clamp-3">{m.description}</p>:null}
          {m.tags.length?<div className="flex flex-wrap gap-1">{m.tags.map(t=><Badge key={t} tone="neutral">#{t}</Badge>)}</div>:null}</div>
        </div>)}
      </div>
      {memories.length===0?<EmptyState icon={Bookmark} title="No memories yet" description="Record an important moment, achievement or trip above." />:null}
    </CardContent></Card>}

    {tab==="analytics" && <Card><CardHeader><CardTitle>Journal analytics</CardTitle><CardDescription>Counts from your records only — no psychological conclusions are drawn from mood data.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-6">
      <Field label="Range (ending today)" htmlFor="jr-range"><Select id="jr-range" value={String(rangeDays)} onChange={e=>setRangeDays(Number(e.target.value))} className="w-48"><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 365 days</option></Select></Field>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Entries in range" value={String(entriesInRange(entries,rangeStart,todayKey).length)} />
        <Stat label="Consistency" value={`${consistencyPercent(entries,todayKey,rangeDays)}%`} />
        <Stat label="Gratitude activity" value={String(gratitudeInRange(gratitude,rangeStart,todayKey).length)} sub="records in range" />
        <Stat label="Reflection completion" value={`${reflectionStats.percent}%`} sub={`${reflectionStats.answered}/${reflectionStats.total} answered`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <BarChart title="Entries written per month (12m)" data={entriesByMonth(entries,12,todayKey).map(m=>({label:m.month.slice(2),value:m.count}))} unit="entries" />
        <div><p className="text-sm font-semibold mb-2">Most-used categories</p><div className="flex flex-col gap-1.5">{topCounts(entries.map(e=>catLabel(e.categoryId))).map(x=><HBar key={x.label} label={x.label} value={x.count} max={Math.max(...topCounts(entries.map(e=>catLabel(e.categoryId))).map(y=>y.count),1)} tone="bg-lilac" />)}{entries.length===0?<p className="text-sm text-foreground-muted">No entries yet.</p>:null}</div></div>
        <div><p className="text-sm font-semibold mb-2">Most-used tags</p><div className="flex flex-col gap-1.5">{topCounts(entries.flatMap(e=>e.tags)).map(x=><HBar key={x.label} label={`#${x.label}`} value={x.count} max={Math.max(...topCounts(entries.flatMap(e=>e.tags)).map(y=>y.count),1)} tone="bg-sky" />)}{topCounts(entries.flatMap(e=>e.tags)).length===0?<p className="text-sm text-foreground-muted">No tags used yet.</p>:null}</div></div>
        <div><p className="text-sm font-semibold mb-2">Mood distribution ({rangeDays}d)</p><div className="flex flex-col gap-1.5">{moodDistAll.map(x=><HBar key={x.mood} label={x.mood} value={x.count} max={moodMax} tone="bg-butter" />)}{moodDistAll.length===0?<p className="text-sm text-foreground-muted">No mood records in range.</p>:null}</div></div>
      </div>
      <div><p className="text-sm font-semibold mb-2">Mood trend (last {Math.min(rangeDays,30)} days — recorded labels only)</p>
        <div className="flex flex-wrap gap-1">{moodTrend(moods,entries,todayKey,Math.min(rangeDays,30)).map(d=><span key={d.date} title={`${d.date}: ${d.mood??"no mood recorded"}`} className={`rounded-full border px-2 py-0.5 text-[11px] ${moodToneClass(d.mood)}`}>{d.date.slice(5)} {d.mood??"·"}</span>)}</div>
        <p className="text-sm text-foreground-muted mt-2">Favourites: {favourites.length} · Current streak: {streak} days · Total words written: {entries.reduce((s,e)=>s+wordCount(e.content),0).toLocaleString()}</p></div>
    </CardContent></Card>}

    {tab==="settings" && <div className="flex flex-col gap-5">
      <Card><CardHeader><CardTitle>Journal categories</CardTitle><CardDescription>Built-in categories stay; custom ones can be added, renamed or deleted. Deleting a category never deletes its entries (they fall back to Daily Journal in display).</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-1.5">{categories.map(c=><span key={c.id} className="inline-flex items-center gap-1"><Badge tone="lilac">{c.label}</Badge>{c.custom?<><Input aria-label={`Rename ${c.label}`} value={renameCategory[c.id]??""} onChange={e=>setRenameCategory(r=>({...r,[c.id]:e.target.value}))} placeholder="New name" className="h-7 w-28 text-xs" /><Button variant="ghost" size="sm" onClick={()=>{const name=(renameCategory[c.id]??"").trim();if(name)setPrefs(p=>({...p,customCategories:p.customCategories.map(x=>x.id===c.id?{...x,label:name}:x)}));}}>Rename</Button><Button variant="ghost" size="sm" aria-label={`Delete category ${c.label}`} onClick={()=>setPrefs(p=>({...p,customCategories:p.customCategories.filter(x=>x.id!==c.id)}))}><Trash2 className="size-3.5" aria-hidden/></Button></>:null}</span>)}</div>
        <div className="flex flex-wrap gap-2 items-end"><Field label="New custom category" htmlFor="set-cat"><Input id="set-cat" value={newCategory} onChange={e=>setNewCategory(e.target.value)} placeholder="e.g. Dreams" className="w-52" /></Field>
        <Button variant="secondary" size="sm" onClick={()=>{const label=newCategory.trim();if(!label)return;const id=label.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");if(!id||categories.some(c=>c.id===id)){setToast("Category already exists");return;}setPrefs(p=>({...p,customCategories:[...p.customCategories,{id,label,custom:true}]}));setNewCategory("");setToast("Category added");}}>Add category</Button></div>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Reflection templates</CardTitle><CardDescription>One question per line. Blank lines are ignored; built-in defaults are restored if a template becomes empty.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-4">
        {(["morning","evening","weekly","monthly"] as ReflectionKind[]).map(kind=><Field key={kind} label={`${kind[0].toUpperCase()+kind.slice(1)} reflection questions`} htmlFor={`tpl-${kind}`}><textarea id={`tpl-${kind}`} rows={4} value={templateDraft[kind]??prefs.reflectionQuestions[kind].join("\n")} onChange={e=>setTemplateDraft(d=>({...d,[kind]:e.target.value}))} className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm shadow-paper focus:border-ring focus:outline-none" /></Field>)}
        <Button variant="primary" size="sm" className="self-start" onClick={()=>{const next={...prefs.reflectionQuestions};let changed=false;(Object.keys(templateDraft) as ReflectionKind[]).forEach(k=>{const lines=templateDraft[k].split("\n").map(s=>s.trim()).filter(Boolean).slice(0,20);if(lines.length){next[k]=lines;changed=true;}});if(changed){setPrefs(p=>({...p,reflectionQuestions:next}));setTemplateDraft({});setToast("Templates saved");}}}>Save templates</Button>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Journal reminders</CardTitle><CardDescription>Via your existing notification preferences. Runs only while DayFlow is open.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-3">
        {prefs.reminders.map(r=><div key={r.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-3 py-2.5">
          <label className="flex items-center gap-2 text-sm font-medium flex-1 min-w-44"><input type="checkbox" checked={r.enabled} onChange={e=>setPrefs(p=>({...p,reminders:p.reminders.map(x=>x.id===r.id?{...x,enabled:e.target.checked}:x)}))} className="size-4 accent-[var(--accent)]"/>{r.label}</label>
          <Input type="time" aria-label={`Reminder time for ${r.label}`} value={r.time} onChange={e=>setPrefs(p=>({...p,reminders:p.reminders.map(x=>x.id===r.id?{...x,time:e.target.value}:x)}))} className="w-32" />
        </div>)}
        <p className="text-sm"><strong>Upcoming (72h):</strong> {upcomingReminders.length?upcomingReminders.map(m=>`${m.taskTitle} (${m.taskDate} ${m.taskStartTime})`).join(" · "):"None scheduled / reminders disabled in notification preferences."}</p>
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Download className="size-5" aria-hidden/> Export & backup</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={()=>{downloadText(allEntriesToMarkdown(entries),"dayflow-journal.md","text/markdown");setToast("All entries exported as Markdown");}}>All entries (Markdown)</Button>
          <Button variant="secondary" size="sm" onClick={()=>{downloadText(allEntriesToMarkdown(entries),"dayflow-journal.txt","text/plain");setToast("All entries exported as plain text");}}>All entries (Text)</Button>
          <Button variant="secondary" size="sm" onClick={()=>{const lines=["# Gratitude Journal","",...gratitude.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(g=>`## ${g.date}\n${g.items.map(i=>`- ${i}`).join("\n")}`)];downloadText(lines.join("\n\n"),"dayflow-gratitude.md","text/markdown");setToast("Gratitude exported");}}>Gratitude (Markdown)</Button>
          <Button variant="secondary" size="sm" onClick={()=>{downloadText(JSON.stringify(readJournalExport(),null,2),"dayflow-journal-backup.json","application/json");setToast("Journal JSON backup downloaded");}}>JSON backup</Button>
        </div>
        <Field label="Restore JSON backup (replaces journal data — confirmation required)" htmlFor="journal-restore"><Input id="journal-restore" type="file" accept=".json,application/json" onChange={e=>{void onJournalJson(e.target.files?.[0]);e.target.value="";}} /></Field>
        <p className="text-xs text-foreground-muted">Single-entry Markdown export is on each entry in the Archive. Memories are included in the JSON backup.</p>
      </CardContent></Card>
      <Card className="border-danger/30"><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-5" aria-hidden/> Privacy & deletion</CardTitle><CardDescription>Journal content is never logged to the console, never transmitted, and never exposed in URLs. It lives only in this browser&apos;s localStorage, which is not encrypted — anyone with access to this browser profile could read it.</CardDescription></CardHeader>
      <CardContent><Button variant="danger" size="sm" onClick={()=>askDelete("ALL journal entries, moods, gratitude, reflections, prompts and memories",()=>{clearAllJournalData();setToast("All journal data deleted");})}>Delete all journal data</Button></CardContent></Card>
    </div>}

    {editor && <JournalEditor initial={editor.entry} categories={categories} goals={goals} books={books} promptText={editor.promptText} onClose={()=>setEditor(null)} onSaved={()=>{setEditor(null);setToast("Entry saved");}} />}
    {memoryForm!==undefined && <MemoryForm initial={memoryForm} events={calendarEvents} onClose={()=>setMemoryForm(undefined)} onSave={m=>{const ex=personalMemoriesStore.getItems().some(x=>x.id===m.id);if(ex)personalMemoriesStore.updateItem(m.id,m);else personalMemoriesStore.addItem(m);if(m.calendarEventId)syncMemoryCalendar(m);setMemoryForm(undefined);setToast("Memory saved");}} />}

    <ConfirmDialog open={confirmFn!==null} onClose={()=>setConfirmFn(null)} onConfirm={()=>{confirmFn?.();setConfirmFn(null);}} title={`Confirm: ${confirmLabel}?`} description="This removes the record from this device." confirmLabel="Confirm" />
    <SuccessToast message={toast} onClose={()=>setToast(null)} />
  </div>;
}

function MemoryForm({initial,events,onClose,onSave}:{initial:PersonalMemory|null;events:import("@/types/calendar").CalendarEvent[];onClose:()=>void;onSave:(m:PersonalMemory)=>void}){
  const [title,setTitle]=useState(initial?.title??"");const [description,setDescription]=useState(initial?.description??"");
  const [date,setDate]=useState(initial?.date??"");const [tags,setTags]=useState(initial?initial.tags.join(", "):"");
  const [favourite,setFavourite]=useState(initial?.favourite??false);const [photo,setPhoto]=useState<string|null>(initial?.photo??null);
  const [calendarEventId,setCalendarEventId]=useState(initial?.calendarEventId??"");const [error,setError]=useState("");
  const save=()=>{if(!title.trim()||!date){setError("Enter a title and date.");return;}const s=new Date().toISOString();
    onSave({id:initial?.id??newJournalId("memory"),title:title.trim(),description,date,tags:tags.split(",").map(t=>t.trim()).filter(Boolean).slice(0,20),favourite,photo,calendarEventId:calendarEventId||null,createdAt:initial?.createdAt??s,updatedAt:s});};
  return <Modal open onClose={onClose} title={initial?"Edit memory":"Add memory"} description="Photos are downscaled and stored locally. Linking a calendar event reuses that event (no duplicate is created when you later edit the memory)." footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>{initial?"Save changes":"Add memory"}</Button></>}>
    <div className="flex flex-col gap-4 pb-4">
      <Field label="Memory title" htmlFor="mem-title"><Input id="mem-title" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Our trip to the hills" /></Field>
      <Field label="Description" htmlFor="mem-desc"><textarea id="mem-desc" value={description} onChange={e=>setDescription(e.target.value)} rows={4} className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm shadow-paper focus:border-ring focus:outline-none" /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Event date" htmlFor="mem-date"><Input id="mem-date" type="date" value={date} onChange={e=>setDate(e.target.value)} /></Field>
        <Field label="Tags" htmlFor="mem-tags"><Input id="mem-tags" value={tags} onChange={e=>setTags(e.target.value)} placeholder="travel, family" /></Field>
      </div>
      <Field label="Link existing Calendar event (optional)" htmlFor="mem-cal"><Select id="mem-cal" value={calendarEventId} onChange={e=>setCalendarEventId(e.target.value)}><option value="">None — create new on save if you pick one below</option>{events.slice().sort((a,b)=>b.startDate.localeCompare(a.startDate)).slice(0,50).map(ev=><option key={ev.id} value={ev.id}>{ev.title} · {ev.startDate}</option>)}</Select></Field>
      <p className="text-xs text-foreground-muted">Selecting an event above links this memory to it; saving an unlinked memory with a chosen event updates that same event instead of duplicating it.</p>
      <div><p className="text-sm font-medium mb-1.5">Photo (local, optional)</p>
        <div className="flex items-center gap-3">{photo?<img src={photo} alt="Memory" className="h-24 w-24 rounded-lg object-cover border border-border"/>:null}
        <Input type="file" accept="image/*" aria-label="Choose memory photo" onChange={async e=>{const f=e.target.files?.[0];if(f){const url=await photoToDataUrl(f);if(url)setPhoto(url);}e.target.value="";}} /></div>
        {photo?<Button variant="ghost" size="sm" onClick={()=>setPhoto(null)}>Remove photo</Button>:null}</div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={favourite} onChange={e=>setFavourite(e.target.checked)} className="size-4 accent-[var(--accent)]"/> Favourite memory</label>
      {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
    </div>
  </Modal>;
}
