"use client";
import { useState, type ReactNode } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { INCOME_CATEGORIES, INCOME_CATEGORY_LABELS, PAYMENT_METHODS, RECURRENCE_LABELS, SUPPORTED_CURRENCIES, minorToInputValue, newMoneyId, parseAmountToMinor } from "@/lib/money/config";
import type { DebtRecord, DebtType, MoneyBudget, MoneyCategoryDefinition, MoneyTransaction, RecurringTransaction, SavingsGoal, Subscription, TransactionKind } from "@/types/money";
import type { Goal } from "@/types/goals";

function Shell({title,desc,onClose,onSave,saveLabel="Save",children}:{title:string;desc?:string;onClose:()=>void;onSave:()=>void;saveLabel?:string;children:ReactNode}){
  return <Modal open onClose={onClose} title={title} description={desc} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={onSave}>{saveLabel}</Button></>}><div className="flex flex-col gap-4 pb-4">{children}</div></Modal>;
}
function Grid({children}:{children:ReactNode}){return <div className="grid grid-cols-2 gap-3">{children}</div>;}
const todayKey=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;};

export function categoriesForKind(cats:MoneyCategoryDefinition[],kind:string){
  if(kind==="income")return INCOME_CATEGORIES.map(id=>({id,label:INCOME_CATEGORY_LABELS[id]??id}));
  if(kind==="refund")return[{id:"refund",label:"Refund"}];
  if(kind==="transfer")return[{id:"transfer",label:"Transfer between own accounts"}];
  return cats;
}

