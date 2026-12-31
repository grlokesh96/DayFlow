import type { FamilyEventType, FamilyPreferences } from "../../types/family";
import type { CalendarEventColor } from "../../types/calendar";
export const MEMBER_COLORS: CalendarEventColor[] = ["accent","sky","butter","lilac","clay","rose","neutral"];
export const MEMBER_COLOR_LABELS: Record<string,string> = {accent:"Sage",sky:"Sky",butter:"Butter",lilac:"Lilac",clay:"Clay",rose:"Rose",neutral:"Stone"};
export const RELATIONSHIP_SUGGESTIONS = ["Spouse / Partner","Parent","Child","Sibling","Grandparent","Relative","Other"];
export const FAMILY_EVENT_LABELS: Record<FamilyEventType,string> = {birthday:"Birthday",anniversary:"Anniversary",gathering:"Family gathering",school:"School",medical:"Medical appointment",travel:"Travel",personal:"Personal",custom:"Custom"};
export const HOUSEHOLD_CATEGORIES = [
  {id:"groceries",label:"Grocery shopping"},{id:"cleaning",label:"Cleaning"},{id:"bills",label:"Paying household bills"},
  {id:"cooking",label:"Cooking"},{id:"laundry",label:"Laundry"},{id:"maintenance",label:"Home maintenance"},
  {id:"school",label:"School activities"},{id:"other-household",label:"Other household"},
];
export const HOUSEHOLD_EXPENSE_CATEGORIES = [
  {id:"groceries",label:"Groceries"},{id:"housing",label:"Rent & housing"},{id:"utilities",label:"Electricity & water"},{id:"utilities-internet",label:"Internet & subscriptions",moneyCategory:"utilities"},{id:"maintenance",label:"Home maintenance",moneyCategory:"housing"},{id:"education",label:"Education"},{id:"travel",label:"Family travel"},{id:"other-household",label:"Other household",moneyCategory:"other-expense"},{id:"food",label:"Food"},{id:"healthcare",label:"Healthcare"},
] as {id:string;label:string;moneyCategory?:string}[];
export function householdMoneyCategory(id:string):string{
  return HOUSEHOLD_EXPENSE_CATEGORIES.find(c=>c.id===id)?.moneyCategory ?? id;
}
export function newFamilyId(prefix:string):string{ if(typeof crypto!=="undefined"&&"randomUUID" in crypto) return `${prefix}-${crypto.randomUUID()}`; return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,9)}`; }
export function memberInitials(name:string):string{
  return name.trim().split(/\s+/).slice(0,2).map(w=>w[0]?.toUpperCase()??"").join("")||"?";
}
export const DEFAULT_FAMILY_PREFERENCES: FamilyPreferences = {
  reminders:[
    {id:"family-reminder-birthdays",kind:"birthday",label:"Birthdays",time:"09:00",enabled:true,leadDays:1},
    {id:"family-reminder-anniversaries",kind:"anniversary",label:"Anniversaries",time:"09:00",enabled:true,leadDays:1},
    {id:"family-reminder-events",kind:"event",label:"Family events",time:"09:00",enabled:true,leadDays:1},
    {id:"family-reminder-household-tasks",kind:"household-task",label:"Household task deadlines",time:"09:00",enabled:true,leadDays:1},
    {id:"family-reminder-appointments",kind:"appointment",label:"Appointments",time:"08:00",enabled:false,leadDays:1},
    {id:"family-reminder-bills",kind:"bill",label:"Household bill due dates",time:"09:00",enabled:false,leadDays:3},
  ],
};
export function householdCategoryLabel(id:string|null|undefined):string{
  if(!id)return "Household";
  return HOUSEHOLD_CATEGORIES.find(c=>c.id===id)?.label ?? id;
}
