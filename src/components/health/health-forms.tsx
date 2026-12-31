"use client";
import { useState, type ReactNode } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ACTIVITY_LABELS, MEAL_LABELS, SLEEP_QUALITY_LABELS, displayToMl, formatSleepMinutes, mlToDisplay } from "@/lib/health/config";
import { sleepDurationMinutes } from "@/lib/health/analytics";
import { ACTIVITY_CATEGORIES, MEAL_CATEGORIES, type BodyMeasurement, type HealthActivity, type HealthPreferences, type MealCategory, type MealRecord, type SleepRecord, type WaterEntry, type WellnessJournalEntry } from "@/types/health";
import type { Goal, Habit } from "@/types/goals";

type LinkOpts={habits:Habit[];goals:Goal[]};
function Shell({title,desc,onClose,onSave,saveLabel="Save",children}:{title:string;desc?:string;onClose:()=>void;onSave:()=>void;saveLabel?:string;children:ReactNode}){
  return <Modal open onClose={onClose} title={title} description={desc} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={onSave}>{saveLabel}</Button></>}>
    <div className="flex flex-col gap-4 pb-4">{children}</div></Modal>;
}
function Grid({children}:{children:ReactNode}){return <div className="grid grid-cols-2 gap-3">{children}</div>;}
function LinkFields({habitId,setHabitId,goalId,setGoalId,habits,goals,showGoal=true}:{habitId:string;setHabitId:(v:string)=>void;goalId?:string;setGoalId?:(v:string)=>void;habits:Habit[];goals:Goal[];showGoal?:boolean}){
  return <Grid>
    <Field label="Linked habit (existing)" htmlFor="hf-habit"><Select id="hf-habit" value={habitId} onChange={e=>setHabitId(e.target.value)}><option value="">None</option>{habits.filter(h=>h.status==="active").map(h=><option key={h.id} value={h.id}>{h.name}</option>)}</Select></Field>
    {showGoal?<Field label="Linked goal (existing)" htmlFor="hf-goal"><Select id="hf-goal" value={goalId??""} onChange={e=>setGoalId?.(e.target.value)}><option value="">None</option>{goals.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</Select></Field>:null}
  </Grid>;
}
const nowTime=()=>{const d=new Date();return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;};

export function ActivityForm({initial,date,other,onClose,onSave}:{initial:HealthActivity|null;date:string;other:LinkOpts&{prefs:HealthPreferences};onClose:()=>void;onSave:(a:HealthActivity,addCal:boolean)=>void}){
  const [name,setName]=useState(initial?.name??""); const [category,setCategory]=useState<string>(initial?.category??"walking");
  const [dt,setDt]=useState(initial?.date??date); const [startTime,setStartTime]=useState(initial?.startTime??nowTime());
  const [duration,setDuration]=useState(String(initial?.durationMinutes??30)); const [distance,setDistance]=useState(initial?.distance===null||initial?.distance===undefined?"":String(initial.distance));
  const [intensity,setIntensity]=useState(initial?.intensity??"moderate"); const [calories,setCalories]=useState(initial?.calories===null||!initial?"":String(initial.calories));
  const [steps,setSteps]=useState(initial?.steps===null||!initial?"":String(initial.steps)); const [notes,setNotes]=useState(initial?.notes??"");
  const [habitId,setHabitId]=useState(initial?.habitId??""); const [goalId,setGoalId]=useState(initial?.goalId??"");
  const [addCal,setAddCal]=useState(!!initial?.calendarEventId);
  const save=()=>{ if(!name.trim()||!dt) return; const stamp=new Date().toISOString();
    onSave({id:initial?.id??cryptoRandom("activity"),name:name.trim(),category:category as HealthActivity["category"],date:dt,startTime,durationMinutes:Math.max(0,Math.round(Number(duration)||0)),distance:distance===""?null:Number(distance),distanceUnit:other.prefs.distanceUnit,intensity: intensity as HealthActivity["intensity"],calories:calories===""?null:Number(calories),steps:steps===""?null:Number(steps),notes,habitId:habitId||null,goalId:goalId||null,calendarEventId:initial?.calendarEventId??null,createdAt:initial?.createdAt??stamp,updatedAt:stamp},addCal); };
  return <Shell title={initial?"Edit activity":"Add activity"} desc="Calories and steps are manually entered by you — never estimated automatically." onClose={onClose} onSave={save} saveLabel={initial?"Save changes":"Add activity"}>
    <Field label="Activity name" htmlFor="af-name"><Input id="af-name" value={name} onChange={e=>setName(e.target.value)} placeholder="Morning walk" /></Field>
    <Grid><Field label="Category" htmlFor="af-cat"><Select id="af-cat" value={category} onChange={e=>setCategory(e.target.value)}>{ACTIVITY_CATEGORIES.map(c=><option key={c} value={c}>{ACTIVITY_LABELS[c]}</option>)}</Select></Field>
    <Field label="Intensity" htmlFor="af-int"><Select id="af-int" value={intensity} onChange={e=>setIntensity(e.target.value as HealthActivity["intensity"])}><option value="low">Low</option><option value="moderate">Moderate</option><option value="high">High</option></Select></Field></Grid>
    <Grid><Field label="Date" htmlFor="af-date"><Input id="af-date" type="date" value={dt} onChange={e=>setDt(e.target.value)} /></Field>
    <Field label="Start time" htmlFor="af-time"><Input id="af-time" type="time" value={startTime} onChange={e=>setStartTime(e.target.value)} /></Field></Grid>
    <Grid><Field label="Duration (minutes)" htmlFor="af-dur"><Input id="af-dur" type="number" min={0} value={duration} onChange={e=>setDuration(e.target.value)} /></Field>
    <Field label={`Distance (${other.prefs.distanceUnit}, optional)`} htmlFor="af-dist"><Input id="af-dist" type="number" min={0} step="any" value={distance} onChange={e=>setDistance(e.target.value)} placeholder="Optional" /></Field></Grid>
    <Grid><Field label="Calories (optional, you enter)" htmlFor="af-cal"><Input id="af-cal" type="number" min={0} value={calories} onChange={e=>setCalories(e.target.value)} placeholder="Optional" /></Field>
    <Field label="Steps (optional)" htmlFor="af-steps"><Input id="af-steps" type="number" min={0} value={steps} onChange={e=>setSteps(e.target.value)} placeholder="Optional" /></Field></Grid>
    <Field label="Notes" htmlFor="af-notes"><Input id="af-notes" value={notes} onChange={e=>setNotes(e.target.value)} /></Field>
    <LinkFields habitId={habitId} setHabitId={setHabitId} goalId={goalId} setGoalId={setGoalId} habits={other.habits} goals={other.goals} />
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={addCal} onChange={e=>setAddCal(e.target.checked)} className="size-4 accent-[var(--accent)]" /> Also add to Calendar (one linked event; edits update it, no duplicates)</label>
  </Shell>;
}
function cryptoRandom(p:string){ return typeof crypto!=="undefined"&&"randomUUID" in crypto?`${p}-${crypto.randomUUID()}`:`${p}-${Date.now()}`; }

export function WaterForm({initial,date,prefs,habits,onClose,onSave}:{initial:WaterEntry|null;date:string;prefs:HealthPreferences;habits:Habit[];onClose:()=>void;onSave:(w:WaterEntry)=>void}){
  const [dt,setDt]=useState(initial?.date??date); const [time,setTime]=useState(initial?.time??nowTime());
  const [amount,setAmount]=useState(initial?String(mlToDisplay(initial.amountMl,prefs.waterUnit)):"250");
  const [note,setNote]=useState(initial?.note??""); const [habitId,setHabitId]=useState(initial?.habitId??prefs.waterHabitId??"");
  const save=()=>{const ml=displayToMl(Number(amount)||0,prefs.waterUnit); if(ml<=0||!dt)return; const s=new Date().toISOString();
    onSave({id:initial?.id??cryptoRandom("water"),date:dt,time,amountMl:ml,note,habitId:habitId||null,createdAt:initial?.createdAt??s,updatedAt:s});};
  return <Shell title={initial?"Edit water entry":"Add water"} onClose={onClose} onSave={save}><Grid>
    <Field label="Date" htmlFor="wf-date"><Input id="wf-date" type="date" value={dt} onChange={e=>setDt(e.target.value)} /></Field>
    <Field label="Time" htmlFor="wf-time"><Input id="wf-time" type="time" value={time} onChange={e=>setTime(e.target.value)} /></Field></Grid>
    <Field label={`Amount (${prefs.waterUnit==="oz"?"oz":prefs.waterUnit==="liters"?"liters":"ml"})`} htmlFor="wf-amt"><Input id="wf-amt" type="number" min={0} step="any" value={amount} onChange={e=>setAmount(e.target.value)} /></Field>
    <Field label="Note" htmlFor="wf-note"><Input id="wf-note" value={note} onChange={e=>setNote(e.target.value)} /></Field>
    <Field label="Linked habit" htmlFor="wf-habit"><Select id="wf-habit" value={habitId} onChange={e=>setHabitId(e.target.value)}><option value="">None</option>{habits.filter(h=>h.status==="active").map(h=><option key={h.id} value={h.id}>{h.name}</option>)}</Select></Field>
  </Shell>;
}

export function SleepForm({initial,date,other:{habits,goals},onClose,onSave}:{initial:SleepRecord|null;date:string;other:LinkOpts;onClose:()=>void;onSave:(s:SleepRecord)=>void}){
  const [dt,setDt]=useState(initial?.date??date); const [bed,setBed]=useState(initial?.bedTime??"23:00"); const [wake,setWake]=useState(initial?.wakeTime??"07:00");
  const [quality,setQuality]=useState<string>(initial?.quality??"good"); const [notes,setNotes]=useState(initial?.notes??"");
  const [habitId,setHabitId]=useState(initial?.habitId??""); const [goalId,setGoalId]=useState(initial?.goalId??"");
  const preview=sleepDurationMinutes({id:"x",date:dt,bedTime:bed,wakeTime:wake,quality:quality as SleepRecord["quality"],notes:"",habitId:null,goalId:null,createdAt:"",updatedAt:""});
  const save=()=>{if(!dt||bed===wake)return;const s=new Date().toISOString();onSave({id:initial?.id??cryptoRandom("sleep"),date:dt,bedTime:bed,wakeTime:wake,quality:quality as SleepRecord["quality"],notes,habitId:habitId||null,goalId:goalId||null,createdAt:initial?.createdAt??s,updatedAt:s});};
  return <Shell title={initial?"Edit sleep record":"Log sleep"} desc={`Duration: ${formatSleepMinutes(preview)} (cross-midnight handled). Your own entry — not a clinical assessment.`} onClose={onClose} onSave={save}>
    <Field label="Sleep date (bedtime date)" htmlFor="sf-date"><Input id="sf-date" type="date" value={dt} onChange={e=>setDt(e.target.value)} /></Field>
    <Grid><Field label="Bedtime" htmlFor="sf-bed"><Input id="sf-bed" type="time" value={bed} onChange={e=>setBed(e.target.value)} /></Field>
    <Field label="Wake-up time" htmlFor="sf-wake"><Input id="sf-wake" type="time" value={wake} onChange={e=>setWake(e.target.value)} /></Field></Grid>
    <Field label="Sleep quality (your rating)" htmlFor="sf-q"><Select id="sf-q" value={quality} onChange={e=>setQuality(e.target.value)}>{Object.entries(SLEEP_QUALITY_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</Select></Field>
    <Field label="Notes" htmlFor="sf-notes"><Input id="sf-notes" value={notes} onChange={e=>setNotes(e.target.value)} /></Field>
    <LinkFields habitId={habitId} setHabitId={setHabitId} goalId={goalId} setGoalId={setGoalId} habits={habits} goals={goals} />
  </Shell>;
}

export function MealForm({initial,date,other:{habits,goals},onClose,onSave}:{initial:MealRecord|null;date:string;other:LinkOpts;onClose:()=>void;onSave:(m:MealRecord)=>void}){
  const [name,setName]=useState(initial?.name??""); const [category,setCategory]=useState<string>(initial?.category??"lunch");
  const [dt,setDt]=useState(initial?.date??date); const [time,setTime]=useState(initial?.time??nowTime());
  const [foods,setFoods]=useState(initial?.foods??""); const [quantity,setQuantity]=useState(initial?.quantity??"");
  const [calories,setCalories]=useState(initial?.calories===null||!initial?"":String(initial.calories));
  const [protein,setProtein]=useState(initial?.proteinG===null||!initial?"":String(initial.proteinG));
  const [carbs,setCarbs]=useState(initial?.carbsG===null||!initial?"":String(initial.carbsG));
  const [fat,setFat]=useState(initial?.fatG===null||!initial?"":String(initial.fatG));
  const [notes,setNotes]=useState(initial?.notes??""); const [habitId,setHabitId]=useState(initial?.habitId??""); const [goalId,setGoalId]=useState(initial?.goalId??"");
  const opt=(v:string)=>v===""?null:Number(v);
  const save=()=>{if(!name.trim()||!dt)return;const s=new Date().toISOString();onSave({id:initial?.id??cryptoRandom("meal"),name:name.trim(),category:category as MealCategory,date:dt,time,foods,quantity,calories:opt(calories),proteinG:opt(protein),carbsG:opt(carbs),fatG:opt(fat),notes,habitId:habitId||null,goalId:goalId||null,createdAt:initial?.createdAt??s,updatedAt:s});};
  return <Shell title={initial?"Edit meal":"Add meal"} desc="Nutrition figures are your own entered estimates — nothing is looked up or invented." onClose={onClose} onSave={save}>
    <Field label="Meal name" htmlFor="mf-name"><Input id="mf-name" value={name} onChange={e=>setName(e.target.value)} placeholder="Oatmeal with fruit" /></Field>
    <Field label="Category" htmlFor="mf-cat"><Select id="mf-cat" value={category} onChange={e=>setCategory(e.target.value)}>{MEAL_CATEGORIES.map(c=><option key={c} value={c}>{MEAL_LABELS[c]}</option>)}</Select></Field>
    <Grid><Field label="Date" htmlFor="mf-date"><Input id="mf-date" type="date" value={dt} onChange={e=>setDt(e.target.value)} /></Field>
    <Field label="Time" htmlFor="mf-time"><Input id="mf-time" type="time" value={time} onChange={e=>setTime(e.target.value)} /></Field></Grid>
    <Field label="Food items" htmlFor="mf-foods"><Input id="mf-foods" value={foods} onChange={e=>setFoods(e.target.value)} placeholder="What you ate" /></Field>
    <Field label="Quantity / serving" htmlFor="mf-qty"><Input id="mf-qty" value={quantity} onChange={e=>setQuantity(e.target.value)} placeholder="e.g. 1 bowl" /></Field>
    <Grid><Field label="Calories (optional, you enter)" htmlFor="mf-cal"><Input id="mf-cal" type="number" min={0} value={calories} onChange={e=>setCalories(e.target.value)} /></Field>
    <Field label="Protein g (optional)" htmlFor="mf-pro"><Input id="mf-pro" type="number" min={0} step="any" value={protein} onChange={e=>setProtein(e.target.value)} /></Field>
    <Field label="Carbs g (optional)" htmlFor="mf-carb"><Input id="mf-carb" type="number" min={0} step="any" value={carbs} onChange={e=>setCarbs(e.target.value)} /></Field>
    <Field label="Fat g (optional)" htmlFor="mf-fat"><Input id="mf-fat" type="number" min={0} step="any" value={fat} onChange={e=>setFat(e.target.value)} /></Field></Grid>
    <Field label="Notes" htmlFor="mf-notes"><Input id="mf-notes" value={notes} onChange={e=>setNotes(e.target.value)} /></Field>
    <LinkFields habitId={habitId} setHabitId={setHabitId} goalId={goalId} setGoalId={setGoalId} habits={habits} goals={goals} />
  </Shell>;
}

export function MeasurementForm({initial,date,prefs,onClose,onSave}:{initial:BodyMeasurement|null;date:string;prefs:HealthPreferences;onClose:()=>void;onSave:(m:BodyMeasurement)=>void}){
  const toDispW=(kg:number|null)=>kg===null?"":String(prefs.weightUnit==="lb"?Math.round(kg*2.20462*10)/10:kg);
  const toDispL=(cm:number|null)=>cm===null?"":String(prefs.lengthUnit==="in"?Math.round(cm/2.54*10)/10:cm);
  const [dt,setDt]=useState(initial?.date??date);
  const [weight,setWeight]=useState(initial?toDispW(initial.weightKg):""); const [height,setHeight]=useState(initial?toDispL(initial.heightCm):"");
  const [waist,setWaist]=useState(initial?toDispL(initial.waistCm):""); const [chest,setChest]=useState(initial?toDispL(initial.chestCm):"");
  const [bodyFat,setBodyFat]=useState(initial?.bodyFatPercent===null||!initial?"":String(initial.bodyFatPercent)); const [notes,setNotes]=useState(initial?.notes??"");
  const opt=(v:string)=>v===""?null:Number(v);
  const save=()=>{if(!dt)return; const w=opt(weight),h=opt(height),wa=opt(waist),ch=opt(chest);
    const rec:BodyMeasurement={id:initial?.id??cryptoRandom("measure"),date:dt,weightKg:w===null?null:(prefs.weightUnit==="lb"?Math.round(w/2.20462*10)/10:w),heightCm:h===null?null:(prefs.lengthUnit==="in"?Math.round(h*2.54*10)/10:h),waistCm:wa===null?null:(prefs.lengthUnit==="in"?Math.round(wa*2.54*10)/10:wa),chestCm:ch===null?null:(prefs.lengthUnit==="in"?Math.round(ch*2.54*10)/10:ch),bodyFatPercent:opt(bodyFat),notes,createdAt:initial?.createdAt??new Date().toISOString(),updatedAt:new Date().toISOString()};
    if([rec.weightKg,rec.heightCm,rec.waistCm,rec.chestCm,rec.bodyFatPercent].every(x=>x===null))return; onSave(rec);};
  const lu=prefs.lengthUnit;
  return <Shell title={initial?"Edit measurement":"Record measurement"} desc="Stored locally in metric internally; displayed in your chosen units. No health status is inferred from a single measurement." onClose={onClose} onSave={save}>
    <Field label="Date" htmlFor="bf-date"><Input id="bf-date" type="date" value={dt} onChange={e=>setDt(e.target.value)} /></Field>
    <Grid><Field label={`Weight (${prefs.weightUnit})`} htmlFor="bf-w"><Input id="bf-w" type="number" min={0} step="any" value={weight} onChange={e=>setWeight(e.target.value)} /></Field>
    <Field label={`Height (${lu})`} htmlFor="bf-h"><Input id="bf-h" type="number" min={0} step="any" value={height} onChange={e=>setHeight(e.target.value)} /></Field>
    <Field label={`Waist (${lu})`} htmlFor="bf-wa"><Input id="bf-wa" type="number" min={0} step="any" value={waist} onChange={e=>setWaist(e.target.value)} /></Field>
    <Field label={`Chest (${lu})`} htmlFor="bf-ch"><Input id="bf-ch" type="number" min={0} step="any" value={chest} onChange={e=>setChest(e.target.value)} /></Field></Grid>
    <Field label="Body fat % (optional, you enter)" htmlFor="bf-fat"><Input id="bf-fat" type="number" min={0} max={100} step="any" value={bodyFat} onChange={e=>setBodyFat(e.target.value)} /></Field>
    <Field label="Notes" htmlFor="bf-notes"><Input id="bf-notes" value={notes} onChange={e=>setNotes(e.target.value)} /></Field>
  </Shell>;
}

export function JournalForm({initial,date,onClose,onSave}:{initial:WellnessJournalEntry|null;date:string;onClose:()=>void;onSave:(j:WellnessJournalEntry)=>void}){
  const [dt,setDt]=useState(initial?.date??date); const [reflection,setReflection]=useState(initial?.reflection??"");
  const [energy,setEnergy]=useState(initial?.energyLevel?String(initial.energyLevel):""); const [mood,setMood]=useState(initial?.mood?String(initial.mood):"");
  const [observations,setObservations]=useState(initial?.observations??"");
  const save=()=>{if(!dt||!reflection.trim())return;const s=new Date().toISOString();onSave({id:initial?.id??cryptoRandom("journal"),date:dt,reflection:reflection.trim(),energyLevel:energy===""?null:Number(energy),mood:mood===""?null:Number(mood),observations,createdAt:initial?.createdAt??s,updatedAt:s});};
  return <Shell title={initial?"Edit journal entry":"New wellness journal entry"} desc="A personal reflection only — not a medical assessment." onClose={onClose} onSave={save}>
    <Field label="Date" htmlFor="jf-date"><Input id="jf-date" type="date" value={dt} onChange={e=>setDt(e.target.value)} /></Field>
    <Field label="Reflection" htmlFor="jf-r"><textarea id="jf-r" value={reflection} onChange={e=>setReflection(e.target.value)} rows={4} className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm shadow-paper focus:border-ring focus:outline-none" placeholder="How did today feel?" /></Field>
    <Grid><Field label="Energy level (1–5, optional)" htmlFor="jf-e"><Select id="jf-e" value={energy} onChange={e=>setEnergy(e.target.value)}><option value="">Not set</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}</Select></Field>
    <Field label="Mood (1–5, optional)" htmlFor="jf-m"><Select id="jf-m" value={mood} onChange={e=>setMood(e.target.value)}><option value="">Not set</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}</Select></Field></Grid>
    <Field label="Observations / notes" htmlFor="jf-o"><Input id="jf-o" value={observations} onChange={e=>setObservations(e.target.value)} /></Field>
  </Shell>;
}
