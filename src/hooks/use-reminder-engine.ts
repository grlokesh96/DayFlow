"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTasks } from "@/hooks/use-tasks";
import { useCalendarEvents } from "@/lib/calendar/events-store";
import { useNotificationPreferences } from "@/hooks/use-notification-preferences";
import {
  collectDueEventReminders,
  collectDueReminders,
} from "@/lib/reminders/engine";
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
  const [preferences] = useNotificationPreferences();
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
      const due = [
        ...collectDueReminders(tasks, now, preferences, deliveredRef.current),
        ...collectDueEventReminders(
          events,
          now,
          preferences,
          deliveredRef.current,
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
  }, [tasks, events, preferences, deliver]);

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