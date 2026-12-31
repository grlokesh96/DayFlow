"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bell, Cake, CalendarDays, CheckCircle2, ClipboardList, Heart, Pencil, Plus, ShieldCheck, Trash2, Users, Wallet } from "lucide-react";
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
import { useFamilyPreferences } from "@/hooks/use-family-preferences";
import { useNotificationPreferences } from "@/hooks/use-notification-preferences";
import { useTasks, addTask, updateTask, deleteTask, setTaskStatus } from "@/hooks/use-tasks";
import { useGoals, saveGoal } from "@/lib/goals/store";
import { newGoalId } from "@/config/goals";
import { computeGoalProgress } from "@/lib/goals/progress";
import { useMoneyTransactions, moneyTransactionsStore, useRecurringTransactions } from "@/lib/money/store";
import { useMoneyPreferences } from "@/hooks/use-money-preferences";
import { addDaysToKey, formatDateKey, formatDateKeyLong } from "@/lib/task-utils";
import { categoryLabelForKind, formatMoney } from "@/lib/money/config";
import { addInterval, monthRange } from "@/lib/money/analytics";
import { expenseByMember, householdExpenseTotal, isHouseholdTask, memberStats, nextEventOccurrence, upcomingImportantDates } from "@/lib/family/analytics";
import { FAMILY_EVENT_LABELS, MEMBER_COLOR_LABELS, householdCategoryLabel, memberInitials } from "@/lib/family/config";
import { upcomingFamilyReminders } from "@/lib/family/reminders";
import { clearAllFamilyData, familyEventsStore, familyMembersStore, readFamilyExport, removeFamilyEvent, removeFamilyMember, syncFamilyEventCalendar, useFamilyEvents, useFamilyMembers } from "@/lib/family/store";
import type { FamilyEvent, FamilyMember } from "@/types/family";
import type { DayTask } from "@/types/task";
import { downloadText } from "@/lib/money/csv";
import { FamilyEventForm, HouseholdExpenseForm, HouseholdTaskForm, MemberForm } from "./family-forms";
import { TransactionForm } from "@/components/money/money-forms";
import { DEFAULT_EXPENSE_CATEGORIES } from "@/lib/money/config";

type Tab="overview"|"members"|"events"|"tasks"|"expenses"|"goals"|"reminders";

