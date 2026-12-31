"use client";
import Link from "next/link";
import { HeartPulse } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useGoals } from "@/lib/goals/store";
import { formatDateKeyLong } from "@/lib/task-utils";
import { ACTIVITY_LABELS, SLEEP_QUALITY_LABELS, formatSleepMinutes } from "@/lib/health/config";
import { sleepDurationMinutes } from "@/lib/health/analytics";
import { useHealthActivities, useSleepRecords } from "@/lib/health/store";

export function HealthCalendarPanel({start,end}:{start:string;end:string}){
  const activities=useHealthActivities(); const sleep=useSleepRecords(); const goals=useGoals();
  const inRange=(d:string)=>d>=start&&d<=end;
  const acts=activities.filter(a=>inRange(a.date)).sort((a,b)=>a.date.localeCompare(b.date));
  const sleeps=sleep.filter(s=>inRange(s.date));
  const deadlines=goals.filter(g=>g.targetDate&&inRange(g.targetDate)&&["health","fitness"].includes(g.category));
  if(acts.length===0&&sleeps.length===0&&deadlines.length===0) return null;
  return <Card><CardHeader><CardTitle className="flex items-center gap-2"><HeartPulse className="size-5 text-rose" aria-hidden/> Health in this calendar view</CardTitle><CardDescription>Recorded activities (completed) are distinct from scheduled calendar events. Open a record in Health to edit it — edits update the same linked calendar event.</CardDescription></CardHeader>
  <CardContent><ul className="flex flex-col gap-2 text-sm">
    {acts.map(a=><li key={a.id} className="flex flex-wrap items-center gap-2"><Badge tone="rose">{ACTIVITY_LABELS[a.category]}</Badge><span className="flex-1">{a.name} · {formatDateKeyLong(a.date)} {a.startTime} · {a.durationMinutes}m {a.calendarEventId?"· on calendar":"· recorded only"}</span><Link href={`/health?date=${a.date}&tab=activity`}><Button variant="secondary" size="sm">Open record</Button></Link></li>)}
    {sleeps.map(s=><li key={s.id} className="flex flex-wrap items-center gap-2"><Badge tone="lilac">Sleep</Badge><span className="flex-1">{formatSleepMinutes(sleepDurationMinutes(s))} · {SLEEP_QUALITY_LABELS[s.quality]} · {s.bedTime}–{s.wakeTime}</span><Link href={`/health?date=${s.date}&tab=sleep`}><Button variant="secondary" size="sm">Open record</Button></Link></li>)}
    {deadlines.map(g=><li key={g.id} className="flex flex-wrap items-center gap-2"><Badge tone="butter">Goal deadline</Badge><span className="flex-1">{g.title} · {g.targetDate}</span><Link href="/goals"><Button variant="secondary" size="sm">Open goal</Button></Link></li>)}
  </ul></CardContent></Card>;
}
