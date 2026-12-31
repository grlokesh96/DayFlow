"use client";
import Link from "next/link";
import { Bell, PiggyBank, Plus, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useNow } from "@/hooks/use-now";
import { useMoneyPreferences } from "@/hooks/use-money-preferences";
import { formatDateKey } from "@/lib/task-utils";
import { formatMoney } from "@/lib/money/config";
import { balanceFor, budgetStatus, monthRange, occurrencesInRange, savingsProgress, totalForCurrency, totalsForRange } from "@/lib/money/analytics";
import { useMoneyBudgets, useMoneyTransactions, useRecurringTransactions, useSavingsContributions, useSavingsGoals, useSubscriptions } from "@/lib/money/store";
import { addDaysToKey } from "@/lib/task-utils";

export function MoneyDashboardPanel(){
  const now=useNow();const todayKey=now?formatDateKey(now):"";
  const txns=useMoneyTransactions();const budgets=useMoneyBudgets();const goals=useSavingsGoals();const contribs=useSavingsContributions();const recurring=useRecurringTransactions();const subs=useSubscriptions();
  const [prefs]=useMoneyPreferences();
  if(!todayKey)return null;
  const month=todayKey.slice(0,7);const {start,end}=monthRange(month);
  const totals=totalForCurrency(totalsForRange(txns,start,end),prefs.defaultCurrency);
  const balance=balanceFor(txns,prefs.defaultCurrency);
  const activeBudgets=budgets.filter(b=>b.status==="active"&&b.currency===prefs.defaultCurrency&&b.startDate<=end&&b.endDate>=start);
  const activeGoals=goals.filter(g=>g.status==="active"&&g.currency===prefs.defaultCurrency);
  const savingsMinor=activeGoals.reduce((s,g)=>s+savingsProgress(g,contribs).currentMinor,0);
  const upcomingRecurring=recurring.filter(r=>r.status==="active").flatMap(r=>occurrencesInRange(r,todayKey,addDaysToKey(todayKey,14),3).map(date=>({title:r.title,date,amountMinor:r.amountMinor,currency:r.currency}))).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3);
  const upcomingSubs=subs.filter(s=>s.status==="active").sort((a,b)=>a.nextBillingDate.localeCompare(b.nextBillingDate)).slice(0,3);
  return <Card><CardHeader className="flex-row flex-wrap items-start justify-between gap-3"><div><CardTitle className="flex items-center gap-2"><Wallet className="size-5 text-accent" aria-hidden/> Money this month</CardTitle><CardDescription>Calculated from your recorded transactions ({prefs.defaultCurrency}). Stored only on this device.</CardDescription></div>
  <Link href="/money"><Button variant="secondary" size="sm">Open Money</Button></Link></CardHeader>
  <CardContent className="flex flex-col gap-4">
    <div className="grid gap-2 sm:grid-cols-4 text-sm">
      <div><p className="text-foreground-muted">Income</p><p className="font-display text-lg font-semibold text-accent">{formatMoney(totals.incomeMinor,prefs.defaultCurrency)}</p></div>
      <div><p className="text-foreground-muted">Expenses</p><p className="font-display text-lg font-semibold">{formatMoney(totals.expenseMinor,prefs.defaultCurrency)}</p></div>
      <div><p className="text-foreground-muted">Available balance</p><p className="font-display text-lg font-semibold">{formatMoney(balance,prefs.defaultCurrency)}</p></div>
      <div><p className="text-foreground-muted">Saved (active goals)</p><p className="font-display text-lg font-semibold">{formatMoney(savingsMinor,prefs.defaultCurrency)}</p></div>
    </div>
    <div className="grid gap-4 sm:grid-cols-3 text-sm">
      <div><p className="font-medium mb-1.5">Budget status</p>{activeBudgets.length===0?<p className="text-foreground-muted">No active {prefs.defaultCurrency} budget this month.</p>:activeBudgets.slice(0,3).map(b=>{const s=budgetStatus(b,txns);return <div key={b.id} className="mb-2"><Progress value={s.utilizationPercent} label={`${b.name} — ${formatMoney(s.spentMinor,b.currency)} of ${formatMoney(b.amountMinor,b.currency)}`} tone={s.status==="exceeded"?"danger":s.status==="approaching"?"butter":"accent"} showValue /></div>;})}</div>
      <div><p className="font-medium mb-1.5 flex items-center gap-1"><PiggyBank className="size-4" aria-hidden/> Savings progress</p>{activeGoals.length===0?<p className="text-foreground-muted">No active savings goals.</p>:activeGoals.slice(0,3).map(g=>{const p=savingsProgress(g,contribs);return <div key={g.id} className="mb-2"><Progress value={p.percent} label={g.name} tone="accent" showValue /></div>;})}</div>
      <div><p className="font-medium mb-1.5 flex items-center gap-1"><Bell className="size-4" aria-hidden/> Upcoming</p>
        {upcomingRecurring.length===0&&upcomingSubs.length===0?<p className="text-foreground-muted">No upcoming bills or renewals.</p>:<ul className="flex flex-col gap-1">{upcomingRecurring.map((u,i)=><li key={`r${i}`}>{u.title} · {u.date} · {formatMoney(u.amountMinor,u.currency)}</li>)}{upcomingSubs.map(s=><li key={s.id}>{s.name} renewal · {s.nextBillingDate}</li>)}</ul>}</div>
    </div>
    <div className="flex flex-wrap gap-2">
      <Link href="/money?tab=transactions"><Button variant="secondary" size="sm"><Plus aria-hidden/> Add Income</Button></Link>
      <Link href="/money?tab=transactions"><Button variant="primary" size="sm"><Plus aria-hidden/> Add Expense</Button></Link>
      <Link href="/money?tab=transactions"><Button variant="secondary" size="sm">View Transactions</Button></Link>
      <Link href="/money?tab=budgets"><Button variant="secondary" size="sm">Create Budget</Button></Link>
      <Link href="/money?tab=savings"><Button variant="secondary" size="sm"><PiggyBank aria-hidden/> Add Savings Contribution</Button></Link>
    </div>
  </CardContent></Card>;
}
