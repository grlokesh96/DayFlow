"use client";
import Link from "next/link";
import { Cake, CalendarDays, CheckCircle2, ClipboardList, Users, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useNow } from "@/hooks/use-now";
import { useTasks } from "@/hooks/use-tasks";
import { useMoneyTransactions } from "@/lib/money/store";
import { useMoneyPreferences } from "@/hooks/use-money-preferences";
import { formatDateKey } from "@/lib/task-utils";
import { formatMoney } from "@/lib/money/config";
import { householdExpenseTotal, isHouseholdTask, nextEventOccurrence, upcomingImportantDates } from "@/lib/family/analytics";
import { FAMILY_EVENT_LABELS, memberInitials } from "@/lib/family/config";
import { useFamilyEvents, useFamilyMembers } from "@/lib/family/store";
import { monthRange } from "@/lib/money/analytics";

export function FamilyDashboardPanel(){
  const now=useNow();const todayKey=now?formatDateKey(now):"";
  const members=useFamilyMembers();const events=useFamilyEvents();const tasks=useTasks();const txns=useMoneyTransactions();
  const [prefs]=useMoneyPreferences();
  if(!todayKey||members.length===0)return null;
  const {start,end}=monthRange(todayKey.slice(0,7));
  const household=tasks.filter(isHouseholdTask);
  const todaysTasks=household.filter(t=>t.date===todayKey);
  const pending=household.filter(t=>t.status==="not-started"||t.status==="in-progress");
  const birthdays=upcomingImportantDates(members,todayKey,14);
  const upcomingEvents=events.map(ev=>({ev,date:nextEventOccurrence(ev,todayKey)})).filter(x=>x.date).sort((a,b)=>(a.date??"").localeCompare(b.date??"")).slice(0,3);
  const spent=householdExpenseTotal(txns,prefs.defaultCurrency,start,end);
  return <Card><CardHeader className="flex-row flex-wrap items-start justify-between gap-3"><div><CardTitle className="flex items-center gap-2"><Users className="size-5 text-clay" aria-hidden/> Family & household</CardTitle><CardDescription>Today&apos;s household tasks, upcoming celebrations and shared spending.</CardDescription></div>
  <Link href="/family"><Button variant="secondary" size="sm">Open Family</Button></Link></CardHeader>
  <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
    <div><p className="font-medium mb-1.5 flex items-center gap-1"><ClipboardList className="size-4" aria-hidden/> Today&apos;s household tasks</p>
      {todaysTasks.length===0?<p className="text-foreground-muted">Nothing scheduled today.</p>:<ul className="flex flex-col gap-1">{todaysTasks.slice(0,4).map(t=><li key={t.id} className="flex justify-between gap-2"><span>{t.title}</span><Badge tone={t.status==="completed"?"accent":"neutral"}>{t.status}</Badge></li>)}</ul>}
      <p className="text-foreground-muted mt-1">{pending.length} pending overall</p></div>
    <div><p className="font-medium mb-1.5 flex items-center gap-1"><Cake className="size-4" aria-hidden/> Upcoming birthdays & anniversaries</p>
      {birthdays.length===0?<p className="text-foreground-muted">None in the next 14 days.</p>:<ul className="flex flex-col gap-1">{birthdays.slice(0,4).map((b,i)=><li key={i}>{b.label} · {b.date}</li>)}</ul>}</div>
    <div><p className="font-medium mb-1.5 flex items-center gap-1"><CalendarDays className="size-4" aria-hidden/> Upcoming family events</p>
      {upcomingEvents.length===0?<p className="text-foreground-muted">No upcoming events.</p>:<ul className="flex flex-col gap-1">{upcomingEvents.map(({ev,date})=><li key={ev.id}>{ev.title} <span className="text-foreground-muted">({FAMILY_EVENT_LABELS[ev.type]} · {date})</span></li>)}</ul>}</div>
    <div><p className="font-medium mb-1.5 flex items-center gap-1"><Wallet className="size-4" aria-hidden/> Household spending (month)</p>
      <p className="font-display text-lg font-semibold">{formatMoney(spent,prefs.defaultCurrency)}</p>
      <p className="text-foreground-muted flex items-center gap-1 mt-1"><CheckCircle2 className="size-3.5" aria-hidden/> {members.length} family members</p>
      <div className="flex -space-x-1.5 mt-1.5">{members.slice(0,5).map(m=><span key={m.id} title={m.name} className="flex size-7 items-center justify-center rounded-full border border-surface bg-clay-soft text-[10px] font-bold text-clay">{m.avatarEmoji||memberInitials(m.name)}</span>)}</div></div>
  </CardContent></Card>;
}
