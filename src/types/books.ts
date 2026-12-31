export const BOOK_STATUSES = ["want-to-read","not-started","currently-reading","completed","on-hold","abandoned"] as const;
export type BookStatus = (typeof BOOK_STATUSES)[number];
export type BookPriority = "low" | "medium" | "high";
export interface Book {
  id: string; title: string; author: string; isbn: string; genre: string;
  description: string; publisher: string; publicationYear: number | null;
  pages: number; currentPage: number; coverImage: string | null;
  status: BookStatus; priority: BookPriority;
  dateAdded: string; startDate: string | null; completionDate: string | null;
  rating: number | null; review: string; favourite: boolean; recommended: boolean;
  collectionIds: string[]; tags: string[];
  createdAt: string; updatedAt: string;
}
export interface BookCollection { id: string; name: string; description: string; createdAt: string; updatedAt: string; }
export type ReadingSessionStatus = "running" | "paused" | "finished";
export interface ReadingSession {
  id: string; bookId: string | null;
  startedAt: string; endedAt: string | null; pausedAt: string | null; totalPausedMs: number;
  status: ReadingSessionStatus; pagesRead: number; startPage: number | null; endPage: number | null;
  notes: string; scheduledDate: string | null; calendarEventId: string | null;
  createdAt: string; updatedAt: string;
}
export type ReadingNoteKind = "note" | "journal";
export interface ReadingNote {
  id: string; kind: ReadingNoteKind; bookId: string | null; title: string; content: string;
  chapter: string; learned: string; ideas: string; takeaways: string; questions: string; reflections: string;
  tags: string[]; date: string; createdAt: string; updatedAt: string;
}
export type ReadingGoalKind = "books" | "minutes" | "pages" | "custom";
export interface ReadingGoal {
  id: string; name: string; kind: ReadingGoalKind; targetValue: number; unit: string;
  periodStart: string; periodEnd: string | null; goalId: string | null;
  status: "active" | "paused" | "completed"; createdAt: string; updatedAt: string;
}
export interface ScheduledReading {
  id: string; bookId: string | null; title: string; date: string; startTime: string; endTime: string;
  recurrence: "none" | "daily" | "weekly" | "monthly"; calendarEventId: string | null;
  createdAt: string; updatedAt: string;
}
export type ReadingReminderKind = "daily" | "scheduled" | "weekly-goal" | "milestone" | "unfinished";
export interface ReadingReminderConfig { id: string; kind: ReadingReminderKind; label: string; time: string; enabled: boolean; }
export interface BookPreferences {
  dailyReadingTargetMinutes: number; customGenres: string[];
  reminders: ReadingReminderConfig[];
}
