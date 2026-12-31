import type { MoneyCategoryDefinition, MoneyPreferences, RecurrenceFrequency } from "../../types/money";
export const SUPPORTED_CURRENCIES = ["INR","USD","EUR","GBP","JPY","AUD","CAD","CHF","CNY","AED","SGD"];
export const INCOME_CATEGORIES = ["salary","freelance","business","investments","rental-income","interest","gifts","other-income"];
export const INCOME_CATEGORY_LABELS: Record<string,string> = {salary:"Salary",freelance:"Freelance",business:"Business",investments:"Investments","rental-income":"Rental income",interest:"Interest",gifts:"Gifts","other-income":"Other income",refund:"Refund",transfer:"Transfer"};
export const DEFAULT_EXPENSE_CATEGORIES: MoneyCategoryDefinition[] = [
  {id:"food",label:"Food",custom:false},{id:"groceries",label:"Groceries",custom:false},
  {id:"shopping",label:"Shopping",custom:false},{id:"transportation",label:"Transportation",custom:false},
  {id:"housing",label:"Housing",custom:false},{id:"utilities",label:"Utilities",custom:false},
  {id:"healthcare",label:"Healthcare",custom:false},{id:"education",label:"Education",custom:false},
  {id:"entertainment",label:"Entertainment",custom:false},{id:"travel",label:"Travel",custom:false},
  {id:"family",label:"Family",custom:false},{id:"insurance",label:"Insurance",custom:false},
  {id:"personal-care",label:"Personal care",custom:false},{id:"other-expense",label:"Other",custom:false},
];
export const PAYMENT_METHODS = ["Cash","Bank transfer","Debit card","Credit card","UPI","Cheque","Online payment","Other"];
export const RECURRENCE_LABELS: Record<RecurrenceFrequency,string> = {daily:"Daily",weekly:"Weekly",monthly:"Monthly",quarterly:"Quarterly",yearly:"Yearly",custom:"Custom interval"};
export function newMoneyId(prefix:string):string{ if(typeof crypto!=="undefined"&&"randomUUID" in crypto) return `${prefix}-${crypto.randomUUID()}`; return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,9)}`; }
export const DEFAULT_MONEY_PREFERENCES: MoneyPreferences = {
  defaultCurrency:"INR", customExpenseCategories:[], reminderLeadDays:3,
  reminders:[
    {id:"money-reminder-bills",kind:"bill",label:"Upcoming bills",time:"09:00",enabled:true,leadDays:3},
    {id:"money-reminder-subscriptions",kind:"subscription",label:"Subscription renewals",time:"09:00",enabled:true,leadDays:3},
    {id:"money-reminder-income",kind:"income",label:"Expected income",time:"09:00",enabled:false,leadDays:1},
    {id:"money-reminder-loans",kind:"loan",label:"Loan payments",time:"09:00",enabled:false,leadDays:3},
    {id:"money-reminder-savings",kind:"savings",label:"Savings contributions",time:"09:00",enabled:false,leadDays:1},
    {id:"money-reminder-budget",kind:"budget",label:"Budget review",time:"10:00",enabled:false,leadDays:0},
  ],
};
/** Parse a user amount (e.g. "1,250.50") into integer minor units; null if invalid. */
export function parseAmountToMinor(value:string):number|null{
  const cleaned=value.trim().replace(/,/g,"");
  if(!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole,frac=""] = cleaned.split(".");
  const minor = Number(whole)*100 + Number((frac+"00").slice(0,2));
  return Number.isSafeInteger(minor) && minor>0 ? minor : null;
}
export function minorToInputValue(minor:number):string{
  const sign=minor<0?"-":""; const abs=Math.abs(minor);
  return `${sign}${Math.floor(abs/100)}.${String(abs%100).padStart(2,"0")}`;
}
export function formatMoney(minor:number,currency:string):string{
  try{ return new Intl.NumberFormat(undefined,{style:"currency",currency}).format(minor/100); }
  catch{ return `${currency} ${(minor/100).toFixed(2)}`; }
}
export function expenseCategoryLabel(cats:MoneyCategoryDefinition[],id:string):string{
  return cats.find(c=>c.id===id)?.label ?? id;
}
export function categoryLabelForKind(cats:MoneyCategoryDefinition[],kind:string,category:string):string{
  if(kind==="income") return INCOME_CATEGORY_LABELS[category] ?? category;
  if(kind==="refund") return "Refund";
  if(kind==="transfer") return "Transfer";
  return expenseCategoryLabel(cats,category);
}
