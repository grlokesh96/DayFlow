"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bell, Check, ExternalLink, X } from "lucide-react";
import { motionTransition, motionVariants, popVariants } from "@/lib/motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useReminderEngine } from "@/hooks/use-reminder-engine";
import { openReminderTarget } from "@/lib/reminders/notifications";
import { setTaskStatus } from "@/hooks/use-tasks";
import { formatTime } from "@/lib/task-utils";
import { priorityById } from "@/config/tasks";

export function ReminderCenter() {
  const reduceMotion = useReducedMotion();
  const { activeReminders, dismiss, clear } = useReminderEngine();

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-24 z-[55] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 sm:bottom-6"
      aria-live="polite"
      aria-label="Reminders"
    >
      <AnimatePresence initial={false}>
        {activeReminders.map((reminder) => (
          <motion.div
            key={reminder.key}
            layout
            variants={motionVariants(reduceMotion, popVariants)}
            initial="hidden"
            animate="show"
            exit="exit"
            transition={motionTransition("normal", reduceMotion)}
            className="pointer-events-auto rounded-xl border border-border bg-surface-raised p-4 shadow-lifted"
            role="status"
          >
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                <Bell className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-semibold text-foreground">
                    {reminder.isOverdue ? "Overdue" : "Reminder"}
                  </p>
                  <Badge tone={priorityById(reminder.priority).badgeTone}>
                    {priorityById(reminder.priority).label}
                  </Badge>
                  {reminder.browserShown ? (
                    <Badge tone="neutral">Browser notified</Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-sm font-medium text-foreground">
                  {reminder.taskTitle}
                </p>
                <p className="mt-0.5 text-xs text-foreground-muted">
                  {reminder.taskDate} · {formatTime(reminder.taskStartTime)}–{formatTime(reminder.taskEndTime)}
                {reminder.kind === "event" ? " · Calendar event" : ""}
                  {reminder.isOverdue ? " · still open" : ""}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => dismiss(reminder.key)}
                aria-label={`Dismiss reminder for ${reminder.taskTitle}`}
                className="-mt-1 -mr-1 size-8"
              >
                <X aria-hidden />
              </Button>
            </div>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setTaskStatus(reminder.taskId, "completed");
                  clear(reminder.key);
                }}
              >
                <Check aria-hidden />
                Mark complete
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  openReminderTarget({
                    kind: reminder.kind,
                    taskId: reminder.taskId,
                  });
                  clear(reminder.key);
                }}
              >
                <ExternalLink aria-hidden />
                Open task
              </Button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}