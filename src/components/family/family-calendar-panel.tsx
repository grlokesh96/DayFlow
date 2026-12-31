"use client";
import Link from "next/link";
import { Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateKeyLong } from "@/lib/task-utils";
import { FAMILY_EVENT_LABELS } from "@/lib/family/config";
import { eventOccurrencesInRangeev, upcomingImportantDates } from "@/lib/family/analytics";
import { useFamilyEvents, useFamilyMembers } from "@/lib/family/store";

export function FamilyCalendarPanel({start,end}:{start:string;end:string}){
  const events=useFamilyEvents();const members=useFamilyMembers();
  const inRange=(d:string)=>d>=start&&d<=end;
  const occ=events.flatMap(ev=>eventOccurrencesInRangeev(ev,start,end).map(date=>({ev,date}))).sort((a,b)=>a.date.localeCompare(b.date));
  const important=upcomingImportantDates(members,start,Math.max(1,Math.round((Date.parse(end)-Date.parse(start))/86400000)));
  if(occ.length===0&&important.length===0)return null;
  return <Card><CardHeader><CardTitle className="flex items-center gap-2"><Users className="size-5 text-clay" aria-hidden/> Family in this calendar view</CardTitle><CardDescription>Family events also appear as linked Calendar events (category: Family). Birthdays/anniversaries are shown here from member profiles.</CardDescription></CardHeader>
  <CardContent><ul className="flex flex-col gap-2 text-sm">
    {occ.map(({ev,date},i)=><li key={`${ev.id}-${date}-${i}`} className="flex flex-wrap items-center gap-2"><Badge tone="clay">{FAMILY_EVENT_LABELS[ev.type]}</Badge><span className="flex-1">{ev.title} · {formatDateKeyLong(date)}{ev.allDay?"":` ${ev.startTime}`}</span><Link href={`/family?tab=events`}><Button variant="secondary" size="sm">Open record</Button></Link></li>)}
    {important.filter(b=>inRange(b.date)).map((b,i)=><li key={`imp-${i}`} className="flex flex-wrap items-center gap-2"><Badge tone="butter">{b.kind==="birthday"?"Birthday":"Anniversary"}</Badge><span className="flex-1">{b.label} · {b.date}</span><Link href={`/family?tab=members`}><Button variant="secondary" size="sm">Open profile</Button></Link></li>)}
  </ul></CardContent></Card>;
}
