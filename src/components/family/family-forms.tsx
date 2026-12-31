"use client";
import { useState, type ReactNode } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { FAMILY_EVENT_LABELS, HOUSEHOLD_CATEGORIES, HOUSEHOLD_EXPENSE_CATEGORIES, MEMBER_COLORS, MEMBER_COLOR_LABELS, RELATIONSHIP_SUGGESTIONS, householdMoneyCategory, newFamilyId } from "@/lib/family/config";
import { PAYMENT_METHODS, SUPPORTED_CURRENCIES, formatMoney, parseAmountToMinor } from "@/lib/money/config";
import { FAMILY_EVENT_TYPES, type FamilyEvent, type FamilyEventType, type FamilyMember, type FamilyRecurrence } from "@/types/family";
import type { CalendarEventColor } from "@/types/calendar";
import type { DayTask } from "@/types/task";
import type { MoneyTransaction } from "@/types/money";
import type { Goal } from "@/types/goals";

function Shell({title,desc,onClose,onSave,saveLabel="Save",children}:{title:string;desc?:string;onClose:()=>void;onSave:()=>void;saveLabel?:string;children:ReactNode}){
  return <Modal open onClose={onClose} title={title} description={desc} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={onSave}>{saveLabel}</Button></>}><div className="flex flex-col gap-4 pb-4">{children}</div></Modal>;
}
function Grid({children}:{children:ReactNode}){return <div className="grid grid-cols-2 gap-3">{children}</div>;}
const todayKey=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;};

