"use client";
/* eslint-disable @next/next/no-img-element -- attachments are local data URLs */
import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { MOODS, moodToneClass, newJournalId } from "@/lib/journal/config";
import { autosaveEntry, journalEntriesStore, setMoodForDate } from "@/lib/journal/store";
import type { JournalCategory, JournalEntry } from "@/types/journal";
import type { Goal } from "@/types/goals";
import type { Book } from "@/types/books";

function todayKey(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
function nowTime(){const d=new Date();return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;}
async function fileToDataUrl(file:File):Promise<string|null>{
  try{const url=URL.createObjectURL(file);const img=await new Promise<HTMLImageElement>((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url;});
  const scale=Math.min(1,900/Math.max(1,img.naturalWidth));const c=document.createElement("canvas");c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale);
  const ctx=c.getContext("2d");if(!ctx){URL.revokeObjectURL(url);return null;}ctx.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);return c.toDataURL("image/jpeg",0.82);}catch{return null;}
}

export function JournalEditor({initial,categories,goals,books,promptText,onClose,onSaved}:{initial:JournalEntry|null;categories:JournalCategory[];goals:Goal[];books:Book[];promptText?:string;onClose:()=>void;onSaved:(e:JournalEntry)=>void}){
  const isNew=!initial;
  const [id]=useState(()=>initial?.id??newJournalId("entry"));
  const [title,setTitle]=useState(initial?.title??(promptText?"":""));
  const [content,setContent]=useState(initial?.content??(promptText?`${promptText}\n\n`:""));
  const [date,setDate]=useState(initial?.date??todayKey());
  const [categoryId,setCategoryId]=useState(initial?.categoryId??categories[0]?.id??"daily");
  const [mood,setMood]=useState(initial?.mood??"");
  const [tags,setTags]=useState(initial?initial.tags.join(", "):"");
  const [favourite,setFavourite]=useState(initial?.favourite??false);
  const [goalId,setGoalId]=useState(initial?.goalId??"");
  const [bookId,setBookId]=useState(initial?.bookId??"");
  const [attachments,setAttachments]=useState<string[]>(initial?.attachments??[]);
  const [status,setStatus]=useState<"draft"|"complete">(initial?.status??"draft");
  const [saveState,setSaveState]=useState<"idle"|"saving"|"saved">("idle");
  const [savedAt,setSavedAt]=useState("");
  const debounceRef=useRef<number|null>(null);
  const firstRender=useRef(true);

  const build=(st:"draft"|"complete"):JournalEntry=>{
    const stamp=new Date().toISOString();
    return{id,title:title.trim(),content,date,time:initial?.time??nowTime(),status:st,categoryId,mood:mood||null,tags:tags.split(",").map(t=>t.trim()).filter(Boolean).slice(0,20),favourite,goalId:goalId||null,bookId:bookId||null,attachments,createdAt:initial?.createdAt??stamp,updatedAt:stamp};
  };
  // Debounced autosave as draft (800ms). Skipped on first render except new prompt entries.
  useEffect(()=>{
    if(firstRender.current){firstRender.current=false; if(!isNew)return;}
    setSaveState("saving");
    if(debounceRef.current)window.clearTimeout(debounceRef.current);
    debounceRef.current=window.setTimeout(()=>{
      const entry=build("draft");
      if(entry.title||entry.content.trim()||entry.attachments.length){
        autosaveEntry(entry);
        if(entry.mood)setMoodForDate(entry.date,entry.mood,"",entry.id);
        setSaveState("saved");setSavedAt(new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}));
      } else setSaveState("idle");
    },800);
    return()=>{if(debounceRef.current)window.clearTimeout(debounceRef.current);};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[title,content,date,categoryId,mood,tags,favourite,goalId,bookId,attachments]);

  // Warn before leaving with unsaved changes pending in the debounce window.
  useEffect(()=>{
    const handler=(e:BeforeUnloadEvent)=>{if(saveState==="saving"){e.preventDefault();e.returnValue="";}};
    window.addEventListener("beforeunload",handler);
    return()=>window.removeEventListener("beforeunload",handler);
  },[saveState]);

  const complete=()=>{
    const entry=build("complete");
    autosaveEntry(entry);
    if(entry.mood)setMoodForDate(entry.date,entry.mood,"",entry.id);
    setStatus("complete");setSaveState("saved");setSavedAt(new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}));
    onSaved(entry);
  };
  const saveDraftNow=()=>{
    const entry=build("draft");
    if(entry.title||entry.content.trim()){autosaveEntry(entry);setSaveState("saved");setSavedAt(new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}));}
  };
  const words=content.trim()?content.trim().split(/\s+/).length:0;

  return <Modal open onClose={()=>{saveDraftNow();onClose();}} title={isNew?"Write your entry":"Edit journal entry"}
    description={saveState==="saving"?"Autosaving draft…":saveState==="saved"?`Saved as draft · ${savedAt} — closing keeps your draft.`:"Drafts autosave as you type."}
    footer={<><Button variant="secondary" onClick={()=>{saveDraftNow();onClose();}}>Save draft & close</Button><Button variant="primary" onClick={complete}>{status==="complete"?"Save changes":"Mark complete"}</Button></>}
    className="max-w-2xl">
    <div className="flex flex-col gap-4 pb-4 max-h-[72dvh] overflow-y-auto pr-1">
      <Input aria-label="Entry title" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Title (optional) — e.g. A quiet Saturday" className="h-12 rounded-xl font-display text-lg font-semibold" />
      <div className="flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
        <span>{words} words</span><span aria-live="polite">{saveState==="saving"?"Saving…":saveState==="saved"?`Draft saved ${savedAt}`:""}</span>
        <Badge tone={status==="complete"?"accent":"neutral"}>{status==="complete"?"Complete":"Draft"}</Badge>
        {mood?<span className={`inline-flex rounded-full border px-2 py-0.5 ${moodToneClass(mood)}`}>{mood}</span>:null}
      </div>
      <textarea aria-label="Journal content" value={content} onChange={e=>setContent(e.target.value)} rows={12} autoFocus placeholder="Write freely — this space is yours. Autosave keeps drafts as you type…" className="w-full rounded-xl border border-border bg-surface px-4 py-3 font-display text-base leading-relaxed shadow-paper focus:border-ring focus:outline-none" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date" htmlFor="je-date"><Input id="je-date" type="date" value={date} onChange={e=>setDate(e.target.value)} /></Field>
        <Field label="Category" htmlFor="je-cat"><Select id="je-cat" value={categoryId} onChange={e=>setCategoryId(e.target.value)}>{categories.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
      </div>
      <div><p className="text-sm font-medium mb-1.5">Mood (optional, for reflection only)</p>
        <div className="flex flex-wrap gap-1.5">{MOODS.map(m=><button key={m} type="button" aria-pressed={mood===m} onClick={()=>setMood(mood===m?"":m)} className={`rounded-full border px-3 py-1 text-sm ${mood===m?"bg-accent text-accent-foreground border-accent":moodToneClass(m)}`}>{m}</button>)}</div></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tags (comma separated)" htmlFor="je-tags"><Input id="je-tags" value={tags} onChange={e=>setTags(e.target.value)} placeholder="family, travel" /></Field>
        <Field label="Linked Goal (optional)" htmlFor="je-goal"><Select id="je-goal" value={goalId} onChange={e=>setGoalId(e.target.value)}><option value="">None</option>{goals.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</Select></Field>
      </div>
      <Field label="Referenced book (optional)" htmlFor="je-book"><Select id="je-book" value={bookId} onChange={e=>setBookId(e.target.value)}><option value="">None</option>{books.map(b=><option key={b.id} value={b.id}>{b.title}</option>)}</Select></Field>
      <div><p className="text-sm font-medium mb-1.5">Attachments (local images, optional)</p>
        <div className="flex flex-wrap gap-2">{attachments.map((a,i)=><span key={i} className="relative"><img src={a} alt={`Attachment ${i+1}`} className="h-20 w-20 rounded-lg object-cover border border-border"/><button type="button" aria-label="Remove attachment" onClick={()=>setAttachments(p=>p.filter((_,x)=>x!==i))} className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-surface border border-border text-xs shadow-paper">×</button></span>)}
        {attachments.length<3?<Input type="file" accept="image/*" aria-label="Add image attachment" className="max-w-56" onChange={async e=>{const f=e.target.files?.[0];if(f){const url=await fileToDataUrl(f);if(url)setAttachments(p=>[...p,url].slice(0,3));}e.target.value="";}} />:null}</div>
        <p className="text-xs text-foreground-muted mt-1">Images are downscaled and stored only on this device.</p></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={favourite} onChange={e=>setFavourite(e.target.checked)} className="size-4 accent-[var(--accent)]"/> Mark as favourite entry</label>
    </div>
  </Modal>;
}
export { journalEntriesStore };
