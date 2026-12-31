"use client";

import { Bell, Volume2 } from "lucide-react";
import { useSyncExternalStore, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useNotificationPreferences } from "@/hooks/use-notification-preferences";
import {
  REMINDER_OFFSET_OPTIONS,
  reminderOffsetLabel,
} from "@/lib/reminders/preferences";
import {
  notificationPermission,
  requestNotificationPermission,
  showBrowserNotification,
  type BrowserNotificationPermission,
} from "@/lib/reminders/notifications";
import { playReminderSound, primeAudio } from "@/lib/reminders/sound";
import type { ReminderSoundId } from "@/types/reminders";

const SOUNDS: { id: ReminderSoundId; label: string; description: string }[] = [
  { id: "chime", label: "Chime", description: "Three gentle rising notes" },
  { id: "bell", label: "Bell", description: "A soft, clear bell" },
  { id: "pulse", label: "Pulse", description: "Two short rhythmic pulses" },
];

function ToggleRow({
  id,
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-border bg-surface px-4 py-3"
    >
      <span>
        <span className="block text-sm font-medium text-foreground">{label}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-foreground-muted">
          {description}
        </span>
      </span>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 size-4 shrink-0 accent-[var(--accent)]"
      />
    </label>
  );
}

export function NotificationSettings() {
  const [preferences, setPreferences, reset] = useNotificationPreferences();
  const [permissionOverride, setPermissionOverride] =
    useState<BrowserNotificationPermission | null>(null);
  const permissionFromBrowser = useSyncExternalStore(
    () => () => {},
    notificationPermission,
    () => "unsupported" as BrowserNotificationPermission,
  );
  const permission = permissionOverride ?? permissionFromBrowser;
  const [message, setMessage] = useState("");

  const update = <K extends keyof typeof preferences>(
    key: K,
    value: (typeof preferences)[K],
  ) => setPreferences((previous) => ({ ...previous, [key]: value }));

  const toggleBrowser = async (enabled: boolean) => {
    setMessage("");
    if (!enabled) {
      update("browserNotifications", false);
      return;
    }
    const current = notificationPermission();
    if (current === "unsupported") {
      setMessage(
        "This browser does not support the Notification API. In-app reminders will still work.",
      );
      return;
    }
    if (current === "denied") {
      setPermissionOverride("denied");
      setMessage(
        "Browser notifications are blocked. Enable them in your browser's site settings, then try again.",
      );
      return;
    }
    const result =
      current === "granted"
        ? "granted"
        : await requestNotificationPermission();
    setPermissionOverride(result);
    if (result === "granted") {
      update("browserNotifications", true);
      setMessage(
        "Browser notifications enabled. DayFlow will notify you while it is open in your browser.",
      );
    } else {
      update("browserNotifications", false);
      setMessage(
        "Permission was not granted. In-app reminders remain available.",
      );
    }
  };

  const previewSound = async () => {
    const ready = await primeAudio();
    if (!ready) {
      setMessage("Audio is blocked until you interact with the page. Try again.");
      return;
    }
    await playReminderSound(preferences.soundId, preferences.volume);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Notifications &amp; reminders</CardTitle>
            <CardDescription>
              Local task reminders, optional browser notifications and
              generated sound alerts. Nothing is sent to a server.
            </CardDescription>
          </div>
          <Badge tone="accent">Saved locally</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <section className="grid gap-3 md:grid-cols-2">
          <ToggleRow
            id="reminders-enabled"
            label="Task reminders"
            description="Evaluate reminder times while DayFlow is open."
            checked={preferences.remindersEnabled}
            onChange={(checked) => update("remindersEnabled", checked)}
          />
          <ToggleRow
            id="in-app-reminders"
            label="In-app reminders"
            description="Show a reliable reminder card inside DayFlow."
            checked={preferences.inAppReminders}
            onChange={(checked) => update("inAppReminders", checked)}
          />
          <ToggleRow
            id="browser-notifications"
            label="Browser notifications"
            description="Use the standard Notification API when permission is granted."
            checked={preferences.browserNotifications}
            onChange={(checked) => void toggleBrowser(checked)}
          />
          <ToggleRow
            id="sound-enabled"
            label="Sound alerts"
            description="Play a locally generated sound for reminders."
            checked={preferences.soundEnabled}
            onChange={(checked) => update("soundEnabled", checked)}
          />
        </section>

        {message ? (
          <p
            role="status"
            className="rounded-lg border border-sky/30 bg-sky-soft/50 px-4 py-3 text-xs leading-relaxed text-foreground-muted"
          >
            {message}
          </p>
        ) : null}

        <div className="rounded-lg border border-border bg-surface-muted/35 px-4 py-3">
          <p className="flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
            <Bell className="size-3.5" aria-hidden />
            Permission:{" "}
            <strong className="font-medium text-foreground">
              {permission === "unsupported"
                ? "Not supported"
                : permission === "granted"
                  ? "Granted"
                  : permission === "denied"
                    ? "Denied"
                    : "Not requested"}
            </strong>
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-foreground-muted">
            Permission is requested only when you enable browser notifications.
            Reminders use local task data. Browsers may suspend background tabs,
            and notifications cannot be guaranteed while DayFlow is completely
            closed.
          </p>
          {permission === "granted" ? (
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() =>
                showBrowserNotification({
                  title: "DayFlow test notification",
                  body: "Browser notifications are working on this device.",
                  taskId: "test",
                  tag: "dayflow-test",
                })
              }
            >
              Send test notification
            </Button>
          ) : null}
        </div>

        <section>
          <h4 className="text-sm font-semibold text-foreground">Sound</h4>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {SOUNDS.map((sound) => (
              <label
                key={sound.id}
                className={`cursor-pointer rounded-lg border px-4 py-3 ${
                  preferences.soundId === sound.id
                    ? "border-accent bg-accent-soft/50"
                    : "border-border bg-surface"
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <input
                    type="radio"
                    name="reminder-sound"
                    checked={preferences.soundId === sound.id}
                    onChange={() => update("soundId", sound.id)}
                    className="size-4 accent-[var(--accent)]"
                  />
                  {sound.label}
                </span>
                <span className="mt-1 block text-xs text-foreground-muted">
                  {sound.description}
                </span>
              </label>
            ))}
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <Field
              label={`Volume · ${Math.round(preferences.volume * 100)}%`}
              htmlFor="reminder-volume"
            >
              <input
                id="reminder-volume"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={preferences.volume}
                onChange={(event) =>
                  update("volume", Number(event.target.value))
                }
                className="h-10 w-full accent-[var(--accent)]"
              />
            </Field>
            <Button variant="secondary" onClick={() => void previewSound()}>
              <Volume2 aria-hidden />
              Preview sound
            </Button>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <Field
            label="Default reminder"
            htmlFor="default-reminder"
            hint="Used when you add a reminder to a task."
          >
            <Select
              id="default-reminder"
              value={preferences.defaultReminderOffset}
              onChange={(event) =>
                update("defaultReminderOffset", Number(event.target.value))
              }
            >
              {REMINDER_OFFSET_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Overdue task reminders"
            htmlFor="overdue-reminders"
            hint="Only applies to tasks that already have a reminder configured."
          >
            <Select
              id="overdue-reminders"
              value={preferences.overdueReminders}
              onChange={(event) =>
                update(
                  "overdueReminders",
                  event.target.value as typeof preferences.overdueReminders,
                )
              }
            >
              <option value="off">Off — never remind after the end</option>
              <option value="once">Once — the first time it is overdue</option>
              <option value="daily">Daily — once per day while overdue</option>
            </Select>
          </Field>
          <Field
            label="When a task is rescheduled"
            htmlFor="rescheduled-reminders"
          >
            <Select
              id="rescheduled-reminders"
              value={preferences.rescheduledReminders}
              onChange={(event) =>
                update(
                  "rescheduledReminders",
                  event.target.value as typeof preferences.rescheduledReminders,
                )
              }
            >
              <option value="recalculate">
                Recalculate all reminder times
              </option>
              <option value="at-time-only">
                Only remind at the new scheduled time
              </option>
            </Select>
          </Field>
          <div className="flex flex-col gap-3">
            <ToggleRow
              id="quiet-hours-enabled"
              label="Quiet hours"
              description="Suppress reminders during this window."
              checked={preferences.quietHours.enabled}
              onChange={(checked) =>
                update("quietHours", {
                  ...preferences.quietHours,
                  enabled: checked,
                })
              }
            />
            <div className="grid grid-cols-2 gap-2">
              <Field label="From" htmlFor="quiet-start">
                <Input
                  id="quiet-start"
                  type="time"
                  value={preferences.quietHours.start}
                  disabled={!preferences.quietHours.enabled}
                  onChange={(event) =>
                    update("quietHours", {
                      ...preferences.quietHours,
                      start: event.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Until" htmlFor="quiet-end">
                <Input
                  id="quiet-end"
                  type="time"
                  value={preferences.quietHours.end}
                  disabled={!preferences.quietHours.enabled}
                  onChange={(event) =>
                    update("quietHours", {
                      ...preferences.quietHours,
                      end: event.target.value,
                    })
                  }
                />
              </Field>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs leading-relaxed text-foreground-muted">
            Default reminder: {reminderOffsetLabel(preferences.defaultReminderOffset)}.
          </p>
          <Button variant="ghost" size="sm" onClick={reset}>
            Restore notification defaults
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}