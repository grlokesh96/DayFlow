"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownCircle, ArrowUpCircle, ArrowLeftRight, Bell, ChevronLeft, ChevronRight, Download, Pause, Pencil, PiggyBank, Play, Plus, RotateCcw, Search, ShieldCheck, Trash2, Upload, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Field } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { SectionHeader } from "@/components/ui/section-header";
import { SuccessToast } from "@/components/ui/toast";
import { useNow } from "@/hooks/use-now";
import { useMoneyPreferences } from "@/hooks/use-money-preferences";
import { useNotificationPreferences } from "@/hooks/use-notification-preferences";
import { useGoals } from "@/lib/goals/store";
import { computeGoalProgress } from "@/lib/goals/progress";
import { useTasks } from "@/hooks/use-tasks";
import { addDaysToKey, formatDateKey, formatDateKeyLong } from "@/lib/task-utils";
import { DEFAULT_EXPENSE_CATEGORIES, INCOME_CATEGORIES, INCOME_CATEGORY_LABELS, RECURRENCE_LABELS, SUPPORTED_CURRENCIES, categoryLabelForKind, formatMoney, parseAmountToMinor } from "@/lib/money/config";
import { addMonthsKey, balanceFor, budgetStatus, monthlyNormalizedMinor, monthlySeries, monthRange, nextOccurrence, occurrencesInRange, outstandingDebtByCurrency, savingsProgress, spendingByCategory, subscriptionMonthlyMinor, totalForCurrency, totalsForRange } from "@/lib/money/analytics";
import { candidatesToTransactions, downloadText, parseTransactionsCsv, transactionsToCsv, type CsvCandidate } from "@/lib/money/csv";
import { upcomingMoneyReminders } from "@/lib/money/reminders";
import { addDebtRepayment, addSavingsContribution, clearAllMoneyData, hasOccurrencePaid, markRecurringPaid, moneyBudgetsStore, moneyDebtRepaymentsStore, moneyDebtsStore, moneyRecurringStore, moneySavingsContributionsStore, moneySavingsGoalsStore, moneySubscriptionsStore, moneyTransactionsStore, readMoneyExport, restoreMoneyBackup, useDebtRepayments, useDebts, useMoneyBudgets, useMoneyTransactions, useRecurringTransactions, useSavingsContributions, useSavingsGoals, useSubscriptions } from "@/lib/money/store";
import type { DebtRecord, MoneyBudget, MoneyTransaction, RecurringTransaction, SavingsGoal, Subscription } from "@/types/money";
import { BudgetForm, DebtForm, RecurringForm, SavingsGoalForm, SubscriptionForm, TransactionForm } from "./money-forms";

type Tab="overview"|"transactions"|"budgets"|"savings"|"recurring"|"subscriptions"|"debts"|"analytics"|"data";
type TxnForm={editing:MoneyTransaction|null;kind:MoneyTransaction["kind"]}|null;

function Stat({label,value,sub}:{label:string;value:string;sub?:string}){
  return <div className="rounded-lg border border-border bg-surface-muted/40 px-3.5 py-3"><p className="text-[11px] font-medium tracking-wide text-foreground-muted uppercase">{label}</p><p className="mt-1 font-display text-lg font-semibold break-words">{value}</p>{sub?<p className="mt-0.5 text-xs text-foreground-muted">{sub}</p>:null}</div>;
}
function KindBadge({kind}:{kind:string}){
  if(kind==="income")return <Badge tone="accent"><ArrowDownCircle className="size-3.5" aria-hidden/> Income</Badge>;
  if(kind==="refund")return <Badge tone="sky"><RotateCcw className="size-3.5" aria-hidden/> Refund</Badge>;
  if(kind==="transfer")return <Badge tone="lilac"><ArrowLeftRight className="size-3.5" aria-hidden/> Transfer</Badge>;
  return <Badge tone="butter"><ArrowUpCircle className="size-3.5" aria-hidden/> Expense</Badge>;
}
function DualBarChart({title,data}:{title:string;data:{label:string;income:number;expense:number}[]}){
  const max=Math.max(...data.flatMap(d=>[d.income,d.expense]),1);
  return <div><p className="mb-2 text-sm font-semibold">{title}</p><svg viewBox={`0 0 ${Math.max(560,data.length*48)} 170`} className="w-full" role="img" aria-label={title}>
    {data.map((d,i)=>{const x=10+i*48;const ih=Math.max(2,d.income/max*110);const eh=Math.max(2,d.expense/max*110);return <g key={i}><rect x={x} y={125-ih} width={16} height={ih} rx={4} fill="var(--accent)"><title>{`${d.label} income ${(d.income/100).toFixed(2)}`}</title></rect><rect x={x+19} y={125-eh} width={16} height={eh} rx={4} fill="var(--butter)"><title>{`${d.label} expense ${(d.expense/100).toFixed(2)}`}</title></rect><text x={x+17} y={142} textAnchor="middle" fontSize="9" fill="var(--foreground-muted)">{d.label.slice(2)}</text></g>;})}
    <rect x={10} y={8} width={12} height={12} rx={3} fill="var(--accent)"/><text x={26} y={18} fontSize="11" fill="var(--foreground)">Income</text>
    <rect x={90} y={8} width={12} height={12} rx={3} fill="var(--butter)"/><text x={106} y={18} fontSize="11" fill="var(--foreground)">Expenses</text>
  </svg></div>;
}
function SingleBarChart({title,data,unit}:{title:string;data:{label:string;value:number}[];unit:string}){
  const max=Math.max(...data.map(d=>d.value),1);
  return <div><p className="mb-2 text-sm font-semibold">{title}</p>
  {data.every(d=>d.value===0)?<p className="text-sm text-foreground-muted">No recorded data in this range.</p>:
  <svg viewBox={`0 0 ${Math.max(320,data.length*40)} 150`} className="w-full" role="img" aria-label={title}>{data.map((d,i)=>{const h=Math.max(2,d.value/max*95);const x=8+i*40;return <g key={i}><rect x={x} y={115-h} width={26} height={h} rx={5} fill="var(--sky)"><title>{`${d.label}: ${d.value} ${unit}`}</title></rect><text x={x+13} y={132} textAnchor="middle" fontSize="9" fill="var(--foreground-muted)">{d.label}</text></g>;})}</svg>}</div>;
}

