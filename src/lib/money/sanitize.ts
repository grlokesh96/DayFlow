import { isValidDateKey } from "../task-utils";
import type { DebtRecord, DebtRepayment, MoneyBudget, MoneyCategoryDefinition, MoneyPreferences, MoneyReminderConfig, MoneyReminderKind, MoneyTransaction, RecurringTransaction, SavingsContribution, SavingsGoal, Subscription } from "../../types/money";
import { DEFAULT_MONEY_PREFERENCES, SUPPORTED_CURRENCIES } from "./config";
function obj(v:unknown):Record<string,unknown>|null{return typeof v==="object"&&v!==null?v as Record<string,unknown>:null;}
function str(v:unknown,max=2000){return typeof v==="string"?v.slice(0,max):"";}
function minor(v:unknown):number|null{return typeof v==="number"&&Number.isSafeInteger(v)&&v>0?v:null;}
function minorOrZero(v:unknown):number{return typeof v==="number"&&Number.isSafeInteger(v)&&v>=0?v:0;}
function link(v:unknown):string|null{return typeof v==="string"&&v.trim()?v.slice(0,128):null;}
function currency(v:unknown,fallback="INR"):string{const c=str(v,8).toUpperCase();return c&&/^[A-Z]{3}$/.test(c)?c:fallback;}
function base(v:Record<string,unknown>,seen:Set<string>):string|null{const id=typeof v.id==="string"?v.id:"";if(!id||seen.has(id))return null;seen.add(id);return id;}
const KINDS=["income","expense","refund","transfer"];
const FREQS=["daily","weekly","monthly","quarterly","yearly","custom"];
export function sanitizeTransactions(raw:unknown):MoneyTransaction[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:MoneyTransaction[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const date=str(v.date,10);const title=str(v.title,200).trim();const amt=minor(v.amountMinor);
    if(!id||!title||!isValidDateKey(date)||amt===null)continue;
    out.push({id,kind:KINDS.includes(v.kind as string)?v.kind as MoneyTransaction["kind"]:"expense",title,amountMinor:amt,currency:currency(v.currency),category:str(v.category,64)||"other-expense",date,paymentMethod:str(v.paymentMethod,60),source:str(v.source,160),merchant:str(v.merchant,160),description:str(v.description,1000),notes:str(v.notes,2000),tags:Array.isArray(v.tags)?v.tags.filter((t):t is string=>typeof t==="string").map(t=>t.slice(0,40)).slice(0,20):[],recurringId:link(v.recurringId),occurrenceDate:typeof v.occurrenceDate==="string"&&isValidDateKey(v.occurrenceDate)?v.occurrenceDate:null,savingsGoalId:link(v.savingsGoalId),goalId:link(v.goalId),debtId:link(v.debtId),familyMemberId:link(v.familyMemberId),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
export function sanitizeBudgets(raw:unknown):MoneyBudget[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:MoneyBudget[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const amt=minor(v.amountMinor);const start=str(v.startDate,10);const end=str(v.endDate,10);const name=str(v.name,160).trim();
    if(!id||!name||amt===null||!isValidDateKey(start)||!isValidDateKey(end)||end<start)continue;
    out.push({id,name,category:str(v.category,64)||"overall",amountMinor:amt,currency:currency(v.currency),startDate:start,endDate:end,period:v.period==="custom"?"custom":"monthly",status:v.status==="paused"?"paused":"active",notes:str(v.notes,1000),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
const SAV_STATUSES=["active","paused","completed","archived"];
export function sanitizeSavingsGoals(raw:unknown):SavingsGoal[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:SavingsGoal[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const name=str(v.name,160).trim();const amt=minor(v.amountMinor??v.targetMinor);
    if(!id||!name||amt===null)continue;
    const start=typeof v.startDate==="string"&&isValidDateKey(v.startDate)?v.startDate:"";
    out.push({id,name,description:str(v.description,1000),targetMinor:amt,currency:currency(v.currency),startDate:start,targetDate:typeof v.targetDate==="string"&&isValidDateKey(v.targetDate)?v.targetDate:null,category:str(v.category,64)||"personal-savings",status:SAV_STATUSES.includes(v.status as string)?v.status as SavingsGoal["status"]:"active",goalId:link(v.goalId),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
export function sanitizeSavingsContributions(raw:unknown):SavingsContribution[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:SavingsContribution[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const gid=str(v.savingsGoalId,128);const amt=minor(v.amountMinor);const date=str(v.date,10);
    if(!id||!gid||amt===null||!isValidDateKey(date))continue;
    out.push({id,savingsGoalId:gid,kind:v.kind==="withdrawal"?"withdrawal":"contribution",amountMinor:amt,currency:currency(v.currency),date,note:str(v.note,1000),transactionId:link(v.transactionId),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
export function sanitizeRecurring(raw:unknown):RecurringTransaction[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:RecurringTransaction[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const title=str(v.title,200).trim();const amt=minor(v.amountMinor);const start=str(v.startDate,10);
    if(!id||!title||amt===null||!isValidDateKey(start))continue;
    out.push({id,kind:KINDS.includes(v.kind as string)?v.kind as RecurringTransaction["kind"]:"expense",title,amountMinor:amt,currency:currency(v.currency),category:str(v.category,64)||"other-expense",frequency:FREQS.includes(v.frequency as string)?v.frequency as RecurringTransaction["frequency"]:"monthly",intervalCount:typeof v.intervalCount==="number"&&v.intervalCount>=1&&v.intervalCount<=100?Math.round(v.intervalCount):1,startDate:start,endDate:typeof v.endDate==="string"&&isValidDateKey(v.endDate)?v.endDate:null,status:v.status==="paused"||v.status==="cancelled"?v.status:"active",paymentMethod:str(v.paymentMethod,60),source:str(v.source,160),merchant:str(v.merchant,160),notes:str(v.notes,1000),savingsGoalId:link(v.savingsGoalId),goalId:link(v.goalId),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
export function sanitizeSubscriptions(raw:unknown):Subscription[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:Subscription[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const name=str(v.name,200).trim();const amt=minor(v.amountMinor);const next=str(v.nextBillingDate,10);
    if(!id||!name||amt===null||!isValidDateKey(next))continue;
    out.push({id,name,provider:str(v.provider,160),amountMinor:amt,currency:currency(v.currency),frequency:FREQS.includes(v.frequency as string)?v.frequency as Subscription["frequency"]:"monthly",nextBillingDate:next,paymentMethod:str(v.paymentMethod,60),category:str(v.category,64)||"other-expense",status:v.status==="paused"||v.status==="cancelled"?v.status:"active",notes:str(v.notes,1000),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
const DEBT_TYPES=["personal","education","home","vehicle","other"];
export function sanitizeDebts(raw:unknown):DebtRecord[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:DebtRecord[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const name=str(v.name,200).trim();const orig=minorOrZero(v.originalMinor);const start=str(v.startDate,10);
    if(!id||!name||!isValidDateKey(start))continue;
    out.push({id,name,type:DEBT_TYPES.includes(v.type as string)?v.type as DebtRecord["type"]:"other",originalMinor:orig,outstandingMinor:minorOrZero(v.outstandingMinor),currency:currency(v.currency),interestRatePercent:typeof v.interestRatePercent==="number"&&v.interestRatePercent>=0&&v.interestRatePercent<=100?v.interestRatePercent:null,monthlyPaymentMinor:minor(v.monthlyPaymentMinor),startDate:start,expectedCompletionDate:typeof v.expectedCompletionDate==="string"&&isValidDateKey(v.expectedCompletionDate)?v.expectedCompletionDate:null,lender:str(v.lender,160),notes:str(v.notes,1000),createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
export function sanitizeDebtRepayments(raw:unknown):DebtRepayment[]{
  if(!Array.isArray(raw))return[];const seen=new Set<string>();const out:DebtRepayment[]=[];
  for(const e of raw){const v=obj(e);if(!v)continue;const id=base(v,seen);const did=str(v.debtId,128);const amt=minor(v.amountMinor);const date=str(v.date,10);
    if(!id||!did||amt===null||!isValidDateKey(date))continue;
    out.push({id,debtId:did,amountMinor:amt,currency:currency(v.currency),date,note:str(v.note,1000),outstandingAfterMinor:typeof v.outstandingAfterMinor==="number"&&v.outstandingAfterMinor>=0?v.outstandingAfterMinor:null,createdAt:str(v.createdAt,64),updatedAt:str(v.updatedAt,64)});}
  return out;
}
const REM_KINDS:MoneyReminderKind[]=["bill","subscription","income","loan","savings","budget"];
export function sanitizeMoneyPreferences(raw:unknown):MoneyPreferences{
  const v=obj(raw);const d=DEFAULT_MONEY_PREFERENCES;
  if(!v)return{...d,reminders:d.reminders.map(r=>({...r})),customExpenseCategories:[]};
  const seen=new Set<string>();const reminders:MoneyReminderConfig[]=[];
  if(Array.isArray(v.reminders))for(const e of v.reminders){const r=obj(e);if(!r)continue;const id=str(r.id,128);if(!id||seen.has(id))continue;seen.add(id);
    reminders.push({id,kind:REM_KINDS.includes(r.kind as MoneyReminderKind)?r.kind as MoneyReminderKind:"bill",label:str(r.label,120)||"Money reminder",time:/^([01]\d|2[0-3]):[0-5]\d$/.test(str(r.time,5))?str(r.time,5):"09:00",enabled:r.enabled!==false,leadDays:typeof r.leadDays==="number"?Math.min(30,Math.max(0,Math.round(r.leadDays))):3});}
  const cats:MoneyCategoryDefinition[]=[];const cseen=new Set<string>();
  if(Array.isArray(v.customExpenseCategories))for(const e of v.customExpenseCategories){const c=obj(e);if(!c)continue;const id=str(c.id,64).trim();const label=str(c.label,80).trim();if(!id||!label||cseen.has(id))continue;cseen.add(id);cats.push({id,label,custom:true});}
  const cur=str(v.defaultCurrency,8).toUpperCase();
  return{defaultCurrency:/^[A-Z]{3}$/.test(cur)?cur:d.defaultCurrency,customExpenseCategories:cats,reminderLeadDays:typeof v.reminderLeadDays==="number"?Math.min(30,Math.max(0,Math.round(v.reminderLeadDays))):d.reminderLeadDays,reminders:reminders.length?reminders:d.reminders.map(r=>({...r}))};
}
export { SUPPORTED_CURRENCIES };