export function MemberForm({initial,onClose,onSave}:{initial:FamilyMember|null;onClose:()=>void;onSave:(m:FamilyMember)=>void}){
  const [name,setName]=useState(initial?.name??"");const [relationship,setRelationship]=useState(initial?.relationship??"Family");
  const [color,setColor]=useState<CalendarEventColor>(initial?.color??"clay");const [avatarEmoji,setAvatarEmoji]=useState(initial?.avatarEmoji??"");
  const [birthday,setBirthday]=useState(initial?.birthday??"");const [anniversary,setAnniversary]=useState(initial?.anniversary??"");
  const [phone,setPhone]=useState(initial?.phone??"");const [email,setEmail]=useState(initial?.email??"");
  const [notes,setNotes]=useState(initial?.notes??"");const [additionalInfo,setAdditionalInfo]=useState(initial?.additionalInfo??"");const [error,setError]=useState("");
  const save=()=>{if(!name.trim()){setError("Enter a name.");return;}const s=new Date().toISOString();
    onSave({id:initial?.id??newFamilyId("member"),name:name.trim(),relationship:relationship.trim()||"Family",color,avatarEmoji:avatarEmoji.trim().slice(0,8),birthday:birthday||null,anniversary:anniversary||null,phone,email,notes,additionalInfo,createdAt:initial?.createdAt??s,updatedAt:s});};
  return <Shell title={initial?"Edit family member":"Add family member"} desc="Kept only on this device — no account or sharing service is involved." onClose={onClose} onSave={save} saveLabel={initial?"Save changes":"Add member"}>
    <Field label="Name" htmlFor="fm-name"><Input id="fm-name" value={name} onChange={e=>setName(e.target.value)} placeholder="Full name" /></Field>
    <Grid><Field label="Relationship" htmlFor="fm-rel"><Input id="fm-rel" list="rel-suggestions" value={relationship} onChange={e=>setRelationship(e.target.value)} /><datalist id="rel-suggestions">{RELATIONSHIP_SUGGESTIONS.map(r=><option key={r} value={r}/>)}</datalist></Field>
    <Field label="Profile colour" htmlFor="fm-color"><Select id="fm-color" value={color} onChange={e=>setColor(e.target.value as CalendarEventColor)}>{MEMBER_COLORS.map(c=><option key={c} value={c}>{MEMBER_COLOR_LABELS[c]}</option>)}</Select></Field></Grid>
    <Field label="Avatar emoji (optional)" htmlFor="fm-emoji"><Input id="fm-emoji" value={avatarEmoji} onChange={e=>setAvatarEmoji(e.target.value)} placeholder="e.g. 🌸 — initials are used when blank" maxLength={8} /></Field>
    <Grid><Field label="Birthday (date; year optional in your notes)" htmlFor="fm-bday"><Input id="fm-bday" type="date" value={birthday.length===10?birthday:""} onChange={e=>setBirthday(e.target.value)} /></Field>
    <Field label="Anniversary / important date" htmlFor="fm-ann"><Input id="fm-ann" type="date" value={anniversary.length===10?anniversary:""} onChange={e=>setAnniversary(e.target.value)} /></Field></Grid>
    <Grid><Field label="Phone" htmlFor="fm-phone"><Input id="fm-phone" type="tel" value={phone} onChange={e=>setPhone(e.target.value)} /></Field>
    <Field label="Email" htmlFor="fm-email"><Input id="fm-email" type="email" value={email} onChange={e=>setEmail(e.target.value)} /></Field></Grid>
    <Field label="Notes" htmlFor="fm-notes"><Input id="fm-notes" value={notes} onChange={e=>setNotes(e.target.value)} /></Field>
    <Field label="Additional information" htmlFor="fm-add"><Input id="fm-add" value={additionalInfo} onChange={e=>setAdditionalInfo(e.target.value)} /></Field>
    {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
  </Shell>;
}

export function FamilyEventForm({initial,members,onClose,onSave}:{initial:FamilyEvent|null;members:FamilyMember[];onClose:()=>void;onSave:(e:FamilyEvent)=>void}){
  const [title,setTitle]=useState(initial?.title??"");const [type,setType]=useState<FamilyEventType>(initial?.type??"gathering");
  const [memberIds,setMemberIds]=useState<string[]>(initial?.memberIds??[]);
  const [date,setDate]=useState(initial?.date??todayKey());const [startTime,setStartTime]=useState(initial?.startTime??"10:00");const [endTime,setEndTime]=useState(initial?.endTime??"11:00");
  const [allDay,setAllDay]=useState(initial?.allDay??false);const [recurrence,setRecurrence]=useState<FamilyRecurrence>(initial?.recurrence??"none");
  const [description,setDescription]=useState(initial?.description??"");const [notes,setNotes]=useState(initial?.notes??"");const [error,setError]=useState("");
  const toggle=(id:string)=>setMemberIds(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);
  const save=()=>{if(!title.trim()||!date){setError("Enter a title and date.");return;}const s=new Date().toISOString();
    onSave({id:initial?.id??newFamilyId("family-event"),title:title.trim(),type,memberIds,date,startTime,endTime:endTime>startTime?endTime:startTime,allDay,recurrence,description,notes,calendarEventId:initial?.calendarEventId??null,createdAt:initial?.createdAt??s,updatedAt:s});};
  return <Shell title={initial?"Edit family event":"Add family event"} desc="Also appears in your Calendar (one linked event, updated on edit — never duplicated)." onClose={onClose} onSave={save} saveLabel={initial?"Save changes":"Add event"}>
    <Field label="Title" htmlFor="fe-title"><Input id="fe-title" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Family lunch" /></Field>
    <Field label="Type" htmlFor="fe-type"><Select id="fe-type" value={type} onChange={e=>setType(e.target.value as FamilyEventType)}>{FAMILY_EVENT_TYPES.map(t=><option key={t} value={t}>{FAMILY_EVENT_LABELS[t]}</option>)}</Select></Field>
    {members.length?<fieldset><legend className="text-sm font-medium mb-1.5">Family members</legend><div className="flex flex-wrap gap-2">{members.map(m=><label key={m.id} className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm"><input type="checkbox" checked={memberIds.includes(m.id)} onChange={()=>toggle(m.id)} className="size-4 accent-[var(--accent)]"/>{m.name}</label>)}</div></fieldset>:<p className="text-sm text-foreground-muted">Add family members first to assign them to events.</p>}
    <Grid><Field label="Date" htmlFor="fe-date"><Input id="fe-date" type="date" value={date} onChange={e=>setDate(e.target.value)} /></Field>
    <Field label="Recurrence" htmlFor="fe-rec"><Select id="fe-rec" value={recurrence} onChange={e=>setRecurrence(e.target.value as FamilyRecurrence)}><option value="none">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></Select></Field></Grid>
    {!allDay?<Grid><Field label="Start time" htmlFor="fe-start"><Input id="fe-start" type="time" value={startTime} onChange={e=>setStartTime(e.target.value)} /></Field>
    <Field label="End time" htmlFor="fe-end"><Input id="fe-end" type="time" value={endTime} onChange={e=>setEndTime(e.target.value)} /></Field></Grid>:null}
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allDay} onChange={e=>setAllDay(e.target.checked)} className="size-4 accent-[var(--accent)]"/> All-day event</label>
    <Field label="Description" htmlFor="fe-desc"><Input id="fe-desc" value={description} onChange={e=>setDescription(e.target.value)} /></Field>
    <Field label="Notes" htmlFor="fe-notes"><Input id="fe-notes" value={notes} onChange={e=>setNotes(e.target.value)} /></Field>
    {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
  </Shell>;
}

export function HouseholdTaskForm({initial,members,goals,onClose,onSave}:{initial:DayTask|null;members:FamilyMember[];goals:Goal[];onClose:()=>void;onSave:(input:Partial<DayTask>&{title:string})=>void}){
  const [title,setTitle]=useState(initial?.title??"");const [category,setCategory]=useState(initial?.householdCategory??"other-household");
  const [memberId,setMemberId]=useState(initial?.assigneeMemberId??"");const [priority,setPriority]=useState(initial?.priority??"medium");
  const [date,setDate]=useState(initial?.date??todayKey());const [deadline,setDeadline]=useState(initial?.deadline??"");
  const [startTime,setStartTime]=useState(initial?.startTime??"09:00");const [endTime,setEndTime]=useState(initial?.endTime??"10:00");
  const [status,setStatus]=useState(initial?.status??"not-started");const [notes,setNotes]=useState(initial?.notes??"");
  const [recurrence,setRecurrence]=useState(initial?.householdRecurrence??"");const [goalId,setGoalId]=useState(initial?.goalId??"");const [error,setError]=useState("");
  const save=()=>{if(!title.trim()||!date){setError("Enter a title and date.");return;}
    if(endTime<=startTime){setError("End time must be after start time.");return;}
    onSave({title:title.trim(),description:initial?.description??"",date,startTime,endTime,category:"family",householdCategory:category,assigneeMemberId:memberId||null,householdRecurrence:recurrence||null,priority:priority as DayTask["priority"],status:status as DayTask["status"],deadline:deadline||null,deadlineTime:null,goalId:goalId||null,habitId:initial?.habitId??null,estimatedMinutes:initial?.estimatedMinutes??null,schedulingType:initial?.schedulingType,preferredTime:initial?.preferredTime??null,notes,reminders:initial?.reminders??[],remindersUpdatedAt:initial?.remindersUpdatedAt??null,carryover:initial?.carryover??null,lastScheduleChange:initial?.lastScheduleChange??null,completedAt:initial?.completedAt??null});};
  return <Shell title={initial?"Edit household task":"Add household task"} desc="Saved as a real task in your Tasks/Today timeline (Family category) — no duplicate task system. Completing a recurring task schedules its next occurrence." onClose={onClose} onSave={save} saveLabel={initial?"Save changes":"Add task"}>
    <Field label="Task" htmlFor="ht-title"><Input id="ht-title" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Buy groceries" /></Field>
    <Grid><Field label="Household category" htmlFor="ht-cat"><Select id="ht-cat" value={category} onChange={e=>setCategory(e.target.value)}>{HOUSEHOLD_CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
    <Field label="Assigned to" htmlFor="ht-member"><Select id="ht-member" value={memberId} onChange={e=>setMemberId(e.target.value)}><option value="">Unassigned</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field></Grid>
    <Grid><Field label="Priority" htmlFor="ht-pri"><Select id="ht-pri" value={priority} onChange={e=>setPriority(e.target.value as DayTask["priority"])}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></Select></Field>
    <Field label="Status" htmlFor="ht-status"><Select id="ht-status" value={status} onChange={e=>setStatus(e.target.value as DayTask["status"])}><option value="not-started">Pending</option><option value="in-progress">In progress</option><option value="completed">Completed</option></Select></Field></Grid>
    <Grid><Field label="Date" htmlFor="ht-date"><Input id="ht-date" type="date" value={date} onChange={e=>setDate(e.target.value)} /></Field>
    <Field label="Deadline (optional)" htmlFor="ht-deadline"><Input id="ht-deadline" type="date" value={deadline} onChange={e=>setDeadline(e.target.value)} /></Field></Grid>
    <Grid><Field label="Start time" htmlFor="ht-start"><Input id="ht-start" type="time" value={startTime} onChange={e=>setStartTime(e.target.value)} /></Field>
    <Field label="End time" htmlFor="ht-end"><Input id="ht-end" type="time" value={endTime} onChange={e=>setEndTime(e.target.value)} /></Field></Grid>
    <Grid><Field label="Recurrence" htmlFor="ht-rec"><Select id="ht-rec" value={recurrence} onChange={e=>setRecurrence(e.target.value)}><option value="">One-off</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></Select></Field>
    <Field label="Linked family goal (existing)" htmlFor="ht-goal"><Select id="ht-goal" value={goalId} onChange={e=>setGoalId(e.target.value)}><option value="">None</option>{goals.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</Select></Field></Grid>
    <Field label="Notes" htmlFor="ht-notes"><Input id="ht-notes" value={notes} onChange={e=>setNotes(e.target.value)} /></Field>
    {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
  </Shell>;
}

export function HouseholdExpenseForm({members,defaultCurrency,onClose,onSave}:{members:FamilyMember[];defaultCurrency:string;onClose:()=>void;onSave:(t:MoneyTransaction)=>void}){
  const [title,setTitle]=useState("");const [amount,setAmount]=useState("");const [currency,setCurrency]=useState(defaultCurrency);
  const [category,setCategory]=useState("groceries");const [date,setDate]=useState(todayKey());
  const [paidBy,setPaidBy]=useState("");const [paymentMethod,setPaymentMethod]=useState(PAYMENT_METHODS[0]);const [merchant,setMerchant]=useState("");
  const [notes,setNotes]=useState("");const [error,setError]=useState("");
  const save=()=>{const minor=parseAmountToMinor(amount);if(!title.trim()||minor===null||!date){setError("Enter a title, valid amount and date.");return;}const s=new Date().toISOString();
    onSave({id:newFamilyId("txn"),kind:"expense",title:title.trim(),amountMinor:minor,currency,category:householdMoneyCategory(category),date,paymentMethod,source:"",merchant,description:`Household expense: ${HOUSEHOLD_EXPENSE_CATEGORIES.find(c=>c.id===category)?.label??category}`,notes,tags:["household",category],recurringId:null,occurrenceDate:null,savingsGoalId:null,goalId:null,debtId:null,familyMemberId:paidBy||null,createdAt:s,updatedAt:s});};
  return <Shell title="Record household expense" desc="Saved as a real Money expense (tagged household) with the paying member linked — the same record appears in Money." onClose={onClose} onSave={save} saveLabel="Add expense">
    <Field label="Title" htmlFor="he-title"><Input id="he-title" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Weekly groceries" /></Field>
    <Grid><Field label="Amount" htmlFor="he-amt"><Input id="he-amt" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} /></Field>
    <Field label="Currency" htmlFor="he-cur"><Select id="he-cur" value={currency} onChange={e=>setCurrency(e.target.value)}>{[...new Set([defaultCurrency,...SUPPORTED_CURRENCIES])].map(c=><option key={c} value={c}>{c}</option>)}</Select></Field></Grid>
    <Grid><Field label="Category" htmlFor="he-cat"><Select id="he-cat" value={category} onChange={e=>setCategory(e.target.value)}>{HOUSEHOLD_EXPENSE_CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
    <Field label="Date" htmlFor="he-date"><Input id="he-date" type="date" value={date} onChange={e=>setDate(e.target.value)} /></Field></Grid>
    <Grid><Field label="Paid by" htmlFor="he-member"><Select id="he-member" value={paidBy} onChange={e=>setPaidBy(e.target.value)}><option value="">Not recorded</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
    <Field label="Payment method" htmlFor="he-pay"><Select id="he-pay" value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}>{PAYMENT_METHODS.map(m=><option key={m}>{m}</option>)}</Select></Field></Grid>
    <Field label="Merchant / recipient" htmlFor="he-mer"><Input id="he-mer" value={merchant} onChange={e=>setMerchant(e.target.value)} /></Field>
    <Field label="Notes" htmlFor="he-notes"><Input id="he-notes" value={notes} onChange={e=>setNotes(e.target.value)} /></Field>
    {error?<p role="alert" className="text-sm text-danger">{error}</p>:null}
  </Shell>;
}
export { formatMoney };
