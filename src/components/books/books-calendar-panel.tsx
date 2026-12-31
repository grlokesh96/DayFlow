"use client";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateKeyLong } from "@/lib/task-utils";
import { useScheduledReading, useBooks } from "@/lib/books/store";
import { addInterval } from "@/lib/money/analytics";

export function BooksCalendarPanel({start,end}:{start:string;end:string}){
  const scheduled=useScheduledReading();const books=useBooks();
  const inRange=(d:string)=>d>=start&&d<=end;
  const occ=scheduled.flatMap(s=>{
    if(s.recurrence==="none")return inRange(s.date)?[{s,date:s.date}]:[];
    const out:{s:typeof s;date:string}[]=[];let cur=s.date;let guard=0;
    while(cur<=end&&guard++<120){if(cur>=start)out.push({s,date:cur});cur=addInterval(cur,s.recurrence==="daily"?"daily":s.recurrence==="weekly"?"weekly":"monthly",1);}
    return out;
  }).sort((a,b)=>a.date.localeCompare(b.date));
  if(occ.length===0)return null;
  return <Card><CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="size-5 text-butter" aria-hidden/> Reading in this calendar view</CardTitle><CardDescription>Scheduled reading also appears as linked Calendar events (category: Books).</CardDescription></CardHeader>
  <CardContent><ul className="flex flex-col gap-2 text-sm">
    {occ.map(({s,date},i)=>{const book=s.bookId?books.find(b=>b.id===s.bookId):null;return <li key={`${s.id}-${date}-${i}`} className="flex flex-wrap items-center gap-2"><Badge tone="butter">Reading</Badge><span className="flex-1">{s.title}{book?` · ${book.title}`:""} · {formatDateKeyLong(date)} {s.startTime}–{s.endTime}</span><Link href={`/books?tab=sessions`}><Button variant="secondary" size="sm">Open sessions</Button></Link></li>;})}
  </ul></CardContent></Card>;
}
