"use client";
import Link from "next/link";
import { Flame, NotebookPen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useNow } from "@/hooks/use-now";
import { formatDateKey } from "@/lib/task-utils";
import { MOODS, moodToneClass } from "@/lib/journal/config";
import { writingStreak } from "@/lib/journal/analytics";
import { setMoodForDate, useGratitudeEntries, useJournalEntries, useMoodRecords } from "@/lib/journal/store";

export function JournalDashboardPanel(){
  const now=useNow();const todayKey=now?formatDateKey(now):"";
  const entries=useJournalEntries();const moods=useMoodRecords();const gratitude=useGratitudeEntries();
  if(!todayKey||entries.length===0)return null;
  const streak=writingStreak(entries,todayKey);
  const todayEntry=entries.filter(e=>e.date===todayKey).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0];
  const todayMood=moods.find(m=>m.date===todayKey)?.mood??todayEntry?.mood??null;
  const gratToday=gratitude.filter(g=>g.date===todayKey).length;
  return <Card><CardHeader className="flex-row flex-wrap items-start justify-between gap-3"><div><CardTitle className="flex items-center gap-2"><NotebookPen className="size-5 text-lilac" aria-hidden/> Journal</CardTitle><CardDescription>Today&apos;s reflection, mood and gratitude — private to this device.</CardDescription></div>
  <Link href="/journal"><Button variant="primary" size="sm">Write Today&apos;s Entry</Button></Link></CardHeader>
  <CardContent className="flex flex-col gap-3">
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="flex items-center gap-1"><Flame className="size-4 text-clay" aria-hidden/> {streak} day writing streak</span>
      {todayEntry?<Badge tone={todayEntry.status==="complete"?"accent":"butter"}>{todayEntry.status==="complete"?"Today's entry complete":"Draft in progress"}</Badge>:<Badge tone="neutral">No entry today yet</Badge>}
      <span className="text-foreground-muted">{gratToday} gratitude entr{gratToday===1?"y":"ies"} today</span>
    </div>
    <div><p className="text-sm font-medium mb-1.5">Today&apos;s mood (tap to set — no entry needed)</p>
      <div className="flex flex-wrap gap-1.5">{MOODS.map(m=><button key={m} type="button" aria-pressed={todayMood===m} onClick={()=>setMoodForDate(todayKey,m,"",todayEntry?.id??null)} className={`rounded-full border px-2.5 py-1 text-xs ${todayMood===m?"bg-accent text-accent-foreground border-accent":moodToneClass(m)}`}>{m}</button>)}</div></div>
  </CardContent></Card>;
}
