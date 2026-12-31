"use client";
/* eslint-disable @next/next/no-img-element -- covers are local data URLs, not remote images */
import Link from "next/link";
import { BookOpen, Flame, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useNow } from "@/hooks/use-now";
import { formatDateKey } from "@/lib/task-utils";
import { bookProgressPercent, formatReadingDuration } from "@/lib/books/config";
import { readingGoalProgress, readingMsInRange, readingStreak, sessionDurationMs } from "@/lib/books/analytics";
import { activeSession, finishReadingSession, pauseReadingSession, resumeReadingSession, startReadingSession, useBooks, useReadingGoals, useReadingSessions, useScheduledReading } from "@/lib/books/store";

export function BooksDashboardPanel(){
  const now=useNow();const todayKey=now?formatDateKey(now):"";
  const books=useBooks();const sessions=useReadingSessions();const goals=useReadingGoals();const scheduled=useScheduledReading();
  if(!todayKey||books.length===0)return null;
  const currently=books.filter(b=>b.status==="currently-reading");
  const todayMs=readingMsInRange(sessions,todayKey,todayKey);
  const streak=readingStreak(sessions,todayKey);
  const active=activeSession();
  const activeBook=active?.bookId?books.find(b=>b.id===active.bookId):null;
  const annual=goals.find(g=>g.kind==="books"&&g.status==="active");
  const annualProg=annual?readingGoalProgress(annual,books,sessions):null;
  const nextScheduled=scheduled.filter(s=>s.date>=todayKey).sort((a,b)=>a.date.localeCompare(b.date))[0];
  return <Card><CardHeader className="flex-row flex-wrap items-start justify-between gap-3"><div><CardTitle className="flex items-center gap-2"><BookOpen className="size-5 text-butter" aria-hidden/> Reading</CardTitle><CardDescription>Currently reading, today&apos;s time and your streak — from your sessions.</CardDescription></div>
  <Link href="/books"><Button variant="secondary" size="sm">Open Library</Button></Link></CardHeader>
  <CardContent className="flex flex-col gap-4">
    <div className="grid gap-2 sm:grid-cols-3 text-sm">
      <div><p className="text-foreground-muted">Reading time today</p><p className="font-display text-lg font-semibold">{formatReadingDuration(todayMs)}</p><p className="text-foreground-muted flex items-center gap-1"><Flame className="size-3.5" aria-hidden/> {streak} day streak</p></div>
      <div><p className="text-foreground-muted">Annual goal</p>{annualProg&&annual?<><p className="font-display text-lg font-semibold">{annualProg.current}/{annual.targetValue} books</p><p className="text-foreground-muted">{annualProg.percent}% complete</p></>:<p className="text-foreground-muted mt-1">No annual book goal set.</p>}</div>
      <div><p className="text-foreground-muted">Next scheduled reading</p>{nextScheduled?<p className="mt-1 font-medium">{nextScheduled.title}<span className="block text-foreground-muted font-normal">{nextScheduled.date} · {nextScheduled.startTime}</span></p>:<p className="text-foreground-muted mt-1">Nothing scheduled.</p>}</div>
    </div>
    {active?<div className="flex flex-wrap items-center gap-2 rounded-lg border border-butter/40 bg-butter-soft/40 px-3 py-2.5 text-sm">
      <Badge tone="butter">{active.status}</Badge>
      <span className="flex-1">{activeBook?`Reading “${activeBook.title}”`:"Reading session"} · {formatReadingDuration(sessionDurationMs(active,now??new Date()))} elapsed</span>
      {active.status==="running"?<Button variant="secondary" size="sm" onClick={()=>pauseReadingSession(active.id)}>Pause</Button>:<Button variant="secondary" size="sm" onClick={()=>resumeReadingSession(active.id)}>Resume</Button>}
      <Button variant="primary" size="sm" onClick={()=>finishReadingSession(active.id,activeBook?Math.max(0,activeBook.currentPage-(active.startPage??activeBook.currentPage)):0,activeBook?activeBook.currentPage:null,"")}>Finish</Button>
    </div>:currently.slice(0,2).map(b=><div key={b.id} className="flex flex-wrap items-center gap-3">
      {b.coverImage?<img src={b.coverImage} alt="" className="h-16 w-11 rounded object-cover border border-border"/>:<div aria-hidden className="flex h-16 w-11 items-center justify-center rounded border border-dashed border-border-strong bg-surface-muted/50 text-[9px] text-foreground-muted text-center px-0.5">{b.title.slice(0,20)}</div>}
      <div className="min-w-0 flex-1"><p className="font-medium truncate">{b.title}</p><Progress value={bookProgressPercent(b)} label={`Page ${b.currentPage} of ${b.pages||"—"}`} tone="butter" showValue /></div>
      <Button variant="secondary" size="sm" onClick={()=>startReadingSession(b.id)}><Play aria-hidden/> Start session</Button>
    </div>)}
    {currently.length===0&&!active?<p className="text-sm text-foreground-muted">No book currently being read.</p>:null}
  </CardContent></Card>;
}
