"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTasks } from "@/hooks/use-tasks";
import { useCalendarEvents } from "@/lib/calendar/events-store";
import { useGoals } from "@/lib/goals/store";
import { useHabits, useHabitEntries } from "@/lib/habits/store";
import { useNotificationPreferences } from "@/hooks/use-notification-preferences";
import {
  collectDueEventReminders,
  collectDueReminders,
} from "@/lib/reminders/engine";
import { collectDueGoalHabitReminders } from "@/lib/reminders/goals-habits";
import { useHealthPreferences } from "@/hooks/use-health-preferences";
import { collectDueHealthReminders } from "@/lib/health/reminders";
import { useMoneyPreferences } from "@/hooks/use-money-preferences";
import { collectDueMoneyReminders } from "@/lib/money/reminders";
import { useMoneyBudgets, useRecurringTransactions, useSavingsGoals, useSubscriptions, useDebts } from "@/lib/money/store";
import { useFamilyPreferences } from "@/hooks/use-family-preferences";
import { collectDueFamilyReminders } from "@/lib/family/reminders";
import { useFamilyEvents, useFamilyMembers } from "@/lib/family/store";
import { useBookPreferences } from "@/hooks/use-book-preferences";
import { collectDueBooksReminders } from "@/lib/books/reminders";
import { useBooks, useReadingGoals, useReadingSessions, useScheduledReading } from "@/lib/books/store";
import { useJournalPreferences } from "@/hooks/use-journal-preferences";
import { collectDueJournalReminders } from "@/lib/journal/reminders";
import { useGratitudeEntries, useJournalEntries } from "@/lib/journal/store";
import { showBrowserNotification } from "@/lib/reminders/notifications";
import { playReminderSound } from "@/lib/reminders/sound";
import {
  deliveredKeySet,
  dismissReminder,
  markRemindersDelivered,
  readDeliveredReminders,
} from "@/lib/reminders/store";
import type {
  ActiveInAppReminder,
  ReminderMoment,
} from "@/types/reminders";

export function useReminderEngine() {
  const tasks = useTasks();
  const events = useCalendarEvents();
  const goals = useGoals();
  const habits = useHabits();
  const habitEntries = useHabitEntries();
  const [preferences] = useNotificationPreferences();
  const [healthPreferences] = useHealthPreferences();
  const [moneyPreferences] = useMoneyPreferences();
  const moneyRecurring = useRecurringTransactions();
  const moneySubscriptions = useSubscriptions();
  const moneyDebts = useDebts();
  const moneySavingsGoals = useSavingsGoals();
  const moneyBudgets = useMoneyBudgets();
  const [familyPreferences] = useFamilyPreferences();
  const familyMembers = useFamilyMembers();
  const familyEvents = useFamilyEvents();
  const [bookPreferences] = useBookPreferences();
  const allBooks = useBooks();
  const readingSessions = useReadingSessions();
  const readingGoals = useReadingGoals();
  const scheduledReading = useScheduledReading();
  const [journalPreferences] = useJournalPreferences();
  const journalEntries = useJournalEntries();
  const gratitudeEntries = useGratitudeEntries();
  const [activeReminders, setActiveReminders] = useState<
    ActiveInAppReminder[]
  >([]);
  const deliveredRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    deliveredRef.current = deliveredKeySet(readDeliveredReminders());
  }, []);

  const deliver = useCallback(
    (moment: ReminderMoment) => {
      let browserShown = false;
      if (preferences.browserNotifications) {
        browserShown = showBrowserNotification({
          title:
            moment.isOverdue
              ? `Overdue: ${moment.taskTitle}`
              : `Reminder: ${moment.taskTitle}`,
          body: moment.isOverdue
            ? `Scheduled ${moment.taskStartTime}–${moment.taskEndTime}. This task is still open.`
            : `${moment.taskDate} · ${moment.taskStartTime}–${moment.taskEndTime}`,
          taskId: moment.taskId,
          tag: moment.key,
        });
      }
      if (preferences.soundEnabled) {
        void playReminderSound(preferences.soundId, preferences.volume);
      }
      if (preferences.inAppReminders) {
        const entry: ActiveInAppReminder = {
          ...moment,
          deliveredAt: new Date().toISOString(),
          browserShown,
        };
        setActiveReminders((previous) => {
          if (previous.some((item) => item.key === entry.key)) return previous;
          return [entry, ...previous].slice(0, 8);
        });
      }
    },
    [preferences],
  );

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const due = [
        ...collectDueReminders(tasks, now, preferences, deliveredRef.current),
        ...collectDueEventReminders(
          events,
          now,
          preferences,
          deliveredRef.current,
        ),
        ...collectDueGoalHabitReminders(
          goals,
          habits,
          habitEntries,
          now,
          preferences,
          deliveredRef.current,
          todayKey,
        ),
        ...collectDueHealthReminders(
          healthPreferences,
          preferences,
          now,
          deliveredRef.current,
          todayKey,
        ),
        ...collectDueJournalReminders(
          journalPreferences,
          { entries: journalEntries, gratitude: gratitudeEntries },
          preferences,
          now,
          deliveredRef.current,
          todayKey,
        ),
        ...collectDueBooksReminders(
          bookPreferences,
          { sessions: readingSessions, scheduled: scheduledReading, goals: readingGoals, books: allBooks },
          preferences,
          now,
          deliveredRef.current,
          todayKey,
        ),
        ...collectDueFamilyReminders(
          familyPreferences,
          { members: familyMembers, events: familyEvents, tasks, recurringBills: moneyRecurring },
          preferences,
          now,
          deliveredRef.current,
          todayKey,
        ),
        ...collectDueMoneyReminders(
          moneyPreferences,
          { recurring: moneyRecurring, subscriptions: moneySubscriptions, debts: moneyDebts, savingsGoals: moneySavingsGoals, budgets: moneyBudgets },
          preferences,
          now,
          deliveredRef.current,
          todayKey,
        ),
      ];
      if (due.length === 0) return;
      const next = markRemindersDelivered(
        due.map((moment) => ({ key: moment.key })),
      );
      deliveredRef.current = deliveredKeySet(next);
      due.forEach(deliver);
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [tasks, events, goals, habits, habitEntries, preferences, healthPreferences, moneyPreferences, moneyRecurring, moneySubscriptions, moneyDebts, moneySavingsGoals, moneyBudgets, familyPreferences, familyMembers, familyEvents, bookPreferences, allBooks, readingSessions, readingGoals, scheduledReading, journalPreferences, journalEntries, gratitudeEntries, deliver]);

  const dismiss = useCallback((key: string) => {
    dismissReminder(key);
    setActiveReminders((previous) =>
      previous.filter((item) => item.key !== key),
    );
  }, []);

  const clear = useCallback((key: string) => {
    setActiveReminders((previous) =>
      previous.filter((item) => item.key !== key),
    );
  }, []);

  return { activeReminders, dismiss, clear };
}