export function TransactionForm({initial,defaultCurrency,expenseCats,goals,initialKind="expense",onClose,onSave}:{initial:MoneyTransaction|null;defaultCurrency:string;expenseCats:MoneyCategoryDefinition[];goals:Goal[];initialKind?:TransactionKind;onClose:()=>void;onSave:(t:MoneyTransaction)=>void}){
  const [kind,setKind]=useState<TransactionKind>(initial?.kind??initialKind);
  const [title,setTitle]=useState(initial?.title??"");
  const [amount,setAmount]=useState(initial?minorToInputValue(initial.amountMinor):"");
  const [currency,setCurrency]=useState(initial?.currency??defaultCurrency);
  const [category,setCategory]=useState(initial?.category??"other-expense");
  const [date,setDate]=useState(initial?.date??todayKey());
  const [paymentMethod,setPaymentMethod]=useState(initial?.paymentMethod||PAYMENT_METHODS[0]);
  const [source,setSource]=useState(initial?.source??""); const [merchant,setMerchant]=useState(initial?.merchant??"");
  const [description,setDescription]=useState(initial?.description??""); const [notes,setNotes]=useState(initial?.notes??"");
  const [tags,setTags]=useState(initial?initial.tags.join(", "):""); const [goalId,setGoalId]=useState(initial?.goalId??"");
  const [error,setError]=useState("");
  const cats=categoriesForKind(expenseCats,kind);
  const changeKind=(k:TransactionKind)=>{setKind(k); setCategory(k==="income"?"other-income":k==="refund"?"refund":k==="transfer"?"transfer":"other-expense");};
  const save=()=>{
    const minor=parseAmountToMinor(amount);
    if(!title.trim()){setError("Enter a title.");return;}
    if(minor===null){setError("Enter an amount with up to 2 decimal places, greater than zero.");return;}
    if(!date){setError("Enter a date.");return;}
    const stamp=new Date().toISOString();
    onSave({id:initial?.id??newMoneyId("txn"),kind,title:title.trim(),amountMinor:minor,currency,category,date,paymentMethod:kind==="transfer"?"":paymentMethod,source:kind==="income"?source:"",merchant:(kind==="expense"||kind==="refund")?merchant:"",description,notes,tags:tags.split(",").map(t=>t.trim()).filter(Boolean).slice(0,20),recurringId:initial?.recurringId??null,occurrenceDate:initial?.occurrenceDate??null,savingsGoalId:initial?.savingsGoalId??null,goalId:goalId||null,debtId:initial?.debtId??null,familyMemberId:initial?.familyMemberId??null,createdAt:initial?.createdAt??stamp,updatedAt:stamp});
  };
  return <Shell title={initial?"Edit transaction":kind==="income"?"Add income":kind==="expense"?"Add expense":kind==="refund"?"Add refund":"Add transfer"} desc="Amounts are stored in exact minor units (e.g. paise/cents). Transfers never count as income or expenses." onClose={onClose} onSave={save} saveLabel={initial?"Save changes":"Add transaction"}>
    <Field label="Type" htmlFor="tf-kind"><Select id="tf-kind" value={kind} onChange={e=>changeKind(e.target.value as TransactionKind)}><option value="expense">Expense</option><option value="income">Income</option><option value="refund">Refund</option><option value="transfer">Transfer (between own accounts)</option></Select></Field>
    <Field label="Title" htmlFor="tf-title"><Input id="tf-title" value={title} onChange={e=>setTitle(e.target.value)} placeholder={kind==="income"?"Salary — January":kind==="expense"?"Groceries":"Title"} /></Field>
    <Grid><Field label="Amount" htmlFor="tf-amt"><Input id="tf-amt" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0.00" /></Field>
    <Field label="Currency" htmlFor="tf-cur"><Select id="tf-cur" value={currency} onChange={e=>setCurrency(e.target.value)}>{[...new Set([defaultCurrency,...SUPPORTED_CURRENCIES])].map(c=><option key={c} value={c}>{c}</option>)}</Select></Field></Grid>
    <Grid><Field label="Category" htmlFor="tf-cat"><Select id="tf-cat" value={category} onChange={e=>setCategory(e.target.value)}>{cats.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
    <Field label="Date" htmlFor="tf-date"><Input id="tf-date" type="date" value={date} onChange={e=>setDate(e.target.value)} /></Field></Grid>
    {kind!=="transfer"?<Field label="Payment method" htmlFor="tf-pay"><Select id="tf-pay" value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}>{PAYMENT_METHODS.map(m=><option key={m}>{m}</option>)}</Select></Field>:null}
    {kind==="income"?<Field label="Income source" htmlFor="tf-src"><Input id="tf-src" value={source} onChange={e=>setSource(e.target.value)} placeholder="Employer / client / bank" /></Field>:null}
    {kind==="expense"||kind==="refund"?<Field label="Merchant / recipient" htmlFor="tf-mer"><Input id="tf-mer" value={merchant} onChange={e=>setMerchant(e.target.value)} /></Field>:null}
    <Field label="Description" htmlFor="tf-desc"><Input id="tf-desc" value={description} onChange={e=>setDescription(e.target.value)} /></Field>
    <Field label="Notes" htmlFor="tf-notes"><Input id="tf-notes" value={notes} onChange={e=>setNotes(e.target.value)} /></Field>
    <Field label="Tags (comma separated, optional)" htmlFor="tf-tags"><Input id="tf-tags" value={tags} onChange={e=>setTags(e.target.value)} placeholder="e.g. household, weekly" /></Field>
    <Field label="Linked Goal (existing, optional)" htmlFor="tf-goal"><Select id="tf-goal" value={goalId} onChange={e=>setGoalId(e.target.value)}><option value="">None</option>{goals.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</Select></Field>
    {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
  </Shell>;
}

export function BudgetForm({initial,defaultCurrency,expenseCats,onClose,onSave}:{initial:MoneyBudget|null;defaultCurrency:string;expenseCats:MoneyCategoryDefinition[];onClose:()=>void;onSave:(b:MoneyBudget)=>void}){
  const [name,setName]=useState(initial?.name??""); const [category,setCategory]=useState(initial?.category??"overall");
  const [amount,setAmount]=useState(initial?minorToInputValue(initial.amountMinor):""); const [currency,setCurrency]=useState(initial?.currency??defaultCurrency);
  const [startDate,setStartDate]=useState(initial?.startDate??`${todayKey().slice(0,7)}-01`);
  const [period,setPeriod]=useState(initial?.period??"monthly");
  const [endDate,setEndDate]=useState(initial?.endDate??todayKey()); const [notes,setNotes]=useState(initial?.notes??""); const [error,setError]=useState("");
  const save=()=>{const minor=parseAmountToMinor(amount); if(!name.trim()||minor===null||!startDate||!endDate){setError("Enter a name, a valid amount, and start/end dates.");return;}
    let end=endDate;
    if(period==="monthly"){const [y,m]=startDate.split("-").map(Number); end=startDate.slice(0,7)+"-"+String(new Date(y??2000,(m??1),0).getDate()).padStart(2,"0");}
    if(end<startDate){setError("End date must be on or after start date.");return;}
    const s=new Date().toISOString();
    onSave({id:initial?.id??newMoneyId("budget"),name:name.trim(),category,amountMinor:minor,currency,startDate,endDate:end,period,status:initial?.status??"active",notes,createdAt:initial?.createdAt??s,updatedAt:s});};
  return <Shell title={initial?"Edit budget":"Create budget"} desc="Monthly budgets end on the last day of the start month. Creating a budget never creates a transaction." onClose={onClose} onSave={save} saveLabel={initial?"Save changes":"Create budget"}>
    <Field label="Budget name" htmlFor="bf-name"><Input id="bf-name" value={name} onChange={e=>setName(e.target.value)} placeholder="Monthly food budget" /></Field>
    <Field label="Category" htmlFor="bf-cat"><Select id="bf-cat" value={category} onChange={e=>setCategory(e.target.value)}><option value="overall">Overall spending</option>{expenseCats.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
    <Grid><Field label="Amount" htmlFor="bf-amt"><Input id="bf-amt" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} /></Field>
    <Field label="Currency" htmlFor="bf-cur"><Select id="bf-cur" value={currency} onChange={e=>setCurrency(e.target.value)}>{[...new Set([defaultCurrency,...SUPPORTED_CURRENCIES])].map(c=><option key={c} value={c}>{c}</option>)}</Select></Field></Grid>
    <Field label="Period" htmlFor="bf-per"><Select id="bf-per" value={period} onChange={e=>setPeriod(e.target.value as MoneyBudget["period"])}><option value="monthly">Monthly</option><option value="custom">Custom date range</option></Select></Field>
    <Grid><Field label="Start date" htmlFor="bf-start"><Input id="bf-start" type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} /></Field>
    {period==="custom"?<Field label="End date" htmlFor="bf-end"><Input id="bf-end" type="date" value={endDate} onChange={e=>setEndDate(e.target.value)} /></Field>:null}</Grid>
    <Field label="Notes" htmlFor="bf-notes"><Input id="bf-notes" value={notes} onChange={e=>setNotes(e.target.value)} /></Field>
    {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
  </Shell>;
}

export function SavingsGoalForm({initial,defaultCurrency,goals,onClose,onSave}:{initial:SavingsGoal|null;defaultCurrency:string;goals:Goal[];onClose:()=>void;onSave:(g:SavingsGoal)=>void}){
  const [name,setName]=useState(initial?.name??""); const [description,setDescription]=useState(initial?.description??"");
  const [amount,setAmount]=useState(initial?minorToInputValue(initial.targetMinor):""); const [currency,setCurrency]=useState(initial?.currency??defaultCurrency);
  const [startDate,setStartDate]=useState(initial?.startDate||todayKey()); const [targetDate,setTargetDate]=useState(initial?.targetDate??"");
  const [category,setCategory]=useState(initial?.category??"emergency-fund"); const [goalId,setGoalId]=useState(initial?.goalId??""); const [error,setError]=useState("");
  const save=()=>{const minor=parseAmountToMinor(amount); if(!name.trim()||minor===null){setError("Enter a name and a valid target amount.");return;} const s=new Date().toISOString();
    onSave({id:initial?.id??newMoneyId("saving-goal"),name:name.trim(),description,targetMinor:minor,currency,startDate,targetDate:targetDate||null,category,status:initial?.status??"active",goalId:goalId||null,createdAt:initial?.createdAt??s,updatedAt:s});};
  return <Shell title={initial?"Edit savings goal":"Create savings goal"} desc="Progress comes from your recorded contributions/withdrawals — they are transfers, not income." onClose={onClose} onSave={save} saveLabel={initial?"Save changes":"Create goal"}>
    <Field label="Goal name" htmlFor="sg-name"><Input id="sg-name" value={name} onChange={e=>setName(e.target.value)} placeholder="Emergency fund" /></Field>
    <Field label="Description" htmlFor="sg-desc"><Input id="sg-desc" value={description} onChange={e=>setDescription(e.target.value)} /></Field>
    <Grid><Field label="Target amount" htmlFor="sg-amt"><Input id="sg-amt" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} /></Field>
    <Field label="Currency" htmlFor="sg-cur"><Select id="sg-cur" value={currency} onChange={e=>setCurrency(e.target.value)}>{[...new Set([defaultCurrency,...SUPPORTED_CURRENCIES])].map(c=><option key={c} value={c}>{c}</option>)}</Select></Field></Grid>
    <Grid><Field label="Start date" htmlFor="sg-start"><Input id="sg-start" type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} /></Field>
    <Field label="Target date (optional)" htmlFor="sg-target"><Input id="sg-target" type="date" value={targetDate} onChange={e=>setTargetDate(e.target.value)} /></Field></Grid>
    <Field label="Category" htmlFor="sg-cat"><Select id="sg-cat" value={category} onChange={e=>setCategory(e.target.value)}><option value="emergency-fund">Emergency fund</option><option value="laptop">New laptop</option><option value="travel">Travel</option><option value="education">Education</option><option value="home">Home purchase</option><option value="personal-savings">Personal savings</option><option value="other">Other</option></Select></Field>
    <Field label="Linked Goal (existing, optional)" htmlFor="sg-goal"><Select id="sg-goal" value={goalId} onChange={e=>setGoalId(e.target.value)}><option value="">None</option>{goals.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</Select></Field>
    {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
  </Shell>;
}

export function RecurringForm({initial,defaultCurrency,expenseCats,onClose,onSave}:{initial:RecurringTransaction|null;defaultCurrency:string;expenseCats:MoneyCategoryDefinition[];onClose:()=>void;onSave:(r:RecurringTransaction)=>void}){
  const [kind,setKind]=useState<TransactionKind>(initial?.kind??"expense"); const [title,setTitle]=useState(initial?.title??"");
  const [amount,setAmount]=useState(initial?minorToInputValue(initial.amountMinor):""); const [currency,setCurrency]=useState(initial?.currency??defaultCurrency);
  const [category,setCategory]=useState(initial?.category??"other-expense");
  const [frequency,setFrequency]=useState(initial?.frequency??"monthly"); const [intervalCount,setIntervalCount]=useState(String(initial?.intervalCount??1));
  const [startDate,setStartDate]=useState(initial?.startDate??todayKey()); const [endDate,setEndDate]=useState(initial?.endDate??"");
  const [paymentMethod,setPaymentMethod]=useState(initial?.paymentMethod||PAYMENT_METHODS[0]); const [notes,setNotes]=useState(initial?.notes??""); const [error,setError]=useState("");
  const cats=categoriesForKind(expenseCats,kind);
  const save=()=>{const minor=parseAmountToMinor(amount); if(!title.trim()||minor===null||!startDate){setError("Enter a title, valid amount and start date.");return;} const s=new Date().toISOString();
    onSave({id:initial?.id??newMoneyId("recurring"),kind,title:title.trim(),amountMinor:minor,currency,category,frequency:frequency as RecurringTransaction["frequency"],intervalCount:Math.max(1,Math.round(Number(intervalCount)||1)),startDate,endDate:endDate||null,status:initial?.status??"active",paymentMethod,source:initial?.source??"",merchant:initial?.merchant??"",notes,savingsGoalId:initial?.savingsGoalId??null,goalId:initial?.goalId??null,createdAt:initial?.createdAt??s,updatedAt:s});};
  return <Shell title={initial?"Edit recurring":"Add recurring"} desc="Expected only — nothing is recorded as paid until you mark an occurrence paid." onClose={onClose} onSave={save} saveLabel={initial?"Save changes":"Add recurring"}>
    <Field label="Type" htmlFor="rf-kind"><Select id="rf-kind" value={kind} onChange={e=>{setKind(e.target.value as TransactionKind);setCategory(e.target.value==="income"?"other-income":"other-expense");}}><option value="expense">Expense (e.g. rent)</option><option value="income">Income (e.g. salary)</option></Select></Field>
    <Field label="Title" htmlFor="rf-title"><Input id="rf-title" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Monthly salary / Rent" /></Field>
    <Grid><Field label="Amount" htmlFor="rf-amt"><Input id="rf-amt" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} /></Field>
    <Field label="Currency" htmlFor="rf-cur"><Select id="rf-cur" value={currency} onChange={e=>setCurrency(e.target.value)}>{[...new Set([defaultCurrency,...SUPPORTED_CURRENCIES])].map(c=><option key={c} value={c}>{c}</option>)}</Select></Field></Grid>
    <Field label="Category" htmlFor="rf-cat"><Select id="rf-cat" value={category} onChange={e=>setCategory(e.target.value)}>{cats.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
    <Grid><Field label="Frequency" htmlFor="rf-freq"><Select id="rf-freq" value={frequency} onChange={e=>setFrequency(e.target.value as RecurringTransaction["frequency"])}>{Object.entries(RECURRENCE_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</Select></Field>
    <Field label="Every N (custom interval)" htmlFor="rf-n"><Input id="rf-n" type="number" min={1} value={intervalCount} onChange={e=>setIntervalCount(e.target.value)} /></Field></Grid>
    <Grid><Field label="Start date" htmlFor="rf-start"><Input id="rf-start" type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} /></Field>
    <Field label="End date (optional)" htmlFor="rf-end"><Input id="rf-end" type="date" value={endDate} onChange={e=>setEndDate(e.target.value)} /></Field></Grid>
    <Field label="Payment method" htmlFor="rf-pay"><Select id="rf-pay" value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}>{PAYMENT_METHODS.map(m=><option key={m}>{m}</option>)}</Select></Field>
    <Field label="Notes" htmlFor="rf-notes"><Input id="rf-notes" value={notes} onChange={e=>setNotes(e.target.value)} /></Field>
    {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
  </Shell>;
}

export function SubscriptionForm({initial,defaultCurrency,expenseCats,onClose,onSave}:{initial:Subscription|null;defaultCurrency:string;expenseCats:MoneyCategoryDefinition[];onClose:()=>void;onSave:(s:Subscription)=>void}){
  const [name,setName]=useState(initial?.name??""); const [provider,setProvider]=useState(initial?.provider??"");
  const [amount,setAmount]=useState(initial?minorToInputValue(initial.amountMinor):""); const [currency,setCurrency]=useState(initial?.currency??defaultCurrency);
  const [frequency,setFrequency]=useState(initial?.frequency??"monthly"); const [nextBillingDate,setNextBillingDate]=useState(initial?.nextBillingDate??todayKey());
  const [paymentMethod,setPaymentMethod]=useState(initial?.paymentMethod||PAYMENT_METHODS[0]); const [category,setCategory]=useState(initial?.category??"entertainment");
  const [notes,setNotes]=useState(initial?.notes??""); const [error,setError]=useState("");
  const save=()=>{const minor=parseAmountToMinor(amount); if(!name.trim()||minor===null||!nextBillingDate){setError("Enter a name, valid amount and next billing date.");return;} const s=new Date().toISOString();
    onSave({id:initial?.id??newMoneyId("subscription"),name:name.trim(),provider,amountMinor:minor,currency,frequency:frequency as Subscription["frequency"],nextBillingDate,paymentMethod,category,status:initial?.status??"active",notes,createdAt:initial?.createdAt??s,updatedAt:s});};
  return <Shell title={initial?"Edit subscription":"Add subscription"} desc="Tracked separately from completed expenses so nothing is double-counted." onClose={onClose} onSave={save} saveLabel={initial?"Save changes":"Add subscription"}>
    <Field label="Subscription name" htmlFor="sub-name"><Input id="sub-name" value={name} onChange={e=>setName(e.target.value)} /></Field>
    <Field label="Provider" htmlFor="sub-prov"><Input id="sub-prov" value={provider} onChange={e=>setProvider(e.target.value)} /></Field>
    <Grid><Field label="Amount" htmlFor="sub-amt"><Input id="sub-amt" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} /></Field>
    <Field label="Currency" htmlFor="sub-cur"><Select id="sub-cur" value={currency} onChange={e=>setCurrency(e.target.value)}>{[...new Set([defaultCurrency,...SUPPORTED_CURRENCIES])].map(c=><option key={c} value={c}>{c}</option>)}</Select></Field></Grid>
    <Grid><Field label="Billing frequency" htmlFor="sub-freq"><Select id="sub-freq" value={frequency} onChange={e=>setFrequency(e.target.value as RecurringTransaction["frequency"])}>{Object.entries(RECURRENCE_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</Select></Field>
    <Field label="Next billing date" htmlFor="sub-next"><Input id="sub-next" type="date" value={nextBillingDate} onChange={e=>setNextBillingDate(e.target.value)} /></Field></Grid>
    <Grid><Field label="Payment method" htmlFor="sub-pay"><Select id="sub-pay" value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}>{PAYMENT_METHODS.map(m=><option key={m}>{m}</option>)}</Select></Field>
    <Field label="Category" htmlFor="sub-cat"><Select id="sub-cat" value={category} onChange={e=>setCategory(e.target.value)}>{expenseCats.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field></Grid>
    <Field label="Notes" htmlFor="sub-notes"><Input id="sub-notes" value={notes} onChange={e=>setNotes(e.target.value)} /></Field>
    {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
  </Shell>;
}

export function DebtForm({initial,defaultCurrency,onClose,onSave}:{initial:DebtRecord|null;defaultCurrency:string;onClose:()=>void;onSave:(d:DebtRecord)=>void}){
  const [name,setName]=useState(initial?.name??""); const [type,setType]=useState<DebtType>(initial?.type??"personal");
  const [original,setOriginal]=useState(initial?minorToInputValue(initial.originalMinor):""); const [outstanding,setOutstanding]=useState(initial?minorToInputValue(initial.outstandingMinor):"");
  const [currency,setCurrency]=useState(initial?.currency??defaultCurrency);
  const [interest,setInterest]=useState(initial?.interestRatePercent===null||!initial?"":String(initial.interestRatePercent));
  const [monthly,setMonthly]=useState(initial?.monthlyPaymentMinor?minorToInputValue(initial.monthlyPaymentMinor):"");
  const [startDate,setStartDate]=useState(initial?.startDate??todayKey()); const [expected,setExpected]=useState(initial?.expectedCompletionDate??"");
  const [lender,setLender]=useState(initial?.lender??""); const [notes,setNotes]=useState(initial?.notes??""); const [error,setError]=useState("");
  const save=()=>{const orig=parseAmountToMinor(original);const out=outstanding===""?0:parseAmountToMinor(outstanding);
    if(!name.trim()||orig===null||out===null||!startDate){setError("Enter a name, original amount, outstanding amount (0 allowed) and start date.");return;}
    const s=new Date().toISOString();
    onSave({id:initial?.id??newMoneyId("debt"),name:name.trim(),type,originalMinor:orig,outstandingMinor:out,currency,interestRatePercent:interest===""?null:Number(interest),monthlyPaymentMinor:monthly===""?null:parseAmountToMinor(monthly),startDate,expectedCompletionDate:expected||null,lender,notes,createdAt:initial?.createdAt??s,updatedAt:s});};
  return <Shell title={initial?"Edit debt / loan":"Add debt / loan"} desc="Outstanding balance is the figure you enter — not an official lender figure. No repayment advice is provided." onClose={onClose} onSave={save} saveLabel={initial?"Save changes":"Add debt"}>
    <Field label="Loan name" htmlFor="d-name"><Input id="d-name" value={name} onChange={e=>setName(e.target.value)} /></Field>
    <Field label="Type" htmlFor="d-type"><Select id="d-type" value={type} onChange={e=>setType(e.target.value as DebtType)}><option value="personal">Personal loan</option><option value="education">Education loan</option><option value="home">Home loan</option><option value="vehicle">Vehicle loan</option><option value="other">Other debt</option></Select></Field>
    <Grid><Field label="Original amount" htmlFor="d-orig"><Input id="d-orig" inputMode="decimal" value={original} onChange={e=>setOriginal(e.target.value)} /></Field>
    <Field label="Outstanding amount (you enter)" htmlFor="d-out"><Input id="d-out" inputMode="decimal" value={outstanding} onChange={e=>setOutstanding(e.target.value)} placeholder="0.00 if none" /></Field></Grid>
    <Grid><Field label="Currency" htmlFor="d-cur"><Select id="d-cur" value={currency} onChange={e=>setCurrency(e.target.value)}>{[...new Set([defaultCurrency,...SUPPORTED_CURRENCIES])].map(c=><option key={c} value={c}>{c}</option>)}</Select></Field>
    <Field label="Lender / recipient" htmlFor="d-lender"><Input id="d-lender" value={lender} onChange={e=>setLender(e.target.value)} /></Field></Grid>
    <Grid><Field label="Interest rate % (optional)" htmlFor="d-int"><Input id="d-int" type="number" min={0} step="any" value={interest} onChange={e=>setInterest(e.target.value)} /></Field>
    <Field label="Monthly payment (optional)" htmlFor="d-mo"><Input id="d-mo" inputMode="decimal" value={monthly} onChange={e=>setMonthly(e.target.value)} /></Field></Grid>
    <Grid><Field label="Start date" htmlFor="d-start"><Input id="d-start" type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} /></Field>
    <Field label="Expected completion (optional, your estimate)" htmlFor="d-exp"><Input id="d-exp" type="date" value={expected} onChange={e=>setExpected(e.target.value)} /></Field></Grid>
    <Field label="Notes" htmlFor="d-notes"><Input id="d-notes" value={notes} onChange={e=>setNotes(e.target.value)} /></Field>
    {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
  </Shell>;
}
