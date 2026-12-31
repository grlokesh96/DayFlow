"use client";

import { RotateCcw } from "lucide-react";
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
import { useSchedulingPreferences } from "@/hooks/use-scheduling-preferences";
import { ALL_DAYS, periodLabel } from "@/lib/scheduling/preferences";
import type {
  SchedulingPeriodId,
  SchedulingPreferences,
} from "@/types/scheduling";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const PERIOD_IDS: SchedulingPeriodId[] = ["morning", "afternoon", "evening"];

function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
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
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 size-4 shrink-0 accent-[var(--accent)]"
      />
    </label>
  );
}

function NumberField({
  id,
  label,
  value,
  min,
  max,
  step = 5,
  suffix,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  return (
    <Field label={label} htmlFor={id} hint={suffix}>
      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </Field>
  );
}

export function SchedulingSettings() {
  const [preferences, setPreferences, resetPreferences] =
    useSchedulingPreferences();

  const update = <K extends keyof SchedulingPreferences>(
    key: K,
    value: SchedulingPreferences[K],
  ) => setPreferences((previous) => ({ ...previous, [key]: value }));

  const updatePeriod = (
    period: SchedulingPeriodId,
    patch: Partial<SchedulingPreferences["periods"][SchedulingPeriodId]>,
  ) =>
    setPreferences((previous) => ({
      ...previous,
      periods: {
        ...previous.periods,
        [period]: { ...previous.periods[period], ...patch },
      },
    }));

  const toggleWorkingDay = (day: number) => {
    const next = preferences.workingDays.includes(day)
      ? preferences.workingDays.filter((value) => value !== day)
      : [...preferences.workingDays, day].sort((a, b) => a - b);
    update("workingDays", next);
  };

  const toggleFocusPeriod = (period: SchedulingPeriodId) => {
    const next = preferences.focusPeriods.includes(period)
      ? preferences.focusPeriods.filter((value) => value !== period)
      : [...preferences.focusPeriods, period];
    update("focusPeriods", next);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Intelligent scheduling</CardTitle>
            <CardDescription>
              These constraints guide Plan My Day. Preferences save on this
              device automatically and work offline.
            </CardDescription>
          </div>
          <Badge tone="accent">Saved locally</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <section aria-labelledby="availability-settings">
          <h4
            id="availability-settings"
            className="text-sm font-semibold text-foreground"
          >
            Daily availability
          </h4>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Day starts" htmlFor="pref-day-start">
              <Input
                id="pref-day-start"
                type="time"
                value={preferences.dayStart}
                onChange={(event) => update("dayStart", event.target.value)}
              />
            </Field>
            <Field label="Day ends" htmlFor="pref-day-end">
              <Input
                id="pref-day-end"
                type="time"
                value={preferences.dayEnd}
                onChange={(event) => update("dayEnd", event.target.value)}
              />
            </Field>
            <Field
              label="Preferred work starts"
              htmlFor="pref-work-start"
              hint="Used to rank slots, not as a hard limit."
            >
              <Input
                id="pref-work-start"
                type="time"
                value={preferences.preferredWorkStart}
                onChange={(event) =>
                  update("preferredWorkStart", event.target.value)
                }
              />
            </Field>
            <Field label="Preferred work ends" htmlFor="pref-work-end">
              <Input
                id="pref-work-end"
                type="time"
                value={preferences.preferredWorkEnd}
                onChange={(event) =>
                  update("preferredWorkEnd", event.target.value)
                }
              />
            </Field>
          </div>

          <fieldset className="mt-4">
            <legend className="text-sm font-medium text-foreground">
              Working days
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {ALL_DAYS.map((day) => {
                const selected = preferences.workingDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleWorkingDay(day)}
                    className={`h-9 min-w-12 rounded-full border px-3 text-xs font-medium transition-colors ${
                      selected
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border bg-surface text-foreground-muted hover:text-foreground"
                    }`}
                  >
                    {DAY_LABELS[day]}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </section>

        <section aria-labelledby="period-settings">
          <h4
            id="period-settings"
            className="text-sm font-semibold text-foreground"
          >
            Available periods
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
            Only enabled periods are used for flexible scheduling.
          </p>
          <div className="mt-3 grid gap-3 lg:grid-cols-3">
            {PERIOD_IDS.map((period) => {
              const config = preferences.periods[period];
              return (
                <div
                  key={period}
                  className="rounded-lg border border-border bg-surface p-4"
                >
                  <label className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-foreground">
                      {periodLabel(period)}
                    </span>
                    <input
                      type="checkbox"
                      checked={config.enabled}
                      onChange={(event) =>
                        updatePeriod(period, { enabled: event.target.checked })
                      }
                      className="size-4 accent-[var(--accent)]"
                      aria-label={`${periodLabel(period)} availability`}
                    />
                  </label>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Input
                      type="time"
                      aria-label={`${periodLabel(period)} starts`}
                      value={config.start}
                      disabled={!config.enabled}
                      onChange={(event) =>
                        updatePeriod(period, { start: event.target.value })
                      }
                    />
                    <Input
                      type="time"
                      aria-label={`${periodLabel(period)} ends`}
                      value={config.end}
                      disabled={!config.enabled}
                      onChange={(event) =>
                        updatePeriod(period, { end: event.target.value })
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="break-settings">
          <h4
            id="break-settings"
            className="text-sm font-semibold text-foreground"
          >
            Lunch, breaks and buffers
          </h4>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <ToggleRow
              id="pref-lunch-enabled"
              label="Protect lunch"
              description="Lunch is removed from availability before planning."
              checked={preferences.lunch.enabled}
              onChange={(checked) =>
                update("lunch", { ...preferences.lunch, enabled: checked })
              }
            />
            <ToggleRow
              id="pref-auto-breaks"
              label="Automatic breaks"
              description="Insert short or long breaks after extended focus."
              checked={preferences.autoBreaks}
              onChange={(checked) => update("autoBreaks", checked)}
            />
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Lunch starts" htmlFor="pref-lunch-start">
              <Input
                id="pref-lunch-start"
                type="time"
                value={preferences.lunch.start}
                disabled={!preferences.lunch.enabled}
                onChange={(event) =>
                  update("lunch", {
                    ...preferences.lunch,
                    start: event.target.value,
                  })
                }
              />
            </Field>
            <Field label="Lunch ends" htmlFor="pref-lunch-end">
              <Input
                id="pref-lunch-end"
                type="time"
                value={preferences.lunch.end}
                disabled={!preferences.lunch.enabled}
                onChange={(event) =>
                  update("lunch", {
                    ...preferences.lunch,
                    end: event.target.value,
                  })
                }
              />
            </Field>
            <NumberField
              id="pref-break-duration"
              label="Short break"
              value={preferences.breakDuration}
              min={0}
              max={120}
              suffix="Minutes"
              onChange={(value) => update("breakDuration", value)}
            />
            <NumberField
              id="pref-long-break"
              label="Long break"
              value={preferences.longBreakDuration}
              min={0}
              max={180}
              suffix="Minutes"
              onChange={(value) => update("longBreakDuration", value)}
            />
            <NumberField
              id="pref-long-after"
              label="Long break after"
              value={preferences.longBreakAfter}
              min={30}
              max={720}
              suffix="Focused minutes"
              onChange={(value) => update("longBreakAfter", value)}
            />
            <NumberField
              id="pref-buffer"
              label="Buffer between activities"
              value={preferences.bufferMinutes}
              min={0}
              max={120}
              suffix="Minutes"
              onChange={(value) => update("bufferMinutes", value)}
            />
            <NumberField
              id="pref-max-consecutive"
              label="Max consecutive work"
              value={preferences.maxConsecutiveWork}
              min={15}
              max={720}
              suffix="Minutes before a break"
              onChange={(value) => update("maxConsecutiveWork", value)}
            />
            <NumberField
              id="pref-max-workload"
              label="Max daily workload"
              value={preferences.maxDailyWorkload}
              min={30}
              max={1440}
              step={15}
              suffix="Minutes scheduled per day"
              onChange={(value) => update("maxDailyWorkload", value)}
            />
          </div>
        </section>

        <section aria-labelledby="task-scheduling-settings">
          <h4
            id="task-scheduling-settings"
            className="text-sm font-semibold text-foreground"
          >
            Task preferences
          </h4>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <NumberField
              id="pref-default-duration"
              label="Default task duration"
              value={preferences.preferredTaskDuration}
              min={5}
              max={480}
              suffix="Minutes"
              onChange={(value) => update("preferredTaskDuration", value)}
            />
            <Field
              label="Drag-and-drop snapping"
              htmlFor="pref-snap-interval"
              hint="Also used by the keyboard move controls."
            >
              <Select
                id="pref-snap-interval"
                value={preferences.snapInterval}
                onChange={(event) =>
                  update(
                    "snapInterval",
                    Number(event.target.value) === 30 ? 30 : 15,
                  )
                }
              >
                <option value={15}>15-minute intervals</option>
                <option value={30}>30-minute intervals</option>
              </Select>
            </Field>
            <NumberField
              id="pref-min-gap"
              label="Minimum free-time gap"
              value={preferences.minFreeGap}
              min={0}
              max={240}
              suffix="Shorter gaps are left alone"
              onChange={(value) => update("minFreeGap", value)}
            />
            <NumberField
              id="pref-min-uninterrupted"
              label="Minimum uninterrupted time"
              value={preferences.minimumUninterruptedDuration}
              min={5}
              max={240}
              suffix="Minutes"
              onChange={(value) =>
                update("minimumUninterruptedDuration", value)
              }
            />
            <NumberField
              id="pref-deadline-days"
              label="Deadline urgency window"
              value={preferences.deadlineWarningDays}
              min={0}
              max={30}
              step={1}
              suffix="Days before a deadline"
              onChange={(value) => update("deadlineWarningDays", value)}
            />
          </div>

          <fieldset className="mt-4">
            <legend className="text-sm font-medium text-foreground">
              Preferred focus periods
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {PERIOD_IDS.map((period) => {
                const selected = preferences.focusPeriods.includes(period);
                return (
                  <button
                    key={period}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleFocusPeriod(period)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? "border-butter bg-butter-soft text-butter"
                        : "border-border bg-surface text-foreground-muted hover:text-foreground"
                    }`}
                  >
                    {periodLabel(period)}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <ToggleRow
              id="pref-priority-first"
              label="High-priority tasks first"
              description="Rank high-priority work before medium and low priority."
              checked={preferences.highPriorityFirst}
              onChange={(checked) => update("highPriorityFirst", checked)}
            />
            <ToggleRow
              id="pref-deadline-sensitive"
              label="Deadline-sensitive scheduling"
              description="Urgent deadlines outrank priority when ordering work."
              checked={preferences.deadlineSensitive}
              onChange={(checked) => update("deadlineSensitive", checked)}
            />
            <ToggleRow
              id="pref-outside"
              label="Allow scheduling outside availability"
              description="Use the full 5 AM–11 PM timeline when enabled. Off by default."
              checked={preferences.allowOutsideAvailability}
              onChange={(checked) =>
                update("allowOutsideAvailability", checked)
              }
            />
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs leading-relaxed text-foreground-muted">
            Changes apply the next time you generate a plan.
          </p>
          <Button variant="ghost" size="sm" onClick={resetPreferences}>
            <RotateCcw aria-hidden />
            Restore scheduling defaults
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}