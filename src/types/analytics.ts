import type { DayTask } from "./task";
import type { Goal, Habit, HabitEntry } from "./goals";
import type { HealthActivity, MealRecord, SleepRecord, WaterEntry, BodyMeasurement } from "./health";
import type { MoneyTransaction, MoneyBudget, SavingsGoal, SavingsContribution, Subscription, RecurringTransaction, DebtRecord } from "./money";
import type { Book, ReadingSession, ReadingGoal } from "./books";
import type { JournalEntry, MoodRecord, GratitudeEntry, ReflectionEntry } from "./journal";
import type { FamilyMember, FamilyEvent } from "./family";
import type { FocusSession } from "./focus";
import type { CalendarEvent } from "./calendar";

export interface AnalyticsSnapshot {
  tasks: DayTask[]; goals: Goal[]; habits: Habit[]; habitEntries: HabitEntry[];
  healthActivities: HealthActivity[]; waterEntries: WaterEntry[]; sleepRecords: SleepRecord[];
  meals: MealRecord[]; measurements: BodyMeasurement[];
  transactions: MoneyTransaction[]; budgets: MoneyBudget[]; savingsGoals: SavingsGoal[];
  savingsContributions: SavingsContribution[]; subscriptions: Subscription[];
  recurring: RecurringTransaction[]; debts: DebtRecord[];
  books: Book[]; readingSessions: ReadingSession[]; readingGoals: ReadingGoal[];
  journalEntries: JournalEntry[]; moods: MoodRecord[]; gratitude: GratitudeEntry[]; reflections: ReflectionEntry[];
  familyMembers: FamilyMember[]; familyEvents: FamilyEvent[];
  focusSessions: FocusSession[]; calendarEvents: CalendarEvent[];
}
export type AnalyticsRangeKind = "today" | "week" | "month" | "year" | "custom";
export interface AnalyticsPeriod { start: string; end: string; prevStart: string; prevEnd: string; label: string; }
export type AnalyticsSectionId = "overview"|"productivity"|"time"|"goals-habits"|"health"|"money"|"reading"|"journal"|"family"|"scorecard"|"trends"|"insights"|"reports"|"settings";
export interface AnalyticsPreferences {
  enabledSections: AnalyticsSectionId[];
  sectionOrder: AnalyticsSectionId[];
  scorecardEnabled: boolean;
  scorecardCategories: string[];
  dismissedInsightKeys: string[];
  includeSensitiveInExport: boolean;
}
export interface Insight { key: string; category: string; text: string; support: string; }
export interface ComparisonRow { metric: string; current: number|null; previous: number|null; unit: string; }
