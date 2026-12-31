export interface JournalCategory { id: string; label: string; custom: boolean; }
export type JournalEntryStatus = "draft" | "complete";
export interface JournalEntry {
  id: string; title: string; content: string; date: string; time: string;
  status: JournalEntryStatus; categoryId: string; mood: string | null;
  tags: string[]; favourite: boolean;
  goalId: string | null; bookId: string | null;
  /** Local downscaled image data URLs (never uploaded). */
  attachments: string[];
  createdAt: string; updatedAt: string;
}
export interface MoodRecord {
  id: string; date: string; mood: string; note: string; entryId: string | null;
  createdAt: string; updatedAt: string;
}
export interface GratitudeEntry {
  id: string; date: string; items: string[]; note: string; entryId: string | null;
  createdAt: string; updatedAt: string;
}
export type ReflectionKind = "morning" | "evening" | "weekly" | "monthly";
export interface ReflectionAnswer { question: string; answer: string; }
export interface ReflectionEntry {
  id: string; kind: ReflectionKind; date: string; answers: ReflectionAnswer[];
  createdAt: string; updatedAt: string;
}
export type WritingPromptCategory = "self-discovery"|"personal-growth"|"career"|"relationships"|"gratitude"|"productivity"|"learning"|"life-experiences"|"future-planning";
export interface WritingPrompt {
  id: string; text: string; category: WritingPromptCategory; custom: boolean; favourite: boolean;
  createdAt: string; updatedAt: string;
}
export interface PersonalMemory {
  id: string; title: string; description: string; date: string; tags: string[];
  favourite: boolean; photo: string | null; calendarEventId: string | null;
  createdAt: string; updatedAt: string;
}
export type JournalReminderKind = "daily-journal"|"morning-reflection"|"evening-reflection"|"daily-gratitude"|"weekly-review"|"monthly-reflection";
export interface JournalReminderConfig { id: string; kind: JournalReminderKind; label: string; time: string; enabled: boolean; }
export interface JournalPreferences {
  customCategories: JournalCategory[];
  favouritePromptIds: string[];
  reflectionQuestions: Record<ReflectionKind,string[]>;
  reminders: JournalReminderConfig[];
}
