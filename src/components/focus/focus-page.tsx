"use client";

import { Maximize2, Play, Timer } from "lucide-react";
import { useState } from "react";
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
import { SectionHeader } from "@/components/ui/section-header";
import { Select } from "@/components/ui/select";
import { useTasks } from "@/hooks/use-tasks";
import { QUICK_FOCUS_OPTIONS } from "@/lib/focus";
import { isOpenTask, sortTasks } from "@/lib/task-utils";
import { FocusHistory } from "./focus-history";
import { FocusSettings } from "./focus-settings";
import { FocusTimerCard } from "./focus-timer-card";
import { useFocusTimer } from "./focus-timer-provider";

export function FocusPage() {
  const tasks = useTasks();
  const { startFocus, preferences } = useFocusTimer();
  const [taskId, setTaskId] = useState("");
  const [customMinutes, setCustomMinutes] = useState(50);
  const [customBreak, setCustomBreak] = useState(10);
  const [distractionFree, setDistractionFree] = useState(false);

  const openTasks = sortTasks(tasks.filter(isOpenTask));

  const start = (minutes: number, phase: "focus" | "custom-break" = "focus") => {
    startFocus({
      taskId: taskId || null,
      phase,
      durationMinutes: minutes,
      autoStart: true,
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Focus"
        description="A calm Pomodoro space linked to your real tasks. Timer state and session history stay on this device, even offline."
        action={
          <Button variant="secondary" onClick={() => setDistractionFree(true)}>
            <Maximize2 aria-hidden />
            Distraction-free mode
          </Button>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="paper-stack">
          <CardHeader>
            <CardTitle>Current session</CardTitle>
            <CardDescription>
              The countdown uses a target timestamp, so it stays accurate when
              the tab is in the background.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center py-6 sm:py-8">
            <FocusTimerCard />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Start a session</CardTitle>
            <CardDescription>
              Choose a task and a length. The task is never completed
              automatically.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Field label="Link a task" htmlFor="focus-task" hint="Optional">
              <Select
                id="focus-task"
                value={taskId}
                onChange={(event) => setTaskId(event.target.value)}
              >
                <option value="">Open focus — no task</option>
                {openTasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title} · {task.priority}
                  </option>
                ))}
              </Select>
            </Field>

            <div>
              <p className="text-sm font-medium text-foreground">Focus length</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {QUICK_FOCUS_OPTIONS.map((minutes) => (
                  <Button
                    key={minutes}
                    variant="secondary"
                    onClick={() => start(minutes)}
                  >
                    <Play aria-hidden />
                    {minutes} min
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-[1fr_auto] items-end gap-2">
              <Field label="Custom focus" htmlFor="custom-focus-minutes">
                <Input
                  id="custom-focus-minutes"
                  type="number"
                  min={1}
                  max={240}
                  value={customMinutes}
                  onChange={(event) =>
                    setCustomMinutes(Math.max(1, Number(event.target.value)))
                  }
                />
              </Field>
              <Button
                variant="primary"
                onClick={() => start(customMinutes, "focus")}
              >
                Start
              </Button>
            </div>

            <div className="border-t border-border pt-4">
              <p className="text-sm font-medium text-foreground">
                Need a break instead?
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    start(preferences.shortBreakMinutes, "custom-break")
                  }
                >
                  Short break · {preferences.shortBreakMinutes}m
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    start(preferences.longBreakMinutes, "custom-break")
                  }
                >
                  Long break · {preferences.longBreakMinutes}m
                </Button>
              </div>
              <div className="mt-2 grid grid-cols-[1fr_auto] items-end gap-2">
                <Field label="Custom break" htmlFor="custom-break-minutes">
                  <Input
                    id="custom-break-minutes"
                    type="number"
                    min={1}
                    max={180}
                    value={customBreak}
                    onChange={(event) =>
                      setCustomBreak(Math.max(1, Number(event.target.value)))
                    }
                  />
                </Field>
                <Button
                  variant="secondary"
                  onClick={() => start(customBreak, "custom-break")}
                >
                  Start break
                </Button>
              </div>
            </div>

            <p className="flex items-start gap-2 rounded-lg bg-surface-muted/50 px-3.5 py-3 text-xs leading-relaxed text-foreground-muted">
              <Timer className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Sessions can be paused, skipped or ended at any time. Your task
              stays linked and is only completed when you say so.
            </p>
          </CardContent>
        </Card>
      </div>

      <FocusSettings />
      <FocusHistory />

      {distractionFree ? (
        <div
          className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-background"
          role="dialog"
          aria-modal="true"
          aria-label="Distraction-free focus"
        >
          {preferences.ambientBackground ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,var(--accent-soft),transparent_60%),radial-gradient(ellipse_at_bottom,var(--lilac-soft),transparent_55%)] opacity-70"
            />
          ) : null}
          <div className="relative flex items-center justify-between gap-4 px-5 py-4 sm:px-8">
            <p className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Timer className="size-4 text-accent" aria-hidden />
              Distraction-free focus
            </p>
            <Button variant="secondary" onClick={() => setDistractionFree(false)}>
              Exit focus mode
            </Button>
          </div>
          <div className="relative flex flex-1 items-center justify-center px-5 pb-10">
            <div className="flex w-full max-w-2xl flex-col items-center">
              <FocusTimerCard distractionFree />
              <Badge tone="neutral" className="mt-8">
                {preferences.ambientBackground
                  ? "Ambient background on"
                  : "Minimal background"}
              </Badge>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}