import type { JournalCategory, JournalPreferences, WritingPromptCategory } from "../../types/journal";
export const MOODS = ["Happy","Excited","Calm","Motivated","Grateful","Neutral","Tired","Stressed","Sad","Anxious"] as const;
export const MOOD_TONES: Record<string,string> = {Happy:"bg-butter-soft text-butter border-butter/30",Excited:"bg-accent-soft text-accent border-accent/30",Calm:"bg-sky-soft text-sky border-sky/30",Motivated:"bg-accent-soft text-accent border-accent/30",Grateful:"bg-rose-soft text-rose border-rose/30",Neutral:"bg-surface-muted text-foreground-muted border-border",Tired:"bg-surface-muted text-foreground-muted border-border",Stressed:"bg-clay-soft text-clay border-clay/30",Sad:"bg-lilac-soft text-lilac border-lilac/30",Anxious:"bg-clay-soft text-clay border-clay/30"};
export const DEFAULT_JOURNAL_CATEGORIES: JournalCategory[] = [
  {id:"daily",label:"Daily Journal",custom:false},
  {id:"personal-growth",label:"Personal Growth",custom:false},
  {id:"career-work",label:"Career & Work",custom:false},
  {id:"family-relationships",label:"Family & Relationships",custom:false},
  {id:"health-wellness",label:"Health & Wellness",custom:false},
  {id:"travel-experiences",label:"Travel & Experiences",custom:false},
  {id:"learning-knowledge",label:"Learning & Knowledge",custom:false},
  {id:"achievements",label:"Achievements",custom:false},
  {id:"challenges",label:"Challenges",custom:false},
  {id:"ideas-thoughts",label:"Ideas & Thoughts",custom:false},
];
export const GRATITUDE_PROMPTS = [
  "What made you happy today?",
  "Who helped you today?",
  "What is one thing you appreciate?",
  "What positive experience did you have today?",
];
export const DEFAULT_REFLECTION_QUESTIONS: JournalPreferences["reflectionQuestions"] = {
  morning:["What are my priorities for today?","How do I want to feel today?","What is one thing I can do for future-me?"],
  evening:["What went well today?","What could have gone better?","What did I learn today?","What challenged me today?","What am I proud of?","What should I improve tomorrow?"],
  weekly:["What went well this week?","What did I learn this week?","What challenged me this week?","What am I proud of this week?","What are my priorities for next week?"],
  monthly:["What went well this month?","What did I learn this month?","What challenged me this month?","What am I most proud of this month?","What do I want next month to look like?"],
};
export const BUILTIN_PROMPTS: {id:string;text:string;category:WritingPromptCategory}[] = [
  {id:"builtin-1",text:"Describe a small moment from today that you do not want to forget.",category:"life-experiences"},
  {id:"builtin-2",text:"What is something you have changed your mind about recently?",category:"self-discovery"},
  {id:"builtin-3",text:"Write about a skill you would like to keep improving, and your next small step.",category:"personal-growth"},
  {id:"builtin-4",text:"What made work or study feel worthwhile this week?",category:"career"},
  {id:"builtin-5",text:"Describe someone who has made your life better, and why.",category:"relationships"},
  {id:"builtin-6",text:"List three ordinary things you are grateful for today.",category:"gratitude"},
  {id:"builtin-7",text:"What does your most productive day look like, hour by hour?",category:"productivity"},
  {id:"builtin-8",text:"Summarise something you learned recently in your own words.",category:"learning"},
  {id:"builtin-9",text:"Where would you like to be in one year? Describe an ordinary day there.",category:"future-planning"},
  {id:"builtin-10",text:"Write about a place that feels like yours, and what makes it so.",category:"life-experiences"},
  {id:"builtin-11",text:"What is a fear you have outgrown? What helped you move past it?",category:"self-discovery"},
  {id:"builtin-12",text:"What is one habit that is quietly making your life better?",category:"personal-growth"},
  {id:"builtin-13",text:"Describe a recent win at work or in your studies, however small.",category:"career"},
  {id:"builtin-14",text:"When did someone say something kind to you recently? How did it land?",category:"relationships"},
  {id:"builtin-15",text:"Who helped you today, and did you tell them you noticed?",category:"gratitude"},
  {id:"builtin-16",text:"What can you remove, simplify or stop doing this week?",category:"productivity"},
  {id:"builtin-17",text:"What question do you keep coming back to lately?",category:"learning"},
  {id:"builtin-18",text:"Plan a small, kind thing to do for yourself next month.",category:"future-planning"},
];
export const PROMPT_CATEGORY_LABELS: Record<WritingPromptCategory,string> = {"self-discovery":"Self-discovery","personal-growth":"Personal growth",career:"Career development",relationships:"Relationships",gratitude:"Gratitude",productivity:"Productivity",learning:"Learning","life-experiences":"Life experiences","future-planning":"Future planning"};
export function newJournalId(prefix:string):string{ if(typeof crypto!=="undefined"&&"randomUUID" in crypto) return `${prefix}-${crypto.randomUUID()}`; return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,9)}`; }
export const DEFAULT_JOURNAL_PREFERENCES: JournalPreferences = {
  customCategories:[], favouritePromptIds:[],
  reflectionQuestions: JSON.parse(JSON.stringify(DEFAULT_REFLECTION_QUESTIONS)) as JournalPreferences["reflectionQuestions"],
  reminders:[
    {id:"journal-reminder-daily",kind:"daily-journal",label:"Daily journaling",time:"21:00",enabled:false},
    {id:"journal-reminder-morning",kind:"morning-reflection",label:"Morning reflection",time:"08:00",enabled:false},
    {id:"journal-reminder-evening",kind:"evening-reflection",label:"Evening reflection",time:"21:30",enabled:false},
    {id:"journal-reminder-gratitude",kind:"daily-gratitude",label:"Daily gratitude",time:"20:30",enabled:false},
    {id:"journal-reminder-weekly",kind:"weekly-review",label:"Weekly review",time:"19:00",enabled:false},
    {id:"journal-reminder-monthly",kind:"monthly-reflection",label:"Monthly reflection",time:"10:00",enabled:false},
  ],
};
export function moodToneClass(mood:string|null):string{
  if(!mood)return "bg-surface-muted text-foreground-muted border-border";
  return MOOD_TONES[mood]??"bg-surface-muted text-foreground-muted border-border";
}
