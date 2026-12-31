"use client";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateKeyLong } from "@/lib/task-utils";
import { formatMoney } from "@/lib/money/config";
import { occurrencesInRange } from "@/lib/money/analytics";
import { useDebts, useRecurringTransactions, useSavingsGoals, useSubscriptions } from "@/lib/money/store";

export function MoneyCalendarPanel({start,end}:{start:string;end:string}){
  const recurring=useRecurringTransactions();const subs=useSubscriptions();const debts=useDebts();const goals=useSavingsGoals();
  const inRange=(d:string)=>d>=start&&d<=end;
  const bills=recurring.filter(r=>r.status==="active").flatMap(r=>occurrencesInRange(r,start,end,12).map(date=>({title:r.title,date,amountMinor:r.amountMinor,currency:r.currency,kind:r.kind}))).sort((a,b)=>a.date.localeCompare(b.date));
  const renewals=subs.filter(s=>s.status==="active"&&inRange(s.nextBillingDate));
  const loanDates=debts.filter(d=>d.expectedCompletionDate&&inRange(d.expectedCompletionDate));
  const goalDates=goals.filter(g=>g.status==="active"&&g.targetDate&&inRange(g.targetDate));
  if(bills.length===0&&renewals.length===0&&loanDates.length===0&&goalDates.length===0)return null;
  return <Card><CardHeader><CardTitle className="flex items-center gap-2"><Wallet className="size-5 text-accent" aria-hidden/> Money in this calendar view</CardTitle><CardDescription>Expected dates derived from your Money records — not calendar events, and never marked paid automatically.</CardDescription></CardHeader>
  <CardContent><ul className="flex flex-col gap-2 text-sm">
    {bills.map((b,i)=><li key={`b${i}`} className="flex flex-wrap items-center gap-2"><Badge tone={b.kind==="income"?"accent":"butter"}>{b.kind==="income"?"Expected income":"Bill due"}</Badge><span className="flex-1">{b.title} · {formatDateKeyLong(b.date)} · {formatMoney(b.amountMinor,b.currency)}</span><Link href="/money?tab=recurring"><Button variant="secondary" size="sm">Open record</Button></Link></li>)}
    {renewals.map(s=><li key={s.id} className="flex flex-wrap items-center gap-2"><Badge tone="lilac">Subscription renewal</Badge><span className="flex-1">{s.name} · {s.nextBillingDate} · {formatMoney(s.amountMinor,s.currency)}</span><Link href="/money?tab=subscriptions"><Button variant="secondary" size="sm">Open record</Button></Link></li>)}
    {loanDates.map(d=><li key={d.id} className="flex flex-wrap items-center gap-2"><Badge tone="clay">Loan expected completion</Badge><span className="flex-1">{d.name} · {d.expectedCompletionDate}</span><Link href="/money?tab=debts"><Button variant="secondary" size="sm">Open record</Button></Link></li>)}
    {goalDates.map(g=><li key={g.id} className="flex flex-wrap items-center gap-2"><Badge tone="sky">Savings target</Badge><span className="flex-1">{g.name} · {g.targetDate}</span><Link href="/money?tab=savings"><Button variant="secondary" size="sm">Open record</Button></Link></li>)}
  </ul></CardContent></Card>;
}
