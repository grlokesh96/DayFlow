import type { AnalyticsPreferences, AnalyticsSectionId } from "../../types/analytics";
export const ANALYTICS_SECTIONS: {id:AnalyticsSectionId;label:string}[] = [
  {id:"overview",label:"Overview"},{id:"productivity",label:"Productivity"},{id:"time",label:"Time Management"},
  {id:"goals-habits",label:"Goals & Habits"},{id:"health",label:"Health"},{id:"money",label:"Money"},
  {id:"reading",label:"Reading"},{id:"journal",label:"Journal"},{id:"family",label:"Family"},
  {id:"scorecard",label:"Life Scorecard"},{id:"trends",label:"Trends & Comparisons"},
  {id:"insights",label:"Personal Insights"},{id:"reports",label:"Reports & Export"},{id:"settings",label:"Settings"},
];
export const SCORE_CATEGORIES = ["productivity","time","goals","habits","health","money","reading","journal","family"];
export const DEFAULT_ANALYTICS_PREFERENCES: AnalyticsPreferences = {
  enabledSections: ANALYTICS_SECTIONS.map(s=>s.id),
  sectionOrder: ANALYTICS_SECTIONS.map(s=>s.id),
  scorecardEnabled: true,
  scorecardCategories: [...SCORE_CATEGORIES],
  dismissedInsightKeys: [],
  includeSensitiveInExport: false,
};
const VALID=new Set(ANALYTICS_SECTIONS.map(s=>s.id));
export function sanitizeAnalyticsPreferences(raw:unknown):AnalyticsPreferences{
  const d=DEFAULT_ANALYTICS_PREFERENCES;
  if(typeof raw!=="object"||raw===null)return{...d,enabledSections:[...d.enabledSections],sectionOrder:[...d.sectionOrder],scorecardCategories:[...d.scorecardCategories],dismissedInsightKeys:[]};
  const v=raw as Record<string,unknown>;
  const cleanIds=(arr:unknown)=>{
    if(!Array.isArray(arr))return null;
    const out:AnalyticsSectionId[]=[];
    for(const x of arr)if(typeof x==="string"&&VALID.has(x as AnalyticsSectionId)&&!out.includes(x as AnalyticsSectionId))out.push(x as AnalyticsSectionId);
    return out.length?out:null;
  };
  const enabled=cleanIds(v.enabledSections)??[...d.enabledSections];
  const order=cleanIds(v.sectionOrder)??[...d.sectionOrder];
  for(const id of d.sectionOrder)if(!order.includes(id))order.push(id);
  // Settings is always available so users can recover hidden sections.
  if(!enabled.includes("settings"))enabled.push("settings");
  const cats=Array.isArray(v.scorecardCategories)?v.scorecardCategories.filter((x):x is string=>typeof x==="string"&&SCORE_CATEGORIES.includes(x)): [...d.scorecardCategories];
  return{
    enabledSections:enabled, sectionOrder:order,
    scorecardEnabled:v.scorecardEnabled!==false,
    scorecardCategories:cats.length?cats:[],
    dismissedInsightKeys:Array.isArray(v.dismissedInsightKeys)?v.dismissedInsightKeys.filter((x):x is string=>typeof x==="string").slice(-200):[],
    includeSensitiveInExport:v.includeSensitiveInExport===true,
  };
}
