"use client";

import { Bell, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useNotificationPreferences } from "@/hooks/use-notification-preferences";
import {
  REMINDER_OFFSET_OPTIONS,
  reminderOffsetLabel,
} from "@/lib/reminders/preferences";
import type { TaskReminder } from "@/types/task";

function reminderId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `reminder-${crypto.randomUUID()}`;
  }
  return `reminder-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createTaskReminder(offsetMinutes: number): TaskReminder {
  return {
    id: reminderId(),
    enabled: true,
    offsetMinutes,
    customTime: null,
  };
}

export function TaskReminderFields({
  value,
  onChange,
}: {
  value: TaskReminder[];
  onChange: (reminders: TaskReminder[]) => void;
}) {
  const [preferences] = useNotificationPreferences();
  const activeCount = value.filter((reminder) => reminder.enabled).length;

  const update = (id: string, patch: Partial<TaskReminder>) => {
    onChange(
      value.map((reminder) =>
        reminder.id === id ? { ...reminder, ...patch } : reminder,
      ),
    );
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface-muted/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Bell className="size-4 text-accent" aria-hidden />
            Reminders
            {activeCount > 0 ? (
              <Badge tone="accent">{activeCount} active</Badge>
            ) : (
              <Badge tone="neutral">None</Badge>
            )}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">
            Times recalculate automatically when this activity moves.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            onChange([
              ...value,
              createTaskReminder(preferences.defaultReminderOffset),
            ])
          }
        >
          <Plus aria-hidden />
          Add reminder
        </Button>
      </div>

      {value.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border-strong/70 bg-surface px-3.5 py-3 text-xs text-foreground-muted">
          No reminders for this activity. The default is {reminderOffsetLabel(preferences.defaultReminderOffset).toLowerCase()}.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {value.map((reminder, index) => {
            const isCustom =
              reminder.customTime !== null ||
              !REMINDER_OFFSET_OPTIONS.some(
                (option) => option.value === reminder.offsetMinutes,
              );
            return (
              <li
                key={reminder.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-surface px-3.5 py-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                    <input
                      type="checkbox"
                      checked={reminder.enabled}
                      onChange={(event) =>
                        update(reminder.id, { enabled: event.target.checked })
                      }
                      className="size-4 accent-[var(--accent)]"
                    />
                    Reminder {index + 1}
                  </label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      onChange(value.filter((item) => item.id !== reminder.id))
                    }
                    className="ml-auto text-danger hover:bg-danger-soft hover:text-danger"
                    aria-label={`Remove reminder ${index + 1}`}
                  >
                    <Trash2 aria-hidden />
                    Remove
                  </Button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="When" htmlFor={`reminder-${reminder.id}`}>
                    <Select
                      id={`reminder-${reminder.id}`}
                      value={isCustom ? "custom" : String(reminder.offsetMinutes)}
                      disabled={!reminder.enabled}
                      onChange={(event) => {
                        if (event.target.value === "custom") {
                          update(reminder.id, {
                            offsetMinutes:
                              REMINDER_OFFSET_OPTIONS.some(
                                (option) =>
                                  option.value === reminder.offsetMinutes,
                              ) && reminder.offsetMinutes !== 0
                                ? reminder.offsetMinutes
                                : 20,
                            customTime: null,
                          });
                        } else {
                          update(reminder.id, {
                            offsetMinutes: Number(event.target.value),
                            customTime: null,
                          });
                        }
                      }}
                    >
                      {REMINDER_OFFSET_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                      <option value="custom">Custom…</option>
                    </Select>
                  </Field>
                  {isCustom ? (
                    <Field
                      label="Minutes before"
                      htmlFor={`reminder-custom-${reminder.id}`}
                    >
                      <Input
                        id={`reminder-custom-${reminder.id}`}
                        type="number"
                        min={0}
                        max={10080}
                        step={5}
                        value={reminder.offsetMinutes}
                        disabled={!reminder.enabled}
                        onChange={(event) =>
                          update(reminder.id, {
                            offsetMinutes: Math.max(
                              0,
                              Math.min(10080, Number(event.target.value)),
                            ),
                            customTime: null,
                          })
                        }
                      />
                    </Field>
                  ) : null}
                </div>
                {isCustom ? (
                  <Field
                    label="Or an exact reminder time on this day"
                    htmlFor={`reminder-time-${reminder.id}`}
                    hint="Leave blank to use the minutes-before value."
                  >
                    <Input
                      id={`reminder-time-${reminder.id}`}
                      type="time"
                      value={reminder.customTime ?? ""}
                      disabled={!reminder.enabled}
                      onChange={(event) =>
                        update(reminder.id, {
                          customTime: event.target.value || null,
                        })
                      }
                    />
                  </Field>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}