import type { CalendarEventColor } from "./calendar";
export interface FamilyMember {
  id: string; name: string; relationship: string;
  color: CalendarEventColor; avatarEmoji: string;
  /** Full date (yyyy-mm-dd) or month-day (mm-dd) if year is not recorded. */
  birthday: string | null; anniversary: string | null;
  phone: string; email: string; notes: string; additionalInfo: string;
  createdAt: string; updatedAt: string;
}
export const FAMILY_EVENT_TYPES = ["birthday","anniversary","gathering","school","medical","travel","personal","custom"] as const;
export type FamilyEventType = (typeof FAMILY_EVENT_TYPES)[number];
export type FamilyRecurrence = "none" | "daily" | "weekly" | "monthly" | "yearly";
export interface FamilyEvent {
  id: string; title: string; type: FamilyEventType; memberIds: string[];
  date: string; startTime: string; endTime: string; allDay: boolean;
  recurrence: FamilyRecurrence; description: string; notes: string;
  calendarEventId: string | null; createdAt: string; updatedAt: string;
}
export type FamilyReminderKind = "birthday" | "anniversary" | "event" | "household-task" | "appointment" | "bill";
export interface FamilyReminderConfig { id: string; kind: FamilyReminderKind; label: string; time: string; enabled: boolean; leadDays: number; }
export interface FamilyPreferences { reminders: FamilyReminderConfig[]; }
export interface MemberStats {
  memberId: string; tasksCompleted: number; tasksPending: number; tasksInProgress: number;
  upcomingEvents: number;
}
