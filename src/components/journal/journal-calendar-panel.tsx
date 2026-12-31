"use client";
import Link from "next/link";
import { NotebookPen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateKeyLong } from "@/lib/task-utils";
import { moodToneClass } from "@/lib/journal/config";
import { useJournalEntries, useMoodRecords } from "@/lib/journal/store";

export function JournalCalendarPanel({start,end}:{start:string;end:string}){
  const entries=useJournalEntries();const moods=useMoodRecords();
  const inRange=(d:string)=>d>=start&&d<=end;
  const list=entries.filter(e=>inRange(e.date)).sort((a,b)=>a.date.localeCompare(b.date));
  if(list.length===0)return null;
  return <Card><CardHeader><CardTitle className="flex items-center gap-2"><NotebookPen className="size-5 text-lilac" aria-hidden/> Journal in this calendar view</CardTitle><CardDescription>Dates you journaled in this range, with recorded moods where available.</CardDescription></CardHeader>
  <CardContent><ul className="flex flex-col gap-2 text-sm">
    {list.map(e=>{const mood=moods.find(m=>m.date===e.date)?.mood??e.mood;return <li key={e.id} className="flex flex-wrap items-center gap-2"><Badge tone="lilac">Journal</Badge><span className="flex-1">{e.title||"(Untitled entry)"} · {formatDateKeyLong(e.date)}</span>{mood?<span className={`rounded-full border px-2 py-0.5 text-xs ${moodToneClass(mood)}`}>{mood}</span>:null}<Link href={`/journal`}><Button variant="secondary" size="sm">Open journal</Button></Link></li>;})}
  </ul></CardContent></Card>;
}