export function MoneyPage(){
  const now=useNow();const todayKey=now?formatDateKey(now):"";
  const [month,setMonth]=useState("");
  const [tab,setTab]=useState<Tab>("overview");
  const [toast,setToast]=useState<string|null>(null);
  const [confirmFn,setConfirmFn]=useState<(()=>void)|null>(null);const [confirmLabel,setConfirmLabel]=useState("");const [confirmDesc,setConfirmDesc]=useState("This removes the record from this device.");
  const [txnForm,setTxnForm]=useState<TxnForm>(null);
  const [detailTxn,setDetailTxn]=useState<MoneyTransaction|null>(null);
  const [budgetForm,setBudgetForm]=useState<MoneyBudget|null|undefined>(undefined);
  const [savingsForm,setSavingsForm]=useState<SavingsGoal|null|undefined>(undefined);
  const [recurringForm,setRecurringForm]=useState<RecurringTransaction|null|undefined>(undefined);
  const [subForm,setSubForm]=useState<Subscription|null|undefined>(undefined);
  const [debtForm,setDebtForm]=useState<DebtRecord|null|undefined>(undefined);
  const [search,setSearch]=useState("");const [kindFilter,setKindFilter]=useState("all");const [catFilter,setCatFilter]=useState("all");
  const [fromDate,setFromDate]=useState("");const [toDate,setToDate]=useState("");const [minAmt,setMinAmt]=useState("");const [maxAmt,setMaxAmt]=useState("");
  const [sortDir,setSortDir]=useState<"desc"|"asc">("desc");
  const [newCategoryLabel,setNewCategoryLabel]=useState("");
  const [contribDraft,setContribDraft]=useState<Record<string,{amount:string;kind:"contribution"|"withdrawal";date:string;note:string;transfer:boolean}>>({});
  const [repayDraft,setRepayDraft]=useState<Record<string,{amount:string;date:string;note:string}>>({});
  const [csvCands,setCsvCands]=useState<CsvCandidate[]>([]);const [csvSelected,setCsvSelected]=useState<Set<number>>(new Set());const [csvSummary,setCsvSummary]=useState("");

  const txns=useMoneyTransactions();const budgets=useMoneyBudgets();const savingsGoals=useSavingsGoals();const contribs=useSavingsContributions();const recurring=useRecurringTransactions();const subs=useSubscriptions();const debts=useDebts();const repayments=useDebtRepayments();
  const goals=useGoals();const tasks=useTasks();
  const [prefs,setPrefs]=useMoneyPreferences();
  const [notifPrefs]=useNotificationPreferences();

  useEffect(()=>{ if(!todayKey||month)return; const t=window.setTimeout(()=>{setMonth(todayKey.slice(0,7)); const q=new URLSearchParams(window.location.search); const tb=q.get("tab"); if(tb&&["overview","transactions","budgets","savings","recurring","subscriptions","debts","analytics","data"].includes(tb))setTab(tb as Tab);},0); return ()=>window.clearTimeout(t); },[todayKey,month]);

  const expenseCats=useMemo(()=>[...DEFAULT_EXPENSE_CATEGORIES,...prefs.customExpenseCategories],[prefs.customExpenseCategories]);
  const {start:monthStart,end:monthEnd}=useMemo(()=>month?monthRange(month):{start:"",end:""},[month]);
  const periodTotals=useMemo(()=>totalsForRange(txns,monthStart,monthEnd),[txns,monthStart,monthEnd]);
  const mainTotals=totalForCurrency(periodTotals,prefs.defaultCurrency);
  const balance=balanceFor(txns,prefs.defaultCurrency,monthEnd);
  const savingsTotalMinor=savingsGoals.filter(g=>g.currency===prefs.defaultCurrency&&g.status!=="archived").reduce((s,g)=>s+savingsProgress(g,contribs).currentMinor,0);
  const budgetStatuses=budgets.map(b=>budgetStatus(b,txns)).filter(s=>s.budget.startDate<=monthEnd&&s.budget.endDate>=monthStart);
  const upcomingBills=useMemo(()=>{ if(!todayKey)return[]; return recurring.filter(r=>r.status==="active").flatMap(r=>occurrencesInRange(r,todayKey,addDaysToKey(todayKey,30),4).map(date=>({rec:r,date}))).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,6); },[recurring,todayKey]);
  const upcomingSubs=useMemo(()=>subs.filter(s=>s.status==="active").sort((a,b)=>a.nextBillingDate.localeCompare(b.nextBillingDate)).slice(0,6),[subs]);
  const debtsByCurrency=outstandingDebtByCurrency(debts);
  const upcomingReminders=useMemo(()=>{ if(!todayKey)return[]; return upcomingMoneyReminders(prefs,{recurring,subscriptions:subs,debts,savingsGoals,budgets},notifPrefs,now??new Date(),todayKey,6); },[prefs,recurring,subs,debts,savingsGoals,budgets,notifPrefs,now,todayKey]);

  const filteredTxns=useMemo(()=>{
    const minMinor=minAmt?parseAmountToMinor(minAmt):null;const maxMinor=maxAmt?parseAmountToMinor(maxAmt):null;
    const list=txns.filter(t=>{
      if(kindFilter!=="all"&&t.kind!==kindFilter)return false;
      if(catFilter!=="all"&&t.category!==catFilter)return false;
      if(fromDate&&t.date<fromDate)return false; if(toDate&&t.date>toDate)return false;
      if(minMinor!==null&&t.amountMinor<minMinor)return false; if(maxMinor!==null&&t.amountMinor>maxMinor)return false;
      if(search&&!`${t.title} ${t.merchant} ${t.source} ${t.description} ${t.tags.join(" ")}`.toLowerCase().includes(search.toLowerCase()))return false;
      return true;
    });
    return list.sort((a,b)=>sortDir==="desc"?b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt):a.date.localeCompare(b.date)||a.createdAt.localeCompare(b.createdAt));
  },[txns,kindFilter,catFilter,fromDate,toDate,minAmt,maxAmt,search,sortDir]);

  const series=useMemo(()=>monthlySeries(txns,prefs.defaultCurrency,12,month?`${month}-01`:todayKey),[txns,prefs.defaultCurrency,month,todayKey]);
  const catSpending=useMemo(()=>month?spendingByCategory(txns,monthStart,monthEnd,prefs.defaultCurrency,prefs.customExpenseCategories):[],[txns,monthStart,monthEnd,prefs.defaultCurrency,prefs.customExpenseCategories,month]);
  const activeSubs=subs.filter(s=>s.status==="active");
  const subMonthlyByCurrency=useMemo(()=>{const m=new Map<string,number>();for(const s of activeSubs)m.set(s.currency,(m.get(s.currency)??0)+subscriptionMonthlyMinor(s));return[...m.entries()];},[activeSubs]);
  const recurringMonthlyByCurrency=useMemo(()=>{const m=new Map<string,number>();for(const r of recurring.filter(x=>x.status==="active"&&x.kind==="expense"))m.set(r.currency,(m.get(r.currency)??0)+monthlyNormalizedMinor(r.amountMinor,r.frequency,r.intervalCount));return[...m.entries()];},[recurring]);

  if(!todayKey||!month)return <p className="text-sm text-foreground-muted">Loading your money records…</p>;

  const askDelete=(label:string,fn:()=>void,desc="This removes the record from this device.")=>{setConfirmLabel(label);setConfirmDesc(desc);setConfirmFn(()=>fn);};
  const saveTxn=(t:MoneyTransaction)=>{const ex=moneyTransactionsStore.getItems().some(x=>x.id===t.id);if(ex)moneyTransactionsStore.updateItem(t.id,t);else moneyTransactionsStore.addItem(t);setTxnForm(null);setDetailTxn(null);setToast("Transaction saved");};
  const addCustomCategory=()=>{const label=newCategoryLabel.trim();if(!label)return;const id=label.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");if(!id||expenseCats.some(c=>c.id===id)){setToast("Category already exists");return;}setPrefs(p=>({...p,customExpenseCategories:[...p.customExpenseCategories,{id,label,custom:true}]}));setNewCategoryLabel("");setToast("Custom expense category added");};
  const exportCsv=(list:MoneyTransaction[],name:string)=>{downloadText(transactionsToCsv(list),name);setToast("CSV exported");};
  const exportBudgetsCsv=()=>{const rows=[["name","category","amount","currency","start","end","period","status"],...budgets.map(b=>[b.name,b.category,(b.amountMinor/100).toFixed(2),b.currency,b.startDate,b.endDate,b.period,b.status])];downloadText(rows.map(r=>r.join(",")).join("\n"),"dayflow-budgets.csv");setToast("Budgets CSV exported");};
  const exportSavingsCsv=()=>{const rows=[["name","target","current","currency","status","target_date"],...savingsGoals.map(g=>[g.name,(g.targetMinor/100).toFixed(2),(savingsProgress(g,contribs).currentMinor/100).toFixed(2),g.currency,g.status,g.targetDate??""])];downloadText(rows.map(r=>r.join(",")).join("\n"),"dayflow-savings.csv");setToast("Savings CSV exported");};
  const onCsvFile=async(file:File|undefined)=>{if(!file)return;const text=await file.text();const cands=parseTransactionsCsv(text,txns,prefs.defaultCurrency,new Set(expenseCats.map(c=>c.id)));setCsvCands(cands);setCsvSelected(new Set(cands.filter(c=>c.valid&&!c.duplicate).map(c=>c.row)));setCsvSummary(`Parsed ${cands.length} rows: ${cands.filter(c=>c.valid).length} valid, ${cands.filter(c=>c.duplicate).length} potential duplicates.`);};
  const doImportCsv=()=>{const created=candidatesToTransactions(csvCands,csvSelected);if(created.length)moneyTransactionsStore.setItems([...moneyTransactionsStore.getItems(),...created]);setCsvSummary(`Import complete: ${created.length} transactions added. Existing records were not overwritten.`);setCsvCands([]);setCsvSelected(new Set());setToast(`Imported ${created.length} transactions`);};
  const onJsonFile=async(file:File|undefined)=>{if(!file)return;try{const parsed=JSON.parse(await file.text()) as unknown;askDelete("restore this JSON backup (this replaces current money data)",()=>{const r=restoreMoneyBackup(parsed);setToast(`Restored ${r.transactions} transactions, ${r.budgets} budgets, ${r.savingsGoals} savings goals`);},"Restoring replaces all current money records with the backup contents.");}catch{setToast("That file is not valid JSON backup data.");}};

  const tabs:{id:Tab;label:string}[]=[{id:"overview",label:"Overview"},{id:"transactions",label:"Transactions"},{id:"budgets",label:"Budgets"},{id:"savings",label:"Savings"},{id:"recurring",label:"Recurring"},{id:"subscriptions",label:"Subscriptions"},{id:"debts",label:"Debts"},{id:"analytics",label:"Analytics"},{id:"data",label:"Reminders & Data"}];

  return <div className="flex flex-col gap-6">
    <SectionHeader title="Money" description="Personal finance stored only on this device — never sent anywhere. localStorage is not encrypted; anyone with access to this browser profile could read it." action={
      <div className="flex flex-wrap items-center gap-1">
        <Button variant="secondary" size="icon" onClick={()=>setMonth(addMonthsKey(month,-1))} aria-label="Previous month"><ChevronLeft aria-hidden/></Button>
        <Input type="month" aria-label="Choose month" value={month} onChange={e=>{if(/^\d{4}-\d{2}$/.test(e.target.value))setMonth(e.target.value);}} className="w-44" />
        <Button variant="secondary" size="icon" onClick={()=>setMonth(addMonthsKey(month,1))} aria-label="Next month"><ChevronRight aria-hidden/></Button>
        <Button variant="secondary" size="sm" onClick={()=>setMonth(todayKey.slice(0,7))} disabled={month===todayKey.slice(0,7)}>This month</Button>
      </div>} />
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      <Stat label={`Income (${month})`} value={formatMoney(mainTotals.incomeMinor,prefs.defaultCurrency)} sub={periodTotals.length>1?`+ ${periodTotals.filter(t=>t.currency!==prefs.defaultCurrency).length} other currenc${periodTotals.filter(t=>t.currency!==prefs.defaultCurrency).length===1?"y":"ies"} shown separately below`:""} />
      <Stat label="Expenses" value={formatMoney(mainTotals.expenseMinor,prefs.defaultCurrency)} sub={mainTotals.refundMinor?`${formatMoney(mainTotals.refundMinor,prefs.defaultCurrency)} refunds offset this`:""} />
      <Stat label="Net cash flow" value={formatMoney(mainTotals.netMinor,prefs.defaultCurrency)} />
      <Stat label="Available balance" value={formatMoney(balance,prefs.defaultCurrency)} sub="All recorded income/refunds − expenses (transfers excluded)" />
      <Stat label="Savings amount" value={formatMoney(savingsTotalMinor,prefs.defaultCurrency)} sub="Across active savings goals" />
      <Stat label="Outstanding debt" value={debtsByCurrency.length?debtsByCurrency.map(d=>formatMoney(d.minor,d.currency)).join(" · "):"—"} sub={debtsByCurrency.length>1?"Multiple currencies — never combined":"Manually entered balances"} />
    </div>
    {periodTotals.filter(t=>t.currency!==prefs.defaultCurrency).length>0?<div className="rounded-xl border border-border bg-surface px-4 py-3 text-sm"><p className="font-medium mb-1">Other currencies this month (kept separate — amounts in different currencies are not comparable and are never added together):</p>{periodTotals.filter(t=>t.currency!==prefs.defaultCurrency).map(t=><p key={t.currency} className="text-foreground-muted">{t.currency}: income {formatMoney(t.incomeMinor,t.currency)} · expenses {formatMoney(t.expenseMinor,t.currency)} · net {formatMoney(t.netMinor,t.currency)}</p>)}</div>:null}
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Money sections">
      {tabs.map(t=><button key={t.id} type="button" role="tab" aria-selected={tab===t.id} onClick={()=>setTab(t.id)} className={`h-9 rounded-full px-4 text-sm font-medium ${tab===t.id?"bg-accent text-accent-foreground shadow-paper":"border border-border bg-surface text-foreground-muted hover:text-foreground"}`}>{t.label}</button>)}
    </div>
    <div className="flex flex-wrap gap-2">
      <Button variant="primary" size="sm" onClick={()=>setTxnForm({editing:null,kind:"income"})}>+ Add Income</Button>
      <Button variant="secondary" size="sm" onClick={()=>setTxnForm({editing:null,kind:"expense"})}>+ Add Expense</Button>
      <Button variant="secondary" size="sm" onClick={()=>setBudgetForm(null)}>+ Create Budget</Button>
      <Button variant="secondary" size="sm" onClick={()=>setSavingsForm(null)}><PiggyBank aria-hidden/> New Savings Goal</Button>
    </div>

    {tab==="overview" && <>
      {txns.length===0?<EmptyState icon={Wallet} title="No financial records yet" description="Add your first income or expense above. Every total on this page is calculated from records you enter." />:null}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Income overview ({month})</CardTitle></CardHeader><CardContent className="text-sm flex flex-col gap-2">
          {txns.filter(t=>t.kind==="income"&&t.date>=monthStart&&t.date<=monthEnd).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,6).map(t=><div key={t.id} className="flex justify-between gap-2"><span>{t.title} <span className="text-foreground-muted">· {INCOME_CATEGORY_LABELS[t.category]??t.category}</span></span><span className="font-medium text-accent">+{formatMoney(t.amountMinor,t.currency)}</span></div>)}
          {txns.filter(t=>t.kind==="income"&&t.date>=monthStart&&t.date<=monthEnd).length===0?<p className="text-foreground-muted">No income recorded this month.</p>:null}
          <p className="text-foreground-muted mt-1">Monthly total: {formatMoney(mainTotals.incomeMinor,prefs.defaultCurrency)} ({prefs.defaultCurrency})</p>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Expense overview ({month})</CardTitle></CardHeader><CardContent className="text-sm flex flex-col gap-2">
          {txns.filter(t=>t.kind==="expense"&&t.date>=monthStart&&t.date<=monthEnd).sort((a,b)=>b.amountMinor-a.amountMinor).slice(0,6).map(t=><div key={t.id} className="flex justify-between gap-2"><span>{t.title} <span className="text-foreground-muted">· {categoryLabelForKind(expenseCats,t.kind,t.category)}</span></span><span className="font-medium">−{formatMoney(t.amountMinor,t.currency)}</span></div>)}
          {txns.filter(t=>t.kind==="expense"&&t.date>=monthStart&&t.date<=monthEnd).length===0?<p className="text-foreground-muted">No expenses recorded this month.</p>:null}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Monthly budget status</CardTitle></CardHeader><CardContent className="flex flex-col gap-3">
          {budgetStatuses.length===0?<p className="text-sm text-foreground-muted">No budgets overlapping this month. <button type="button" className="underline" onClick={()=>setBudgetForm(null)}>Create one</button>.</p>:
          budgetStatuses.slice(0,5).map(s=><div key={s.budget.id}><div className="flex justify-between text-sm"><span className="font-medium">{s.budget.name}</span><Badge tone={s.status==="exceeded"?"danger":s.status==="approaching"?"butter":s.status==="paused"?"neutral":"accent"}>{s.status==="exceeded"?"Exceeded":s.status==="approaching"?"Approaching limit":s.status==="paused"?"Paused":"Within budget"}</Badge></div><Progress value={s.utilizationPercent} label={`${formatMoney(s.spentMinor,s.budget.currency)} spent of ${formatMoney(s.budget.amountMinor,s.budget.currency)} · remaining ${formatMoney(s.remainingMinor,s.budget.currency)}`} tone={s.status==="exceeded"?"danger":"accent"} showValue /></div>)}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Savings progress</CardTitle></CardHeader><CardContent className="flex flex-col gap-3">
          {savingsGoals.filter(g=>g.status==="active").length===0?<p className="text-sm text-foreground-muted">No active savings goals.</p>:savingsGoals.filter(g=>g.status==="active").slice(0,5).map(g=>{const p=savingsProgress(g,contribs);return <div key={g.id}><Progress value={p.percent} label={`${g.name} — ${formatMoney(p.currentMinor,g.currency)} of ${formatMoney(g.targetMinor,g.currency)}`} tone="accent" showValue /></div>;})}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Upcoming bills</CardTitle><CardDescription>Expected recurring occurrences — not yet paid.</CardDescription></CardHeader><CardContent className="text-sm flex flex-col gap-2">
          {upcomingBills.map(({rec,date})=><button key={`${rec.id}-${date}`} type="button" className="flex justify-between gap-2 text-left hover:underline" onClick={()=>{markRecurringPaid(rec,date,date);setToast(`Marked paid: ${rec.title} (${date})`);}}><span>{rec.title} · {formatDateKeyLong(date)}</span><span>{formatMoney(rec.amountMinor,rec.currency)} · <span className="text-foreground-muted underline">mark paid</span></span></button>)}
          {upcomingBills.length===0?<p className="text-foreground-muted">No upcoming recurring payments in the next 30 days.</p>:null}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Subscription overview</CardTitle></CardHeader><CardContent className="text-sm flex flex-col gap-2">
          {subMonthlyByCurrency.length?subMonthlyByCurrency.map(([cur,minor])=><p key={cur}>Active subscriptions ≈ <strong>{formatMoney(minor,cur)}/month</strong> · ≈ {formatMoney(minor*12,cur)}/year ({cur}, normalized estimate)</p>):<p className="text-foreground-muted">No active subscriptions.</p>}
          {upcomingSubs.slice(0,4).map(s=><p key={s.id} className="text-foreground-muted">{s.name} renews {s.nextBillingDate}</p>)}
        </CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Recent transactions</CardTitle></CardHeader><CardContent><ul className="flex flex-col gap-2 text-sm">
        {[...txns].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8).map(t=><li key={t.id} className="flex flex-wrap items-center gap-2"><KindBadge kind={t.kind}/><span className="flex-1">{t.title} · {t.date}</span><span className="font-medium">{t.kind==="income"||t.kind==="refund"?"+":"−"}{formatMoney(t.amountMinor,t.currency)}</span></li>)}
        {txns.length===0?<li className="text-foreground-muted">No transactions yet.</li>:null}
      </ul></CardContent></Card>
      <DualBarChart title={`Income vs expenses — last 12 months (${prefs.defaultCurrency})`} data={series.map(s=>({label:s.month,income:s.incomeMinor,expense:s.expenseMinor}))} />
    </>}

    {tab==="transactions" && <Card><CardHeader><CardTitle>Transactions</CardTitle><CardDescription>Income, expenses, refunds and transfers in one list. Transfers are excluded from income/expense totals.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Search" htmlFor="tx-search"><span className="relative block"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground-muted" aria-hidden/><Input id="tx-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Title, merchant, tags…" className="pl-9" /></span></Field>
        <Field label="Type" htmlFor="tx-kind"><Select id="tx-kind" value={kindFilter} onChange={e=>setKindFilter(e.target.value)}><option value="all">All types</option><option value="income">Income</option><option value="expense">Expenses</option><option value="refund">Refunds</option><option value="transfer">Transfers</option></Select></Field>
        <Field label="Category" htmlFor="tx-cat"><Select id="tx-cat" value={catFilter} onChange={e=>setCatFilter(e.target.value)}><option value="all">All categories</option>{[...INCOME_CATEGORIES.map(id=>({id,label:INCOME_CATEGORY_LABELS[id]??id})),...expenseCats,{id:"refund",label:"Refund"},{id:"transfer",label:"Transfer"}].map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-5">
        <Field label="From" htmlFor="tx-from"><Input id="tx-from" type="date" value={fromDate} onChange={e=>setFromDate(e.target.value)} /></Field>
        <Field label="To" htmlFor="tx-to"><Input id="tx-to" type="date" value={toDate} onChange={e=>setToDate(e.target.value)} /></Field>
        <Field label="Min amount" htmlFor="tx-min"><Input id="tx-min" inputMode="decimal" value={minAmt} onChange={e=>setMinAmt(e.target.value)} placeholder="0.00" /></Field>
        <Field label="Max amount" htmlFor="tx-max"><Input id="tx-max" inputMode="decimal" value={maxAmt} onChange={e=>setMaxAmt(e.target.value)} placeholder="Any" /></Field>
        <Field label="Sort by date" htmlFor="tx-sort"><Select id="tx-sort" value={sortDir} onChange={e=>setSortDir(e.target.value as "desc"|"asc")}><option value="desc">Newest first</option><option value="asc">Oldest first</option></Select></Field>
      </div>
      <div className="flex flex-wrap gap-2 items-end">
        <Field label="Custom expense category" htmlFor="tx-newcat"><Input id="tx-newcat" value={newCategoryLabel} onChange={e=>setNewCategoryLabel(e.target.value)} placeholder="e.g. Pets" className="w-52" /></Field>
        <Button variant="secondary" size="sm" onClick={addCustomCategory}>Add category</Button>
        <Button variant="secondary" size="sm" onClick={()=>exportCsv(filteredTxns,"dayflow-transactions.csv")}><Download aria-hidden/> Export filtered CSV</Button>
      </div>
      <p className="text-sm text-foreground-muted">{filteredTxns.length} transaction{filteredTxns.length===1?"":"s"} · Income (filtered, {prefs.defaultCurrency}): {formatMoney(filteredTxns.filter(t=>t.kind==="income"&&t.currency===prefs.defaultCurrency).reduce((s,t)=>s+t.amountMinor,0),prefs.defaultCurrency)} · Expenses: {formatMoney(filteredTxns.filter(t=>t.kind==="expense"&&t.currency===prefs.defaultCurrency).reduce((s,t)=>s+t.amountMinor,0),prefs.defaultCurrency)}</p>
      {filteredTxns.map(t=><div key={t.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm">
        <KindBadge kind={t.kind}/>
        <button type="button" className="min-w-0 flex-1 text-left hover:underline" onClick={()=>setDetailTxn(t)}><span className="font-medium">{t.title}</span><span className="block text-xs text-foreground-muted">{t.date} · {categoryLabelForKind(expenseCats,t.kind,t.category)} · {t.paymentMethod||"—"}{t.merchant?` · ${t.merchant}`:""}{t.source?` · ${t.source}`:""}</span></button>
        <span className={`font-semibold ${t.kind==="income"?"text-accent":""}`}>{t.kind==="income"||t.kind==="refund"?"+":"−"}{formatMoney(t.amountMinor,t.currency)}</span>
        <Button variant="ghost" size="icon" onClick={()=>setTxnForm({editing:t,kind:t.kind})} aria-label="Edit transaction"><Pencil aria-hidden/></Button>
        <Button variant="ghost" size="icon" onClick={()=>askDelete("transaction",()=>moneyTransactionsStore.removeItem(t.id))} aria-label="Delete transaction"><Trash2 aria-hidden/></Button>
      </div>)}
      {filteredTxns.length===0?<EmptyState icon={Wallet} title="No transactions match" description="Add income or an expense, or adjust the filters above." />:null}
    </CardContent></Card>}

    {tab==="budgets" && <Card><CardHeader><CardTitle>Budgets</CardTitle><CardDescription>Spending is calculated from actual expense records (refunds offset spending; transfers excluded). Category and overall budgets can coexist.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-3">
      {budgets.map(b=>{const s=budgetStatus(b,txns);return <div key={b.id} className="rounded-lg border border-border px-3 py-3">
        <div className="flex flex-wrap items-center gap-2"><p className="font-medium flex-1">{b.name} <Badge tone={s.status==="exceeded"?"danger":s.status==="approaching"?"butter":s.status==="paused"?"neutral":"accent"}>{s.status}</Badge> <span className="text-xs text-foreground-muted">{b.period==="monthly"?"Monthly":`${b.startDate} – ${b.endDate}`} · {b.category==="overall"?"Overall":categoryLabelForKind(expenseCats,"expense",b.category)}</span></p>
        <Button variant="ghost" size="icon" onClick={()=>moneyBudgetsStore.updateItem(b.id,{status:b.status==="paused"?"active":"paused",updatedAt:new Date().toISOString()})} aria-label={b.status==="paused"?"Resume budget":"Pause budget"}>{b.status==="paused"?<Play aria-hidden/>:<Pause aria-hidden/>}</Button>
        <Button variant="ghost" size="icon" onClick={()=>setBudgetForm(b)} aria-label="Edit budget"><Pencil aria-hidden/></Button>
        <Button variant="ghost" size="icon" onClick={()=>askDelete("budget",()=>moneyBudgetsStore.removeItem(b.id))} aria-label="Delete budget"><Trash2 aria-hidden/></Button></div>
        <Progress value={s.utilizationPercent} label={`${formatMoney(s.spentMinor,b.currency)} spent · remaining ${formatMoney(s.remainingMinor,b.currency)} of ${formatMoney(b.amountMinor,b.currency)}`} tone={s.status==="exceeded"?"danger":s.status==="approaching"?"butter":"accent"} showValue />
      </div>;})}
      {budgets.length===0?<EmptyState icon={Wallet} title="No budgets yet" description="Create an overall monthly budget or a category budget to track utilization." />:null}
    </CardContent></Card>}

    {tab==="savings" && <Card><CardHeader><CardTitle>Savings goals</CardTitle><CardDescription>Contributions/withdrawals are recorded here (optionally as a transfer transaction, which never counts as income).</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-4">
      {savingsGoals.map(g=>{const p=savingsProgress(g,contribs);const draft=contribDraft[g.id]??{amount:"",kind:"contribution" as const,date:todayKey,note:"",transfer:true};const linkedGoal=g.goalId?goals.find(x=>x.id===g.goalId):null;
        return <div key={g.id} className="rounded-lg border border-border px-3 py-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2"><p className="font-medium flex-1">{g.name} <Badge tone={g.status==="completed"?"accent":g.status==="active"?"sky":"neutral"}>{g.status}</Badge>{linkedGoal?<Link href="/goals" className="text-xs underline text-foreground-muted">Linked goal: {linkedGoal.title} ({computeGoalProgress(linkedGoal,tasks).progress}%)</Link>:null}</p>
        <Button variant="ghost" size="icon" onClick={()=>setSavingsForm(g)} aria-label="Edit savings goal"><Pencil aria-hidden/></Button>
        <select aria-label={`Status for ${g.name}`} value={g.status} onChange={e=>moneySavingsGoalsStore.updateItem(g.id,{status:e.target.value as SavingsGoal["status"],updatedAt:new Date().toISOString()})} className="h-9 rounded-full border border-border bg-surface px-3 text-sm"><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option><option value="archived">Archived</option></select>
        <Button variant="ghost" size="icon" onClick={()=>askDelete("savings goal and its contributions",()=>{moneySavingsContributionsStore.setItems(moneySavingsContributionsStore.getItems().filter(c=>c.savingsGoalId!==g.id));moneySavingsGoalsStore.removeItem(g.id);})} aria-label="Delete savings goal"><Trash2 aria-hidden/></Button></div>
        <Progress value={p.percent} label={`${formatMoney(p.currentMinor,g.currency)} saved · remaining ${formatMoney(p.remainingMinor,g.currency)} of ${formatMoney(g.targetMinor,g.currency)}${g.targetDate?` · target ${g.targetDate}`:""}`} tone="accent" showValue />
        <div className="grid gap-2 sm:grid-cols-5">
          <Input aria-label="Contribution amount" inputMode="decimal" placeholder="Amount" value={draft.amount} onChange={e=>setContribDraft(d=>({...d,[g.id]:{...draft,amount:e.target.value}}))} />
          <Select aria-label="Contribution type" value={draft.kind} onChange={e=>setContribDraft(d=>({...d,[g.id]:{...draft,kind:e.target.value as "contribution"|"withdrawal"}}))}><option value="contribution">Contribution</option><option value="withdrawal">Withdrawal</option></Select>
          <Input aria-label="Contribution date" type="date" value={draft.date} onChange={e=>setContribDraft(d=>({...d,[g.id]:{...draft,date:e.target.value}}))} />
          <Input aria-label="Contribution note" placeholder="Note" value={draft.note} onChange={e=>setContribDraft(d=>({...d,[g.id]:{...draft,note:e.target.value}}))} />
          <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={draft.transfer} onChange={e=>setContribDraft(d=>({...d,[g.id]:{...draft,transfer:e.target.checked}}))} className="size-4 accent-[var(--accent)]"/> Record transfer txn</label>
        </div>
        <Button variant="secondary" size="sm" className="self-start" onClick={()=>{const minor=parseAmountToMinor(draft.amount);if(minor===null){setToast("Enter a valid amount");return;}addSavingsContribution(g,draft.kind,minor,g.currency,draft.date||todayKey,draft.note,draft.transfer);setContribDraft(d=>({...d,[g.id]:{...draft,amount:"",note:""}}));setToast("Savings record added");}}>Record</Button>
        <div className="text-sm flex flex-col gap-1">{contribs.filter(c=>c.savingsGoalId===g.id).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5).map(c=><p key={c.id} className="flex justify-between gap-2"><span>{c.date} · {c.kind}{c.note?` · ${c.note}`:""}</span><span className="font-medium">{c.kind==="contribution"?"+":"−"}{formatMoney(c.amountMinor,c.currency)}</span></p>)}</div>
      </div>;})}
      {savingsGoals.length===0?<EmptyState icon={PiggyBank} title="No savings goals" description="Create an emergency fund or another savings target, then record contributions." />:null}
    </CardContent></Card>}

    {tab==="recurring" && <Card><CardHeader><CardTitle>Recurring income & expenses</CardTitle><CardDescription>Expected occurrences are shown separately from completed transactions. Marking paid records it exactly once.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-3">
      <Button variant="secondary" size="sm" className="self-start" onClick={()=>setRecurringForm(null)}><Plus aria-hidden/> Add recurring</Button>
      {recurring.map(r=>{const next=nextOccurrence(r,todayKey);const upcoming=occurrencesInRange(r,todayKey,addDaysToKey(todayKey,60),5);
        return <div key={r.id} className="rounded-lg border border-border px-3 py-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2"><KindBadge kind={r.kind}/><p className="font-medium flex-1">{r.title} <span className="text-xs text-foreground-muted">{RECURRENCE_LABELS[r.frequency]}{r.intervalCount>1?` ×${r.intervalCount}`:""} · {formatMoney(r.amountMinor,r.currency)} · {r.status}{next?` · next expected ${next}`:""}</span></p>
        {r.status==="active"?<Button variant="ghost" size="sm" onClick={()=>moneyRecurringStore.updateItem(r.id,{status:"paused",updatedAt:new Date().toISOString()})}><Pause aria-hidden/> Pause</Button>:<Button variant="ghost" size="sm" onClick={()=>moneyRecurringStore.updateItem(r.id,{status:"active",updatedAt:new Date().toISOString()})}><Play aria-hidden/> Resume</Button>}
        <Button variant="ghost" size="sm" onClick={()=>moneyRecurringStore.updateItem(r.id,{status:"cancelled",updatedAt:new Date().toISOString()})}>Cancel</Button>
        <Button variant="ghost" size="icon" onClick={()=>setRecurringForm(r)} aria-label="Edit recurring"><Pencil aria-hidden/></Button>
        <Button variant="ghost" size="icon" onClick={()=>askDelete("recurring record",()=>moneyRecurringStore.removeItem(r.id))} aria-label="Delete recurring"><Trash2 aria-hidden/></Button></div>
        {upcoming.length>0?<div className="flex flex-wrap gap-1.5">{upcoming.map(d=>{const paid=hasOccurrencePaid(r.id,d);return <span key={d} className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs">{d}{paid?<Badge tone="accent">Paid</Badge>:r.status==="active"?<button type="button" className="underline font-medium" onClick={()=>{markRecurringPaid(r,d,d);setToast(`Recorded payment for ${r.title} on ${d}`);}}>mark paid</button>:null}</span>;})}</div>:null}
      </div>;})}
      {recurring.length===0?<EmptyState icon={Bell} title="No recurring records" description="Add salary, rent or a utility bill. Nothing is recorded as paid automatically." />:null}
    </CardContent></Card>}

    {tab==="subscriptions" && <Card><CardHeader><CardTitle>Subscriptions</CardTitle><CardDescription>Tracked separately from completed expenses to prevent double counting. Monthly/yearly figures are normalized estimates.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-3">
      <Button variant="secondary" size="sm" className="self-start" onClick={()=>setSubForm(null)}><Plus aria-hidden/> Add subscription</Button>
      {subMonthlyByCurrency.map(([cur,minor])=><p key={cur} className="text-sm">Active cost ({cur}): ≈ <strong>{formatMoney(minor,cur)}/month</strong> · ≈ {formatMoney(minor*12,cur)}/year</p>)}
      {subs.map(s=>{const soon=s.nextBillingDate>=todayKey&&s.nextBillingDate<=addDaysToKey(todayKey,7);return <div key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm">
        <div className="min-w-0 flex-1"><p className="font-medium">{s.name}{s.provider?` · ${s.provider}`:""} {soon?<Badge tone="butter">Renews soon</Badge>:null} <Badge tone={s.status==="active"?"accent":s.status==="paused"?"neutral":"danger"}>{s.status}</Badge></p>
        <p className="text-xs text-foreground-muted">{formatMoney(s.amountMinor,s.currency)} · {RECURRENCE_LABELS[s.frequency]} · next {s.nextBillingDate} · {s.paymentMethod||"—"} · {categoryLabelForKind(expenseCats,"expense",s.category)}</p></div>
        {s.status==="active"?<Button variant="ghost" size="sm" onClick={()=>moneySubscriptionsStore.updateItem(s.id,{status:"paused",updatedAt:new Date().toISOString()})}><Pause aria-hidden/> Pause</Button>:s.status==="paused"?<Button variant="ghost" size="sm" onClick={()=>moneySubscriptionsStore.updateItem(s.id,{status:"active",updatedAt:new Date().toISOString()})}><Play aria-hidden/> Resume</Button>:null}
        {s.status!=="cancelled"?<Button variant="ghost" size="sm" onClick={()=>moneySubscriptionsStore.updateItem(s.id,{status:"cancelled",updatedAt:new Date().toISOString()})}>Cancel</Button>:null}
        <Button variant="ghost" size="icon" onClick={()=>setSubForm(s)} aria-label="Edit subscription"><Pencil aria-hidden/></Button>
        <Button variant="ghost" size="icon" onClick={()=>askDelete("subscription",()=>moneySubscriptionsStore.removeItem(s.id))} aria-label="Delete subscription"><Trash2 aria-hidden/></Button>
      </div>;})}
      {subs.length===0?<EmptyState icon={Bell} title="No subscriptions" description="Track streaming, software or membership renewals here." />:null}
    </CardContent></Card>}

    {tab==="debts" && <Card><CardHeader><CardTitle>Debts & loans</CardTitle><CardDescription>Outstanding balances are figures you enter — not official lender figures, and no repayment advice is given.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-4">
      <Button variant="secondary" size="sm" className="self-start" onClick={()=>setDebtForm(null)}><Plus aria-hidden/> Add debt / loan</Button>
      {debts.map(d=>{const draft=repayDraft[d.id]??{amount:"",date:todayKey,note:""};const repaid=100>0?Math.round((1-(d.originalMinor>0?d.outstandingMinor/d.originalMinor:0))*100):0;
        return <div key={d.id} className="rounded-lg border border-border px-3 py-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2"><p className="font-medium flex-1">{d.name} <Badge tone="clay">{d.type}</Badge><span className="text-xs text-foreground-muted"> · {d.lender} · outstanding <strong>{formatMoney(d.outstandingMinor,d.currency)}</strong> of {formatMoney(d.originalMinor,d.currency)}{d.interestRatePercent!==null?` · ${d.interestRatePercent}% (you entered)`:""}{d.monthlyPaymentMinor?` · monthly ${formatMoney(d.monthlyPaymentMinor,d.currency)}`:""}{d.expectedCompletionDate?` · expected completion ${d.expectedCompletionDate} (your estimate)`:""}</span></p>
        <Button variant="ghost" size="icon" onClick={()=>setDebtForm(d)} aria-label="Edit debt"><Pencil aria-hidden/></Button>
        <Button variant="ghost" size="icon" onClick={()=>askDelete("debt and its repayment history",()=>{moneyDebtRepaymentsStore.setItems(moneyDebtRepaymentsStore.getItems().filter(r=>r.debtId!==d.id));moneyDebtsStore.removeItem(d.id);})} aria-label="Delete debt"><Trash2 aria-hidden/></Button></div>
        <Progress value={Math.min(100,Math.max(0,repaid))} label="Repaid so far (from your entered outstanding vs original)" tone="accent" showValue />
        <div className="grid gap-2 sm:grid-cols-4"><Input aria-label="Repayment amount" inputMode="decimal" placeholder="Repayment amount" value={draft.amount} onChange={e=>setRepayDraft(x=>({...x,[d.id]:{...draft,amount:e.target.value}}))} /><Input aria-label="Repayment date" type="date" value={draft.date} onChange={e=>setRepayDraft(x=>({...x,[d.id]:{...draft,date:e.target.value}}))} /><Input aria-label="Repayment note" placeholder="Note" value={draft.note} onChange={e=>setRepayDraft(x=>({...x,[d.id]:{...draft,note:e.target.value}}))} /><Button variant="secondary" size="sm" onClick={()=>{const minor=parseAmountToMinor(draft.amount);if(minor===null){setToast("Enter a valid repayment amount");return;}addDebtRepayment(d,minor,draft.date||todayKey,draft.note);setRepayDraft(x=>({...x,[d.id]:{amount:"",date:todayKey,note:""}}));setToast("Repayment recorded; outstanding updated");}}>Record repayment</Button></div>
        <div className="text-sm flex flex-col gap-1">{repayments.filter(r=>r.debtId===d.id).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5).map(r=><p key={r.id} className="flex justify-between gap-2"><span>{r.date}{r.note?` · ${r.note}`:""}</span><span>−{formatMoney(r.amountMinor,r.currency)}{r.outstandingAfterMinor!==null?` · outstanding then ${formatMoney(r.outstandingAfterMinor,r.currency)}`:""}</span></p>)}</div>
      </div>;})}
      {debts.length===0?<EmptyState icon={Wallet} title="No debts tracked" description="Optionally record a loan and repayments. Balances are always your entered figures." />:null}
    </CardContent></Card>}

    {tab==="analytics" && <Card><CardHeader><CardTitle>Financial analytics</CardTitle><CardDescription>All figures from your records in {prefs.defaultCurrency} unless labelled otherwise. Different currencies are never combined.</CardDescription></CardHeader>
    <CardContent className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={`Income (${month})`} value={formatMoney(mainTotals.incomeMinor,prefs.defaultCurrency)} />
        <Stat label="Expenses" value={formatMoney(mainTotals.expenseMinor,prefs.defaultCurrency)} />
        <Stat label="Net cash flow" value={formatMoney(mainTotals.netMinor,prefs.defaultCurrency)} />
        <Stat label="Savings contributions (month)" value={formatMoney(contribs.filter(c=>c.kind==="contribution"&&c.currency===prefs.defaultCurrency&&c.date>=monthStart&&c.date<=monthEnd).reduce((s,c)=>s+c.amountMinor,0),prefs.defaultCurrency)} />
      </div>
      <DualBarChart title="Monthly cash flow — income vs expenses (12 months)" data={series.map(s=>({label:s.month,income:s.incomeMinor,expense:s.expenseMinor}))} />
      <SingleBarChart title={`Spending by category (${month})`} data={catSpending.map(c=>({label:c.label,value:c.minor}))} unit={prefs.defaultCurrency} />
      <div className="grid gap-5 lg:grid-cols-2">
        <div><p className="text-sm font-semibold mb-2">Budget utilization ({month})</p>{budgetStatuses.length===0?<p className="text-sm text-foreground-muted">No budgets overlapping this month.</p>:budgetStatuses.map(s=><div key={s.budget.id} className="mb-2"><Progress value={s.utilizationPercent} label={`${s.budget.name} (${s.budget.currency})`} tone={s.status==="exceeded"?"danger":s.status==="approaching"?"butter":"accent"} showValue /></div>)}</div>
        <div><p className="text-sm font-semibold mb-2">Recurring & subscriptions</p>
          {recurringMonthlyByCurrency.map(([cur,minor])=><p key={cur} className="text-sm">Recurring expenses ≈ {formatMoney(minor,cur)}/month ({cur})</p>)}
          {subMonthlyByCurrency.map(([cur,minor])=><p key={cur} className="text-sm">Subscriptions ≈ {formatMoney(minor,cur)}/month ({cur})</p>)}
          {recurringMonthlyByCurrency.length===0&&subMonthlyByCurrency.length===0?<p className="text-sm text-foreground-muted">No active recurring expenses or subscriptions.</p>:null}
          <SingleBarChart title="Savings contributions per month (6m)" data={monthlySeries(txns,prefs.defaultCurrency,1,month).length?Array.from({length:6},(_,i)=>{const m=addMonthsKey(month,-(5-i));return{label:m.slice(2),value:contribs.filter(c=>c.kind==="contribution"&&c.currency===prefs.defaultCurrency&&c.date.slice(0,7)===m).reduce((s,c)=>s+c.amountMinor,0)};}):[]} unit={prefs.defaultCurrency} />
        </div>
      </div>
      <div><p className="text-sm font-semibold mb-2">Financial goal progress (linked Phase-8 Goals)</p>
        {savingsGoals.filter(g=>g.goalId).map(g=>{const lg=goals.find(x=>x.id===g.goalId);const sp=savingsProgress(g,contribs);return <p key={g.id} className="text-sm">{g.name}: {sp.percent}% saved{lg?` · linked Goal “${lg.title}” ${computeGoalProgress(lg,tasks).progress}%`:""}</p>;})}
        {savingsGoals.filter(g=>g.goalId).length===0?<p className="text-sm text-foreground-muted">Link a savings goal to an existing Goal to see combined progress here.</p>:null}</div>
    </CardContent></Card>}

    {tab==="data" && <div className="flex flex-col gap-5">
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Bell className="size-5" aria-hidden/> Financial reminders</CardTitle><CardDescription>Uses your existing notification preferences (quiet hours, sound, in-app/browser) in <Link href="/settings" className="underline">Settings</Link>. Reminders run only while DayFlow is open. Each type can be disabled individually. Loan reminders use the monthly anniversary of the loan start date as an estimate.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-3">
        {prefs.reminders.map(r=><div key={r.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-3 py-2.5">
          <label className="flex items-center gap-2 text-sm font-medium flex-1 min-w-44"><input type="checkbox" checked={r.enabled} onChange={e=>setPrefs(p=>({...p,reminders:p.reminders.map(x=>x.id===r.id?{...x,enabled:e.target.checked}:x)}))} className="size-4 accent-[var(--accent)]"/>{r.label} <Badge tone="neutral">{r.kind}</Badge></label>
          <Input type="time" aria-label={`Reminder time for ${r.label}`} value={r.time} onChange={e=>setPrefs(p=>({...p,reminders:p.reminders.map(x=>x.id===r.id?{...x,time:e.target.value}:x)}))} className="w-32" />
          <label className="flex items-center gap-1.5 text-xs text-foreground-muted">Lead days <Input aria-label="Lead days" type="number" min={0} max={30} value={r.leadDays} onChange={e=>setPrefs(p=>({...p,reminders:p.reminders.map(x=>x.id===r.id?{...x,leadDays:Math.max(0,Math.round(Number(e.target.value)||0))}:x)}))} className="w-20" /></label>
        </div>)}
        <p className="text-sm"><strong>Upcoming (72h, respecting quiet hours):</strong> {upcomingReminders.length?upcomingReminders.map(m=>`${m.taskTitle} (${m.taskDate})`).join(" · "):"None scheduled / reminders disabled in notification preferences."}</p>
        <div className="grid gap-3 sm:grid-cols-2"><Field label="Default currency" htmlFor="def-cur"><Select id="def-cur" value={prefs.defaultCurrency} onChange={e=>setPrefs(p=>({...p,defaultCurrency:e.target.value}))}>{SUPPORTED_CURRENCIES.map(c=><option key={c} value={c}>{c}</option>)}</Select></Field></div>
        <p className="text-sm text-foreground-muted">Changing the default currency only affects new records and headline totals. Existing transactions keep their original currency and are never converted or merged.</p>
      </CardContent></Card>

      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Upload className="size-5" aria-hidden/> CSV import</CardTitle><CardDescription>Parsed locally. Columns recognised (case-insensitive): title/name, amount, date (yyyy-mm-dd or dd/mm/yyyy), kind/type, currency, category, payment_method, merchant, source. Preview, duplicates flagged, you choose rows — nothing is overwritten.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Input type="file" accept=".csv,text/csv" aria-label="Choose CSV file" onChange={e=>{void onCsvFile(e.target.files?.[0]);e.target.value="";}} />
        {csvSummary?<p className="text-sm">{csvSummary}</p>:null}
        {csvCands.length>0?<><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="text-foreground-muted"><th className="py-1 pr-2">Import</th><th className="py-1 pr-2">Date</th><th className="py-1 pr-2">Title</th><th className="py-1 pr-2">Type</th><th className="py-1 pr-2">Amount</th><th className="py-1 pr-2">Currency</th><th className="py-1 pr-2">Note</th></tr></thead>
        <tbody>{csvCands.slice(0,100).map(c=><tr key={c.row} className="border-t border-border"><td className="py-1 pr-2"><input type="checkbox" aria-label={`Import row ${c.row}`} checked={csvSelected.has(c.row)} disabled={!c.valid} onChange={e=>setCsvSelected(prev=>{const n=new Set(prev);if(e.target.checked)n.add(c.row);else n.delete(c.row);return n;})} className="size-4 accent-[var(--accent)]"/></td><td className="py-1 pr-2">{c.date||"—"}</td><td className="py-1 pr-2">{c.title}</td><td className="py-1 pr-2">{c.kind}</td><td className="py-1 pr-2">{(c.amountMinor/100).toFixed(2)}</td><td className="py-1 pr-2">{c.currency}</td><td className="py-1 pr-2 text-foreground-muted">{c.valid?(c.duplicate?"Possible duplicate of an existing record":"") : c.error}</td></tr>)}</tbody></table></div>
        <p className="text-xs text-foreground-muted">Showing first 100 rows. {csvSelected.size} selected.</p>
        <Button variant="primary" size="sm" className="self-start" disabled={csvSelected.size===0} onClick={doImportCsv}>Import {csvSelected.size} selected</Button></>:null}
      </CardContent></Card>

      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Download className="size-5" aria-hidden/> Export & backup</CardTitle><CardDescription>Files are generated locally in your browser. JSON backup can be restored below (with confirmation).</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={()=>exportCsv(txns,"dayflow-all-transactions.csv")}>All transactions CSV</Button>
          <Button variant="secondary" size="sm" onClick={()=>exportCsv(txns.filter(t=>t.kind==="income"),"dayflow-income.csv")}>Income CSV</Button>
          <Button variant="secondary" size="sm" onClick={()=>exportCsv(txns.filter(t=>t.kind==="expense"),"dayflow-expenses.csv")}>Expenses CSV</Button>
          <Button variant="secondary" size="sm" onClick={()=>exportCsv(txns.filter(t=>t.date>=monthStart&&t.date<=monthEnd),`dayflow-transactions-${month}.csv`)}>This month CSV</Button>
          <Button variant="secondary" size="sm" onClick={exportBudgetsCsv}>Budgets CSV</Button>
          <Button variant="secondary" size="sm" onClick={exportSavingsCsv}>Savings CSV</Button>
          <Button variant="secondary" size="sm" onClick={()=>{downloadText(JSON.stringify(readMoneyExport(),null,2),"dayflow-money-backup.json","application/json");setToast("Money JSON backup downloaded");}}>JSON backup</Button>
        </div>
        <Field label="Restore JSON backup (replaces current money data — confirmation required)" htmlFor="restore-json"><Input id="restore-json" type="file" accept=".json,application/json" onChange={e=>{void onJsonFile(e.target.files?.[0]);e.target.value="";}} /></Field>
      </CardContent></Card>

      <Card className="border-danger/30"><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-5" aria-hidden/> Privacy & deletion</CardTitle><CardDescription>Money records are stored only in this browser&apos;s localStorage and are never transmitted or logged. localStorage is not encrypted — anyone who can access this browser profile could read it.</CardDescription></CardHeader>
      <CardContent><Button variant="danger" size="sm" onClick={()=>askDelete("ALL money data",()=>{clearAllMoneyData();setToast("All money data deleted");},"All transactions, budgets, savings, recurring records, subscriptions and debts on this device will be removed.")}>Delete all money data</Button></CardContent></Card>
    </div>}

    {txnForm && <TransactionForm initial={txnForm.editing} defaultCurrency={prefs.defaultCurrency} expenseCats={expenseCats} goals={goals} initialKind={txnForm.kind} onClose={()=>setTxnForm(null)} onSave={saveTxn} />}
    {budgetForm!==undefined && <BudgetForm initial={budgetForm} defaultCurrency={prefs.defaultCurrency} expenseCats={expenseCats} onClose={()=>setBudgetForm(undefined)} onSave={b=>{const ex=moneyBudgetsStore.getItems().some(x=>x.id===b.id);if(ex)moneyBudgetsStore.updateItem(b.id,b);else moneyBudgetsStore.addItem(b);setBudgetForm(undefined);setToast("Budget saved");}} />}
    {savingsForm!==undefined && <SavingsGoalForm initial={savingsForm} defaultCurrency={prefs.defaultCurrency} goals={goals} onClose={()=>setSavingsForm(undefined)} onSave={g=>{const ex=moneySavingsGoalsStore.getItems().some(x=>x.id===g.id);if(ex)moneySavingsGoalsStore.updateItem(g.id,g);else moneySavingsGoalsStore.addItem(g);setSavingsForm(undefined);setToast("Savings goal saved");}} />}
    {recurringForm!==undefined && <RecurringForm initial={recurringForm} defaultCurrency={prefs.defaultCurrency} expenseCats={expenseCats} onClose={()=>setRecurringForm(undefined)} onSave={r=>{const ex=moneyRecurringStore.getItems().some(x=>x.id===r.id);if(ex)moneyRecurringStore.updateItem(r.id,r);else moneyRecurringStore.addItem(r);setRecurringForm(undefined);setToast("Recurring record saved (expected only)");}} />}
    {subForm!==undefined && <SubscriptionForm initial={subForm} defaultCurrency={prefs.defaultCurrency} expenseCats={expenseCats} onClose={()=>setSubForm(undefined)} onSave={s=>{const ex=moneySubscriptionsStore.getItems().some(x=>x.id===s.id);if(ex)moneySubscriptionsStore.updateItem(s.id,s);else moneySubscriptionsStore.addItem(s);setSubForm(undefined);setToast("Subscription saved");}} />}
    {debtForm!==undefined && <DebtForm initial={debtForm} defaultCurrency={prefs.defaultCurrency} onClose={()=>setDebtForm(undefined)} onSave={d=>{const ex=moneyDebtsStore.getItems().some(x=>x.id===d.id);if(ex)moneyDebtsStore.updateItem(d.id,d);else moneyDebtsStore.addItem(d);setDebtForm(undefined);setToast("Debt saved");}} />}

    {detailTxn && <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Transaction details">
      <button type="button" aria-label="Close details" onClick={()=>setDetailTxn(null)} className="absolute inset-0 cursor-default bg-foreground/45 backdrop-blur-[2px]"/>
      <div className="relative w-full max-w-lg rounded-t-xl sm:rounded-xl border border-border bg-surface shadow-lifted p-5 sm:p-6 flex flex-col gap-3">
        <div className="flex items-center gap-2"><h2 className="font-display text-xl font-semibold flex-1">{detailTxn.title}</h2><KindBadge kind={detailTxn.kind}/></div>
        <dl className="text-sm grid grid-cols-2 gap-2">
          <div><dt className="text-foreground-muted">Amount</dt><dd className="font-medium">{formatMoney(detailTxn.amountMinor,detailTxn.currency)}</dd></div>
          <div><dt className="text-foreground-muted">Date</dt><dd>{formatDateKeyLong(detailTxn.date)}</dd></div>
          <div><dt className="text-foreground-muted">Category</dt><dd>{categoryLabelForKind(expenseCats,detailTxn.kind,detailTxn.category)}</dd></div>
          <div><dt className="text-foreground-muted">Payment method</dt><dd>{detailTxn.paymentMethod||"—"}</dd></div>
          {detailTxn.merchant?<div><dt className="text-foreground-muted">Merchant/recipient</dt><dd>{detailTxn.merchant}</dd></div>:null}
          {detailTxn.source?<div><dt className="text-foreground-muted">Source</dt><dd>{detailTxn.source}</dd></div>:null}
          {detailTxn.description?<div><dt className="text-foreground-muted">Description</dt><dd>{detailTxn.description}</dd></div>:null}
          {detailTxn.notes?<div><dt className="text-foreground-muted">Notes</dt><dd>{detailTxn.notes}</dd></div>:null}
          {detailTxn.tags.length?<div><dt className="text-foreground-muted">Tags</dt><dd>{detailTxn.tags.join(", ")}</dd></div>:null}
          {detailTxn.recurringId?<div><dt className="text-foreground-muted">Recurring occurrence</dt><dd>{detailTxn.occurrenceDate}</dd></div>:null}
        </dl>
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={()=>setDetailTxn(null)}>Close</Button><Button variant="primary" onClick={()=>{setTxnForm({editing:detailTxn,kind:detailTxn.kind});}}>Edit</Button></div>
      </div></div>}

    <ConfirmDialog open={confirmFn!==null} onClose={()=>setConfirmFn(null)} onConfirm={()=>{confirmFn?.();setConfirmFn(null);}} title={`Confirm: delete / ${confirmLabel}?`} description={confirmDesc} confirmLabel="Confirm" />
    <SuccessToast message={toast} onClose={()=>setToast(null)} />
  </div>;
}