function Avatar({m,size="size-11 text-sm"}:{m:FamilyMember;size?:string}){
  return <span aria-hidden className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-clay-soft font-bold text-clay border border-clay/25`}>{m.avatarEmoji||memberInitials(m.name)}</span>;
}
function Stat({label,value,sub}:{label:string;value:string;sub?:string}){
  return <div className="rounded-lg border border-border bg-surface-muted/40 px-3.5 py-3"><p className="text-[11px] font-medium tracking-wide text-foreground-muted uppercase">{label}</p><p className="mt-1 font-display text-lg font-semibold break-words">{value}</p>{sub?<p className="mt-0.5 text-xs text-foreground-muted">{sub}</p>:null}</div>;
}

export function FamilyPage(){
  const now=useNow();const todayKey=now?formatDateKey(now):"";
  const [tab,setTab]=useState<Tab>("overview");
  const [toast,setToast]=useState<string|null>(null);
  const [confirmFn,setConfirmFn]=useState<(()=>void)|null>(null);const [confirmLabel,setConfirmLabel]=useState("");
  const [memberForm,setMemberForm]=useState<FamilyMember|null|undefined>(undefined);
  const [eventForm,setEventForm]=useState<FamilyEvent|null|undefined>(undefined);
  const [taskForm,setTaskForm]=useState<DayTask|null|undefined>(undefined);
  const [expenseOpen,setExpenseOpen]=useState(false);
  const [editingTxn,setEditingTxn]=useState<import("@/types/money").MoneyTransaction|null>(null);
  const [profileMember,setProfileMember]=useState<FamilyMember|null>(null);
  const [taskMemberFilter,setTaskMemberFilter]=useState("all");const [taskStatusFilter,setTaskStatusFilter]=useState("all");const [taskPriorityFilter,setTaskPriorityFilter]=useState("all");
  const [expMemberFilter,setExpMemberFilter]=useState("all");const [expCatFilter,setExpCatFilter]=useState("all");
  const [goalTitle,setGoalTitle]=useState("");const [goalDate,setGoalDate]=useState("");

  const members=useFamilyMembers();const events=useFamilyEvents();const tasks=useTasks();const goals=useGoals();
  const txns=useMoneyTransactions();
  const recurringBills=useRecurringTransactions();
  const [prefs,setPrefs]=useFamilyPreferences();
  const [moneyPrefs]=useMoneyPreferences();
  const [notifPrefs]=useNotificationPreferences();

  useEffect(()=>{ if(!todayKey)return; const t=window.setTimeout(()=>{const q=new URLSearchParams(window.location.search);const tb=q.get("tab");if(tb&&["overview","members","events","tasks","expenses","goals","reminders"].includes(tb))setTab(tb as Tab);},0); return ()=>window.clearTimeout(t); },[todayKey]);

  const householdTasks=useMemo(()=>tasks.filter(isHouseholdTask),[tasks]);
  const familyGoals=useMemo(()=>goals.filter(g=>g.category==="family"),[goals]);
  const {start:monthStart,end:monthEnd}=useMemo(()=>todayKey?monthRange(todayKey.slice(0,7)):{start:"",end:""},[todayKey]);
  const householdTxns=useMemo(()=>txns.filter(t=>t.familyMemberId!=null||t.tags.includes("household")),[txns]);
  const important=useMemo(()=>todayKey?upcomingImportantDates(members,todayKey,60):[],[members,todayKey]);
  const stats=useMemo(()=>todayKey?memberStats(members,tasks,events,todayKey):[],[members,tasks,events,todayKey]);
  const upcomingEvents=useMemo(()=>events.map(ev=>({ev,date:nextEventOccurrence(ev,todayKey)})).filter(x=>x.date&&(x.date??"")<=addDaysToKey(todayKey,30)).sort((a,b)=>(a.date??"").localeCompare(b.date??"")),[events,todayKey]);
  const monthlyHousehold=householdExpenseTotal(txns,moneyPrefs.defaultCurrency,monthStart,monthEnd);
  const upcomingReminders=useMemo(()=>todayKey?upcomingFamilyReminders(prefs,{members,events,tasks,recurringBills},notifPrefs,now??new Date(),todayKey,6):[],[prefs,members,events,tasks,recurringBills,notifPrefs,now,todayKey]);
  const memberName=(id:string|null|undefined)=>members.find(m=>m.id===id)?.name??"Unassigned";
  const expenseCats=[...DEFAULT_EXPENSE_CATEGORIES,...moneyPrefs.customExpenseCategories];

  if(!todayKey)return <p className="text-sm text-foreground-muted">Loading your family records…</p>;

  const askDelete=(label:string,fn:()=>void)=>{setConfirmLabel(label);setConfirmFn(()=>fn);};
  const next30=upcomingEvents;
  const todaysTasks=householdTasks.filter(t=>t.date===todayKey);
  const pendingTasks=householdTasks.filter(t=>t.status==="not-started"||t.status==="in-progress");
  const completedCount=householdTasks.filter(t=>t.status==="completed").length;
  const completionPercent=householdTasks.length?Math.round(completedCount/householdTasks.length*100):0;
  const filteredTasks=householdTasks.filter(t=>(taskMemberFilter==="all"||t.assigneeMemberId===taskMemberFilter)&&(taskStatusFilter==="all"||t.status===taskStatusFilter)&&(taskPriorityFilter==="all"||t.priority===taskPriorityFilter)).sort((a,b)=>b.date.localeCompare(a.date));
  const filteredExpenses=householdTxns.filter(t=>(expMemberFilter==="all"||t.familyMemberId===expMemberFilter)&&(expCatFilter==="all"||t.category===expCatFilter)).sort((a,b)=>b.date.localeCompare(a.date));
  const byMember=expenseByMember(txns,moneyPrefs.defaultCurrency,monthStart,monthEnd).filter(x=>x.memberId!=="unassigned"||true);

  const completeTask=(t:DayTask)=>{
    setTaskStatus(t.id,"completed");
    if(t.householdRecurrence){
      const nextDate=addInterval(t.date,t.householdRecurrence==="daily"?"daily":t.householdRecurrence==="weekly"?"weekly":t.householdRecurrence==="monthly"?"monthly":"yearly",1);
      const rest={...t}; delete (rest as {id?:string}).id; delete (rest as {createdAt?:string}).createdAt; delete (rest as {updatedAt?:string}).updatedAt; delete (rest as {completedAt?:string|null}).completedAt;
      addTask({...rest,date:nextDate,status:"not-started",completedAt:null});
      setToast(`Completed — next occurrence scheduled for ${nextDate}`);
    } else setToast("Household task completed");
  };
  const createFamilyGoal=()=>{
    if(!goalTitle.trim())return;const s=new Date().toISOString();
    saveGoal({id:newGoalId(),title:goalTitle.trim(),description:"Family & household goal (Phase 11). Link household tasks to it from the Tasks tab.",category:"family",type:"monthly",priority:"medium",startDate:todayKey,targetDate:goalDate||null,progress:0,progressMode:"tasks",status:"in-progress",notes:"",color:"clay",milestones:[],reminders:[],createdAt:s,updatedAt:s,completedAt:null});
    setGoalTitle("");setGoalDate("");setToast("Family goal created in Goals");
  };
  const deleteMember=(m:FamilyMember)=>{
    askDelete("family member",()=>{
      for(const t of tasks.filter(x=>x.assigneeMemberId===m.id))updateTask(t.id,{assigneeMemberId:null});
      for(const t of householdTxns.filter(x=>x.familyMemberId===m.id))moneyTransactionsStore.updateItem(t.id,{familyMemberId:null});
      removeFamilyMember(m.id);setProfileMember(null);setToast("Member removed; their tasks/expenses were unassigned, not deleted");
    });
  };

  const tabs:{id:Tab;label:string}[]=[{id:"overview",label:"Overview"},{id:"members",label:"Members"},{id:"events",label:"Events"},{id:"tasks",label:"Household Tasks"},{id:"expenses",label:"Expenses"},{id:"goals",label:"Family Goals"},{id:"reminders",label:"Reminders"}];

  return <div className="flex flex-col gap-6">
    <SectionHeader title="Family & Household" description="The people at home — members, celebrations, shared tasks and household spending. Stored only on this device in your browser (not encrypted, no account or sharing service)." />
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      <Stat label="Family members" value={String(members.length)} />
      <Stat label="Today's household tasks" value={String(todaysTasks.filter(t=>t.status!=="completed").length)} sub={`${todaysTasks.length} scheduled today`} />
      <Stat label="Pending responsibilities" value={String(pendingTasks.length)} sub={`${completedCount} completed overall`} />
      <Stat label="Upcoming events (30d)" value={String(next30.length)} />
      <Stat label={`Household spending (${todayKey.slice(0,7)})`} value={formatMoney(monthlyHousehold,moneyPrefs.defaultCurrency)} sub={`in ${moneyPrefs.defaultCurrency}`} />
      <Stat label="Task completion" value={`${completionPercent}%`} sub="Completed household tasks" />
    </div>
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Family sections">
      {tabs.map(t=><button key={t.id} type="button" role="tab" aria-selected={tab===t.id} onClick={()=>setTab(t.id)} className={`h-9 rounded-full px-4 text-sm font-medium ${tab===t.id?"bg-accent text-accent-foreground shadow-paper":"border border-border bg-surface text-foreground-muted hover:text-foreground"}`}>{t.label}</button>)}
    </div>
    <div className="flex flex-wrap gap-2">
      <Button variant="primary" size="sm" onClick={()=>setMemberForm(null)}><Plus aria-hidden/> Add Member</Button>
      <Button variant="secondary" size="sm" onClick={()=>setEventForm(null)}><CalendarDays aria-hidden/> Add Event</Button>
      <Button variant="secondary" size="sm" onClick={()=>setTaskForm(null)}><ClipboardList aria-hidden/> Add Household Task</Button>
      <Button variant="secondary" size="sm" onClick={()=>setExpenseOpen(true)}><Wallet aria-hidden/> Household Expense</Button>
    </div>

    {tab==="overview" && <>
      {members.length===0?<EmptyState icon={Users} title="No family members yet" description="Add the people at home to see birthdays, assignments and shared spending here. Nothing is pre-filled with sample people." />:null}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Family members</CardTitle></CardHeader><CardContent className="flex flex-col gap-3">
          {members.map(m=>{const s=stats.find(x=>x.memberId===m.id);return <button key={m.id} type="button" onClick={()=>setProfileMember(m)} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5 text-left hover:bg-surface-muted/50">
            <Avatar m={m}/><span className="min-w-0 flex-1"><span className="block font-medium truncate">{m.name}</span><span className="block text-xs text-foreground-muted">{m.relationship} · {MEMBER_COLOR_LABELS[m.color]}{m.birthday?` · Birthday ${m.birthday}`:""}</span></span>
            <span className="text-xs text-foreground-muted text-right">{s?`${s.tasksPending+s.tasksInProgress} open tasks`:""}</span></button>;})}
          {members.length===0?<p className="text-sm text-foreground-muted">Add your first member above.</p>:null}
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="flex items-center gap-2"><Cake className="size-5 text-butter" aria-hidden/> Upcoming birthdays & anniversaries</CardTitle><CardDescription>Next 60 days, calculated from member profiles.</CardDescription></CardHeader><CardContent className="flex flex-col gap-2 text-sm">
          {important.map((b,i)=><div key={i} className="flex items-center gap-2"><Avatar m={b.member} size="size-8 text-xs"/><span className="flex-1">{b.label}{b.age!==null?` (turning ${b.age})`:""}</span><Badge tone={b.kind==="birthday"?"butter":"rose"}>{b.date.slice(5)}</Badge></div>)}
          {important.length===0?<p className="text-foreground-muted">No birthdays or anniversaries in the next 60 days.</p>:null}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Today&apos;s family activities</CardTitle></CardHeader><CardContent className="flex flex-col gap-2 text-sm">
          {todaysTasks.map(t=><div key={t.id} className="flex justify-between gap-2"><span>{t.title} <span className="text-foreground-muted">· {memberName(t.assigneeMemberId)}</span></span><Badge tone={t.status==="completed"?"accent":"neutral"}>{t.status==="in-progress"?"In progress":t.status}</Badge></div>)}
          {events.filter(e=>e.date===todayKey).map(e=><div key={e.id} className="flex justify-between gap-2"><span>{e.title}</span><Badge tone="clay">{FAMILY_EVENT_LABELS[e.type]}</Badge></div>)}
          {todaysTasks.length===0&&events.filter(e=>e.date===todayKey).length===0?<p className="text-foreground-muted">Nothing on the family calendar for today.</p>:null}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Pending household responsibilities</CardTitle></CardHeader><CardContent className="flex flex-col gap-2 text-sm">
          {pendingTasks.slice(0,6).map(t=><div key={t.id} className="flex justify-between gap-2"><span>{t.title} <span className="text-foreground-muted">· {memberName(t.assigneeMemberId)}{t.deadline?` · due ${t.deadline}`:""}</span></span><Badge tone={t.priority==="high"?"danger":"neutral"}>{t.priority}</Badge></div>)}
          {pendingTasks.length===0?<p className="text-foreground-muted">All household tasks are complete. 🎉</p>:null}
          <Progress value={completionPercent} label="Household task completion" tone="accent" showValue />
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Upcoming family events</CardTitle></CardHeader><CardContent className="flex flex-col gap-2 text-sm">
          {next30.map(({ev,date})=><div key={ev.id} className="flex justify-between gap-2"><span>{ev.title} <span className="text-foreground-muted">· {ev.memberIds.map(id=>memberName(id)).join(", ")||"Everyone"}</span></span><span className="text-foreground-muted">{date}</span></div>)}
          {next30.length===0?<p className="text-foreground-muted">No family events in the next 30 days.</p>:null}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Shared household spending & member activity</CardTitle><CardDescription>Household expenses from Money ({moneyPrefs.defaultCurrency}, this month).</CardDescription></CardHeader><CardContent className="flex flex-col gap-3">
          <p className="text-sm">Total: <strong>{formatMoney(monthlyHousehold,moneyPrefs.defaultCurrency)}</strong></p>
          {byMember.slice(0,5).map(x=><div key={x.memberId}><Progress value={monthlyHousehold?Math.round(x.minor/monthlyHousehold*100):0} label={x.memberId==="unassigned"?"Not recorded":memberName(x.memberId)} tone="clay" showValue /><p className="text-xs text-foreground-muted -mt-1">{formatMoney(x.minor,moneyPrefs.defaultCurrency)}</p></div>)}
          <div className="grid grid-cols-2 gap-2 pt-1">{stats.slice(0,4).map(s=><p key={s.memberId} className="text-sm">{memberName(s.memberId)}: <span className="text-foreground-muted">{s.tasksCompleted} done · {s.upcomingEvents} events</span></p>)}</div>
        </CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Family activity overview</CardTitle><CardDescription>Household tasks completed per member (counted from task records).</CardDescription></CardHeader><CardContent>
        {stats.every(s=>s.tasksCompleted===0)?<p className="text-sm text-foreground-muted">Complete household tasks assigned to members to see activity here.</p>:
        <svg viewBox={`0 0 ${Math.max(320,stats.length*72)} 150`} className="w-full" role="img" aria-label="Tasks completed per member">{stats.map((s,i)=>{const max=Math.max(...stats.map(x=>x.tasksCompleted),1);const h=Math.max(3,s.tasksCompleted/max*95);const x=16+i*72;return <g key={s.memberId}><rect x={x} y={115-h} width={40} height={h} rx={8} fill="var(--clay)"><title>{`${memberName(s.memberId)}: ${s.tasksCompleted} completed`}</title></rect><text x={x+20} y={132} textAnchor="middle" fontSize="10" fill="var(--foreground-muted)">{memberName(s.memberId).split(" ")[0]}</text><text x={x+20} y={Math.max(12,110-h)} textAnchor="middle" fontSize="11" fill="var(--foreground)">{s.tasksCompleted}</text></g>;})}</svg>}
      </CardContent></Card>
    </>}

    {tab==="members" && <Card><CardHeader><CardTitle>Family members</CardTitle><CardDescription>Select a member to open their profile.</CardDescription></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {members.map(m=><button key={m.id} type="button" onClick={()=>setProfileMember(m)} className="rounded-xl border border-border bg-surface p-4 text-left hover:bg-surface-muted/40 shadow-paper">
        <div className="flex items-center gap-3"><Avatar m={m} size="size-12 text-base"/><div className="min-w-0"><p className="font-medium truncate">{m.name}</p><p className="text-xs text-foreground-muted">{m.relationship}</p></div></div>
        <div className="mt-3 flex flex-col gap-1 text-xs text-foreground-muted">
          <span className="flex items-center gap-1"><Cake className="size-3.5" aria-hidden/> {m.birthday?`Birthday ${m.birthday}`:"Birthday not recorded"}</span>
          {m.anniversary?<span className="flex items-center gap-1"><Heart className="size-3.5" aria-hidden/> Anniversary {m.anniversary}</span>:null}
          {m.phone?<span>{m.phone}</span>:null}
        </div></button>)}
      {members.length===0?<EmptyState icon={Users} title="No members yet" description="Add family members to assign tasks, events and expenses." />:null}
    </CardContent></Card>}

    {tab==="events" && <Card><CardHeader><CardTitle>Family events & important dates</CardTitle><CardDescription>Events appear in Calendar as category “Family”. Recurring events expand there.</CardDescription></CardHeader><CardContent className="flex flex-col gap-3">
      {important.slice(0,3).map((b,i)=><p key={i} className="text-sm flex items-center gap-2"><Cake className="size-4 text-butter" aria-hidden/> <strong>{b.label}</strong> · {formatDateKeyLong(b.date)}{b.age!==null?` (turning ${b.age})`:""}</p>)}
      {events.map(ev=>{const next=nextEventOccurrence(ev,todayKey);return <div key={ev.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm">
        <Badge tone="clay">{FAMILY_EVENT_LABELS[ev.type]}</Badge>
        <div className="min-w-0 flex-1"><p className="font-medium">{ev.title} {ev.calendarEventId?<Badge tone="sky">On calendar</Badge>:null}</p><p className="text-xs text-foreground-muted">{ev.date}{ev.allDay?" · All day":` · ${ev.startTime}–${ev.endTime}`} · {ev.recurrence==="none"?"One-off":ev.recurrence} · {ev.memberIds.length?ev.memberIds.map(id=>memberName(id)).join(", "):"Everyone"}{next&&next!==ev.date?` · next ${next}`:""}{ev.description?` · ${ev.description}`:""}</p></div>
        <Link href="/calendar"><Button variant="ghost" size="sm">Calendar</Button></Link>
        <Button variant="ghost" size="icon" onClick={()=>setEventForm(ev)} aria-label="Edit event"><Pencil aria-hidden/></Button>
        <Button variant="ghost" size="icon" onClick={()=>askDelete("family event (and its calendar event)",()=>removeFamilyEvent(ev.id))} aria-label="Delete event"><Trash2 aria-hidden/></Button>
      </div>;})}
      {events.length===0?<EmptyState icon={CalendarDays} title="No family events" description="Add a gathering, school event, appointment or travel plan." />:null}
    </CardContent></Card>}

    {tab==="tasks" && <Card><CardHeader><CardTitle>Household tasks</CardTitle><CardDescription>These are real DayFlow tasks (Family category) — they also appear in Tasks and Today. Completion progress: {completionPercent}% ({completedCount}/{householdTasks.length}).</CardDescription></CardHeader><CardContent className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Member" htmlFor="ht-mf"><Select id="ht-mf" value={taskMemberFilter} onChange={e=>setTaskMemberFilter(e.target.value)}><option value="all">All members</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}<option value="unassigned">Unassigned</option></Select></Field>
        <Field label="Status" htmlFor="ht-sf"><Select id="ht-sf" value={taskStatusFilter} onChange={e=>setTaskStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="not-started">Pending</option><option value="in-progress">In progress</option><option value="completed">Completed</option></Select></Field>
        <Field label="Priority" htmlFor="ht-pf"><Select id="ht-pf" value={taskPriorityFilter} onChange={e=>setTaskPriorityFilter(e.target.value)}><option value="all">All priorities</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></Select></Field>
      </div>
      <Progress value={completionPercent} label="Household completion progress" tone="accent" showValue />
      {filteredTasks.map(t=><div key={t.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm">
        <button type="button" aria-label={t.status==="completed"?"Reopen task":"Complete task"} onClick={()=>t.status==="completed"?setTaskStatus(t.id,"not-started"):completeTask(t)} className={`flex size-6 shrink-0 items-center justify-center rounded-full border ${t.status==="completed"?"bg-accent text-accent-foreground border-accent":"border-border-strong text-transparent"}`}><CheckCircle2 className="size-4" aria-hidden/></button>
        <div className="min-w-0 flex-1"><p className={`font-medium ${t.status==="completed"?"line-through text-foreground-muted":""}`}>{t.title} <Badge tone={t.priority==="high"?"danger":t.priority==="medium"?"butter":"neutral"}>{t.priority}</Badge></p>
        <p className="text-xs text-foreground-muted">{householdCategoryLabel(t.householdCategory)} · {memberName(t.assigneeMemberId)} · {t.date} {t.startTime}{t.deadline?` · deadline ${t.deadline}`:""}{t.householdRecurrence?` · repeats ${t.householdRecurrence}`:""} · {t.status==="in-progress"?"In progress":t.status}</p></div>
        <Button variant="ghost" size="icon" onClick={()=>setTaskForm(t)} aria-label="Edit household task"><Pencil aria-hidden/></Button>
        <Button variant="ghost" size="icon" onClick={()=>askDelete("household task",()=>deleteTask(t.id))} aria-label="Delete household task"><Trash2 aria-hidden/></Button>
      </div>)}
      {filteredTasks.length===0?<EmptyState icon={ClipboardList} title="No household tasks match" description="Create one above — it will appear in Tasks and on Today too." />:null}
      <Link href="/tasks" className="text-sm underline self-start">Open in Tasks →</Link>
    </CardContent></Card>}

    {tab==="expenses" && <Card><CardHeader><CardTitle>Shared household expenses</CardTitle><CardDescription>Stored as Money expenses tagged “household” — edit them in Money. This month ({moneyPrefs.defaultCurrency}): <strong>{formatMoney(monthlyHousehold,moneyPrefs.defaultCurrency)}</strong>.</CardDescription></CardHeader><CardContent className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Paid by member" htmlFor="ex-mf"><Select id="ex-mf" value={expMemberFilter} onChange={e=>setExpMemberFilter(e.target.value)}><option value="all">All members</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
        <Field label="Money category" htmlFor="ex-cf"><Select id="ex-cf" value={expCatFilter} onChange={e=>setExpCatFilter(e.target.value)}><option value="all">All categories</option>{expenseCats.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
      </div>
      <div className="flex flex-col gap-1">{byMember.map(x=><p key={x.memberId} className="text-sm flex justify-between"><span>{x.memberId==="unassigned"?"Not recorded":memberName(x.memberId)}</span><span>{formatMoney(x.minor,moneyPrefs.defaultCurrency)}</span></p>)}</div>
      {filteredExpenses.map(t=><div key={t.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm">
        <div className="min-w-0 flex-1"><p className="font-medium">{t.title}</p><p className="text-xs text-foreground-muted">{t.date} · {categoryLabelForKind(expenseCats,t.kind,t.category)} · paid by {memberName(t.familyMemberId)}{t.merchant?` · ${t.merchant}`:""}</p></div>
        <span className="font-semibold">−{formatMoney(t.amountMinor,t.currency)}</span>
        <Button variant="ghost" size="icon" onClick={()=>setEditingTxn(t)} aria-label="Edit expense"><Pencil aria-hidden/></Button>
        <Button variant="ghost" size="icon" onClick={()=>askDelete("household expense (Money record)",()=>moneyTransactionsStore.removeItem(t.id))} aria-label="Delete expense"><Trash2 aria-hidden/></Button>
      </div>)}
      {filteredExpenses.length===0?<EmptyState icon={Wallet} title="No household expenses" description="Record groceries, bills or maintenance — they’ll appear in Money too." />:null}
      <Link href="/money?tab=transactions" className="text-sm underline self-start">Open in Money →</Link>
    </CardContent></Card>}

    {tab==="goals" && <div className="flex flex-col gap-5">
      <Card><CardHeader><CardTitle>Family goals</CardTitle><CardDescription>These are Goals in the existing Goals module (Family category), with milestones there. Link household tasks from the Tasks tab.</CardDescription></CardHeader><CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2 items-end"><Field label="New family goal" htmlFor="fg-title"><Input id="fg-title" value={goalTitle} onChange={e=>setGoalTitle(e.target.value)} placeholder="Family vacation savings" className="w-64" /></Field>
        <Field label="Target date (optional)" htmlFor="fg-date"><Input id="fg-date" type="date" value={goalDate} onChange={e=>setGoalDate(e.target.value)} /></Field>
        <Button variant="primary" size="sm" onClick={createFamilyGoal}><Plus aria-hidden/> Create family goal</Button>
        <Link href="/goals"><Button variant="secondary" size="sm">Open Goals (milestones)</Button></Link></div>
        {familyGoals.map(g=>{const prog=computeGoalProgress(g,tasks);const linked=tasks.filter(t=>t.goalId===g.id);return <div key={g.id} className="rounded-lg border border-border px-3 py-3">
          <div className="flex justify-between gap-2 text-sm"><Link href="/goals" className="font-medium underline-offset-2 hover:underline">{g.title}</Link><span className="text-foreground-muted">{prog.progress}% · {g.status}{g.targetDate?` · by ${g.targetDate}`:""}</span></div>
          <Progress value={prog.progress} label={g.title} tone="clay" />
          <p className="text-xs text-foreground-muted mt-1">{linked.length} linked task{linked.length===1?"":"s"} · {prog.completedMilestones}/{prog.totalMilestones} milestones complete</p>
        </div>;})}
        {familyGoals.length===0?<EmptyState icon={Heart} title="No family goals yet" description="Try a family vacation, weekly family activity or household improvement goal." />:null}
      </CardContent></Card>
    </div>}

    {tab==="reminders" && <div className="flex flex-col gap-5">
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Bell className="size-5" aria-hidden/> Family reminders</CardTitle><CardDescription>Uses your existing notification preferences (quiet hours, sound, in-app/browser) in <Link href="/settings" className="underline">Settings</Link>. Reminders run only while DayFlow is open in a browser. Household-bill reminders use your Money recurring expenses.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-3">
        {prefs.reminders.map(r=><div key={r.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-3 py-2.5">
          <label className="flex items-center gap-2 text-sm font-medium flex-1 min-w-44"><input type="checkbox" checked={r.enabled} onChange={e=>setPrefs(p=>({...p,reminders:p.reminders.map(x=>x.id===r.id?{...x,enabled:e.target.checked}:x)}))} className="size-4 accent-[var(--accent)]"/>{r.label} <Badge tone="neutral">{r.kind}</Badge></label>
          <Input type="time" aria-label={`Reminder time for ${r.label}`} value={r.time} onChange={e=>setPrefs(p=>({...p,reminders:p.reminders.map(x=>x.id===r.id?{...x,time:e.target.value}:x)}))} className="w-32" />
          <label className="flex items-center gap-1.5 text-xs text-foreground-muted">Lead days <Input aria-label="Lead days" type="number" min={0} max={30} value={r.leadDays} onChange={e=>setPrefs(p=>({...p,reminders:p.reminders.map(x=>x.id===r.id?{...x,leadDays:Math.max(0,Math.round(Number(e.target.value)||0))}:x)}))} className="w-20" /></label>
        </div>)}
        <p className="text-sm"><strong>Upcoming (72h, respecting quiet hours):</strong> {upcomingReminders.length?upcomingReminders.map(m=>`${m.taskTitle} (${m.taskDate})`).join(" · "):"None scheduled / reminders disabled in notification preferences."}</p>
      </CardContent></Card>
      <Card className="border-danger/30"><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-5" aria-hidden/> Privacy & deletion</CardTitle><CardDescription>Family data lives only in this browser (localStorage, not encrypted). Household tasks/expenses are shared Tasks/Money records — manage them there too.</CardDescription></CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={()=>{downloadText(JSON.stringify(readFamilyExport(),null,2),"dayflow-family-backup.json","application/json");setToast("Family backup downloaded");}}>Export family backup (JSON)</Button>
        <Button variant="danger" size="sm" onClick={()=>askDelete("ALL family members and events",()=>{clearAllFamilyData();setToast("Family members/events deleted (linked calendar events removed; tasks & Money expenses kept)");})}>Delete all family data</Button>
      </CardContent></Card>
    </div>}

    {memberForm!==undefined && <MemberForm initial={memberForm} onClose={()=>setMemberForm(undefined)} onSave={m=>{const ex=familyMembersStore.getItems().some(x=>x.id===m.id);if(ex)familyMembersStore.updateItem(m.id,m);else familyMembersStore.addItem(m);setMemberForm(undefined);setToast("Member saved");}} />}
    {eventForm!==undefined && <FamilyEventForm initial={eventForm} members={members} onClose={()=>setEventForm(undefined)} onSave={e=>{const ex=familyEventsStore.getItems().some(x=>x.id===e.id);if(ex)familyEventsStore.updateItem(e.id,e);else familyEventsStore.addItem(e);syncFamilyEventCalendar(e);setEventForm(undefined);setToast("Event saved and linked to Calendar");}} />}
    {taskForm!==undefined && <HouseholdTaskForm initial={taskForm} members={members} goals={familyGoals} onClose={()=>setTaskForm(undefined)} onSave={input=>{if(taskForm){updateTask(taskForm.id,input);}else{addTask(input as never);}setTaskForm(undefined);setToast("Household task saved to Tasks");}} />}
    {expenseOpen && <HouseholdExpenseForm members={members} defaultCurrency={moneyPrefs.defaultCurrency} onClose={()=>setExpenseOpen(false)} onSave={t=>{moneyTransactionsStore.addItem(t);setExpenseOpen(false);setToast("Household expense saved to Money");}} />}
    {editingTxn && <TransactionForm initial={editingTxn} defaultCurrency={moneyPrefs.defaultCurrency} expenseCats={expenseCats} goals={goals} onClose={()=>setEditingTxn(null)} onSave={t=>{moneyTransactionsStore.updateItem(t.id,t);setEditingTxn(null);setToast("Expense updated");}} />}

    {profileMember && <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={`${profileMember.name} profile`}>
      <button type="button" aria-label="Close profile" onClick={()=>setProfileMember(null)} className="absolute inset-0 cursor-default bg-foreground/45 backdrop-blur-[2px]"/>
      <div className="relative w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-t-xl sm:rounded-xl border border-border bg-surface shadow-lifted p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex items-center gap-3"><Avatar m={profileMember} size="size-14 text-lg"/><div className="min-w-0 flex-1"><h2 className="font-display text-xl font-semibold truncate">{profileMember.name}</h2><p className="text-sm text-foreground-muted">{profileMember.relationship} · profile colour {MEMBER_COLOR_LABELS[profileMember.color]}</p></div>
        <Button variant="ghost" size="sm" onClick={()=>{setMemberForm(profileMember);}}>Edit</Button>
        <Button variant="ghost" size="sm" className="text-danger" onClick={()=>deleteMember(profileMember)}>Delete</Button></div>
        <dl className="text-sm grid grid-cols-2 gap-2">
          <div><dt className="text-foreground-muted">Birthday</dt><dd>{profileMember.birthday??"Not recorded"}{profileMember.birthday?` · next ${upcomingImportantDates([profileMember],todayKey,366)[0]?.date??""}`:""}</dd></div>
          <div><dt className="text-foreground-muted">Anniversary</dt><dd>{profileMember.anniversary??"Not recorded"}</dd></div>
          <div><dt className="text-foreground-muted">Phone</dt><dd>{profileMember.phone||"—"}</dd></div>
          <div><dt className="text-foreground-muted">Email</dt><dd className="break-all">{profileMember.email||"—"}</dd></div>
          {profileMember.notes?<div className="col-span-2"><dt className="text-foreground-muted">Notes</dt><dd>{profileMember.notes}</dd></div>:null}
          {profileMember.additionalInfo?<div className="col-span-2"><dt className="text-foreground-muted">Additional information</dt><dd>{profileMember.additionalInfo}</dd></div>:null}
        </dl>
        <div><p className="font-medium text-sm mb-1.5">Household tasks</p><div className="flex flex-col gap-1 text-sm">{householdTasks.filter(t=>t.assigneeMemberId===profileMember.id).slice(0,6).map(t=><p key={t.id} className="flex justify-between"><span>{t.title}</span><Badge tone={t.status==="completed"?"accent":"neutral"}>{t.status}</Badge></p>)}{householdTasks.filter(t=>t.assigneeMemberId===profileMember.id).length===0?<p className="text-foreground-muted">No tasks assigned.</p>:null}</div></div>
        <div><p className="font-medium text-sm mb-1.5">Upcoming events</p><div className="flex flex-col gap-1 text-sm">{events.filter(e=>e.memberIds.includes(profileMember.id)).map(e=><p key={e.id}>{e.title} · {nextEventOccurrence(e,todayKey)??e.date}</p>)}{events.filter(e=>e.memberIds.includes(profileMember.id)).length===0?<p className="text-foreground-muted">No events.</p>:null}</div></div>
        <div><p className="font-medium text-sm mb-1.5">Household contributions (expenses paid)</p><p className="text-sm">{formatMoney(householdTxns.filter(t=>t.familyMemberId===profileMember.id&&t.date>=monthStart&&t.date<=monthEnd).reduce((s,t)=>s+t.amountMinor,0),moneyPrefs.defaultCurrency)} this month ({moneyPrefs.defaultCurrency})</p></div>
        <div className="flex justify-end"><Button variant="secondary" onClick={()=>setProfileMember(null)}>Close</Button></div>
      </div></div>}

    <ConfirmDialog open={confirmFn!==null} onClose={()=>setConfirmFn(null)} onConfirm={()=>{confirmFn?.();setConfirmFn(null);}} title={`Delete ${confirmLabel}?`} description="This removes the record from this device. Linked records in other modules are handled as described on the confirming control." confirmLabel="Delete" />
    <SuccessToast message={toast} onClose={()=>setToast(null)} />
  </div>;
}
