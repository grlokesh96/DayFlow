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
import { useFocusTimer } from "./focus-timer-provider";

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
        className="mt-1 size-4 accent-[var(--accent)]"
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
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <Field label={label} htmlFor={id}>
      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </Field>
  );
}

export function FocusSettings() {
  const { preferences, setPreferences } = useFocusTimer();
  const update = <K extends keyof typeof preferences>(
    key: K,
    value: (typeof preferences)[K],
  ) => setPreferences((previous) => ({ ...previous, [key]: value }));

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Focus settings</CardTitle>
            <CardDescription>
              Pomodoro defaults, custom sessions, auto-start and timer sound.
              Changes apply to the next session.
            </CardDescription>
          </div>
          <Badge tone="accent">Saved locally</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <NumberField id="focus-length" label="Focus minutes" value={preferences.focusMinutes} min={1} max={240} onChange={(value) => update("focusMinutes", value)} />
          <NumberField id="short-break-length" label="Short break" value={preferences.shortBreakMinutes} min={1} max={120} onChange={(value) => update("shortBreakMinutes", value)} />
          <NumberField id="long-break-length" label="Long break" value={preferences.longBreakMinutes} min={1} max={180} onChange={(value) => update("longBreakMinutes", value)} />
          <NumberField id="long-break-after" label="Long break after" value={preferences.longBreakAfter} min={1} max={12} onChange={(value) => update("longBreakAfter", value)} />
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <ToggleRow id="auto-start-breaks" label="Auto-start breaks" description="Start the short or long break as soon as focus ends." checked={preferences.autoStartBreaks} onChange={(checked) => update("autoStartBreaks", checked)} />
          <ToggleRow id="auto-start-focus" label="Auto-start focus" description="Begin the next focus session when a break ends." checked={preferences.autoStartFocus} onChange={(checked) => update("autoStartFocus", checked)} />
          <ToggleRow id="timer-sound" label="Timer completion sound" description="A locally generated chime. It never overlaps another alert." checked={preferences.timerSoundEnabled} onChange={(checked) => update("timerSoundEnabled", checked)} />
          <ToggleRow id="ambient-background" label="Ambient focus background" description="Show a subtle gradient in distraction-free mode." checked={preferences.ambientBackground} onChange={(checked) => update("ambientBackground", checked)} />
        </div>

        <div className="flex justify-end border-t border-border pt-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              setPreferences({
                focusMinutes: 25,
                shortBreakMinutes: 5,
                longBreakMinutes: 15,
                longBreakAfter: 4,
                autoStartBreaks: false,
                autoStartFocus: false,
                timerSoundEnabled: true,
                ambientBackground: true,
              })
            }
          >
            <RotateCcw aria-hidden />
            Restore Pomodoro defaults
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}