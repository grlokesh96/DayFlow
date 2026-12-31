"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  CalendarClock,
  Feather,
  HardDrive,
  HeartPulse,
  ListTodo,
  Target,
} from "lucide-react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useNow } from "@/hooks/use-now";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/ui/section-header";
import { Tooltip } from "@/components/ui/tooltip";
import { formatFullDate, greetingForHour } from "@/lib/date";
import { STORAGE_KEYS } from "@/lib/storage";
import { DEFAULT_PROFILE, type UserProfile } from "@/types/profile";
import { PaperSunrise } from "./paper-sunrise";

function TimelineSkeleton() {
  const rows = [
    { time: "9:00", width: "w-3/5" },
    { time: "11:00", width: "w-2/5" },
    { time: "14:00", width: "w-1/2" },
  ];
  return (
    <div aria-hidden className="flex flex-col gap-3">
      {rows.map((row) => (
        <div key={row.time} className="flex items-center gap-3">
          <span className="w-10 shrink-0 text-xs text-foreground-muted">{row.time}</span>
          <span className={cnBar(row.width)} />
        </div>
      ))}
    </div>
  );
}

function cnBar(width: string) {
  return `h-9 ${width} rounded-lg bg-surface-muted/70`;
}

export function TodayDashboard() {
  const reduceMotion = useReducedMotion();
  const now = useNow();
  const [profile] = useLocalStorage<UserProfile>(
    STORAGE_KEYS.profile,
    DEFAULT_PROFILE,
  );

  const name = profile.displayName.trim();
  const greeting = now ? greetingForHour(now.getHours()) : "Welcome to your day";
  const heading = name ? `${greeting}, ${name.split(/\s+/)[0]}` : greeting;

  return (
    <div className="flex flex-col gap-8">
      <motion.section
        aria-labelledby="today-heading"
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.45, ease: "easeOut" }}
        className="paper-stack overflow-hidden rounded-xl border border-border bg-surface"
      >
        <div className="grid items-center gap-6 p-6 sm:p-8 md:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground-muted">
              {now ? formatFullDate(now) : " "}
            </p>
            <h1
              id="today-heading"
              className="mt-2 font-display text-3xl leading-tight font-semibold text-foreground sm:text-4xl"
            >
              {heading}
            </h1>
            <p className="mt-3 max-w-xl leading-relaxed text-foreground-muted">
              This is the first page of your planner. The layout, theme and
              on-device storage are ready — your schedule, tasks and goals
              fill in over the next phases.
            </p>
            <p className="mt-5 flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
              <Badge tone="neutral">
                <HardDrive className="size-3.5" aria-hidden />
                Saved on this device
              </Badge>
              <Badge tone="butter">Phase 1 foundation</Badge>
            </p>
          </div>
          <PaperSunrise className="hidden w-64 shrink-0 md:block lg:w-72" />
        </div>
      </motion.section>

      <section className="flex flex-col gap-4">
        <SectionHeader
          title="Your day"
          description="Each section below is in place now and fills in as its module arrives. Nothing is faked in the meantime."
        />

        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Schedule</CardTitle>
                <p className="mt-1 text-sm text-foreground-muted">Today, hour by hour</p>
              </div>
              <Badge tone="butter">Coming next phase</Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <TimelineSkeleton />
              <EmptyState
                icon={CalendarClock}
                title="No schedule yet"
                description="Your daily timeline arrives with the scheduling work in the next phase."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Tasks</CardTitle>
                <p className="mt-1 text-sm text-foreground-muted">What needs doing today</p>
              </div>
              <Badge tone="butter">Coming next phase</Badge>
            </CardHeader>
            <CardContent>
              <EmptyState
                icon={ListTodo}
                title="Nothing captured yet"
                description="Quick add and your task list arrive together in the next phase."
              />
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Goals</CardTitle>
                <p className="mt-1 text-sm text-foreground-muted">What you are working toward</p>
              </div>
              <Badge tone="neutral">Planned</Badge>
            </CardHeader>
            <CardContent>
              <EmptyState
                icon={Target}
                title="No goals set yet"
                description="Goals and progress arrive in a later phase."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Health</CardTitle>
                <p className="mt-1 text-sm text-foreground-muted">Energy for the day</p>
              </div>
              <Badge tone="neutral">Planned</Badge>
            </CardHeader>
            <CardContent>
              <EmptyState
                icon={HeartPulse}
                title="Nothing logged yet"
                description="Health tracking arrives in a later phase."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Journal</CardTitle>
                <p className="mt-1 text-sm text-foreground-muted">A moment to reflect</p>
              </div>
              <Badge tone="neutral">Planned</Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="font-display text-lg leading-relaxed text-foreground italic">
                “What would make today feel complete?”
              </p>
              <Tooltip label="Journaling arrives in a later phase" side="top">
                <span className="inline-flex">
                  <Button variant="secondary" disabled>
                    <Feather aria-hidden />
                    Start journaling
                  </Button>
                </span>
              </Tooltip>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
