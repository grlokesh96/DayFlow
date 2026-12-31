import { addDaysToKey, parseDateKey, formatDateKey } from "../task-utils";
import type { BudgetStatus, CurrencyTotals, DebtRecord, MoneyBudget, MoneyTransaction, RecurringTransaction, SavingsContribution, SavingsGoal, Subscription } from "../../types/money";
import { DEFAULT_EXPENSE_CATEGORIES } from "./config";
import type { MoneyCategoryDefinition } from "../../types/money";

export function monthRange(month:string):{start:string;end:string}{
  const [y,m]=month.split("-").map(Number);
  const start=`${y}-${String(m).padStart(2,"0")}-01`;
  const next=new Date(y??2000,(m??1),1,12); // first of next month
  const endDate=new Date(next.getFullYear(),next.getMonth(),0,12);
  return {start,end:formatDateKey(endDate)};
}
export function addMonthsKey(month:string,delta:number):string{
  const [y,m]=month.split("-").map(Number); const d=new Date(y??2000,(m??1)-1+delta,1,12);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
}
export function totalsForRange(txns:MoneyTransaction[],start:string,end:string):CurrencyTotals[]{
  const map=new Map<string,CurrencyTotals>();
  for(const t of txns){ if(t.date<start||t.date>end)continue;
    const cur=map.get(t.currency)??{currency:t.currency,incomeMinor:0,expenseMinor:0,refundMinor:0,netMinor:0};
    if(t.kind==="income")cur.incomeMinor+=t.amountMinor;
    else if(t.kind==="expense")cur.expenseMinor+=t.amountMinor;
    else if(t.kind==="refund")cur.refundMinor+=t.amountMinor;
    // transfers excluded from income/expense totals
    map.set(t.currency,cur);
  }
  for(const c of map.values())c.netMinor=c.incomeMinor+c.refundMinor-c.expenseMinor; // refund reduces expense burden (documented)
  return [...map.values()].sort((a,b)=>a.currency.localeCompare(b.currency));
}
export function totalForCurrency(totals:CurrencyTotals[],currency:string):CurrencyTotals{
  return totals.find(t=>t.currency===currency)??{currency,incomeMinor:0,expenseMinor:0,refundMinor:0,netMinor:0};
}
/** Balance = income + refunds - expenses (transfers excluded), all-time or up to `asOf`. Per currency. */
export function balanceFor(txns:MoneyTransaction[],currency:string,asOf?:string):number{
  let bal=0;
  for(const t of txns){ if(t.currency!==currency)continue; if(asOf&&t.date>asOf)continue;
    if(t.kind==="income"||t.kind==="refund")bal+=t.amountMinor; else if(t.kind==="expense")bal-=t.amountMinor; }
  return bal;
}
export function spendingByCategory(txns:MoneyTransaction[],start:string,end:string,currency:string,cats:MoneyCategoryDefinition[]){
  const map=new Map<string,number>();
  for(const t of txns){ if(t.currency!==currency||t.date<start||t.date>end)continue;
    if(t.kind==="expense")map.set(t.category,(map.get(t.category)??0)+t.amountMinor);
    else if(t.kind==="refund")map.set(t.category,(map.get(t.category)??0)-t.amountMinor); }
  const all=[...DEFAULT_EXPENSE_CATEGORIES,...cats];
  return [...map.entries()].map(([id,minor])=>({category:id,label:all.find(c=>c.id===id)?.label??id,minor})).filter(x=>x.minor!==0).sort((a,b)=>b.minor-a.minor);
}
export function budgetStatus(budget:MoneyBudget,txns:MoneyTransaction[]):BudgetStatus{
  let spent=0;
  for(const t of txns){ if(t.currency!==budget.currency||t.date<budget.startDate||t.date>budget.endDate)continue;
    if(budget.category!=="overall"&&t.category!==budget.category)continue;
    if(t.kind==="expense")spent+=t.amountMinor; else if(t.kind==="refund")spent-=t.amountMinor; }
  const pct=budget.amountMinor>0?Math.round(Math.min(999,spent/budget.amountMinor*100)):0;
  const status:BudgetStatus["status"]=budget.status==="paused"?"paused":spent>budget.amountMinor?"exceeded":pct>=80?"approaching":"within";
  return {budget,spentMinor:spent,remainingMinor:budget.amountMinor-spent,utilizationPercent:pct,status};
}
export function savingsCurrent(goal:SavingsGoal,contribs:SavingsContribution[]):number{
  let bal=0; for(const c of contribs){ if(c.savingsGoalId!==goal.id||c.currency!==goal.currency)continue; bal+=c.kind==="contribution"?c.amountMinor:-c.amountMinor; }
  return Math.max(0,bal);
}
export function savingsProgress(goal:SavingsGoal,contribs:SavingsContribution[]){
  const current=savingsCurrent(goal,contribs);
  return {currentMinor:current,remainingMinor:Math.max(0,goal.targetMinor-current),percent:goal.targetMinor>0?Math.min(100,Math.round(current/goal.targetMinor*100)):0};
}
export function addInterval(dateKey:string,frequency:RecurringTransaction["frequency"],intervalCount:number):string{
  const n=Math.max(1,intervalCount);
  if(frequency==="daily")return addDaysToKey(dateKey,n);
  if(frequency==="weekly")return addDaysToKey(dateKey,7*n);
  const d=parseDateKey(dateKey);
  if(frequency==="monthly")d.setMonth(d.getMonth()+n);
  else if(frequency==="quarterly")d.setMonth(d.getMonth()+3*n);
  else if(frequency==="yearly")d.setFullYear(d.getFullYear()+n);
  else d.setMonth(d.getMonth()+n); // custom defaults to months unless daily/weekly set by user via interval on monthly step
  return formatDateKey(d);
}
/** Expected occurrences in [from,to]; does NOT create transactions. */
export function occurrencesInRange(rec:RecurringTransaction,from:string,to:string,limit=24):string[]{
  if(rec.status==="cancelled")return[];
  const out:string[]=[];let cur=rec.startDate;let guard=0;
  while(cur<=to&&guard++<500){
    if(cur>=from&&(!rec.endDate||cur<=rec.endDate))out.push(cur);
    if(out.length>=limit)break;
    const next=addInterval(cur,rec.frequency,rec.intervalCount);
    if(next<=cur)break; cur=next;
  }
  return out;
}
export function nextOccurrence(rec:RecurringTransaction,from:string):string|null{
  return occurrencesInRange(rec,from,addDaysToKey(from,366*3),1)[0]??null;
}
export function monthlyNormalizedMinor(amountMinor:number,frequency:RecurringTransaction["frequency"],intervalCount=1):number{
  const n=Math.max(1,intervalCount);
  switch(frequency){
    case "daily": return Math.round(amountMinor*30/n);
    case "weekly": return Math.round(amountMinor*52/(12*n));
    case "monthly": return Math.round(amountMinor/n);
    case "quarterly": return Math.round(amountMinor/(3*n));
    case "yearly": return Math.round(amountMinor/(12*n));
    case "custom": return Math.round(amountMinor/n);
  }
}
export function subscriptionMonthlyMinor(s:Subscription):number{return monthlyNormalizedMinor(s.amountMinor,s.frequency);}
export function monthlySeries(txns:MoneyTransaction[],currency:string,monthsBack=12,anchorMonth?:string){
  const anchor=anchorMonth??formatDateKey(new Date());
  const months:string[]=[];for(let i=monthsBack-1;i>=0;i--)months.push(addMonthsKey(anchor.slice(0,7),-i));
  return months.map(month=>{const r=monthRange(month);const t=totalForCurrency(totalsForRange(txns,r.start,r.end),currency);return{month,incomeMinor:t.incomeMinor,expenseMinor:t.expenseMinor,netMinor:t.netMinor};});
}
export function outstandingDebtByCurrency(debts:DebtRecord[]){
  const map=new Map<string,number>();for(const d of debts)map.set(d.currency,(map.get(d.currency)??0)+d.outstandingMinor);
  return [...map.entries()].map(([currency,minor])=>({currency,minor}));
}
